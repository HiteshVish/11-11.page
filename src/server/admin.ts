import { ADMIN_PAGE_SIZE } from "@/lib/types";
import type { AdminData, AdminRow, AdminTab } from "@/lib/types";
import { database, one, rows, transaction } from "./database";
import { ApiError, boolean, id, type Input, text } from "./validation";

function tabName(value: unknown): AdminTab {
  if (value === "users" || value === "wishes" || value === "comments")
    return value;
  throw new ApiError(400, "Unknown tab.");
}

// These are intentionally different from the feed queries. Moderators need
// to restore hidden posts, but must never see the contents of a private vault.
const queries = {
  users: {
    fields:
      "u.id AS id, u.created_at AS createdAt, u.email, u.admin, u.suspended AS hidden",
    source: "users u WHERE 1",
    search: "u.email",
  },
  wishes: {
    fields: "w.id AS id, w.live_at AS createdAt, w.text, w.stage, w.hidden",
    source: `wishes w JOIN users u ON u.id = w.user_id
      WHERE w.live_at IS NOT NULL AND u.suspended = 0`,
    search: "w.text",
  },
  comments: {
    fields: "c.id AS id, c.created_at AS createdAt, c.text, c.hidden",
    source: `comments c JOIN users u ON u.id = c.user_id
      JOIN visible_wishes w ON w.id = c.wish_id WHERE u.suspended = 0`,
    search: "c.text",
  },
};

export function dashboard(params: URLSearchParams): AdminData {
  const tab = tabName(params.get("tab") ?? "users");
  const page = id(Number(params.get("page") ?? 1));
  if (page > 1_000_000) throw new ApiError(400, "Invalid page.");
  const raw = params.get("q")?.trim();
  const term = raw ? text(raw, "search term", 120).toLowerCase() : "";
  const { fields, source, search } = queries[tab];
  const filter = `FROM ${source} AND (
    instr(lower(u.name), ?) OR instr('@' || u.handle, ?) OR instr(lower(${search}), ?)
  )`;
  const results = rows<AdminRow>(
    `SELECT u.name, u.handle, ${fields} ${filter}
    ORDER BY createdAt DESC, id DESC LIMIT ? OFFSET ?`,
    term,
    term,
    term,
    ADMIN_PAGE_SIZE,
    (page - 1) * ADMIN_PAGE_SIZE,
  );
  const { total } = one<{ total: number }>(
    `SELECT count(*) AS total ${filter}`,
    term,
    term,
    term,
  )!;
  const stats = one<AdminData["stats"]>(`
    SELECT (SELECT count(*) FROM users) AS users,
      (SELECT count(*) FROM wishes) AS wishes,
      (SELECT count(*) FROM visible_wishes) AS live,
      (SELECT count(*) FROM visible_comments) AS comments
  `)!;

  return {
    stats: { ...stats },
    total,
    rows: results.map((row) => ({
      ...row,
      hidden: Boolean(row.hidden),
      ...(tab === "users" && { admin: Boolean(row.admin) }),
    })),
  };
}

export function moderate(input: Input) {
  const tab = tabName(input.tab);
  const target = id(input.id);
  const hidden = boolean(input.hidden);

  transaction(() => {
    let sql: string;
    if (tab === "users") {
      sql = "UPDATE users SET suspended = ? WHERE id = ? AND admin = 0";
    } else if (tab === "wishes") {
      sql = `UPDATE wishes SET hidden = ? WHERE id = ? AND live_at IS NOT NULL
        AND user_id IN (SELECT id FROM users WHERE suspended = 0)`;
    } else {
      sql = `UPDATE comments SET hidden = ? WHERE id = ?
        AND wish_id IN (SELECT id FROM visible_wishes)
        AND user_id IN (SELECT id FROM users WHERE suspended = 0)`;
    }
    const result = database().prepare(sql).run(Number(hidden), target);
    if (!result.changes)
      throw new ApiError(404, "This entry cannot be changed.");
    if (tab === "users" && hidden) {
      database().prepare("DELETE FROM sessions WHERE user_id = ?").run(target);
    }
  });
}
