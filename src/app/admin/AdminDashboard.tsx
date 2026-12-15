"use client";

import { useEffect, useRef, useState } from "react";
import { ApiError, request } from "@/lib/api";
import {
  ADMIN_PAGE_SIZE,
  stageNames,
  type AdminData,
  type AdminRow,
  type AdminTab,
} from "@/lib/types";
import { Icon } from "./Icon";
import styles from "./admin.module.css";

const tabs = {
  wishes: "Public wishes",
  comments: "Replies",
  users: "Members",
} as const;
const metrics = {
  users: "Members",
  wishes: "Wishes sent",
  live: "Live wishes",
  comments: "Visible replies",
} as const;

type Query = { tab: AdminTab; q: string; page: number };
type Results = { query: Query; data?: AdminData; error?: string };

function describeError(error: unknown) {
  if (
    error instanceof ApiError &&
    (error.status === 401 || error.status === 403)
  ) {
    window.location.replace("/admin");
    return "Checking access…";
  }
  return error instanceof Error
    ? error.message
    : "Could not reach the server. Try again.";
}

function actionLabel(tab: AdminTab, row: AdminRow) {
  if (row.hidden) return "Restore";
  return tab === "users" ? "Suspend" : "Hide";
}

function ConfirmAction({
  tab,
  row,
  onClose,
}: {
  tab: AdminTab;
  row: AdminRow;
  onClose: (refresh: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const action = actionLabel(tab, row);
  const target =
    tab === "users"
      ? `@${row.handle}`
      : tab === "wishes"
        ? "this wish"
        : "this reply";

  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  }, []);

  async function submit() {
    setBusy(true);
    try {
      await request(
        "/api/admin",
        { tab, id: row.id, hidden: !row.hidden },
        "PATCH",
      );
      onClose(true);
    } catch (err) {
      setError(describeError(err));
      setBusy(false);
    }
  }

  return (
    <dialog
      className={styles.dialog}
      ref={dialog}
      aria-labelledby="confirm-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose(false);
      }}
    >
      <h2 id="confirm-title">
        {action} {target}?
      </h2>
      {row.text && <q>{row.text}</q>}
      {tab === "users" && (
        <p>
          {row.hidden
            ? "This member can sign in again. Their public activity will be restored."
            : "This signs the member out and hides their wishes, replies and likes until you restore access."}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <div>
        <button
          type="button"
          className={styles.button}
          disabled={busy}
          onClick={() => onClose(false)}
        >
          Cancel
        </button>
        <button type="button" className="pill" disabled={busy} onClick={submit}>
          {busy ? "Saving…" : action}
        </button>
      </div>
    </dialog>
  );
}

