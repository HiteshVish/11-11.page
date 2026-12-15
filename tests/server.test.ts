import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, beforeEach, test } from "node:test";
import { NextRequest, NextResponse } from "next/server";
import {
  googleLogin,
  login,
  newSession,
  register,
  revokeSession,
  sessionUser,
  setAdmin,
} from "@/server/accounts";
import { dashboard, moderate } from "@/server/admin";
import { database } from "@/server/database";
import { beginGoogle, finishGoogle } from "@/server/google";
import { api, body, limit } from "@/server/http";
import {
  likeWish,
  replyToWish,
  saveDrafts,
  snapshot,
  updateWish,
} from "@/server/wishes";

const directory = mkdtempSync(join(tmpdir(), "wishes-test-"));
process.env.DATABASE_PATH = join(directory, "test.sqlite");
process.env.SITE_URL = "https://wishes.example";
beforeEach(() => database().exec("DELETE FROM users; DELETE FROM limits;"));
after(() => {
  database().close();
  rmSync(directory, { recursive: true });
});

const credentials = {
  name: "River",
  email: "River@example.org",
  password: "Test fixture only",
};
const draft = { key: "abc", text: "A private wish", createdAt: 1000 };
const status = (status: number) => ({ name: "Error", status });

function viewer(number: number) {
  return googleLogin({
    name: "Wisher " + number,
    sub: "sub-" + number,
    email_verified: true,
    email: `wisher${number}@example.org`,
  });
}

function admin(tab: string, q = "", page = 1) {
  return dashboard(new URLSearchParams({ tab, q, page: String(page) }));
}

test("password accounts, email normalization, session rotation, logout and expiry", async () => {
  const user = await register({ ...credentials, admin: true });
  assert.equal(user.admin, false);
  assert.equal(user.handle, "river");
  assert.deepEqual(
    await login({ ...credentials, email: "river@example.org" }),
    user,
  );
  await assert.rejects(
    login({ ...credentials, password: "Wrong password" }),
    status(401),
  );
  await assert.rejects(register(credentials), status(409));
  const first = newSession(user.id);
  assert.deepEqual(sessionUser(first), user);
  const next = newSession(user.id, first);
  assert.equal(sessionUser(first), null);
  revokeSession(next);
  assert.equal(sessionUser(next), null);
  const expired = newSession(user.id);
  database().exec("UPDATE sessions SET expires_at = 1");
  assert.equal(sessionUser(expired), null);
});

test("Google accounts require verified emails and cannot silently claim an existing account", async () => {
  await register(credentials);
  const profile = { sub: "google-user", email: credentials.email };
  assert.throws(() => googleLogin(profile), status(401));
  assert.throws(
    () => googleLogin({ ...profile, email_verified: true }),
    status(409),
  );
  assert.deepEqual(viewer(1), viewer(1));
});

test("imports are private, idempotent per owner and atomic on key collisions", () => {
  const owner = viewer(1),
    other = viewer(2);
  saveDrafts(owner.id, { drafts: [draft] });
  saveDrafts(owner.id, { drafts: [draft] });
  assert.throws(
    () =>
      saveDrafts(owner.id, {
        drafts: [
          { ...draft, key: "xyz" },
          { ...draft, text: "Changed" },
        ],
      }),
    status(409),
  );
  assert.throws(
    () => saveDrafts(owner.id, { drafts: [{ ...draft, text: " " }] }),
    status(400),
  );
  assert.throws(
    () => saveDrafts(owner.id, { drafts: Array(51).fill(draft) }),
    status(400),
  );
  const { mine } = snapshot(owner);
  assert.equal(mine.length, 1);
  assert.equal(mine[0].live, false);
  assert.equal(snapshot(other).mine.length, 0);
  assert.equal(snapshot(null).feed.length, 0);
  assert.equal(admin("wishes").total, 0);
  assert.throws(
    () => updateWish(other.id, mine[0].id, { live: true }),
    status(404),
  );
  assert.throws(
    () => likeWish(other.id, mine[0].id, { liked: true }),
    status(404),
  );
  assert.throws(
    () => replyToWish(other.id, mine[0].id, { text: "Hello" }),
    status(404),
  );
  assert.throws(
    () => moderate({ tab: "wishes", id: mine[0].id, hidden: true }),
    status(404),
  );
  saveDrafts(other.id, { drafts: [draft] });
  assert.notEqual(snapshot(other).mine[0].id, mine[0].id);
});

