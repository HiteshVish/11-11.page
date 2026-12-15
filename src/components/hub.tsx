import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Stage } from "@/lib/types";
import { discover } from "@/lib/discover";
import { preview, type Card } from "./preview";
import { navigate, type Wishes } from "./use-wishes";

type Tab = "mine" | "live" | "disc";
const tabs = { mine: "My Vault", live: "Live", disc: "Discover" };
const labels = { done: "Completed", process: "In Process", open: "Open" };
const colors = { done: "cd", process: "pr", open: "op" };
const next: Record<Stage, Stage> = {
  open: "process",
  process: "done",
  done: "open",
};

function Arc({ percent }: { percent: number }) {
  return (
    <>
      <span className="pc">{percent}% close</span>
      <div className="arc">
        <svg viewBox="0 0 100 56">
          <path
            d="M6 50A44 44 0 0 1 94 50"
            fill="none"
            stroke="rgba(255,255,255,.12)"
            strokeWidth="3"
          />
          <path
            d="M6 50A44 44 0 0 1 94 50"
            fill="none"
            stroke="#f0cf8a"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="138"
            strokeDashoffset={138 * (1 - percent / 100)}
          />
        </svg>
        <b>{percent}%</b>
      </div>
    </>
  );
}

function WishCard({
  card,
  tab,
  update,
}: {
  card: Card;
  tab: Tab;
  update: (card: Card, stage?: Stage) => void;
}) {
  const who = (
    <div className="who">
      <span className="av sm">{card.handle.charAt(0).toUpperCase()}</span>@
      {card.handle}
    </div>
  );
  const stageClass = "chip " + colors[card.stage];
  return (
    <div className="wc">
      {tab === "live" && who}
      {tab === "disc" && <Arc percent={card.percent ?? 0} />}
      <q>{card.text}</q>
      <div className="wr">
        {tab === "disc" && who}
        {tab === "mine" ? (
          <button
            className={stageClass}
            onClick={() => update(card, next[card.stage])}
          >
            {labels[card.stage]}
          </button>
        ) : (
          <span className={stageClass}>{labels[card.stage]}</span>
        )}
        {tab !== "disc" && <Cheer card={card} click={() => update(card)} />}
      </div>
      {tab === "disc" && (
        <div className="wr" style={{ justifyContent: "flex-end" }}>
          <Cheer card={card} click={() => update(card)} />
        </div>
      )}
    </div>
  );
}

function Cheer({ card, click }: { card: Card; click: () => void }) {
  return (
    <button
      className={"hrt" + (card.liked ? " on" : "")}
      aria-label="Cheer this wish"
      aria-pressed={card.liked}
      onClick={click}
    >
      <svg viewBox="0 0 24 24">
        <path d="M12 20.5S3.5 15 3.5 8.9A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 8.5 1.700C20.500 15 12 20.500 12 20.500z" />
      </svg>
      {card.likes}
    </button>
  );
}

