import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { stageNames, type Wish } from "@/lib/types";
import { Dialog, reducedMotion } from "./dialog";
import { Spark } from "./icons";
import { Feed } from "./feed";
import { navigate, type Wishes } from "./use-wishes";

const filters = {
  all: "All of them",
  open: "Still cooking",
  done: "Manifested",
};
type Filter = keyof typeof filters;

function burst(button: HTMLButtonElement) {
  const card = button.closest("li");
  if (!card || reducedMotion()) return;
  const c = card.getBoundingClientRect();
  const r = button.getBoundingClientRect();
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * 6.283;
    const spark = document.createElement("i");
    spark.className = "spark2";
    spark.style.left = r.left - c.left + r.width / 2 + "px";
    spark.style.top = r.top - c.top + r.height / 2 + "px";
    card.appendChild(spark);
    spark.animate(
      [
        { transform: "none", opacity: 1 },
        {
          transform: `translate(${Math.cos(angle) * 70}px,${Math.sin(angle) * 42}px) scale(.2)`,
          opacity: 0,
        },
      ],
      { duration: 800, easing: "ease-out" },
    ).onfinish = () => spark.remove();
  }
}

interface RowProps {
  wish: Wish;
  index: number;
  wishes: Wishes;
  confirm: (wish: Wish) => void;
}
function VaultRow({ wish, index, wishes, confirm }: RowProps) {
  const item = useRef<HTMLLIElement>(null);
  const done = wish.stage === "done";
  const open = wish.stage === "open";
  const date = new Date(wish.createdAt);

  useLayoutEffect(() => {
    if (reducedMotion()) return;
    const animation = item.current!.animate(
      [
        { opacity: 0, transform: "translateY(24px)" },
        { opacity: 1, transform: "none" },
      ],
      {
        duration: 700,
        delay: Math.min(index, 6) * 90,
        easing: "cubic-bezier(.22,.8,.2,1)",
        fill: "backwards",
      },
    );
    return () => animation.cancel();
  }, [index]);

  async function publish() {
    if (wish.live) {
      if (await wishes.change(wish.id, { live: false }))
        wishes.notify("Taken down. Your wish is private again.");
    } else if (wish.hidden) {
      wishes.notify("This wish has been hidden by a moderator.");
    } else confirm(wish);
  }
  return (
    <li className={"card2" + (done ? " done" : "")} ref={item}>
      <div className="q">
        <q>{wish.text}</q>
        <time dateTime={date.toISOString()}>
          —{" "}
          {date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}{" "}
          —
        </time>
      </div>
      <div className="acts">
        <button
          type="button"
          className={"stg " + wish.stage}
          disabled={done}
          title={
            done
              ? ""
              : open
                ? "Tap when you start working on it"
                : "Tap to move back to Open"
          }
          onClick={() =>
            wishes.change(wish.id, { stage: open ? "process" : "open" })
          }
        >
          {stageNames[wish.stage]}
        </button>
        <button
          type="button"
          className={"golive" + (wish.live ? " on" : "")}
          onClick={publish}
        >
          {wish.live ? (
            <>
              <i />
              {wish.hidden ? "Hidden" : "Live"} · take down
            </>
          ) : (
            <>
              <svg viewBox="0 0 24 24">
                <path d="M12 2l1.8 5.6L19.5 9l-5.7 1.4L12 16l-1.8-5.6L4.5 9l5.7-1.4z M19 14l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z" />
              </svg>
              Make it Live
            </>
          )}
        </button>
        <button
          type="button"
          className="tick"
          aria-pressed={done}
          aria-label={
            (done ? "Undo manifested: " : "Mark manifested: ") + wish.text
          }
          title={done ? "Back to still cooking" : "It came true"}
          onClick={async (event) => {
            const button = event.currentTarget;
            if (
              (await wishes.change(wish.id, {
                stage: done ? "open" : "done",
              })) &&
              !done
            )
              burst(button);
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12.500l4.500 4.500L19 7.500" />
          </svg>
        </button>
      </div>
    </li>
  );
}

function Mine({
  wishes,
  confirm,
}: {
  wishes: Wishes;
  confirm: (wish: Wish) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const mine = wishes.data?.mine ?? [];
  const count = mine.length;
  const done = mine.filter((w) => w.stage === "done").length;
  const visible = mine.filter(
    (w) => filter === "all" || (filter === "done") === (w.stage === "done"),
  );

  function start() {
    navigate("");
    setTimeout(() => document.getElementById("wish")?.focus(), 500);
  }
  return (
    <>
      <div className="vhead">
        <div className="vtitle">
          <h2 id="vh" tabIndex={-1}>
            Your wishes are cooking in the stars ✦
          </h2>
          <div className="rule" aria-hidden="true" />
          <p id="count" role="status">
            {count} {count === 1 ? "wish" : "wishes"} sent · {done} manifested ·{" "}
            {count - done} still cooking
          </p>
        </div>
        <button className="pill" id="new" type="button" onClick={start}>
          + Manifest a new wish
        </button>
      </div>
      <div className="tabs" role="group" aria-label="Show">
        {(Object.keys(filters) as Filter[]).map((key) => (
          <button
            key={key}
            type="button"
            data-f={key}
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
          >
            {filters[key]}
          </button>
        ))}
      </div>
      <ul className="lst" id="list">
        {visible.map((wish, index) => (
          <VaultRow key={wish.id} {...{ wish, index, wishes, confirm }} />
        ))}
        {!visible.length && (
          <li className="empty">
            {filter === "done"
              ? "Nothing manifested yet. Give the universe a minute ✦"
              : "No wishes cooking. Go manifest something."}
          </li>
        )}
      </ul>
    </>
  );
}

export function Notice({ wishes }: { wishes: Wishes }) {
  const { message, notify } = wishes;
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => notify(""), 2800);
      return () => clearTimeout(timer);
    }
  }, [message, notify]);
  return (
    <div id="note" className={message ? "on" : ""} role="status">
      {message}
    </div>
  );
}

