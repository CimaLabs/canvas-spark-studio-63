import { Link, createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";

import { Editor } from "@/components/editor/Editor";
import { Button } from "@/components/ui/button";
import { designQuery } from "@/lib/designs";

export const Route = createFileRoute("/_authenticated/editor/$designId")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(designQuery(params.designId)),
  head: () => ({
    meta: [
      { title: "Editor · Creative Studio" },
      { name: "description", content: "Edita tu diseño: texto, formas, imágenes y plantillas." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: EditorPage,
  notFoundComponent: () => (
    <Message title="No encontramos este diseño" text="Puede que se haya borrado o que pertenezca a otra cuenta." />
  ),
  errorComponent: ErrorView,
});

function EditorPage() {
  const { designId } = Route.useParams();
  const { data } = useSuspenseQuery(designQuery(designId));
  return <Editor key={data.id} saved={data} />;
}

function ErrorView({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <Message
      title="No se pudo abrir el diseño"
      text={error instanceof Error ? error.message : "Inténtalo de nuevo."}
      onRetry={() => {
        void router.invalidate();
        reset();
      }}
    />
  );
}

function Message({ title, text, onRetry }: { title: string; text: string; onRetry?: () => void }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4">
      <div className="max-w-sm text-center">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{text}</p>
        <div className="mt-6 flex justify-center gap-2">
          {onRetry && (
            <Button variant="outline" onClick={onRetry}>
              Reintentar
            </Button>
          )}
          <Button asChild>
            <Link to="/designs">Ir a mis diseños</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
