export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function rand(min, max) {
  return min + Math.random() * (max - min);
}

export function distSq(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

export function distance(a, b) {
  return Math.sqrt(distSq(a, b));
}

export function normalize(dx, dy) {
  const len = Math.hypot(dx, dy);
  if (len < 0.0001) return { x: 0, y: 0, len: 0 };
  return { x: dx / len, y: dy / len, len };
}

export function pointInRect(p, rect) {
  return (
    p.x >= rect.x &&
    p.x <= rect.x + rect.w &&
    p.y >= rect.y &&
    p.y <= rect.y + rect.h
  );
}

export function rectFromPoints(a, b) {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  };
}

export function formatSeconds(seconds) {
  if (!Number.isFinite(seconds)) return "--";
  return `${Math.max(0, seconds).toFixed(1)}s`;
}

export function withAlpha(hex, alpha) {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function randomSpread(index, total, radius = 36) {
  if (total <= 1) return { x: 0, y: 0 };
  const angle = (index / total) * Math.PI * 2;
  const ring = radius * (0.55 + (index % 3) * 0.25);
  return { x: Math.cos(angle) * ring, y: Math.sin(angle) * ring };
}
