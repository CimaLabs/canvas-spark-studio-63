import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CloudOff,
  Download,
  Image as ImageIcon,
  LayoutTemplate,
  Loader2,
  Minus,
  PaintBucket,
  Plus,
  Redo2,
  Scan,
  Shapes,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { LogoMark } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { designQuery, saveDesign, type SavedDesign } from "@/lib/designs";
import { designToPng, downloadBlob } from "@/lib/editor/export";
import { clamp, resizeEl, type Handle } from "@/lib/editor/geometry";
import {
  SIZES,
  makeImage,
  makeShape,
  makeText,
  newId,
  resizeDesign,
  type Design,
  type El,
} from "@/lib/editor/types";
import { useHistory } from "@/lib/editor/use-history";
import { cn } from "@/lib/utils";
import { ElementContent, elementBox } from "./DesignView";
import { Inspector, type InspectorActions, type Order } from "./Inspector";
import { SidePanel, type PanelActions, type PanelTab } from "./SidePanel";

const TABS: { id: PanelTab; label: string; icon: typeof Type }[] = [
  { id: "templates", label: "Plantillas", icon: LayoutTemplate },
  { id: "text", label: "Texto", icon: Type },
  { id: "shapes", label: "Formas", icon: Shapes },
  { id: "photos", label: "Fotos", icon: ImageIcon },
  { id: "background", label: "Fondo", icon: PaintBucket },
];

const UNTITLED = "Diseño sin título";
const MIN_SCALE = 0.05;
const MAX_SCALE = 4;

type Drag =
  | { kind: "move"; id: string; sx: number; sy: number; orig: El; height: number; started: boolean }
  | { kind: "resize"; id: string; sx: number; sy: number; orig: El; handle: Handle; started: boolean };

type SaveStatus = "saved" | "dirty" | "saving" | "error";

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

function fileName(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return `${slug || "diseno"}.png`;
}

