// Square crop chooser math, in the photo's own pixels (no DOM here, so it can be tested).
export interface Square { x: number; y: number; size: number }

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
const inside = (s: Square, w: number, h: number): Square =>
  ({ x: Math.round(clamp(s.x, 0, w - s.size)), y: Math.round(clamp(s.y, 0, h - s.size)), size: Math.round(s.size) });

/** 60% of the short side, centred across, a third of the way down (faces sit high in action shots). */
export function initialSquare(w: number, h: number): Square {
  const size = Math.round(Math.min(w, h) * 0.6);
  return inside({ x: (w - size) / 2, y: (h - size) / 3, size }, w, h);
}

export const moveSquare = (s: Square, dx: number, dy: number, w: number, h: number): Square =>
  inside({ ...s, x: s.x + dx, y: s.y + dy }, w, h);

/** Resize to `frac` of the short side (10%..100%) around the current centre. */
export function zoomSquare(s: Square, frac: number, w: number, h: number): Square {
  const short = Math.min(w, h);
  const size = clamp(frac, 0.1, 1) * short;
  const cx = s.x + s.size / 2, cy = s.y + s.size / 2;
  return inside({ x: cx - size / 2, y: cy - size / 2, size }, w, h);
}
