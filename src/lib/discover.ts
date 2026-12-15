import type { Wish } from "./types";

// Match locally. No private wish text is sent to a third-party service.
function terms(text: string) {
  return new Set(
    text
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu)
      ?.filter((term) => term.length > 2),
  );
}

export function discover(mine: Wish[], feed: Wish[], handle: string) {
  const personal = mine.slice(0, 50).map((w) => terms(w.text));
  return feed
    .filter((w) => w.handle !== handle)
    .map((w) => {
      const words = terms(w.text);
      let similarity = 0;
      for (const target of personal) {
        let matches = 0;
        for (const word of words) if (target.has(word)) matches++;
        if (matches)
          similarity = Math.max(
            similarity,
            (2 * matches) / (words.size + target.size),
          );
      }
      return { ...w, percent: Math.round(similarity * 100) };
    })
    .sort((a, b) => b.percent - a.percent);
}
