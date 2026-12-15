import { animateRelease } from "./release";
import { mountStarfield } from "./starfield";

export function mountSky() {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const camera = document.querySelector<HTMLElement>(".cam");
  const sky = document.querySelector<HTMLCanvasElement>("#sky")?.getContext("2d");
  const heaven = document.querySelector<HTMLCanvasElement>("#heaven")?.getContext("2d");
  const wish = document.getElementById("wish");
  const spark = document.getElementById("spark");
  const field = sky && camera ? mountStarfield(sky, camera, reduced) : null;
  let stopRelease: (() => void) | undefined;

  function send(text: string, done: () => void) {
    if (document.body.classList.contains("sending")) return;
    stopRelease?.();
    if (reduced.matches || !heaven || !wish || !spark || !field) {
      done();
      return;
    }
    stopRelease = animateRelease(heaven, wish, spark, reduced, text, done, field.keepStar);
  }

  function dispose() {
    stopRelease?.();
    field?.dispose();
  }

  return { send, dispose };
}
