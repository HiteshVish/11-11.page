import type { Draft } from "./types";
import { request } from "./api";

// Guest wishes never leave this tab until the visitor chooses to sign in.
const storageKey = "1111-guest-wishes";

export function getDrafts(): Draft[] {
  try {
    const drafts: Draft[] = JSON.parse(
      sessionStorage.getItem(storageKey) || "[]",
    );
    return Array.isArray(drafts)
      ? drafts.filter(
          (d) =>
            d &&
            typeof d.key === "string" &&
            typeof d.text === "string" &&
            Number.isFinite(d.createdAt),
        )
      : [];
  } catch {
    return [];
  }
}

export function newDraft(text: string): Draft {
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return { text, key, createdAt: Date.now() };
}

export function keepDraft(draft: Draft) {
  sessionStorage.setItem(storageKey, JSON.stringify([draft, ...getDrafts()]));
}

// A retry after a dropped connection uses the same idempotency keys.
export async function importDrafts() {
  const drafts = getDrafts();
  while (drafts.length) {
    const batch = drafts.splice(0, 50);
    await request("/api/wishes", { drafts: batch });
    sessionStorage.setItem(storageKey, JSON.stringify(drafts));
  }
  sessionStorage.removeItem(storageKey);
}