test("status, publish, hearts, replies and take-down stay consistent across accounts", () => {
  const owner = viewer(1),
    other = viewer(2);
  saveDrafts(owner.id, { drafts: [draft] });
  const { id } = snapshot(owner).mine[0];
  assert.throws(() => updateWish(owner.id, id, { live: "false" }), status(400));
  assert.throws(
    () => updateWish(owner.id, id, { stage: "other" }),
    status(400),
  );
  updateWish(owner.id, id, { live: true, stage: "process" });
  likeWish(other.id, id, { liked: true });
  likeWish(other.id, id, { liked: true });
  replyToWish(other.id, id, { text: "Good luck!" });
  assert.throws(
    () => replyToWish(other.id, id, { text: "x".repeat(241) }),
    status(400),
  );
  const post = snapshot(null).feed[0];
  assert.equal(post.createdAt, post.liveAt);
  assert.equal(post.stage, "process");
  assert.equal(post.likes, 1);
  assert.equal(post.liked, false);
  assert.equal(snapshot(other).feed[0].liked, true);
  assert.equal(post.comments[0].text, "Good luck!");
  assert.equal(post.comments[0].handle, other.handle);
  assert.doesNotMatch(JSON.stringify(post), /example.org|draft_key/);
  likeWish(other.id, id, { liked: false });
  assert.equal(snapshot(owner).mine[0].likes, 0);
  updateWish(owner.id, id, { live: false });
  assert.equal(snapshot(other).feed.length, 0);
  assert.equal(admin("wishes").total, 0);
  assert.equal(admin("comments").total, 0);
});

test("streak counts distinct consecutive UTC days and reflects reopening a wish", () => {
  const user = viewer(1);
  saveDrafts(user.id, {
    drafts: ["a", "b", "c"].map((key) => ({ ...draft, key })),
  });
  const [a, b, c] = snapshot(user).mine;
  for (const wish of [a, b, c]) updateWish(user.id, wish.id, { stage: "done" });
  const day = 86_400_000;
  const today = Math.floor(Date.now() / day) * day;
  const setDate = database().prepare(
    "UPDATE wishes SET completed_at = ? WHERE id = ?",
  );
  setDate.run(today + 1, a.id);
  setDate.run(today + 2, b.id);
  setDate.run(today - 3, c.id);
  assert.equal(snapshot(user).streak, 2);
  updateWish(user.id, c.id, { stage: "open" });
  assert.equal(snapshot(user).streak, 1);
});

test("moderation restores public content and revokes suspended users' sessions", () => {
  const author = viewer(1),
    visitor = viewer(2);
  const token = newSession(visitor.id);
  saveDrafts(author.id, { drafts: [draft] });
  const { id } = snapshot(author).mine[0];
  updateWish(author.id, id, { live: true });
  likeWish(visitor.id, id, { liked: true });
  replyToWish(visitor.id, id, { text: "Cheering for you!" });
  assert.equal(admin("wishes", "@wisher1").rows[0].id, id);
  const comment = admin("comments", "cheering").rows[0];
  moderate({ tab: "comments", id: comment.id, hidden: true });
  assert.equal(snapshot(null).feed[0].comments.length, 0);
  assert.equal(admin("comments").rows[0].hidden, true);
  moderate({ tab: "comments", id: comment.id, hidden: false });
  moderate({ tab: "wishes", id, hidden: true });
  assert.equal(snapshot(null).feed.length, 0);
  assert.equal(snapshot(author).mine[0].hidden, true);
  moderate({ tab: "wishes", id, hidden: false });
  moderate({ tab: "users", id: visitor.id, hidden: true });
  assert.equal(sessionUser(token), null);
  assert.throws(() => viewer(2), status(403));
  assert.equal(snapshot(null).feed[0].likes, 0);
  assert.deepEqual(admin("users").stats, {
    users: 2,
    wishes: 1,
    live: 1,
    comments: 0,
  });
  moderate({ tab: "users", id: visitor.id, hidden: false });
  assert.equal(sessionUser(token), null);
  assert.equal(snapshot(null).feed[0].comments.length, 1);
  assert.equal(snapshot(null).feed[0].likes, 1);
});

