import { glow, random, TAU, type Point } from "./canvas";

type Dot = Point & { delay: number; size: number; color: string; bend: number };
type Dust = Point & { vx: number; vy: number; birth: number; life: number; color: string };

const colors = ["#fff3e6", "#f8e0e3", "#ddd3f6", "#a9c4f3"];
const pickColor = () => colors[Math.floor(Math.random() * colors.length)];

function clamp(value: number) {
  return Math.max(0, Math.min(1, value));
}

function ease(value: number) {
  return value < 0.5 ? 4 * value ** 3 : 1 - (-2 * value + 2) ** 3 / 2;
}

function center(element: Element) {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, width: rect.width };
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  point: Point,
  radius: number,
  rotation: number,
  alpha: number,
) {
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate(rotation);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#fffaf2";
  ctx.shadowColor = "#ffe9d2";
  ctx.shadowBlur = 18;
  ctx.beginPath();
  const inset = radius * 0.13;
  ctx.moveTo(0, -radius);
  ctx.quadraticCurveTo(inset, -inset, radius, 0);
  ctx.quadraticCurveTo(inset, inset, 0, radius);
  ctx.quadraticCurveTo(-inset, inset, -radius, 0);
  ctx.quadraticCurveTo(-inset, -inset, 0, -radius);
  ctx.fill();
  ctx.restore();
}

// Sample the glyphs once at release, before animating individual points of light.
function sampleText(text: string, inputWidth: number) {
  const canvas = document.createElement("canvas");
  const width = Math.max(40, Math.round(inputWidth - 60));
  const height = 48;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];
  ctx.font = "italic 30px Newsreader,Georgia,serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  ctx.fillText(text, width / 2, height / 2, width);

  let pixels: Uint8ClampedArray;
  try {
    pixels = ctx.getImageData(0, 0, width, height).data;
  } catch {
    // Canvas readback can be disabled by browser privacy settings.
    return [];
  }
  const dots: Dot[] = [];
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (pixels[(y * width + x) * 4 + 3] <= 120) continue;
      dots.push({
        x: x - width / 2,
        y: y - height / 2,
        delay: random(0, 0.3),
        size: random(0.7, 1.4),
        color: pickColor(),
        bend: random(-40, 40),
      });
    }
  }
  return dots.sort(() => Math.random() - 0.5).slice(0, 700);
}

// Cubic Bézier from the wish input to the moving sparkle.
function ascent(from: Point, to: Point, bend: number, u: number) {
  const v = 1 - u;
  const height = from.y - to.y;
  return {
    x:
      v ** 3 * from.x +
      3 * v * v * u * (from.x + bend) +
      3 * v * u * u * (to.x - bend * 0.8) +
      u ** 3 * to.x,
    y:
      v ** 3 * from.y +
      3 * v * v * u * (from.y - height * 0.15) +
      3 * v * u * u * (to.y + height * 0.45) +
      u ** 3 * to.y,
  };
}

