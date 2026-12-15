import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";

test.use({ reducedMotion: "reduce" });

async function open(page: Page, route = "/") {
  const ready = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/api/state",
  );
  await page.goto(route);
  expect((await ready).ok()).toBe(true);
}

test("a guest can save a private wish and control sharing after registration", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const key = randomUUID().slice(0, 8);
  const text = "Stars above the sea " + key;
  const email = key + "@example.com";
  const password = randomUUID();
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await page.locator("#wish").fill(text);
  await page.locator("#wish").press("Enter");
  await expect(page.locator("#heard")).toBeVisible();
  await page.locator("#guest").click();
  await page.reload();
  await page.locator(".vault").click();
  await expect(page.locator("#gMine")).toContainText(text);
  await page.locator("#meav").click();
  await page.locator(".em").click();
  await page.locator(".link").click();
  await page.getByLabel("Your name").fill("Rose");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.locator("#auth .main").click();
  const mine = page.locator("#list");
  await expect(mine.locator("q")).toHaveText(text);
  await expect(page.locator("#count")).toHaveText(
    "1 wish sent · 0 manifested · 1 still cooking",
  );
  await expect(page.locator("#auth input[name=password]")).toHaveValue("");
  await mine.locator(".stg").click();
  await expect(mine.locator(".stg")).toHaveText("In process");
  await mine.locator(".tick").click();
  await expect(mine.locator(".stg")).toHaveText("Manifested ✦");
  await page.locator('[data-f="open"]').click();
  await expect(mine.locator("q")).toHaveCount(0);
  await page.locator('[data-f="done"]').click();
  await mine.locator(".golive").click();
  await page.locator("#lno").click();
  expect(await (await request.get("/api/state")).text()).not.toContain(text);
  await mine.locator(".golive").click();
  await page.locator("#lyes").click();
  const post = page.locator(".post").filter({ hasText: text });
  await expect(post).toBeVisible();
  expect(await (await request.get("/api/state")).text()).toContain(text);
  await post.locator(".lk").click();
  await expect(post.locator(".lk")).toHaveText("1");
  if (!(await post.locator(".thread").isVisible()))
    await post.getByLabel("Comments").click();
  await post.locator(".chips button").first().click();
  await post.getByLabel("Send reply").click();
  await expect(post.locator(".cm")).toContainText("What’s next?");
  await page.reload();
  await expect(post.locator(".lk")).toHaveAttribute("aria-pressed", "true");
  await expect(post.getByLabel("Comments")).toHaveText("1");
  await page.locator("#t-mine").click();
  await mine.locator(".golive").click();
  await expect(mine.locator(".golive")).toHaveText("Make it Live");
  expect(await (await request.get("/api/state")).text()).not.toContain(text);

  await page.locator("#new").click();
  await page.locator("#wish").fill("A second wish");
  await page.locator("#go").click();
  await expect(mine.locator("q")).toHaveCount(2);
  await page.locator("#me").click();
  await page.locator("#out").click();
  await expect(page.locator("#vault")).toBeHidden();
  await expect(page.locator("body")).not.toContainText(text);
  await page.locator(".vault").click();
  await page.locator("#meav").click();
  await page.locator(".em").click();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.locator("#auth .main").click();
  await expect(mine.locator("q")).toHaveCount(2);
  await expect(mine).toContainText(text);
  expect(errors).toEqual([]);
});

