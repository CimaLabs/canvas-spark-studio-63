import { z } from "zod";

const base = {
  id: z.string(),
  x: z.number(),
  y: z.number(),
  w: z.number(),
  h: z.number(),
  opacity: z.number(),
};

const textSchema = z.object({
  ...base,
  type: z.literal("text"),
  text: z.string(),
  fontFamily: z.string(),
  fontSize: z.number(),
  fontWeight: z.number(),
  color: z.string(),
  align: z.enum(["left", "center", "right"]),
  lineHeight: z.number(),
  letterSpacing: z.number(),
  italic: z.boolean(),
});

const shapeSchema = z.object({
  ...base,
  type: z.enum(["rect", "ellipse"]),
  fill: z.string(),
  radius: z.number(),
});

const imageSchema = z.object({
  ...base,
  type: z.literal("image"),
  /** Public address of a built-in photo. */
  src: z.string().nullable(),
  /** Storage path of a photo the person uploaded. */
  path: z.string().nullable(),
  radius: z.number(),
});

export const elementSchema = z.discriminatedUnion("type", [textSchema, shapeSchema, imageSchema]);

export const designSchema = z.object({
  width: z.number(),
  height: z.number(),
  background: z.string(),
  elements: z.array(elementSchema),
});

export type TextEl = z.infer<typeof textSchema>;
export type ShapeEl = z.infer<typeof shapeSchema>;
export type ImageEl = z.infer<typeof imageSchema>;
export type El = z.infer<typeof elementSchema>;
export type Design = z.infer<typeof designSchema>;

export const FONTS = [
  "Bricolage Grotesque",
  "Instrument Sans",
  "Playfair Display",
  "DM Serif Display",
  "Anton",
  "Space Grotesk",
  "Montserrat",
  "Caveat",
] as const;

export const SIZES = [
  { id: "post", label: "Publicación cuadrada", width: 1080, height: 1080 },
  { id: "story", label: "Historia vertical", width: 1080, height: 1920 },
  { id: "poster", label: "Cartel", width: 1080, height: 1350 },
  { id: "flyer", label: "Flyer A4", width: 1240, height: 1754 },
  { id: "wide", label: "Horizontal", width: 1920, height: 1080 },
] as const;

export const SWATCHES = [
  "#ffffff",
  "#f6f1e7",
  "#1b1a22",
  "#e8452c",
  "#f2b632",
  "#2f6f4f",
  "#2b4bd6",
  "#c9b8f0",
  "#f4c6c0",
  "#0f3b46",
];

export function newId(): string {
  return crypto.randomUUID();
}

export function makeText(partial: Partial<TextEl> & { text: string }): TextEl {
  return {
    id: newId(),
    type: "text",
    x: 100,
    y: 100,
    w: 600,
    h: 0,
    opacity: 1,
    fontFamily: "Instrument Sans",
    fontSize: 48,
    fontWeight: 500,
    color: "#1b1a22",
    align: "left",
    lineHeight: 1.15,
    letterSpacing: 0,
    italic: false,
    ...partial,
  };
}

export function makeShape(type: "rect" | "ellipse", partial: Partial<ShapeEl>): ShapeEl {
  return {
    id: newId(),
    type,
    x: 100,
    y: 100,
    w: 300,
    h: 300,
    opacity: 1,
    fill: "#e8452c",
    radius: 0,
    ...partial,
  };
}

export function makeImage(partial: Partial<ImageEl>): ImageEl {
  return {
    id: newId(),
    type: "image",
    x: 0,
    y: 0,
    w: 400,
    h: 400,
    opacity: 1,
    src: null,
    path: null,
    radius: 0,
    ...partial,
  };
}

export function blankDesign(width: number, height: number): Design {
  return { width, height, background: "#ffffff", elements: [] };
}

/** Scales every element when the canvas changes size, keeping the layout centred. */
export function resizeDesign(design: Design, width: number, height: number): Design {
  const k = Math.min(width / design.width, height / design.height);
  const ox = (width - design.width * k) / 2;
  const oy = (height - design.height * k) / 2;
  return {
    ...design,
    width,
    height,
    elements: design.elements.map((el) => {
      const scaled = { ...el, x: el.x * k + ox, y: el.y * k + oy, w: el.w * k, h: el.h * k };
      return scaled.type === "text" ? { ...scaled, fontSize: scaled.fontSize * k } : scaled;
    }),
  };
}

/** Copies of the elements with fresh ids, so a template can be used many times. */
export function cloneDesign(design: Design): Design {
  return { ...design, elements: design.elements.map((el) => ({ ...el, id: newId() })) };
}
