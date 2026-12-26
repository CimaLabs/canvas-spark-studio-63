import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Circle, ImagePlus, Loader2, Square } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { listUploads, uploadImage, useImageUrl } from "@/lib/editor/images";
import { STOCK_PHOTOS, TEMPLATES } from "@/lib/editor/templates";
import { cloneDesign, type Design, type ShapeEl, type TextEl } from "@/lib/editor/types";
import { ColorField } from "./ColorField";
import { DesignView } from "./DesignView";

export type PanelTab = "templates" | "text" | "shapes" | "photos" | "background";

export type PanelActions = {
  applyTemplate: (design: Design) => void;
  addText: (preset: Partial<TextEl> & { text: string }) => void;
  addShape: (type: "rect" | "ellipse", preset: Partial<ShapeEl>) => void;
  addImage: (image: { src: string | null; path: string | null; ratio: number }) => void;
  setBackground: (color: string) => void;
};

const TEXT_PRESETS: { label: string; hint: string; preset: Partial<TextEl> & { text: string } }[] = [
  {
    label: "Añadir un título",
    hint: "font-display text-2xl font-extrabold",
    preset: { text: "Tu título aquí", fontFamily: "Bricolage Grotesque", fontSize: 110, fontWeight: 800, lineHeight: 1 },
  },
  {
    label: "Añadir un subtítulo",
    hint: "text-lg font-semibold",
    preset: { text: "Un subtítulo breve", fontFamily: "Instrument Sans", fontSize: 56, fontWeight: 600 },
  },
  {
    label: "Añadir un párrafo",
    hint: "text-sm",
    preset: { text: "Escribe aquí el texto de tu diseño.", fontFamily: "Instrument Sans", fontSize: 34, fontWeight: 400, lineHeight: 1.3 },
  },
  {
    label: "Texto manuscrito",
    hint: "text-2xl [font-family:Caveat]",
    preset: { text: "Hecho a mano", fontFamily: "Caveat", fontSize: 96, fontWeight: 700 },
  },
  {
    label: "ETIQUETA",
    hint: "text-xs font-semibold tracking-[0.3em]",
    preset: { text: "ETIQUETA", fontFamily: "Space Grotesk", fontSize: 30, fontWeight: 600, letterSpacing: 8 },
  },
];

function UploadThumb({ path, onPick }: { path: string; onPick: (ratio: number) => void }) {
  const url = useImageUrl(null, path);
  return (
    <button
      type="button"
      aria-label="Añadir tu imagen al diseño"
      disabled={!url}
      onClick={(e) => {
        const img = e.currentTarget.querySelector("img");
        onPick(img && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1);
      }}
      className="aspect-square overflow-hidden rounded-lg border border-border bg-muted transition hover:shadow-lift"
    >
      {url && <img src={url} alt="" loading="lazy" className="size-full object-cover" />}
    </button>
  );
}

export function SidePanel({
  tab,
  background,
  actions,
}: {
  tab: PanelTab;
  background: string;
  actions: PanelActions;
}) {
  const built = useMemo(() => TEMPLATES.map((t) => ({ ...t, design: t.build() })), []);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const queryClient = useQueryClient();
  const uploads = useQuery({ queryKey: ["uploads"], queryFn: listUploads, enabled: tab === "photos" });

  async function onFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const { path, ratio } = await uploadImage(file);
      actions.addImage({ src: null, path, ratio });
      void queryClient.invalidateQueries({ queryKey: ["uploads"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo subir la imagen.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  if (tab === "templates") {
    return (
      <div className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Al elegir una plantilla se reemplaza el diseño actual. Puedes deshacerlo.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {built.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => actions.applyTemplate(cloneDesign(t.design))}
              className="group text-left"
            >
              <DesignView
                design={t.design}
                width={124}
                className="rounded-lg border border-border transition group-hover:shadow-lift"
              />
              <span className="mt-1.5 block truncate text-xs font-medium">{t.name}</span>
              <span className="block text-[11px] text-muted-foreground">{t.kind}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (tab === "text") {
    return (
      <div className="space-y-2">
        {TEXT_PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => actions.addText(p.preset)}
            className="w-full rounded-lg border border-border bg-background px-3 py-3 text-left transition hover:border-foreground/40 hover:shadow-lift"
          >
            <span className={p.hint}>{p.label}</span>
          </button>
        ))}
      </div>
    );
  }

  if (tab === "shapes") {
    const shapes: { label: string; type: "rect" | "ellipse"; preset: Partial<ShapeEl>; icon: React.ReactNode }[] = [
      { label: "Cuadrado", type: "rect", preset: { w: 360, h: 360 }, icon: <Square className="size-9 fill-brand stroke-none" /> },
      { label: "Redondeado", type: "rect", preset: { w: 360, h: 360, radius: 56 }, icon: <span className="size-9 rounded-xl bg-brand" /> },
      { label: "Círculo", type: "ellipse", preset: { w: 360, h: 360 }, icon: <Circle className="size-9 fill-brand stroke-none" /> },
      { label: "Barra", type: "rect", preset: { w: 520, h: 110 }, icon: <span className="h-4 w-10 bg-brand" /> },
      { label: "Botón", type: "rect", preset: { w: 460, h: 110, radius: 55 }, icon: <span className="h-4 w-10 rounded-full bg-brand" /> },
      { label: "Línea", type: "rect", preset: { w: 520, h: 8 }, icon: <span className="h-0.5 w-10 bg-brand" /> },
    ];
    return (
      <div className="grid grid-cols-3 gap-2">
        {shapes.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={() => actions.addShape(s.type, s.preset)}
            className="flex aspect-square flex-col items-center justify-center gap-2 rounded-lg border border-border bg-background transition hover:border-foreground/40 hover:shadow-lift"
          >
            <span className="flex h-9 items-center">{s.icon}</span>
            <span className="text-[11px] text-muted-foreground">{s.label}</span>
          </button>
        ))}
      </div>
    );
  }

  if (tab === "photos") {
    return (
      <div className="space-y-4">
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="sr-only"
          aria-label="Archivo de imagen"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        <Button className="w-full" disabled={uploading} onClick={() => fileRef.current?.click()}>
          {uploading ? <Loader2 className="animate-spin" /> : <ImagePlus />}
          {uploading ? "Subiendo…" : "Subir imagen"}
        </Button>
        <section className="space-y-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Tus imágenes</h3>
          {uploads.isError ? (
            <p className="text-xs text-destructive">No se pudieron cargar tus imágenes.</p>
          ) : uploads.data && uploads.data.length > 0 ? (
            <div className="grid grid-cols-3 gap-2">
              {uploads.data.map((path) => (
                <UploadThumb
                  key={path}
                  path={path}
                  onPick={(ratio) => actions.addImage({ src: null, path, ratio })}
                />
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {uploads.isPending ? "Cargando…" : "Aquí aparecerán las imágenes que subas."}
            </p>
          )}
        </section>
        <section className="space-y-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Fotos incluidas</h3>
          <div className="grid grid-cols-3 gap-2">
            {STOCK_PHOTOS.map((p) => (
              <button
                key={p.src}
                type="button"
                aria-label={`Añadir foto: ${p.label}`}
                onClick={() => actions.addImage({ src: p.src, path: null, ratio: p.ratio })}
                className="aspect-square overflow-hidden rounded-lg border border-border transition hover:shadow-lift"
              >
                <img src={p.src} alt="" loading="lazy" className="size-full object-cover" />
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return <ColorField label="Color de fondo" value={background} onChange={actions.setBackground} />;
}