test("admin can moderate a public wish while a private one stays out of the dashboard", async ({
  page,
  request,
}) => {
  const key = randomUUID().slice(0, 8);
  const email = "admin" + key + "@example.com";
  const password = randomUUID();
  const database = process.env.WISH_TEST_DB;
  if (!database || !database.endsWith("test-results/browser.sqlite"))
    throw new Error("Missing isolated test database.");
  execFileSync(
    process.execPath,
    ["--import", "tsx", "scripts/admin.ts", "create", email, "Admin"],
    {
      env: {
        ...process.env,
        DATABASE_PATH: database,
        ADMIN_PASSWORD: password,
      },
    },
  );
  const member = await request.post("/api/auth/register", {
    data: { name: "Luna", email: "member" + key + "@example.com", password },
  });
  expect(member.ok()).toBe(true);
  const draft = (text: string) => ({
    text,
    key: randomUUID(),
    createdAt: Date.now(),
  });
  const pub = "Public " + key;
  const privateText = "Private " + key;
  await request.post("/api/wishes", {
    data: { drafts: [draft(privateText), draft(pub)] },
  });
  const snapshot = await (await request.get("/api/state")).json();
  const id = snapshot.mine.find((w: { text: string }) => w.text === pub).id;
  await request.patch("/api/wishes/" + id, { data: { live: true } });
  expect((await request.get("/api/admin")).status()).toBe(403);

  await page.goto("/admin");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "Community dashboard" }),
  ).toBeVisible();
  const row = page.locator("li").filter({ hasText: pub });
  await expect(row).toBeVisible();
  await expect(page.locator("body")).not.toContainText(privateText);
  await row.getByRole("button", { name: "Hide" }).click();
  await page.locator("dialog").getByRole("button", { name: "Hide" }).click();
  await expect(row).toContainText("Hidden");
  const after = await (await request.get("/api/state")).json();
  expect(JSON.stringify(after.feed)).not.toContain(pub);
  expect(JSON.stringify(after.mine)).toContain(pub);
  await row.getByRole("button", { name: "Restore" }).click();
  await page.locator("dialog").getByRole("button", { name: "Restore" }).click();
  await expect(row).toContainText("Visible");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByRole("heading", { name: "Admin sign in" }),
  ).toBeVisible();
});

test("Google redirects back to the email option when no credentials are set", async ({
  page,
}) => {
  await open(page, "/#login");
  await page.locator("#auth .g").click();
  await expect(page.locator("#msg")).toContainText(
    "Google sign-in isn’t configured",
  );
  await page.locator(".em").click();
  await expect(page.getByLabel("Email address")).toBeVisible();
});

test("two accounts share a feed while their private words and hearts stay separate", async ({
  page,
  request,
}) => {
  const key = randomUUID().replaceAll("-", "");
  const wish = "Quiet mornings with " + key;
  const viewer = page.request;
  for (const [client, name] of [
    [request, "Mira"],
    [viewer, "River"],
  ] as const) {
    const account = await client.post("/api/auth/register", {
      data: {
        name,
        email: name + key + "@example.org",
        password: randomUUID(),
      },
    });
    expect(account.ok()).toBe(true);
    const save = await client.post("/api/wishes", {
      data: {
        drafts: [
          {
            key: randomUUID(),
            text: client === viewer ? wish + " forever" : wish,
            createdAt: Date.now(),
          },
        ],
      },
    });
    expect(save.ok()).toBe(true);
  }
  const id = (await (await request.get("/api/state")).json()).mine[0].id;
  expect(
    (await request.patch("/api/wishes/" + id, { data: { live: true } })).ok(),
  ).toBe(true);
  const home = await (await viewer.get("/api/state?view=home")).json();
  expect(home.mine).toEqual([]);
  expect(home.feed).toEqual([]);
  await open(page, "/#explore");
  const first = page.locator("#gDisc .wc").first();
  await expect(first.locator("q")).toHaveText(wish);
  await first.locator(".hrt").click();
  await expect(first.locator(".hrt")).toHaveAttribute("aria-pressed", "true");
  await page.locator('[data-p="live"]').click();
  const shared = page.locator("#gLive .wc").filter({ hasText: wish });
  await expect(shared.locator(".hrt")).toHaveText("1");
  const state = await (await request.get("/api/state")).json();
  expect(state.mine[0].likes).toBe(1);
  expect(state.mine[0].liked).toBe(false);
  expect(JSON.stringify(state)).not.toContain(wish + " forever");
  await page.locator('[data-p="mine"]').click();
  await expect(page.locator("#sSent")).toHaveText("1");
  await expect(page.locator("#sLive")).toHaveText("0");
  await page.locator("#meav").click();
  await expect(page.locator("#list q")).toHaveText(wish + " forever");
});
