import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { stageNames, type Wish } from "@/lib/types";
import { navigate, type Wishes } from "./use-wishes";

const prompts = [
  "What’s next? ✨",
  "So proud of you 🫶",
  "Manifesting this for you",
  "Keep going, you got this",
];

function Avatar({ name, size }: { name: string; size: number }) {
  let hue = 0;
  for (let i = 0; i < name.length; i++)
    hue = (hue * 31 + name.charCodeAt(i)) % 360;
  return (
    <b
      className="av"
      aria-hidden="true"
      style={{ "--h": hue, "--s": size + "px" } as CSSProperties}
    >
      {name.charAt(0).toUpperCase()}
    </b>
  );
}

function relative(time: number, now: number) {
  const seconds = (now - time) / 1000;
  if (seconds < 60) return "just now";
  if (seconds < 3600) return Math.floor(seconds / 60) + "m";
  if (seconds < 86400) return Math.floor(seconds / 3600) + "h";
  return Math.floor(seconds / 86400) + "d";
}

async function share(wish: Wish, notify: Wishes["notify"]) {
  const text = `“${wish.text}” — a wish by @${wish.handle} on 11:11`;
  try {
    if (navigator.share) {
      await navigator.share({
        title: "11:11",
        text,
        url: location.origin + "/#live",
      });
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      notify("Copied. Go spread the wish ✦");
    } else notify("Sharing is not supported here");
  } catch (err) {
    if (!(err instanceof DOMException && err.name === "AbortError"))
      notify("Could not copy here");
  }
}

type PostProps = { wish: Wish; wishes: Wishes; first: boolean; now: number };
function Post({ wish, wishes, first, now }: PostProps) {
  const [open, setOpen] = useState(first);
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const user = wishes.data?.user;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!user) return navigate("login");
    const field = input.current!;
    const text = field.value.trim();
    if (!text || sending) return;
    setSending(true);
    if (await wishes.reply(wish.id, text)) {
      field.value = "";
      field.focus();
    }
    setSending(false);
  }
  return (
    <li className="post">
      <div className="ph">
        <Avatar name={wish.name} size={48} />
        <div className="who">
          <b>{wish.name}</b>@{wish.handle} ·{" "}
          {relative(wish.liveAt ?? wish.createdAt, now)}
        </div>
        <span className={"stg " + wish.stage}>{stageNames[wish.stage]}</span>
      </div>
      <q>{wish.text}</q>
      <div className="pa">
        <button
          className={wish.liked ? "lk pop" : "lk"}
          type="button"
          aria-pressed={wish.liked}
          aria-label="Like"
          onClick={() => (user ? wishes.like(wish) : navigate("login"))}
        >
          <svg viewBox="0 0 24 24">
            <path d="M12 20.5S3.5 15.2 3.5 9.2A4.7 4.7 0 0 1 12 6.8a4.7 4.7 0 0 1 8.5 2.4c0 6-8.5 11.300-8.500 11.300z" />
          </svg>
          <span>{wish.likes}</span>
        </button>
        <button
          type="button"
          aria-expanded={open}
          aria-label="Comments"
          onClick={() => {
            setOpen(!open);
            if (!open) requestAnimationFrame(() => input.current?.focus());
          }}
        >
          <svg viewBox="0 0 24 24">
            <path d="M4 5h16v11H9.5L5 20v-4H4z" />
          </svg>
          <span>{wish.comments.length}</span>
        </button>
        <button
          type="button"
          aria-label="Share"
          onClick={() => share(wish, wishes.notify)}
        >
          <svg viewBox="0 0 24 24">
            <path d="M12 15V3.500M7.500 8L12 3.500 16.500 8M5 12.500V20h14v-7.500" />
          </svg>
        </button>
      </div>
      <div className="thread" hidden={!open}>
        {open &&
          wish.comments.map((comment) => (
            <div className="cm" key={comment.id}>
              <Avatar name={comment.handle} size={30} />
              <p>
                <b>@{comment.handle}</b> — {comment.text}
                <small>{relative(comment.createdAt, now)}</small>
              </p>
            </div>
          ))}
        <div className="chips">
          {prompts.map((text) => (
            <button
              type="button"
              key={text}
              onClick={() => {
                input.current!.value = text;
                input.current!.focus();
              }}
            >
              {text}
            </button>
          ))}
        </div>
        <form className="rp" onSubmit={submit}>
          <input
            type="text"
            placeholder="Write a reply…"
            aria-label="Write a reply"
            maxLength={240}
            autoComplete="off"
            ref={input}
            readOnly={sending}
          />
          <button type="submit" aria-label="Send reply" disabled={sending}>
            <svg viewBox="0 0 24 24">
              <path d="M4 12h15M13 6l6 6-6 6" />
            </svg>
          </button>
        </form>
      </div>
    </li>
  );
}

export function Feed({ wishes }: { wishes: Wishes }) {
  const posts = wishes.data?.feed ?? [];
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  return (
    <ul className="lst" id="feed">
      {posts.length ? (
        posts.map((wish, i) => (
          <Post
            now={now}
            key={wish.id}
            wish={wish}
            wishes={wishes}
            first={i === 0}
          />
        ))
      ) : (
        <li className="empty">
          The sky is quiet. Be the first to make a wish live ✦
        </li>
      )}
    </ul>
  );
}
