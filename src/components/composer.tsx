import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Spark } from "./icons";
import { mountSky } from "./sky";
import { errorMessage, navigate, type Wishes } from "./use-wishes";

function fitLayers() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const scale = Math.max(width / 1280, height / 720);
  const imageWidth = width / scale;
  const x = (width - 1280 * scale) / 2;
  const y = (height - 720 * scale) / 2;
  const ui = document.getElementById("ui")!;
  for (const layer of [ui, document.getElementById("bgL")!]) {
    layer.style.left = layer.style.top = "0";
    layer.style.transformOrigin = "0 0";
    layer.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
  }
  ui.style.setProperty("--iw", imageWidth + "px");
  ui.style.setProperty("--k", String(Math.min(1, (imageWidth - 28) / 345)));
}

export function Composer({ release }: { release: Wishes["release"] }) {
  const sky = useRef<ReturnType<typeof mountSky> | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useLayoutEffect(() => {
    fitLayers();
    window.addEventListener("resize", fitLayers);
    window.addEventListener("orientationchange", fitLayers);
    sky.current = mountSky();
    return () => {
      window.removeEventListener("resize", fitLayers);
      window.removeEventListener("orientationchange", fitLayers);
      sky.current?.dispose();
    };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!sky.current || pending || document.body.classList.contains("sending"))
      return;
    const field = input.current!;
    const text = field.value.trim();
    if (!text) return field.focus();
    setError("");
    setPending(true);
    field.blur();
    field.value = "";
    try {
      const [destination] = await Promise.all([
        release(text),
        new Promise<void>((done) => sky.current!.send(text, done)),
      ]);
      navigate(destination);
    } catch (err) {
      field.value = text;
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <main className="cam" aria-labelledby="title">
        <div className="layer" id="bgL" />
        <canvas id="sky" aria-hidden="true" />
        <form className="layer" id="ui" onSubmit={submit}>
          <Spark className="c" id="spark" />
          <h1 className="c" id="title">
            What do you wish for?
          </h1>
          <input
            className="c"
            id="wish"
            type="text"
            placeholder="Type your wish here..."
            aria-label="Type your wish"
            autoComplete="off"
            maxLength={1000}
            ref={input}
            readOnly={pending}
          />
          <button className="c" id="go" type="submit" aria-disabled={pending}>
            Release to the Stars
          </button>
          <div className={error ? "c on" : "c"} id="toast" role="status">
            {error || "Your wish is on its way ✦"}
          </div>
        </form>
      </main>
      <canvas id="heaven" aria-hidden="true" />
    </>
  );
}
