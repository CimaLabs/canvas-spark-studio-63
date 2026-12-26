import { resolveImage } from "./images";
import type { Design, El, TextEl } from "./types";

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo cargar una imagen del diseño."));
    img.src = url;
  });
}

function fontOf(el: TextEl): string {
  return `${el.italic ? "italic " : ""}${el.fontWeight} ${el.fontSize}px "${el.fontFamily}", sans-serif`;
}

/** Breaks text into lines the way the editor shows it: explicit line breaks plus word wrap. */
export function wrapLines(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const words = paragraph.split(" ");
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && measure(candidate) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    lines.push(line);
  }
  return lines;
}

function roundedPath(ctx: CanvasRenderingContext2D, el: El, radius: number) {
  ctx.beginPath();
  ctx.roundRect(el.x, el.y, el.w, el.h, Math.min(radius, el.w / 2, el.h / 2));
}

function drawText(ctx: CanvasRenderingContext2D, el: TextEl) {
  ctx.font = fontOf(el);
  ctx.letterSpacing = `${el.letterSpacing}px`;
  ctx.fillStyle = el.color;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  const width = (s: string) => ctx.measureText(s).width;
  const lines = wrapLines(el.text, el.w, width);
  const lineHeight = el.fontSize * el.lineHeight;
  const m = ctx.measureText("Hg");
  const ascent = m.fontBoundingBoxAscent;
  const descent = m.fontBoundingBoxDescent;
  lines.forEach((line, i) => {
    const lineWidth = width(line);
    const x =
      el.align === "center"
        ? el.x + (el.w - lineWidth) / 2
        : el.align === "right"
          ? el.x + el.w - lineWidth
          : el.x;
    const y = el.y + i * lineHeight + (lineHeight - (ascent + descent)) / 2 + ascent;
    ctx.fillText(line, x, y);
  });
  ctx.letterSpacing = "0px";
}

export async function renderDesign(design: Design, pixelRatio = 1): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(design.width * pixelRatio);
  canvas.height = Math.round(design.height * pixelRatio);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Tu navegador no permite exportar la imagen.");
  ctx.scale(pixelRatio, pixelRatio);

  const texts = design.elements.filter((el): el is TextEl => el.type === "text");
  await Promise.all(texts.map((el) => document.fonts.load(fontOf(el), el.text).catch(() => [])));

  ctx.fillStyle = design.background;
  ctx.fillRect(0, 0, design.width, design.height);

  for (const el of design.elements) {
    ctx.save();
    ctx.globalAlpha = el.opacity;
    if (el.type === "text") {
      drawText(ctx, el);
    } else if (el.type === "rect") {
      roundedPath(ctx, el, el.radius);
      ctx.fillStyle = el.fill;
      ctx.fill();
    } else if (el.type === "ellipse") {
      ctx.beginPath();
      ctx.ellipse(el.x + el.w / 2, el.y + el.h / 2, el.w / 2, el.h / 2, 0, 0, Math.PI * 2);
      ctx.fillStyle = el.fill;
      ctx.fill();
    } else {
      const img = await loadImage(await resolveImage(el));
      roundedPath(ctx, el, el.radius);
      ctx.clip();
      // Same framing as the editor: fill the box, crop the overflow from the centre.
      const k = Math.max(el.w / img.naturalWidth, el.h / img.naturalHeight);
      const sw = el.w / k;
      const sh = el.h / k;
      ctx.drawImage(
        img,
        (img.naturalWidth - sw) / 2,
        (img.naturalHeight - sh) / 2,
        sw,
        sh,
        el.x,
        el.y,
        el.w,
        el.h,
      );
    }
    ctx.restore();
  }
  return canvas;
}

export async function designToPng(design: Design): Promise<Blob> {
  const canvas = await renderDesign(design);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo crear la imagen."))), "image/png"),
  );
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