export function Hub({ section, wishes }: { section: string; wishes: Wishes }) {
  const { data } = wishes;
  const user = data?.user;
  const hub = useRef<HTMLDivElement>(null);
  const carousel = useRef<HTMLDivElement>(null);
  const [samples, setSamples] = useState(preview);
  const tab: Tab =
    section === "explore" ? "disc" : section === "community" ? "live" : "mine";
  const live = user ? data.feed : samples.live;
  const mine = user
    ? data.mine.filter((w) => w.live && !w.hidden)
    : samples.mine;
  const disc = useMemo(
    () => (user ? discover(data.mine, data.feed, user.handle) : samples.disc),
    [user, data, samples.disc],
  );
  const name = user?.name ?? "Hitesh";
  const completed = (user ? data.mine : mine).filter(
    (w) => w.stage === "done",
  ).length;
  const vault = () => navigate(user ? "vault" : "login");

  useLayoutEffect(() => {
    document.body.classList.add("hub");
    return () => document.body.classList.remove("hub");
  }, []);
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.key === "Escape") navigate("");
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useLayoutEffect(() => {
    hub.current!.scrollTop = 0;
  }, [tab]);

  function update(card: Card, stage?: Stage) {
    if (user) {
      if (stage) return void wishes.change(card.id, { stage });
      const wish =
        data.feed.find((w) => w.id === card.id) ??
        data.mine.find((w) => w.id === card.id);
      if (wish) void wishes.like(wish);
    } else {
      setSamples((current) => ({
        ...current,
        [tab]: current[tab].map((w) =>
          w.id !== card.id
            ? w
            : stage
              ? { ...w, stage }
              : { ...w, liked: !w.liked, likes: w.likes + (w.liked ? -1 : 1) },
        ),
      }));
    }
  }
  function grid(items: Card[], key: Tab) {
    return items.map((card) => (
      <WishCard key={card.id} card={card} tab={key} update={update} />
    ));
  }
  function select(key: Tab) {
    if (tab === key && key !== "disc")
      navigate(key === "mine" ? "vault" : "live");
    else navigate({ mine: "profile", live: "community", disc: "explore" }[key]);
  }

  return (
    <div id="hub" ref={hub}>
      <div className="hp-wrap" style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div className="htabs" role="tablist" aria-label="Section">
          {(Object.keys(tabs) as Tab[]).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              data-p={key}
              aria-controls={"hp-" + key}
              aria-selected={tab === key}
              onClick={() => select(key)}
            >
              {tabs[key]}
              {key === "disc" && (
                <>
                  {" "}
                  <i />
                </>
              )}
            </button>
          ))}
        </div>
        <section
          className="hp"
          id="hp-mine"
          role="tabpanel"
          hidden={tab !== "mine"}
        >
          <div className="prof">
            <button
              type="button"
              className="av big"
              id="meav"
              onClick={vault}
              aria-label={
                user ? "Open My Vault" : "Sign in to track your wishes"
              }
            >
              {name.charAt(0).toUpperCase()}
            </button>
            <div>
              <h2 className="pname">{name}</h2>
              <p className="hand">@{user?.handle ?? "hitesh"}</p>
              <p className="bio">Wishing quietly, believing loudly.</p>
            </div>
            <div className="starb">
              {user ? data.streak : 11}-day completion streak
            </div>
          </div>
          <div className="stats glass">
            <div>
              <b id="sSent">{user ? data.mine.length : 18 + mine.length}</b>
              <span>Wishes sent</span>
            </div>
            <div>
              <b id="sDone">{user ? completed : 7 + completed}</b>
              <span>Wishes completed</span>
            </div>
            <div>
              <b id="sLive">{mine.length}</b>
              <span>Live wishes</span>
            </div>
          </div>
          <div className="sec">
            <h2>Live wishes</h2>
            <hr />
          </div>
          <div className="gr" id="gMine">
            {grid(mine, "mine")}
          </div>
          <p className="hn">Tap a status to change it. Tap a heart to cheer.</p>
        </section>
        <section
          className="hp"
          id="hp-live"
          role="tabpanel"
          hidden={tab !== "live"}
        >
          <h2 className="hh">
            <button type="button" onClick={() => navigate("live")}>
              Live right now
            </button>
          </h2>
          <p className="hs">Wishes people just released. Send a heart ✦</p>
          <div className="gr" id="gLive">
            {grid(live, "live")}
          </div>
        </section>
        <section
          className="hp"
          id="hp-disc"
          role="tabpanel"
          hidden={tab !== "disc"}
        >
          <h2 className="hh">Wishes close to yours</h2>
          <p className="hs">
            Sorted by how closely they echo what you wish for.
          </p>
          <div className="car">
            <div className="row" id="gDisc" ref={carousel}>
              {grid(disc, "disc")}
            </div>
            <button
              className="nx glass"
              id="nx"
              type="button"
              aria-label="Next"
              onClick={() =>
                carousel.current?.scrollBy({ left: 320, behavior: "smooth" })
              }
            >
              <svg viewBox="0 0 24 24">
                <path d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </section>
        {!user && (
          <p className="hn">
            Preview mode: sample people and wishes. Everything stays in this
            browser.
          </p>
        )}
      </div>
    </div>
  );
}
