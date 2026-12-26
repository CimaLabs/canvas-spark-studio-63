import type { El } from "./types";

export type Handle = "nw" | "ne" | "sw" | "se" | "e" | "w";

const MIN = 20;
const MIN_TEXT = 60;

/** New box for an element while one of its handles is dragged by (dx, dy). */
export function resizeEl(orig: El, handle: Handle, dx: number, dy: number, shift: boolean): El {
  if (orig.type === "text") {
    if (handle === "e") return { ...orig, w: Math.max(MIN_TEXT, orig.w + dx) };
    if (handle === "w") {
      const w = Math.max(MIN_TEXT, orig.w - dx);
      return { ...orig, w, x: orig.x + orig.w - w };
    }
    // Corner: the text grows as a whole, letters included.
    const k = Math.max(0.1, (orig.w + dx) / orig.w);
    return { ...orig, w: orig.w * k, fontSize: Math.max(6, Math.round(orig.fontSize * k)) };
  }
  const left = handle === "nw" || handle === "sw";
  const top = handle === "nw" || handle === "ne";
  let w = Math.max(MIN, orig.w + (left ? -dx : dx));
  let h = Math.max(MIN, orig.h + (top ? -dy : dy));
  // Photos keep their proportions unless Shift is held; shapes do the opposite.
  const keepRatio = orig.type === "image" ? !shift : shift;
  if (keepRatio) {
    const k = Math.max(w / orig.w, h / orig.h);
    w = orig.w * k;
    h = orig.h * k;
  }
  return {
    ...orig,
    w,
    h,
    x: left ? orig.x + orig.w - w : orig.x,
    y: top ? orig.y + orig.h - h : orig.y,
  };
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