export function Editor({ saved }: { saved: SavedDesign }) {
  const { design, apply, checkpoint, undo, redo, canUndo, canRedo } = useHistory(saved.design);
  const [name, setName] = useState(saved.name);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<PanelTab>("templates");
  const [panelOpen, setPanelOpen] = useState(true);
  const [guides, setGuides] = useState({ v: false, h: false });
  const [exporting, setExporting] = useState(false);
  const queryClient = useQueryClient();

  const selected = useMemo(
    () => design.elements.find((el) => el.id === selectedId) ?? null,
    [design, selectedId],
  );

  // ---- Saving -------------------------------------------------------------
  const [status, setStatus] = useState<SaveStatus>("saved");
  const latest = useRef({ name, design });
  const stored = useRef({ name: saved.name, design: saved.design });

  const persist = useCallback(async () => {
    const snap = latest.current;
    setStatus("saving");
    try {
      await saveDesign(saved.id, snap.name.trim() || UNTITLED, snap.design);
      stored.current = snap;
      queryClient.setQueryData(designQuery(saved.id).queryKey, (old) =>
        old ? { ...old, name: snap.name.trim() || UNTITLED, design: snap.design } : old,
      );
      void queryClient.invalidateQueries({ queryKey: ["designs"] });
      if (latest.current === snap) setStatus("saved");
    } catch {
      setStatus("error");
    }
  }, [queryClient, saved.id]);

  useEffect(() => {
    latest.current = { name, design };
    if (design === stored.current.design && name === stored.current.name) return;
    setStatus("dirty");
    const t = setTimeout(() => void persist(), 1200);
    return () => clearTimeout(t);
  }, [name, design, persist]);

  useEffect(
    () => () => {
      // Leaving the editor with changes still waiting: save them now.
      const snap = latest.current;
      if (snap.design === stored.current.design && snap.name === stored.current.name) return;
      void saveDesign(saved.id, snap.name.trim() || UNTITLED, snap.design)
        .then(() => queryClient.invalidateQueries({ queryKey: ["designs"] }))
        .catch(() => toast.error("No se pudieron guardar los últimos cambios."));
    },
    [queryClient, saved.id],
  );

  // ---- Zoom ---------------------------------------------------------------
  const stageRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(0.4);
  const [userScale, setUserScale] = useState<number | null>(null);
  const scale = userScale ?? fit;
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const anchor = useRef<{ ax: number; ay: number; px: number; py: number } | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const next = Math.min(
        (stage.clientWidth - 96) / design.width,
        (stage.clientHeight - 96) / design.height,
      );
      setFit(clamp(next, MIN_SCALE, MAX_SCALE));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [design.width, design.height]);

  const zoomTo = useCallback((next: number, clientX?: number, clientY?: number) => {
    const stage = stageRef.current;
    const board = boardRef.current;
    if (!stage || !board) return;
    const s = stage.getBoundingClientRect();
    const b = board.getBoundingClientRect();
    const px = clientX ?? s.left + s.width / 2;
    const py = clientY ?? s.top + s.height / 2;
    anchor.current = {
      ax: (px - b.left) / scaleRef.current,
      ay: (py - b.top) / scaleRef.current,
      px,
      py,
    };
    setUserScale(clamp(next, MIN_SCALE, MAX_SCALE));
  }, []);

  // Keep the point under the cursor (or the centre) still while the zoom changes.
  useLayoutEffect(() => {
    const a = anchor.current;
    const stage = stageRef.current;
    const board = boardRef.current;
    if (!a || !stage || !board) return;
    anchor.current = null;
    const b = board.getBoundingClientRect();
    stage.scrollLeft += b.left + a.ax * scale - a.px;
    stage.scrollTop += b.top + a.ay * scale - a.py;
  }, [scale]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return; // plain wheel scrolls the stage
      e.preventDefault();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
      zoomTo(scaleRef.current * Math.exp(-dy * 0.0025), e.clientX, e.clientY);
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [zoomTo]);

  // ---- Element changes ----------------------------------------------------
  const updateEl = useCallback(
    (id: string, patch: Partial<El>, opts?: { record?: boolean; key?: string }) => {
      apply(
        (d) => ({
          ...d,
          elements: d.elements.map((el) => (el.id === id ? ({ ...el, ...patch } as El) : el)),
        }),
        opts,
      );
    },
    [apply],
  );

  const addEl = useCallback(
    (el: El) => {
      apply((d) => ({ ...d, elements: [...d.elements, el] }));
      setSelectedId(el.id);
    },
    [apply],
  );

  const removeSelected = useCallback(() => {
    if (!selectedId) return;
    apply((d) => ({ ...d, elements: d.elements.filter((el) => el.id !== selectedId) }));
    setSelectedId(null);
  }, [apply, selectedId]);

  const duplicateSelected = useCallback(() => {
    if (!selected) return;
    const copy: El = { ...selected, id: newId(), x: selected.x + 30, y: selected.y + 30 };
    addEl(copy);
  }, [addEl, selected]);

  const reorder = useCallback(
    (order: Order) => {
      if (!selectedId) return;
      apply((d) => {
        const i = d.elements.findIndex((el) => el.id === selectedId);
        const el = d.elements[i];
        if (!el) return d;
        const rest = d.elements.filter((_, j) => j !== i);
        const to =
          order === "front" ? rest.length : order === "back" ? 0 : clamp(order === "up" ? i + 1 : i - 1, 0, rest.length);
        if (to === i) return d;
        return { ...d, elements: [...rest.slice(0, to), el, ...rest.slice(to)] };
      });
    },
    [apply, selectedId],
  );

  const panelActions: PanelActions = useMemo(
    () => ({
      applyTemplate: (next: Design) => {
        apply(() => next);
        setSelectedId(null);
        setUserScale(null);
        toast("Plantilla aplicada", { description: "Puedes volver atrás con Deshacer." });
      },
      addText: (preset) => {
        const w = Math.min(design.width * 0.8, 900);
        addEl(
          makeText({
            ...preset,
            w,
            x: (design.width - w) / 2,
            y: design.height / 2 - (preset.fontSize ?? 48) / 2,
            align: "center",
          }),
        );
      },
      addShape: (type, preset) => {
        const w = preset.w ?? 300;
        const h = preset.h ?? 300;
        addEl(makeShape(type, { ...preset, x: (design.width - w) / 2, y: (design.height - h) / 2 }));
      },
      addImage: ({ src, path, ratio }) => {
        let w = design.width * 0.6;
        let h = w / ratio;
        if (h > design.height * 0.7) {
          h = design.height * 0.7;
          w = h * ratio;
        }
        addEl(makeImage({ src, path, w, h, x: (design.width - w) / 2, y: (design.height - h) / 2 }));
      },
      setBackground: (color) => apply((d) => ({ ...d, background: color }), { key: "background" }),
    }),
    [addEl, apply, design.height, design.width],
  );

  const inspectorActions: InspectorActions = useMemo(
    () => ({
      update: (patch, key) => {
        if (selectedId) updateEl(selectedId, patch, key ? { key: `${selectedId}:${key}` } : undefined);
      },
      duplicate: duplicateSelected,
      remove: removeSelected,
      reorder,
      fillCanvas: () => {
        if (!selectedId) return;
        apply((d) => {
          const el = d.elements.find((e) => e.id === selectedId);
          if (!el) return d;
          const full: El = { ...el, x: 0, y: 0, w: d.width, h: d.height };
          return { ...d, elements: [full, ...d.elements.filter((e) => e.id !== selectedId)] };
        });
      },
      setBackground: panelActions.setBackground,
    }),
    [apply, duplicateSelected, panelActions.setBackground, removeSelected, reorder, selectedId, updateEl],
  );

  // ---- Dragging and resizing ---------------------------------------------
  const drag = useRef<Drag | null>(null);
  const nodes = useRef(new Map<string, HTMLDivElement>());

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const g = drag.current;
      if (!g) return;
      const k = scaleRef.current;
      const dx = (e.clientX - g.sx) / k;
      const dy = (e.clientY - g.sy) / k;
      if (!g.started) {
        if (Math.abs(e.clientX - g.sx) + Math.abs(e.clientY - g.sy) < 3) return;
        g.started = true;
        checkpoint(); // one undo step for the whole drag
      }
      if (g.kind === "resize") {
        const next = resizeEl(g.orig, g.handle, dx, dy, e.shiftKey);
        updateEl(g.id, next, { record: false });
        return;
      }
      let x = g.orig.x + dx;
      let y = g.orig.y + dy;
      const snap = 6 / k;
      const cx = latest.current.design.width / 2 - g.orig.w / 2;
      const cy = latest.current.design.height / 2 - g.height / 2;
      const v = Math.abs(x - cx) < snap;
      const h = Math.abs(y - cy) < snap;
      if (v) x = cx;
      if (h) y = cy;
      setGuides((prev) => (prev.v === v && prev.h === h ? prev : { v, h }));
      updateEl(g.id, { x, y }, { record: false });
    };
    const onUp = () => {
      if (!drag.current) return;
      drag.current = null;
      setGuides({ v: false, h: false });
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [checkpoint, updateEl]);

  const startMove = (e: React.PointerEvent, el: El) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    setSelectedId(el.id);
    const node = nodes.current.get(el.id);
    drag.current = {
      kind: "move",
      id: el.id,
      sx: e.clientX,
      sy: e.clientY,
      orig: el,
      height: node?.offsetHeight ?? el.h,
      started: false,
    };
  };

  const startResize = (e: React.PointerEvent, el: El, handle: Handle) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    drag.current = { kind: "resize", id: el.id, sx: e.clientX, sy: e.clientY, orig: el, handle, started: false };
  };

  // Text boxes size themselves, so the selection frame reads their height after each change.
  const [selectedHeight, setSelectedHeight] = useState(0);
  useLayoutEffect(() => {
    const node = selectedId ? nodes.current.get(selectedId) : undefined;
    if (!node) return;
    const measure = () => setSelectedHeight(node.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, [selectedId]);

  // ---- Keyboard -----------------------------------------------------------
  const textRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && key === "y") {
        e.preventDefault();
        redo();
      } else if (mod && key === "d") {
        e.preventDefault();
        duplicateSelected();
      } else if (key === "delete" || key === "backspace") {
        if (selectedId) {
          e.preventDefault();
          removeSelected();
        }
      } else if (key === "escape") {
        setSelectedId(null);
      } else if (selected && key.startsWith("arrow")) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = key === "arrowleft" ? -step : key === "arrowright" ? step : 0;
        const dy = key === "arrowup" ? -step : key === "arrowdown" ? step : 0;
        updateEl(selected.id, { x: selected.x + dx, y: selected.y + dy }, { key: `${selected.id}:nudge` });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [duplicateSelected, redo, removeSelected, selected, selectedId, undo, updateEl]);

  // ---- Download -----------------------------------------------------------
  async function download() {
    setExporting(true);
    try {
      const blob = await designToPng(design);
      downloadBlob(blob, fileName(name));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo descargar el diseño.");
    } finally {
      setExporting(false);
    }
  }

  const sizeId = SIZES.find((s) => s.width === design.width && s.height === design.height)?.id;
  const handles: Handle[] = selected?.type === "text" ? ["w", "e", "se"] : ["nw", "ne", "sw", "se"];

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-card px-3">
        <Link to="/designs" aria-label="Volver a mis diseños" className="rounded-lg">
          <LogoMark />
        </Link>
        <input
          aria-label="Nombre del diseño"
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          placeholder={UNTITLED}
          className="h-9 min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 font-display text-base font-semibold outline-hidden hover:border-border focus-visible:border-ring sm:max-w-64"
        />
        <span
          role="status"
          className="hidden shrink-0 items-center gap-1.5 text-xs text-muted-foreground sm:flex"
        >
          {status === "saved" && (
            <>
              <Check className="size-3.5" /> Guardado
            </>
          )}
          {(status === "saving" || status === "dirty") && (
            <>
              <Loader2 className="size-3.5 animate-spin" /> Guardando…
            </>
          )}
          {status === "error" && (
            <button type="button" className="flex items-center gap-1.5 text-destructive" onClick={() => void persist()}>
              <CloudOff className="size-3.5" /> No se guardó. Reintentar
            </button>
          )}
        </span>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Button variant="ghost" size="icon-sm" aria-label="Deshacer" title="Deshacer (Ctrl+Z)" disabled={!canUndo} onClick={undo}>
            <Undo2 />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Rehacer" title="Rehacer (Ctrl+Mayús+Z)" disabled={!canRedo} onClick={redo}>
            <Redo2 />
          </Button>
          <div className="hidden items-center gap-1 md:flex">
            <Select
              value={sizeId ?? "custom"}
              onValueChange={(id) => {
                const size = SIZES.find((s) => s.id === id);
                if (!size) return;
                apply((d) => resizeDesign(d, size.width, size.height));
                setUserScale(null);
              }}
            >
              <SelectTrigger aria-label="Tamaño del diseño" className="h-8 w-48 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {!sizeId && (
                  <SelectItem value="custom">
                    {design.width} × {design.height}
                  </SelectItem>
                )}
                {SIZES.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.label} · {s.width}×{s.height}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex items-center rounded-md border border-border">
              <Button variant="ghost" size="icon-sm" aria-label="Alejar" onClick={() => zoomTo(scale / 1.2)}>
                <Minus />
              </Button>
              <span className="w-11 text-center text-xs tabular-nums" aria-label="Nivel de zoom">
                {Math.round(scale * 100)}%
              </span>
              <Button variant="ghost" size="icon-sm" aria-label="Acercar" onClick={() => zoomTo(scale * 1.2)}>
                <Plus />
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label="Ajustar a la pantalla" title="Ajustar a la pantalla" onClick={() => setUserScale(null)}>
                <Scan />
              </Button>
            </div>
          </div>
          <Button size="sm" className="ml-1 bg-brand text-brand-foreground hover:bg-brand/90" disabled={exporting} onClick={() => void download()}>
            {exporting ? <Loader2 className="animate-spin" /> : <Download />}
            <span className="hidden sm:inline">Descargar PNG</span>
          </Button>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1">
        <nav aria-label="Herramientas" className="flex w-[68px] shrink-0 flex-col gap-1 border-r border-border bg-card p-1.5">
          {TABS.map((t) => {
            const active = panelOpen && tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  if (active) setPanelOpen(false);
                  else {
                    setTab(t.id);
                    setPanelOpen(true);
                  }
                }}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-lg px-1 py-2.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                  active && "bg-foreground text-background hover:bg-foreground hover:text-background",
                )}
              >
                <t.icon className="size-5" />
                {t.label}
              </button>
            );
          })}
        </nav>

        {panelOpen && (
          <aside
            aria-label={TABS.find((t) => t.id === tab)?.label}
            className="z-20 flex w-72 shrink-0 flex-col border-r border-border bg-card max-md:absolute max-md:inset-y-0 max-md:left-[68px] max-md:shadow-lift"
          >
            <div className="flex items-center justify-between px-4 pt-4 pb-2">
              <h2 className="text-base font-bold">{TABS.find((t) => t.id === tab)?.label}</h2>
              <Button variant="ghost" size="icon-sm" aria-label="Cerrar panel" onClick={() => setPanelOpen(false)}>
                <X />
              </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
              <SidePanel tab={tab} background={design.background} actions={panelActions} />
            </div>
          </aside>
        )}

        <main
          ref={stageRef}
          className="stage-grid min-w-0 flex-1 overflow-auto"
          onPointerDown={() => setSelectedId(null)}
        >
          <div className="flex min-h-full w-max min-w-full p-12">
            <div
              ref={boardRef}
              className="relative m-auto shrink-0 shadow-artboard"
              style={{ width: design.width * scale, height: design.height * scale }}
            >
              <div
                data-testid="artboard"
                className="absolute top-0 left-0 origin-top-left overflow-hidden"
                style={{
                  width: design.width,
                  height: design.height,
                  background: design.background,
                  transform: `scale(${scale})`,
                }}
              >
                {design.elements.map((el) => (
                  <div
                    key={el.id}
                    ref={(node) => {
                      if (node) nodes.current.set(el.id, node);
                      else nodes.current.delete(el.id);
                    }}
                    data-element={el.type}
                    className="cursor-move touch-none select-none"
                    style={elementBox(el)}
                    onPointerDown={(e) => startMove(e, el)}
                    onDoubleClick={() => {
                      if (el.type === "text") {
                        textRef.current?.focus();
                        textRef.current?.select();
                      }
                    }}
                  >
                    <ElementContent el={el} />
                  </div>
                ))}
                {guides.v && (
                  <div className="pointer-events-none absolute inset-y-0 left-1/2 bg-brand" style={{ width: 2 / scale, marginLeft: -1 / scale }} />
                )}
                {guides.h && (
                  <div className="pointer-events-none absolute inset-x-0 top-1/2 bg-brand" style={{ height: 2 / scale, marginTop: -1 / scale }} />
                )}
              </div>

              {/* Selection frame: drawn above the artboard so handles at the edge stay reachable. */}
              {selected && (
                <SelectionFrame
                  el={selected}
                  scale={scale}
                  height={selectedHeight}
                  handles={handles}
                  onHandle={(e, h) => startResize(e, selected, h)}
                />
              )}
            </div>
          </div>
        </main>

        <aside
          aria-label="Ajustes"
          className={cn(
            "z-10 w-72 shrink-0 overflow-y-auto border-l border-border bg-card",
            "max-lg:absolute max-lg:inset-x-0 max-lg:bottom-0 max-lg:left-[68px] max-lg:max-h-[45%] max-lg:w-auto max-lg:border-t max-lg:border-l-0 max-lg:shadow-lift",
            !selected && "max-lg:hidden",
          )}
        >
          <Inspector design={design} selected={selected} actions={inspectorActions} textRef={textRef} />
        </aside>
      </div>
    </div>
  );
}