export function Vault({
  active,
  live,
  wishes,
}: {
  active: boolean;
  live: boolean;
  wishes: Wishes;
}) {
  const user = wishes.data?.user;
  const [menu, setMenu] = useState(false);
  const [pendingId, setPending] = useState<number | null>(null);
  const pending = wishes.data?.mine.find((w) => w.id === pendingId && !w.live);
  const cancel = () => setPending(null);

  async function publish() {
    if (!pending) return;
    cancel();
    if (await wishes.change(pending.id, { live: true })) {
      wishes.notify("Your wish is live ✦");
      setTimeout(() => {
        if (location.hash === "#vault") navigate("live");
      }, 650);
    }
  }
  return (
    <>
      <Dialog
        id="vault"
        aria-label="Your wishes"
        active={active}
        dismiss={() => navigate("")}
      >
        <div className="me">
          <button
            className="glass"
            id="me"
            type="button"
            aria-expanded={menu}
            onClick={() => (user ? setMenu(!menu) : navigate("login"))}
          >
            <b id="ini">{user?.name.charAt(0).toUpperCase() ?? "✦"}</b>
            <span id="uname">{user?.name ?? "Sign in"}</span>
          </button>
          <button
            className="glass"
            id="out"
            type="button"
            hidden={!menu || !user}
            onClick={() => {
              setMenu(false);
              void wishes.signOut();
            }}
          >
            Sign out
          </button>
        </div>
        <div className="seg" role="tablist" aria-label="Section">
          <button
            type="button"
            role="tab"
            id="t-mine"
            aria-selected={!live}
            aria-controls="p-mine"
            onClick={() => navigate("vault")}
          >
            My Vault
          </button>
          <button
            type="button"
            role="tab"
            id="t-live"
            aria-selected={live}
            aria-controls="p-live"
            onClick={() => navigate("live")}
          >
            Live
          </button>
        </div>
        <section
          className="pane"
          id="p-mine"
          role="tabpanel"
          aria-labelledby="t-mine"
          hidden={live}
        >
          {user && (
            <Mine
              key={user.id}
              wishes={wishes}
              confirm={(wish) => setPending(wish.id)}
            />
          )}
        </section>
        <section
          className="pane"
          id="p-live"
          role="tabpanel"
          aria-labelledby="t-live"
          hidden={!live}
        >
          <p className="feedhint">
            Real wishes, real people. Drop a reply, hype someone up ✦
          </p>
          {active && live && <Feed wishes={wishes} />}
        </section>
        {active && <Notice wishes={wishes} />}
      </Dialog>
      <Dialog
        id="lc"
        aria-labelledby="lch"
        active={!!pending && active && !live}
        dismiss={cancel}
        onClick={(event) => {
          if (event.target === event.currentTarget) cancel();
        }}
      >
        <div className="lcard">
          <Spark />
          <h3 id="lch">Share this wish with the sky?</h3>
          <p className="lq" id="lq">
            “{pending?.text}”
          </p>
          <p className="ls">
            It will appear in the public Live feed with your name. You can take
            it down anytime.
          </p>
          <div className="lbtns">
            <button className="ghost" id="lno" type="button" onClick={cancel}>
              Not now
            </button>
            <button className="pill" id="lyes" type="button" onClick={publish}>
              Make it Live
            </button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
