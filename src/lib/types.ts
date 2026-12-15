export type Stage = "open" | "process" | "done";

export interface User {
  id: number;
  name: string;
  handle: string;
  admin: boolean;
}

export interface Reply {
  id: number;
  handle: string;
  text: string;
  createdAt: number;
}

export interface Wish {
  id: number;
  name: string;
  handle: string;
  text: string;
  createdAt: number;
  stage: Stage;
  live: boolean;
  liveAt: number | null;
  likes: number;
  liked: boolean;
  comments: Reply[];
  hidden: boolean;
}

export interface Snapshot {
  user: User | null;
  mine: Wish[];
  feed: Wish[];
  streak: number;
}

export interface Draft {
  key: string;
  text: string;
  createdAt: number;
}

export const ADMIN_PAGE_SIZE = 12;

export type AdminTab = "users" | "wishes" | "comments";

export interface AdminRow {
  id: number;
  name: string;
  handle: string;
  createdAt: number;
  hidden: boolean; // suspended for users
  email?: string; // users only
  admin?: boolean; // users only
  text?: string; // wishes and comments
  stage?: Stage; // wishes only
}

export interface AdminData {
  stats: { users: number; wishes: number; live: number; comments: number };
  rows: AdminRow[];
  total: number;
}
export const stageNames = {
  open: "Open",
  process: "In process",
  done: "Manifested ✦",
};