export function animateRelease(
  ctx: CanvasRenderingContext2D,
  wish: Element,
  spark: Element,
  reduced: MediaQueryList,
  text: string,
  done: () => void,
  keepStar: (x: number, y: number) => void,
) {
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  let width = window.innerWidth;
  let height = window.innerHeight;
  ctx.canvas.width = width * scale;
  ctx.canvas.height = height * scale;
  let from = center(wish);
  const dots = sampleText(text, from.width);
  const trail: Point[] = [];
  const dust: Dust[] = [];
  const bend = Math.min(width * 0.3, 260);
  let start: number | undefined;
  let burst = false;
  let completed = false;

  function drawHalo(to: Point, elapsed: number, flare: number) {
    const open = clamp(elapsed / 1.2) * (1 - clamp((elapsed - 5) / 1.2));
    const radius = Math.max(width, height);
    ctx.fillStyle = `rgba(6,11,34,${0.4 * open})`;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "lighter";
    glow(ctx, to.x, to.y, radius * 0.55, "150,175,245", 0.22 * open);
    glow(ctx, to.x, to.y, 150 + flare * 130, "255,232,225", (0.28 + 0.5 * flare) * open);
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * TAU + elapsed * 0.06;
      const length = radius * (0.34 + 0.1 * Math.sin(i * 2.7 + elapsed)) * (1 + flare * 0.5);
      const spread = 0.035 + 0.02 * (i % 3);
      const ray = ctx.createRadialGradient(to.x, to.y, 20, to.x, to.y, length);
      ray.addColorStop(0, `rgba(221,211,246,${(0.2 + 0.25 * flare) * open})`);
      ray.addColorStop(1, "rgba(169,196,243,0)");
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(to.x, to.y);
      ctx.arc(to.x, to.y, length, angle - spread, angle + spread);
      ctx.fill();
    }
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(236,241,255,${(0.3 - i * 0.08) * open})`;
      ctx.beginPath();
      ctx.arc(to.x, to.y, (62 + i * 26) * (0.6 + 0.4 * ease(clamp(elapsed / 1.6))), 0, TAU);
      ctx.stroke();
    }
  }

  function gatherWords(elapsed: number) {
    for (const dot of dots) {
      const u = ease(clamp((elapsed - 0.25 - dot.delay) / 0.9));
      const curve = Math.sin(u * 3.14) * dot.bend;
      ctx.globalAlpha = clamp(elapsed * 5) * (u < 0.92 ? 1 : (1 - u) / 0.08);
      ctx.fillStyle = dot.color;
      ctx.beginPath();
      ctx.arc(
        from.x + dot.x * (1 - u) + curve,
        from.y + dot.y * (1 - u) - curve * 0.6,
        dot.size,
        0,
        TAU,
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function rise(to: Point, elapsed: number) {
    const u = ease(clamp((elapsed - 1.4) / 2.3));
    const head = ascent(from, to, bend, u);
    const born = clamp((elapsed - 0.9) / 0.5);
    trail.push(head);
    if (trail.length > 34) trail.shift();
    ctx.lineCap = "round";
    for (let i = 1; i < trail.length; i++) {
      const fraction = i / trail.length;
      const rgb = i % 2 ? "221,211,246" : "169,196,243";
      ctx.strokeStyle = `rgba(${rgb},${fraction * 0.55})`;
      ctx.lineWidth = fraction * 9;
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
    for (let i = 0; i < 3; i++) {
      dust.push({
        x: head.x + random(-6, 6),
        y: head.y + random(-6, 6),
        vx: random(-22, 22),
        vy: random(5, 55),
        birth: elapsed,
        life: random(0.6, 1.4),
        color: pickColor(),
      });
    }
    glow(ctx, head.x, head.y, 46 * born, "255,240,232", 0.8 * born);
    drawStar(ctx, head, (24 - 9 * u) * born, elapsed * 1.6, born);
  }

  function arrive(to: Point, elapsed: number, hit: number, flare: number) {
    if (!burst) {
      burst = true;
      for (let i = 0; i < 90; i++) {
        const angle = random(0, TAU);
        const speed = random(30, 210);
        dust.push({
          x: to.x,
          y: to.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          birth: elapsed,
          life: random(0.8, 1.8),
          color: pickColor(),
        });
      }
    }
    for (let i = 0; i < 3; i++) {
      const age = hit - i * 0.25;
      if (age <= 0 || age >= 1.6) continue;
      ctx.strokeStyle = `rgba(248,224,227,${(1 - age / 1.6) * 0.7})`;
      ctx.lineWidth = 2 - i * 0.4;
      ctx.beginPath();
      ctx.arc(to.x, to.y, 30 + age * 190, 0, TAU);
      ctx.stroke();
    }
    drawStar(ctx, to, 18 + 46 * flare, 0, clamp(1 - hit / 0.8));
  }

  function step(time: number) {
    start ??= time;
    const elapsed = (time - start) / 1000;
    if (reduced.matches) {
      stop();
      if (!completed) done();
      return;
    }
    if (window.innerWidth !== width || window.innerHeight !== height) {
      width = window.innerWidth;
      height = window.innerHeight;
      ctx.canvas.width = width * scale;
      ctx.canvas.height = height * scale;
      from = center(wish);
    }
    const to = center(spark);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const hit = elapsed - 3.7;
    const flare = hit > 0 ? Math.exp(-hit * 1.8) : 0;
    drawHalo(to, elapsed, flare);
    if (elapsed < 1.6) gatherWords(elapsed);
    if (elapsed > 0.9 && hit < 0) rise(to, elapsed);
    if (hit >= 0) arrive(to, elapsed, hit, flare);

    for (const particle of dust) {
      const age = elapsed - particle.birth;
      if (age > particle.life) continue;
      ctx.globalAlpha = 1 - age / particle.life;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x + particle.vx * age, particle.y + particle.vy * age, 1.5, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    // The confirmation opens while the last rays are still fading.
    if (elapsed < 6.3) frameId = requestAnimationFrame(step);
    else ctx.clearRect(0, 0, width, height);
    if (elapsed > 4.5 && !completed) {
      completed = true;
      done();
      document.body.classList.remove("sending");
      keepStar(to.x + random(-140, 140), to.y + random(-30, 30));
    }
  }

  document.body.classList.add("sending");
  let frameId = requestAnimationFrame(step);

  function stop() {
    cancelAnimationFrame(frameId);
    document.body.classList.remove("sending");
    ctx.clearRect(0, 0, width, height);
  }

  return stop;
}
