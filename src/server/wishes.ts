import type { Draft, Snapshot, User, Wish } from "@/lib/types";
import { database, one, rows, transaction } from "./database";
import { ApiError, boolean, id, type Input, object, text } from "./validation";

const DAY = 86_400_000;

function completionStreak(userId: number) {
  const dates = rows<{ day: number }>(
    `
    SELECT DISTINCT CAST(completed_at / ? AS INTEGER) AS day FROM wishes
    WHERE user_id = ? AND completed_at IS NOT NULL ORDER BY day DESC
  `,
    DAY,
    userId,
  );
  const today = Math.floor(Date.now() / DAY);
  if (!dates.length || dates[0].day < today - 1) return 0;
  let count = 1;
  while (dates[count]?.day === dates[0].day - count) count++;
  return count;
}

interface WishRow extends Omit<Wish, "live" | "liked" | "hidden" | "comments"> {
  liked: number;
  hidden: number;
  comments: string;
}

function listWishes(scope: "vault" | "feed", viewer: number): Wish[] {
  const privateView = scope === "vault";
  const source = privateView ? "wishes" : "visible_wishes";
  const filter = privateView
    ? "WHERE w.user_id = ? ORDER BY w.created_at DESC, w.id DESC"
    : "ORDER BY w.live_at DESC, w.id DESC LIMIT 100";

  // Return only display names and handles, never email addresses, draft keys or
  // the time a public wish was originally saved in someone's private vault.
  const result = rows<WishRow>(
    `
    SELECT w.id, u.name, u.handle, w.text, w.stage, w.hidden, w.live_at AS liveAt,
      ${privateView ? "w.created_at" : "w.live_at"} AS createdAt,
      (SELECT count(*) FROM likes l JOIN users a ON a.id = l.user_id
        WHERE l.wish_id = w.id AND a.suspended = 0) AS likes,
      EXISTS (SELECT 1 FROM likes l WHERE l.wish_id = w.id AND l.user_id = ?) AS liked,
      (SELECT json_group_array(json_object(
        'id', c.id, 'handle', c.handle, 'text', c.text, 'createdAt', c.created_at
      ) ORDER BY c.id ASC) FROM (
        SELECT id, handle, text, created_at FROM visible_comments
        WHERE wish_id = w.id ORDER BY id DESC LIMIT 100
      ) c) AS comments
    FROM ${source} w JOIN users u ON u.id = w.user_id
    ${filter}
  `,
    viewer,
    ...(privateView ? [viewer] : []),
  );
  return result.map((row) => ({
    ...row,
    live: row.liveAt !== null,
    hidden: Boolean(row.hidden),
    liked: Boolean(row.liked),
    comments: JSON.parse(row.comments),
  }));
}

export function snapshot(user: User | null): Snapshot {
  return {
    user,
    mine: user ? listWishes("vault", user.id) : [],
    feed: listWishes("feed", user?.id ?? 0),
    streak: user ? completionStreak(user.id) : 0,
  };
}

function draft(value: unknown): Draft {
  const input = object(value);
  return {
    key: text(input.key, "draft key", 128),
    text: text(input.text, "wish", 1000),
    createdAt: Math.min(id(input.createdAt), Date.now()),
  };
}

export function saveDrafts(userId: number, input: Input) {
  if (
    !Array.isArray(input.drafts) ||
    !input.drafts.length ||
    input.drafts.length > 50
  ) {
    throw new ApiError(400, "Send between 1 and 50 wishes.");
  }
  const drafts = input.drafts.map(draft);
  const insert = database().prepare(`
    INSERT INTO wishes (user_id, draft_key, text, created_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id, draft_key) DO NOTHING
  `);
  transaction(() => {
    for (const wish of drafts) {
      const result = insert.run(userId, wish.key, wish.text, wish.createdAt);
      if (
        !result.changes &&
        !one(
          "SELECT 1 FROM wishes WHERE user_id = ? AND draft_key = ? AND text = ?",
          userId,
          wish.key,
          wish.text,
        )
      ) {
        throw new ApiError(
          409,
          "This draft was already saved with different text.",
        );
      }
    }
  });
}

export function updateWish(userId: number, wishId: number, input: Input) {
  const { stage, live } = input;
  if (stage === undefined && live === undefined)
    throw new ApiError(400, "Missing change.");
  if (
    stage !== undefined &&
    stage !== "open" &&
    stage !== "process" &&
    stage !== "done"
  ) {
    throw new ApiError(400, "Invalid wish status.");
  }
  const now = Date.now();
  const result = database()
    .prepare(
      `
    UPDATE wishes SET
      stage = coalesce($stage, stage),
      completed_at = CASE
        WHEN $stage IS NULL THEN completed_at
        WHEN $stage = 'done' THEN coalesce(completed_at, $now)
        ELSE NULL END,
      live_at = CASE
        WHEN $live IS NULL THEN live_at
        WHEN $live = 1 THEN coalesce(live_at, $now)
        ELSE NULL END
    WHERE id = $id AND user_id = $owner
  `,
    )
    .run({
      $stage: stage ?? null,
      $live: live === undefined ? null : Number(boolean(live)),
      $now: now,
      $id: wishId,
      $owner: userId,
    });
  if (!result.changes) throw new ApiError(404, "Wish not found.");
}

export function likeWish(userId: number, wishId: number, input: Input) {
  const liked = boolean(input.liked);
  transaction(() => {
    if (
      !one(
        `
      SELECT 1 FROM visible_wishes WHERE id = ?
      UNION ALL SELECT 1 FROM wishes WHERE id = ? AND user_id = ?
    `,
        wishId,
        wishId,
        userId,
      )
    )
      throw new ApiError(404, "Wish not found.");

    const sql = liked
      ? "INSERT INTO likes(wish_id, user_id) VALUES (?, ?) ON CONFLICT DO NOTHING"
      : "DELETE FROM likes WHERE wish_id = ? AND user_id = ?";
    database().prepare(sql).run(wishId, userId);
  });
}

export function replyToWish(userId: number, wishId: number, input: Input) {
  const reply = text(input.text, "reply", 240);
  const result = database()
    .prepare(
      `
    INSERT INTO comments (wish_id, user_id, text, created_at)
    SELECT id, ?, ?, ? FROM visible_wishes WHERE id = ?
  `,
    )
    .run(userId, reply, Date.now(), wishId);
  if (!result.changes) throw new ApiError(404, "Wish not found.");
}
