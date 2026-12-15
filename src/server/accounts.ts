import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { User } from "@/lib/types";
import { database, one, transaction } from "./database";
import {
  ApiError,
  emailAddress,
  type Input,
  password,
  text,
} from "./validation";

interface Account extends Omit<User, "admin"> {
  admin: number;
  suspended: number;
}

function publicUser(account: Account): User {
  const { id, name, handle, admin } = account;
  return { id, name, handle, admin: Boolean(admin) };
}

export function secret() {
  return randomBytes(32).toString("base64url");
}

export function digest(value: string) {
  return createHash("sha256").update(value).digest("base64url");
}

function derive(value: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      value,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 ** 2 },
      (error, key) => {
        if (error) reject(error);
        else resolve(key);
      },
    );
  });
}

function insertAccount(
  name: string,
  email: string,
  hash: string | null,
  googleId: string | null,
  admin: boolean,
) {
  // Called in a transaction. Simultaneous sign-ups cannot claim the same handle.
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9._]/g, "")
      .slice(0, 24) || "wisher";
  let handle = base;
  while (one("SELECT 1 FROM users WHERE handle = ?", handle)) {
    handle = base + randomBytes(3).toString("hex");
  }

  const result = database()
    .prepare(
      `
    INSERT INTO users (name, email, handle, password_hash, google_id, admin, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `,
    )
    .run(name, email, handle, hash, googleId, Number(admin), Date.now());
  return { id: Number(result.lastInsertRowid), name, handle, admin };
}

export async function register(input: Input, admin = false): Promise<User> {
  const name = text(input.name, "name", 60);
  const email = emailAddress(input.email);
  const salt = secret();
  const key = await derive(password(input.password), salt);
  return transaction(() => {
    if (one("SELECT 1 FROM users WHERE email = ?", email)) {
      throw new ApiError(
        409,
        "This email is already registered. Try signing in.",
      );
    }
    return insertAccount(
      name,
      email,
      `${salt}:${key.toString("hex")}`,
      null,
      admin,
    );
  });
}

export async function login(input: Input): Promise<User> {
  const account = one<Account & { password_hash: string | null }>(
    "SELECT * FROM users WHERE email = ?",
    emailAddress(input.email),
  );
  // Do the same expensive work for accounts without a password and unknown emails.
  const [salt, expected] = account?.password_hash?.split(":") ?? [
    secret(),
    "00".repeat(64),
  ];
  const key = await derive(password(input.password), salt);
  if (
    !timingSafeEqual(key, Buffer.from(expected, "hex")) ||
    !account?.password_hash ||
    account.suspended
  ) {
    throw new ApiError(401, "Incorrect email or password.");
  }
  return publicUser(account);
}

export function googleLogin(profile: Input): User {
  if (profile.email_verified !== true)
    throw new ApiError(401, "Unverified email address.");
  const sub = text(profile.sub, "Google ID", 255);
  const email = emailAddress(profile.email);
  return transaction(() => {
    const account = one<Account>(
      "SELECT * FROM users WHERE google_id = ?",
      sub,
    );
    if (account) {
      if (account.suspended) throw new ApiError(403, "Account suspended.");
      return publicUser(account);
    }
    // Never link a password account by an email match alone.
    if (one("SELECT 1 FROM users WHERE email = ?", email)) {
      throw new ApiError(409, "Sign in using email and password.");
    }
    const name = text(profile.name || "Wisher", "name", 60);
    return insertAccount(name, email, null, sub, false);
  });
}

export const SESSION_SECONDS = 30 * 24 * 60 * 60;

export function newSession(userId: number, previous?: string) {
  const raw = secret();
  const now = Date.now();
  return transaction(() => {
    revokeSession(previous);
    database().prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
    const result = database()
      .prepare(
        `
      INSERT INTO sessions(digest, user_id, expires_at)
      SELECT ?, id, ? FROM users WHERE id = ? AND suspended = 0
    `,
      )
      .run(digest(raw), now + SESSION_SECONDS * 1000, userId);
    if (!result.changes) throw new ApiError(401, "Sign in again.");
    return raw;
  });
}

export function sessionUser(raw?: string): User | null {
  if (!raw) return null;
  const account = one<Account>(
    `
    SELECT u.id, u.name, u.handle, u.admin FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.digest = ? AND s.expires_at > ? AND u.suspended = 0
  `,
    digest(raw),
    Date.now(),
  );
  return account ? publicUser(account) : null;
}

export function revokeSession(raw?: string) {
  if (raw)
    database()
      .prepare("DELETE FROM sessions WHERE digest = ?")
      .run(digest(raw));
}

export function setAdmin(email: string, grant: boolean) {
  return transaction(() => {
    const user = one<Account>(
      "SELECT * FROM users WHERE email = ?",
      emailAddress(email),
    );
    if (!user || user.suspended)
      throw new ApiError(400, "No active account found.");
    if (!!user.admin === grant)
      throw new ApiError(400, "The account already has this role.");
    if (
      !grant &&
      !one("SELECT 1 FROM users WHERE id != ? AND admin = 1", user.id)
    ) {
      throw new ApiError(400, "Cannot remove the last administrator.");
    }
    database()
      .prepare("UPDATE users SET admin = ? WHERE id = ?")
      .run(Number(grant), user.id);
    database().prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id);
    return publicUser({ ...user, admin: Number(grant) });
  });
}
