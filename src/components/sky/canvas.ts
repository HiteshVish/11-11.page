export type Point = { x: number; y: number };

// Keep the same arc lengths and particle distribution as the original artwork.
export const TAU = 6.283;

export function random(min: number, max: number) {
  return min + Math.random() * (max - min);
}

export function glow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rgb: string,
  alpha: number,
  edge = rgb,
) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, `rgba(${rgb},${alpha})`);
  gradient.addColorStop(1, `rgba(${edge},0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
