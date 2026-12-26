import type { RefObject } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Copy,
  Italic,
  Maximize,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { FONTS, type Design, type El } from "@/lib/editor/types";
import { cn } from "@/lib/utils";
import { ColorField } from "./ColorField";

export type Order = "front" | "up" | "down" | "back";

export type InspectorActions = {
  update: (patch: Partial<El>, key?: string) => void;
  duplicate: () => void;
  remove: () => void;
  reorder: (order: Order) => void;
  fillCanvas: () => void;
  setBackground: (color: string) => void;
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

function Range({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (n: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-xs">
        <span className="font-medium text-muted-foreground">{label}</span>
        <span className="tabular-nums">{display}</span>
      </div>
      <Slider
        aria-label={label}
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(v) => onChange(v[0] ?? value)}
      />
    </div>
  );
}

const WEIGHTS = [
  { value: 400, label: "Normal" },
  { value: 500, label: "Medio" },
  { value: 600, label: "Seminegrita" },
  { value: 700, label: "Negrita" },
  { value: 800, label: "Extra negrita" },
];

export function Inspector({
  design,
  selected,
  actions,
  textRef,
}: {
  design: Design;
  selected: El | null;
  actions: InspectorActions;
  textRef: RefObject<HTMLTextAreaElement | null>;
}) {
  if (!selected) {
    return (
      <div className="space-y-5 p-4">
        <div>
          <h2 className="text-sm font-semibold">Lienzo</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {design.width} × {design.height} px
          </p>
        </div>
        <ColorField label="Color de fondo" value={design.background} onChange={actions.setBackground} />
        <p className="rounded-lg bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
          Haz clic en un elemento del diseño para cambiar su color, tamaño o texto. Arrástralo para
          moverlo.
        </p>
      </div>
    );
  }

  const title =
    selected.type === "text" ? "Texto" : selected.type === "image" ? "Imagen" : "Forma";

  return (
    <div className="space-y-5 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon-sm" aria-label="Duplicar" title="Duplicar" onClick={actions.duplicate}>
            <Copy />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Eliminar" title="Eliminar" onClick={actions.remove}>
            <Trash2 />
          </Button>
        </div>
      </div>

      {selected.type === "text" && (
        <>
          <Field label="Contenido">
            <Textarea
              ref={textRef}
              aria-label="Contenido del texto"
              rows={3}
              value={selected.text}
              onChange={(e) => actions.update({ text: e.target.value }, "text")}
            />
          </Field>
          <Field label="Tipografía">
            <Select value={selected.fontFamily} onValueChange={(v) => actions.update({ fontFamily: v })}>
              <SelectTrigger aria-label="Tipografía">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FONTS.map((f) => (
                  <SelectItem key={f} value={f}>
                    <span style={{ fontFamily: `"${f}"` }}>{f}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="grid grid-cols-[5rem_minmax(0,1fr)] gap-2">
            <Field label="Tamaño">
              <Input
                type="number"
                aria-label="Tamaño del texto"
                min={6}
                max={800}
                value={Math.round(selected.fontSize)}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n) && n >= 6 && n <= 800) actions.update({ fontSize: n }, "fontSize");
                }}
              />
            </Field>
            <Field label="Grosor">
              <Select
                value={String(selected.fontWeight)}
                onValueChange={(v) => actions.update({ fontWeight: Number(v) })}
              >
                <SelectTrigger aria-label="Grosor">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WEIGHTS.map((w) => (
                    <SelectItem key={w.value} value={String(w.value)}>
                      {w.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <div className="flex gap-1">
            {(
              [
                ["left", "Alinear a la izquierda", AlignLeft],
                ["center", "Centrar", AlignCenter],
                ["right", "Alinear a la derecha", AlignRight],
              ] as const
            ).map(([align, label, Icon]) => (
              <Button
                key={align}
                variant="outline"
                size="icon-sm"
                aria-label={label}
                title={label}
                aria-pressed={selected.align === align}
                className={cn(selected.align === align && "bg-accent")}
                onClick={() => actions.update({ align })}
              >
                <Icon />
              </Button>
            ))}
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Cursiva"
              title="Cursiva"
              aria-pressed={selected.italic}
              className={cn("ml-auto", selected.italic && "bg-accent")}
              onClick={() => actions.update({ italic: !selected.italic })}
            >
              <Italic />
            </Button>
          </div>
          <ColorField label="Color" value={selected.color} onChange={(color) => actions.update({ color }, "color")} />
          <Range
            label="Interlineado"
            value={selected.lineHeight}
            min={0.8}
            max={2}
            step={0.02}
            display={selected.lineHeight.toFixed(2)}
            onChange={(lineHeight) => actions.update({ lineHeight }, "lineHeight")}
          />
          <Range
            label="Espacio entre letras"
            value={selected.letterSpacing}
            min={-5}
            max={40}
            step={1}
            display={`${selected.letterSpacing}`}
            onChange={(letterSpacing) => actions.update({ letterSpacing }, "letterSpacing")}
          />
        </>
      )}

      {(selected.type === "rect" || selected.type === "ellipse") && (
        <ColorField label="Color" value={selected.fill} onChange={(fill) => actions.update({ fill }, "fill")} />
      )}

      {(selected.type === "rect" || selected.type === "image") && (
        <Range
          label="Esquinas redondeadas"
          value={selected.radius}
          min={0}
          max={Math.max(1, Math.round(Math.min(selected.w, selected.h) / 2))}
          step={1}
          display={`${Math.round(selected.radius)}`}
          onChange={(radius) => actions.update({ radius }, "radius")}
        />
      )}

      {selected.type === "image" && (
        <Button variant="outline" size="sm" className="w-full" onClick={actions.fillCanvas}>
          <Maximize />
          Usar como fondo
        </Button>
      )}

      <Range
        label="Opacidad"
        value={Math.round(selected.opacity * 100)}
        min={5}
        max={100}
        step={1}
        display={`${Math.round(selected.opacity * 100)}%`}
        onChange={(n) => actions.update({ opacity: n / 100 }, "opacity")}
      />

      <Field label="Orden">
        <div className="grid grid-cols-4 gap-1">
          {(
            [
              ["front", "Traer al frente", ArrowUpToLine],
              ["up", "Subir", ArrowUp],
              ["down", "Bajar", ArrowDown],
              ["back", "Enviar al fondo", ArrowDownToLine],
            ] as const
          ).map(([order, label, Icon]) => (
            <Button
              key={order}
              variant="outline"
              size="icon-sm"
              className="w-full"
              aria-label={label}
              title={label}
              onClick={() => actions.reorder(order)}
            >
              <Icon />
            </Button>
          ))}
        </div>
      </Field>
    </div>
  );
}
