import { getDrafts } from "@/lib/drafts";
import type { Stage } from "@/lib/types";

export interface Card {
  id: number;
  text: string;
  stage: Stage;
  likes: number;
  liked: boolean;
  handle: string;
  percent?: number;
}

// These examples belong exclusively to the original browser preview.
type Sample = [string, Stage, number, string?, number?];

function cards(rows: Sample[], offset: number): Card[] {
  return rows.map(([text, stage, likes, handle, percent], index) => ({
    id: -(offset + index),
    text,
    stage,
    likes,
    handle: handle ?? "hitesh",
    percent,
    liked: false,
  }));
}

export function preview() {
  return {
    mine: cards(
      [
        ...getDrafts().map(({ text }): Sample => [text, "open", 0]),
        ["Peace, wherever I go.", "done", 128],
        ["To begin again, braver.", "process", 64],
        ["That my father smiles more.", "open", 41],
        ["To finish my first novel.", "process", 57],
        ["A home by the sea.", "open", 23],
        ["To forgive myself.", "done", 92],
      ],
      100,
    ),
    live: cards(
      [
        ["To get through this week.", "open", 12, "sky_r"],
        ["That we find our way back.", "process", 31, "ishq"],
        ["To pass my last exam.", "open", 45, "dev.m"],
        ["A fresh start in a new city.", "process", 27, "anaya"],
        ["To hear good news today.", "open", 9, "zara"],
        ["Enough courage to speak up.", "done", 66, "rohan_s"],
      ],
      1,
    ),
    disc: cards(
      [
        ["To feel at peace in my own skin.", "done", 212, "mira_stars", 96],
        ["That my mother heals fully.", "process", 148, "arjun.k", 91],
        ["To find the courage to start over.", "open", 97, "noor", 87],
        ["Quiet mornings, steady heart.", "done", 63, "luna", 82],
        ["To say yes to the unknown.", "open", 54, "kabir", 79],
        ["A year without fear.", "process", 88, "tara", 76],
      ],
      10,
    ),
  };
}
