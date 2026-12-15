import { useEffect, useSyncExternalStore, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { ApiError, request } from "@/lib/api";
import { importDrafts, keepDraft, newDraft } from "@/lib/drafts";
import type { Snapshot, Wish } from "@/lib/types";

function subscribe(change: () => void) {
  window.addEventListener("hashchange", change);
  return () => window.removeEventListener("hashchange", change);
}

export function useSection() {
  return useSyncExternalStore(
    subscribe,
    () => location.hash.slice(1),
    () => "",
  );
}

export function navigate(section: string) {
  location.hash = section;
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : "Could not connect. Please try again.";
}

const fullState = "/api/state";
const homeState = fullState + "?view=home";

async function fetchState(path: string) {
  const state = await request<Snapshot>(path);
  if (
    path === fullState &&
    state.user &&
    location.hash === "#vault" &&
    sessionStorage.getItem("1111-import")
  ) {
    await importDrafts();
    sessionStorage.removeItem("1111-import");
    return request<Snapshot>(path);
  }
  return state;
}

export function useWishes(section: string) {
  const [message, setMessage] = useState("");
  const browsing = [
    "profile",
    "explore",
    "community",
    "live",
    "vault",
    "login",
  ].includes(section);
  const { mutate: clear } = useSWRConfig();
  const { data, error, mutate } = useSWR(
    browsing ? fullState : homeState,
    fetchState,
    {
      refreshInterval: browsing ? 15000 : 0,
      errorRetryCount: 3,
    },
  );

  // Discard the previous view's data and request marker together. A fast return
  // to the vault after posting must issue a fresh read, even within two seconds.
  useEffect(() => {
    void clear(browsing ? homeState : fullState, undefined);
  }, [browsing, clear]);

  async function action(path: string, body: object, method = "POST") {
    try {
      await request(path, body, method);
      await mutate();
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        await mutate();
        navigate("login");
      } else {
        setMessage(errorMessage(err));
      }
      return false;
    }
  }

  async function release(text: string) {
    const current = data ?? (await mutate());
    if (!current) throw new Error("Could not load your account.");
    const draft = newDraft(text);
    if (!current.user) {
      keepDraft(draft);
      return "heard";
    }
    await request("/api/wishes", { drafts: [draft] });
    return "vault";
  }

  async function signIn(register: boolean, fields: FormData) {
    await request(
      register ? "/api/auth/register" : "/api/auth/login",
      Object.fromEntries(fields),
    );
    await importDrafts();
    await mutate();
    navigate("vault");
  }

  async function signOut() {
    if (await action("/api/auth/logout", {})) navigate("");
  }

  return {
    data,
    release,
    signIn,
    signOut,
    message: message || (error ? errorMessage(error) : ""),
    notify: setMessage,
    change: (id: number, values: Partial<Pick<Wish, "stage" | "live">>) =>
      action(`/api/wishes/${id}`, values, "PATCH"),
    like: (wish: Wish) =>
      action(`/api/wishes/${wish.id}/like`, { liked: !wish.liked }),
    reply: (id: number, text: string) =>
      action(`/api/wishes/${id}/comments`, { text }),
  };
}

export type Wishes = ReturnType<typeof useWishes>;
