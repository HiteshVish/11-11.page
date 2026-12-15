import { glow, random, TAU, type Point } from "./canvas";

type Star = {
  orbit: number;
  angle: number;
  depth: number;
  size: number;
  phase: number;
  speed: number;
  color: string;
  wish?: boolean;
};

type Motion = Point & { vx: number; vy: number };
type Cloud = Motion & { radius: number; opacity: number; rgb: string };
type Particle = Motion & { age: number; life: number; big?: boolean };

const colors = ["#ffffff", "#dfe9ff", "#bcd2ff", "#fff0d8"];
const rotation = 0.0035;

export function mountStarfield(
  ctx: CanvasRenderingContext2D,
  camera: HTMLElement,
  reduced: MediaQueryList,
) {
  let width: number, height: number, scale: number;
  let pivotX: number, pivotY: number;
  let stars: Star[] = [];
  let clouds: Cloud[] = [];
  const meteors: Particle[] = [];
  const sparks: Particle[] = [];
  let elapsed = 0,
    last = 0,
    nextMeteor = 1.1;
  let offsetX = 0,
    offsetY = 0,
    targetX = 0,
    targetY = 0;
  let frameId = 0;

  function resize() {
    scale = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    ctx.canvas.width = Math.round(width * scale);
    ctx.canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    pivotX = width * 0.2;
    pivotY = -height * 0.12;
    const radius = Math.hypot(width - pivotX, height - pivotY) + 10;
    const count = Math.min(260, Math.round((Math.PI * radius * radius) / 16000));
    const wishes = stars.filter((star) => star.wish);
    stars = Array.from({ length: count }, () => {
      const depth = Math.random();
      return {
        orbit: radius * Math.sqrt(Math.random()),
        angle: Math.random() * TAU,
        depth,
        size: random(0.35, 1.05) * (depth > 0.92 ? 1.5 : 1),
        phase: random(0, 6.3),
        speed: random(0.7, 2.4),
        color: colors[Math.floor(Math.random() * colors.length)],
      };
    });
    stars.push(...wishes);
    clouds = Array.from({ length: 5 }, (_, i) => ({
      x: random(0, width),
      y: random(0, height),
      radius: random(0.25, 0.5) * Math.max(width, height),
      opacity: random(0.012, 0.026),
      rgb: i % 2 ? "255,205,160" : "120,165,255",
      vx: random(6, 12),
      vy: random(-8, -4),
    }));
    if (reduced.matches) drawStars();
  }

  function drawStars() {
    for (const star of stars) {
      const angle = star.angle + rotation * elapsed;
      const x = pivotX + star.orbit * Math.cos(angle) + offsetX * (0.25 + star.depth) * 14;
      const y = pivotY + star.orbit * Math.sin(angle) + offsetY * (0.25 + star.depth) * 14;
      if (x < -6 || x > width + 6 || y < -6 || y > height + 6) continue;
      const alpha = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(elapsed * star.speed + star.phase));
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = star.color;
      ctx.beginPath();
      ctx.arc(x, y, star.size, 0, TAU);
      ctx.fill();
      if (star.size > 1.15) {
        ctx.globalAlpha = 1;
        glow(ctx, x, y, star.size * 6, "255,255,255", 0.4 * alpha);
      }
      if (star.wish) {
        ctx.globalAlpha = alpha * 0.8;
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x - star.size * 5, y);
        ctx.lineTo(x + star.size * 5, y);
        ctx.moveTo(x, y - star.size * 5);
        ctx.lineTo(x, y + star.size * 5);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawClouds(dt: number) {
    ctx.globalCompositeOperation = "lighter";
    for (const cloud of clouds) {
      cloud.x += cloud.vx * dt;
      cloud.y += cloud.vy * dt;
      if (cloud.x - cloud.radius > width) cloud.x = -cloud.radius;
      if (cloud.y + cloud.radius < 0) cloud.y = height + cloud.radius;
      glow(ctx, cloud.x, cloud.y, cloud.radius, cloud.rgb, cloud.opacity);
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function spawnMeteor() {
    const angle = random(0.42, 0.75);
    const speed = random(0.8, 1.3) * Math.max(width, height);
    meteors.push({
      x: random(width * 0.3, width * 1.05),
      y: random(-20, height * 0.45),
      vx: -Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      age: 0,
      life: random(0.7, 1.15),
      big: Math.random() < 0.25,
    });
  }

  function drawMeteors(dt: number) {
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.age += dt;
      if (m.age > m.life) {
        meteors.splice(i, 1);
        continue;
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const alpha = Math.sin((Math.PI * m.age) / m.life);
      const length = m.big ? 0.22 : 0.15;
      const x = m.x - m.vx * length;
      const y = m.y - m.vy * length;
      const trail = ctx.createLinearGradient(x, y, m.x, m.y);
      trail.addColorStop(0, "rgba(190,215,255,0)");
      trail.addColorStop(1, `rgba(255,255,255,${alpha})`);
      ctx.strokeStyle = trail;
      ctx.lineWidth = m.big ? 2.2 : 1.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();
      glow(ctx, m.x, m.y, m.big ? 9 : 6, "255,255,255", alpha, "150,190,255");
      if (Math.random() < 0.5) {
        sparks.push({
          x: m.x,
          y: m.y,
          vx: random(-30, 30),
          vy: random(-30, 30),
          age: 0,
          life: 0.5,
        });
      }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const spark = sparks[i];
      spark.age += dt;
      if (spark.age > spark.life) {
        sparks.splice(i, 1);
        continue;
      }
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      const alpha = 1 - spark.age / spark.life;
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = "#e8f1ff";
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, 1.1 * alpha + 0.3, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Convert the release point back to an orbit so the star joins the sky's drift.
  function keepStar(x: number, y: number) {
    const dx = x - pivotX - offsetX * 0.75 * 14;
    const dy = y - pivotY - offsetY * 0.75 * 14;
    stars.push({
      orbit: Math.hypot(dx, dy),
      angle: Math.atan2(dy, dx) - rotation * elapsed,
      depth: 0.5,
      size: 2.2,
      phase: 0,
      speed: 1.1,
      color: "#fff",
      wish: true,
    });
    const firstWish = stars.findIndex((star) => star.wish);
    if (stars.length - firstWish > 10) stars.splice(firstWish, 1);
  }

  function frame(time: number) {
    const dt = Math.min(0.05, (time - (last || time)) / 1000);
    last = time;
    elapsed += dt;
    offsetX += (targetX - offsetX) * 0.05;
    offsetY += (targetY - offsetY) * 0.05;
    ctx.clearRect(0, 0, width, height);
    drawClouds(dt);
    drawStars();
    nextMeteor -= dt;
    if (nextMeteor <= 0) {
      spawnMeteor();
      nextMeteor = random(2.4, 5.8);
    }
    drawMeteors(dt);
    frameId = requestAnimationFrame(frame);
  }

  function parallax(x: number, y: number) {
    targetX = Math.max(-1, Math.min(1, x));
    targetY = Math.max(-1, Math.min(1, y));
    camera.style.setProperty("--px", `${-targetX * 8}px`);
    camera.style.setProperty("--py", `${-targetY * 6}px`);
  }

  function onPointer(event: PointerEvent) {
    if (event.pointerType === "mouse") {
      parallax((event.clientX / width - 0.5) * 2, (event.clientY / height - 0.5) * 2);
    }
  }

  function onTilt({ gamma, beta }: DeviceOrientationEvent) {
    if (gamma !== null && beta !== null) parallax(gamma / 25, (beta - 45) / 25);
  }

  function syncMotion() {
    cancelAnimationFrame(frameId);
    last = 0;
    resize();
    if (!reduced.matches) frameId = requestAnimationFrame(frame);
  }

  syncMotion();
  window.addEventListener("pointermove", onPointer);
  window.addEventListener("deviceorientation", onTilt);
  window.addEventListener("resize", resize);
  reduced.addEventListener("change", syncMotion);

  function dispose() {
    cancelAnimationFrame(frameId);
    window.removeEventListener("pointermove", onPointer);
    window.removeEventListener("deviceorientation", onTilt);
    window.removeEventListener("resize", resize);
    reduced.removeEventListener("change", syncMotion);
    camera.style.removeProperty("--px");
    camera.style.removeProperty("--py");
    ctx.clearRect(0, 0, width, height);
  }

  return { keepStar, dispose };
}
