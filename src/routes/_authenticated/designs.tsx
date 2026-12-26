import { useMemo, useState } from "react";
import { Link, createFileRoute, useNavigate, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { LogOut, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Logo } from "@/components/Logo";
import { DesignView } from "@/components/editor/DesignView";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { createDesign, deleteDesign, designsQuery, type SavedDesign } from "@/lib/designs";
import { TEMPLATES } from "@/lib/editor/templates";
import { SIZES, blankDesign, cloneDesign, type Design } from "@/lib/editor/types";

export const Route = createFileRoute("/_authenticated/designs")({
  loader: ({ context }) => context.queryClient.ensureQueryData(designsQuery),
  head: () => ({
    meta: [
      { title: "Mis diseños · Creative Studio" },
      { name: "description", content: "Tus diseños guardados y plantillas para empezar uno nuevo." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DesignsPage,
  errorComponent: ErrorView,
  notFoundComponent: () => <p className="p-8 text-sm">Página no encontrada.</p>,
});

function ErrorView({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="flex min-h-dvh items-center justify-center px-4 text-center">
      <div>
        <h1 className="text-2xl font-bold">No se pudieron cargar tus diseños</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {error instanceof Error ? error.message : "Inténtalo de nuevo."}
        </p>
        <Button
          className="mt-6"
          onClick={() => {
            void router.invalidate();
            reset();
          }}
        >
          Reintentar
        </Button>
      </div>
    </div>
  );
}

const dateFormat = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", year: "numeric" });

function DesignsPage() {
  const { user } = Route.useRouteContext();
  const { data: designs } = useSuspenseQuery(designsQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const templates = useMemo(() => TEMPLATES.map((t) => ({ ...t, design: t.build() })), []);
  const [toDelete, setToDelete] = useState<SavedDesign | null>(null);

  const create = useMutation({
    mutationFn: ({ name, design }: { name: string; design: Design }) => createDesign(name, design),
    onSuccess: (id) => {
      void queryClient.invalidateQueries({ queryKey: ["designs"] });
      void navigate({ to: "/editor/$designId", params: { designId: id } });
    },
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteDesign(id),
    onSuccess: () => {
      setToDelete(null);
      void queryClient.invalidateQueries({ queryKey: ["designs"] });
    },
    onError: (e) => toast.error(e.message),
  });

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" aria-label="Creative Studio, inicio">
            <Logo />
          </Link>
          <div className="flex min-w-0 items-center gap-3">
            <span className="hidden truncate text-sm text-muted-foreground sm:block">{user.email}</span>
            <Button variant="outline" size="sm" onClick={() => void signOut()}>
              <LogOut />
              Salir
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-14 px-4 py-10 sm:px-6">
        <section aria-labelledby="new-title">
          <h1 id="new-title" className="text-3xl font-extrabold sm:text-4xl">
            Empieza un diseño
          </h1>
          <p className="mt-2 text-muted-foreground">Elige un tamaño en blanco o parte de una plantilla.</p>

          <div className="mt-6 flex gap-3 overflow-x-auto pb-2">
            {SIZES.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={create.isPending}
                onClick={() => create.mutate({ name: "Diseño sin título", design: blankDesign(s.width, s.height) })}
                className="group flex w-40 shrink-0 flex-col rounded-xl border border-border bg-card p-3 text-left transition hover:border-foreground/40 hover:shadow-lift disabled:opacity-60"
              >
                <span className="flex h-24 items-center justify-center rounded-lg bg-muted">
                  <span
                    className="flex items-center justify-center rounded-sm border border-border bg-card text-muted-foreground shadow-xs transition group-hover:text-brand"
                    style={{
                      width: (s.width / Math.max(s.width, s.height)) * 64,
                      height: (s.height / Math.max(s.width, s.height)) * 64,
                    }}
                  >
                    <Plus className="size-4" />
                  </span>
                </span>
                <span className="mt-3 text-sm font-semibold">{s.label}</span>
                <span className="text-xs text-muted-foreground">
                  {s.width} × {s.height} px
                </span>
              </button>
            ))}
          </div>

          <h2 className="mt-10 text-xl font-bold">Plantillas</h2>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {templates.map((t) => (
              <button
                key={t.id}
                type="button"
                disabled={create.isPending}
                onClick={() => create.mutate({ name: t.name, design: cloneDesign(t.design) })}
                className="group text-left disabled:opacity-60"
              >
                <span className="flex h-64 items-center justify-center rounded-xl bg-muted p-4 transition group-hover:bg-accent">
                  <DesignView
                    design={t.design}
                    width={Math.min(200, (224 * t.design.width) / t.design.height)}
                    className="rounded-md shadow-artboard"
                  />
                </span>
                <span className="mt-2 block text-sm font-semibold">{t.name}</span>
                <span className="block text-xs text-muted-foreground">{t.kind}</span>
              </button>
            ))}
          </div>
        </section>

        <section aria-labelledby="mine-title">
          <h2 id="mine-title" className="text-2xl font-extrabold">
            Tus diseños
          </h2>
          {designs.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Todavía no has guardado ningún diseño. Elige un tamaño o una plantilla para crear el primero.
            </p>
          ) : (
            <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {designs.map((d) => (
                <li key={d.id} className="group relative">
                  <Link to="/editor/$designId" params={{ designId: d.id }} className="block">
                    <span className="flex h-64 items-center justify-center rounded-xl bg-muted p-4 transition group-hover:bg-accent">
                      <DesignView
                        design={d.design}
                        width={Math.min(200, (224 * d.design.width) / d.design.height)}
                        className="rounded-md shadow-artboard"
                      />
                    </span>
                    <span className="mt-2 block truncate text-sm font-semibold">{d.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      Editado el {dateFormat.format(new Date(d.updatedAt))}
                    </span>
                  </Link>
                  <Button
                    variant="secondary"
                    size="icon-sm"
                    aria-label={`Borrar ${d.name}`}
                    className="absolute top-2 right-2 opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100 max-md:opacity-100"
                    onClick={() => setToDelete(d)}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Borrar “{toDelete?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>El diseño se borrará para siempre.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={remove.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (toDelete) remove.mutate(toDelete.id);
              }}
            >
              Borrar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