function Entry({
  tab,
  row,
  busy,
  onSelect,
}: {
  tab: AdminTab;
  row: AdminRow;
  busy: boolean;
  onSelect: () => void;
}) {
  const date = new Date(row.createdAt);
  const status =
    tab === "users"
      ? row.hidden
        ? "Suspended"
        : "Active"
      : row.hidden
        ? "Hidden"
        : "Visible";

  return (
    <li className={styles.row}>
      <div className={styles.copy}>
        <div className={styles.author}>
          <b>{row.name}</b> <span>@{row.handle}</span>
          <time dateTime={date.toISOString()} title={date.toLocaleString()}>
            {date.toLocaleDateString(undefined, {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </time>
          {row.stage && (
            <span className={styles.stage}>{stageNames[row.stage]}</span>
          )}
        </div>
        {row.email && <p>{row.email}</p>}
        {row.text && <q>{row.text}</q>}
      </div>
      <div className={styles.actions}>
        <span data-hidden={row.hidden}>{row.admin ? "Admin" : status}</span>
        {!row.admin && (
          <button
            className={styles.button}
            type="button"
            onClick={onSelect}
            disabled={busy}
          >
            {actionLabel(tab, row)}
          </button>
        )}
      </div>
    </li>
  );
}

export function AdminDashboard() {
  const [query, setQuery] = useState<Query>({ tab: "wishes", page: 1, q: "" });
  const [result, setResult] = useState<Results>();
  const [selected, setSelected] = useState<AdminRow>();
  const panel = useRef<HTMLElement>(null);
  const { tab, page, q } = query;
  const refreshing = result?.query !== query;
  // Keep the current list in place during refresh so moderation doesn't reset scroll.
  const waiting =
    !result ||
    result.query.tab !== tab ||
    result.query.q !== q ||
    result.query.page !== page;
  const data = waiting ? undefined : result.data;
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / ADMIN_PAGE_SIZE));

  useEffect(() => {
    function refresh() {
      setQuery((current) => ({ ...current }));
    }
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);

  useEffect(() => {
    let stale = false;
    const timer = window.setTimeout(
      async () => {
        const params = new URLSearchParams({
          tab,
          page: String(page),
          q: q.trim(),
        });
        try {
          const data = await request<AdminData>(`/api/admin?${params}`);
          if (stale) return;
          const last = Math.max(1, Math.ceil(data.total / ADMIN_PAGE_SIZE));
          if (page > last) setQuery({ ...query, page: last });
          else setResult({ query, data });
        } catch (err) {
          if (!stale) setResult({ query, error: describeError(err) });
        }
      },
      q ? 250 : 0,
    );
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [query, page, q, tab]);

  function changePage(next: number) {
    setQuery({ ...query, page: next });
    panel.current?.scrollIntoView({ block: "start" });
  }

  return (
    <div className={styles.dashboard}>
      <div className={styles.heading}>
        <h1>Community dashboard</h1>
        <button
          type="button"
          className={styles.button}
          onClick={() => setQuery({ ...query })}
          aria-label="Refresh dashboard"
          disabled={refreshing}
        >
          <Icon name="refresh" />
          <span>Refresh</span>
        </button>
      </div>
      <dl className={styles.metrics}>
        {(Object.keys(metrics) as (keyof AdminData["stats"])[]).map((key) => (
          <div key={key}>
            <dt>{metrics[key]}</dt>
            <dd>{result?.data?.stats[key].toLocaleString() ?? "—"}</dd>
          </div>
        ))}
      </dl>
      <section className={styles.panel} ref={panel} aria-label="Moderation">
        <div className={styles.tools}>
          <div className={styles.tabs} role="group" aria-label="Moderate">
            {(Object.keys(tabs) as AdminTab[]).map((id) => (
              <button
                type="button"
                key={id}
                aria-pressed={tab === id}
                onClick={() => setQuery({ tab: id, q: "", page: 1 })}
              >
                <Icon name={id === "comments" ? "replies" : id} />
                {tabs[id]}
              </button>
            ))}
          </div>
          <label className={styles.search}>
            <Icon name="search" />
            <input
              aria-label={`Search ${tabs[tab].toLowerCase()}`}
              type="search"
              placeholder={
                tab === "users"
                  ? "Name, handle or email"
                  : "Text, name or handle"
              }
              value={q}
              maxLength={120}
              onChange={(event) =>
                setQuery({ tab, page: 1, q: event.target.value })
              }
            />
          </label>
        </div>
        {waiting && (
          <p className={styles.notice} role="status">
            Loading…
          </p>
        )}
        {!waiting && result.error && (
          <p className={styles.notice} role="alert">
            {result.error}
          </p>
        )}
        {data &&
          (data.rows.length ? (
            <>
              <ul className={styles.entries} aria-label={tabs[tab]}>
                {data.rows.map((row) => (
                  <Entry
                    key={row.id}
                    tab={tab}
                    row={row}
                    busy={refreshing}
                    onSelect={() => setSelected(row)}
                  />
                ))}
              </ul>
              <div className={styles.pagination}>
                <span role="status">
                  {data.total.toLocaleString()}{" "}
                  {data.total === 1 ? "result" : "results"}
                </span>
                <button
                  type="button"
                  className={styles.button}
                  aria-label="Previous page"
                  disabled={page <= 1}
                  onClick={() => changePage(page - 1)}
                >
                  <Icon name="previous" />
                </button>
                <span>
                  {page} / {pages}
                </span>
                <button
                  type="button"
                  className={styles.button}
                  aria-label="Next page"
                  disabled={page >= pages}
                  onClick={() => changePage(page + 1)}
                >
                  <Icon name="next" />
                </button>
              </div>
            </>
          ) : (
            <p className={styles.notice} role="status">
              {q ? "No matches found." : `No ${tabs[tab].toLowerCase()} yet.`}
            </p>
          ))}
      </section>
      {selected && (
        <ConfirmAction
          row={selected}
          tab={tab}
          onClose={(refresh) => {
            setSelected(undefined);
            if (refresh) setQuery({ ...query });
          }}
        />
      )}
    </div>
  );
}
