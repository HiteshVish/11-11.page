"use client";

import { preload } from "react-dom";

export function PreloadArtwork() {
  preload("/nebula.jpg", { as: "image", fetchPriority: "high" });
  for (const family of ["inter", "newsreader"]) {
    preload(`/fonts/${family}-latin.woff2`, {
      as: "font",
      type: "font/woff2",
      crossOrigin: "anonymous",
    });
  }
  return null;
}