test("admin privileges are explicit, revoke old sessions, and protect the last administrator", () => {
  const user = viewer(1);
  const token = newSession(user.id);
  const email = admin("users").rows[0].email!;
  setAdmin(email, true);
  assert.equal(sessionUser(token), null);
  assert.equal(sessionUser(newSession(user.id))?.admin, true);
  assert.throws(
    () => moderate({ tab: "users", id: user.id, hidden: true }),
    status(404),
  );
  assert.throws(() => setAdmin(email, false), status(400));
  for (let i = 2; i <= 13; i++) viewer(i);
  assert.equal(admin("users").rows.length, 12);
  assert.equal(admin("users", "", 2).rows.length, 1);
  assert.equal(admin("users", "wisher1@").rows.length, 1);
  assert.equal(admin("users", "%").rows.length, 0);
});

test("JSON, origin, body size, no-store and rate limit enforcement", async () => {
  const origin = process.env.SITE_URL!;
  async function send(
    value: string,
    source = origin,
    type = "application/json",
  ) {
    const request = new NextRequest(origin + "/api/wishes", {
      method: "POST",
      body: value,
      headers: { Origin: source, "Content-Type": type },
    });
    return api(request, async () => NextResponse.json(await body(request, 16)));
  }
  assert.equal((await send("{}", "https://other.example")).status, 403);
  assert.equal((await send("{}", origin, "text/plain")).status, 415);
  assert.equal((await send("{")).status, 400);
  assert.equal((await send("x".repeat(17))).status, 413);
  const ok = await send("{}");
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("Cache-Control"), "private, no-store");
  limit("bucket", 1);
  assert.throws(() => limit("bucket", 1), status(429));
});

test("Google uses state, PKCE and a fresh secure session with a mocked provider", async (t) => {
  const origin = process.env.SITE_URL!;
  const path = origin + "/api/auth/google";
  delete process.env.GOOGLE_CLIENT_ID;
  assert.equal(
    beginGoogle(new NextRequest(path)).headers.get("location"),
    origin + "/?auth=unconfigured#login",
  );
  process.env.GOOGLE_CLIENT_ID = "example-client";
  process.env.GOOGLE_CLIENT_SECRET = "example-secret";
  const redirect = beginGoogle(new NextRequest(path));
  const params = new URL(redirect.headers.get("location")!).searchParams;
  const cookie = redirect.cookies.get("wish_google")!;
  assert.equal(params.has("client_secret"), false);
  assert.equal(params.get("code_challenge_method"), "S256");
  assert.equal(params.get("redirect_uri"), path + "/callback");
  assert.ok(cookie.httpOnly && cookie.secure);
  const callback = (state: string) =>
    finishGoogle(
      new NextRequest(path + "/callback?code=example&state=" + state, {
        headers: { Cookie: cookie.name + "=" + cookie.value },
      }),
    );
  const fetch = t.mock.method(globalThis, "fetch", async (url: string) => {
    if (url.endsWith("/token"))
      return Response.json({ access_token: "test-token" });
    return Response.json({
      sub: "google-user",
      name: "Sky",
      email: "sky@example.org",
      email_verified: true,
    });
  });
  const failed = await callback("wrong");
  assert.equal(failed.headers.get("location"), origin + "/?auth=error#login");
  assert.equal(fetch.mock.callCount(), 0);
  const result = await callback(params.get("state")!);
  assert.equal(fetch.mock.callCount(), 2);
  assert.equal(result.headers.get("location"), origin + "/#vault");
  const session = result.cookies.get("wish_session")!;
  assert.ok(session.httpOnly && session.secure);
  assert.equal(sessionUser(session.value)?.name, "Sky");
});
