import type { CSSProperties } from "react";
import { useImageUrl } from "@/lib/editor/images";
import type { Design, El, ImageEl, TextEl } from "@/lib/editor/types";
import { cn } from "@/lib/utils";

export function textStyle(el: TextEl): CSSProperties {
  return {
    fontFamily: `"${el.fontFamily}", sans-serif`,
    fontSize: el.fontSize,
    fontWeight: el.fontWeight,
    fontStyle: el.italic ? "italic" : "normal",
    color: el.color,
    textAlign: el.align,
    lineHeight: el.lineHeight,
    letterSpacing: el.letterSpacing,
    whiteSpace: "pre-wrap",
    minHeight: el.fontSize * el.lineHeight,
    opacity: el.opacity,
  };
}

function ImageContent({ el }: { el: ImageEl }) {
  const url = useImageUrl(el.src, el.path);
  const style: CSSProperties = { borderRadius: el.radius, opacity: el.opacity };
  if (!url) return <div className="size-full bg-muted" style={style} />;
  return (
    <img
      src={url}
      alt=""
      draggable={false}
      className="block size-full object-cover select-none"
      style={style}
    />
  );
}

export function ElementContent({ el }: { el: El }) {
  if (el.type === "text") return <div style={textStyle(el)}>{el.text}</div>;
  if (el.type === "image") return <ImageContent el={el} />;
  return (
    <div
      className="size-full"
      style={{
        background: el.fill,
        opacity: el.opacity,
        borderRadius: el.type === "ellipse" ? "50%" : el.radius,
      }}
    />
  );
}

export function elementBox(el: El): CSSProperties {
  return {
    position: "absolute",
    left: el.x,
    top: el.y,
    width: el.w,
    ...(el.type === "text" ? {} : { height: el.h }),
  };
}

/** A read-only picture of a design, scaled to the given width. Used for previews. */
export function DesignView({
  design,
  width,
  className,
}: {
  design: Design;
  width: number;
  className?: string;
}) {
  const k = width / design.width;
  return (
    <div
      className={cn("relative overflow-hidden", className)}
      style={{ width, height: design.height * k }}
      aria-hidden="true"
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{
          width: design.width,
          height: design.height,
          background: design.background,
          transform: `scale(${k})`,
        }}
      >
        {design.elements.map((el) => (
          <div key={el.id} style={elementBox(el)}>
            <ElementContent el={el} />
          </div>
        ))}
      </div>
    </div>
  );
}
