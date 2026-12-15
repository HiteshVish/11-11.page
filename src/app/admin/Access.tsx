"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { Spark } from "@/components/icons";
import { request } from "@/lib/api";
import { Icon } from "./Icon";
import styles from "./admin.module.css";

// Both controls need their JSON handlers before a browser can submit them.
const subscribe = () => () => {};
function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

export function SignOut({ name }: { name: string }) {
  const ready = useHydrated();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setBusy(true);
    try {
      await request("/api/auth/logout", {});
      window.location.replace("/admin");
    } catch {
      setError("Could not sign out. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className={styles.account}>
      <span>{name}</span>
      <button
        type="button"
        onClick={signOut}
        disabled={!ready || busy}
        className={styles.button}
      >
        <Icon name="logout" /> Sign out
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function Access({ signedIn }: { signedIn: boolean }) {
  const ready = useHydrated();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { email, password } = Object.fromEntries(
      new FormData(event.currentTarget),
    );
    setBusy(true);
    setError("");
    try {
      await request("/api/auth/login", { email, password });
      window.location.replace("/admin");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not sign in. Try again.",
      );
      setBusy(false);
    }
  }

  return (
    <div className={styles.access}>
      <Spark className={styles.spark} />
      <h1>{signedIn ? "Admin access required" : "Admin sign in"}</h1>
      <div className="rule" aria-hidden="true" />
      {signedIn ? (
        <p>Sign out to switch to an administrator account.</p>
      ) : (
        <form className="panel" onSubmit={signIn} method="post">
          <input
            type="email"
            name="email"
            autoComplete="username"
            aria-label="Email address"
            placeholder="Email address"
            required
          />
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            aria-label="Password"
            placeholder="Password"
            required
          />
          <button className="pill" type="submit" disabled={!ready || busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
      <Link href="/" prefetch={false}>
        Back to 11:11
      </Link>
    </div>
  );
}