const HANDLE_POS: Record<Handle, { left: string; top: string; cursor: string; label: string }> = {
  nw: { left: "0%", top: "0%", cursor: "nwse-resize", label: "Cambiar tamaño desde arriba a la izquierda" },
  ne: { left: "100%", top: "0%", cursor: "nesw-resize", label: "Cambiar tamaño desde arriba a la derecha" },
  sw: { left: "0%", top: "100%", cursor: "nesw-resize", label: "Cambiar tamaño desde abajo a la izquierda" },
  se: { left: "100%", top: "100%", cursor: "nwse-resize", label: "Cambiar tamaño desde abajo a la derecha" },
  e: { left: "100%", top: "50%", cursor: "ew-resize", label: "Cambiar ancho desde la derecha" },
  w: { left: "0%", top: "50%", cursor: "ew-resize", label: "Cambiar ancho desde la izquierda" },
};

function SelectionFrame({
  el,
  scale,
  height,
  handles,
  onHandle,
}: {
  el: El;
  scale: number;
  height: number;
  handles: Handle[];
  onHandle: (e: React.PointerEvent, handle: Handle) => void;
}) {
  return (
    <div
      data-testid="selection"
      className="pointer-events-none absolute border-2 border-selection"
      style={{
        left: el.x * scale,
        top: el.y * scale,
        width: el.w * scale,
        height: (el.type === "text" ? height : el.h) * scale,
      }}
    >
      {handles.map((h) => {
        const pos = HANDLE_POS[h];
        return (
          <div
            key={h}
            role="button"
            aria-label={pos.label}
            onPointerDown={(e) => onHandle(e, h)}
            className="pointer-events-auto absolute size-3 -translate-x-1/2 -translate-y-1/2 touch-none rounded-full border-2 border-selection bg-card"
            style={{ left: pos.left, top: pos.top, cursor: pos.cursor }}
          />
        );
      })}
    </div>
  );
}
