import { useMemo } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, Download, ImagePlus, LayoutTemplate } from "lucide-react";

import { Logo } from "@/components/Logo";
import { DesignView } from "@/components/editor/DesignView";
import { Button } from "@/components/ui/button";
import { useSessionUser } from "@/hooks/use-session-user";
import { TEMPLATES } from "@/lib/editor/templates";

const DESCRIPTION =
  "Crea publicaciones, historias y carteles con plantillas, tus propias imágenes y texto. Guarda tus diseños y descárgalos en PNG.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Creative Studio — Diseña publicaciones, historias y carteles" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Creative Studio — Diseña publicaciones, historias y carteles" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const FEATURES = [
  {
    icon: LayoutTemplate,
    title: "Plantillas listas",
    text: "Publicaciones, historias y carteles para empezar con algo ya resuelto y cambiarlo a tu gusto.",
  },
  {
    icon: ImagePlus,
    title: "Tus imágenes",
    text: "Sube tus fotos, colócalas en el diseño y combínalas con texto, formas y colores.",
  },
  {
    icon: Download,
    title: "Descarga en PNG",
    text: "Cada diseño se guarda en tu cuenta y se descarga al tamaño exacto en un clic.",
  },
];

function Index() {
  const { signedIn, ready } = useSessionUser();
  const picks = useMemo(
    () =>
      ["trip", "sale", "plants"].flatMap((id) => {
        const t = TEMPLATES.find((x) => x.id === id);
        return t ? [{ id, design: t.build() }] : [];
      }),
    [],
  );
  const [story, post, poster] = picks;

  return (
    <div className="min-h-dvh overflow-x-clip bg-background">
      <header className="mx-auto flex h-20 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <Button asChild variant="outline" size="sm" className={ready ? "" : "invisible"}>
          {signedIn ? <Link to="/designs">Mis diseños</Link> : <Link to="/auth">Entrar</Link>}
        </Button>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-8 pb-20 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:pt-16">
          <div>
            <p className="text-sm font-semibold tracking-[0.2em] text-brand uppercase">Tu estudio de diseño</p>
            <h1 className="mt-4 text-5xl leading-[0.95] font-extrabold text-balance sm:text-6xl lg:text-7xl">
              Diseña lo que imaginas, sin complicarte.
            </h1>
            <p className="mt-6 max-w-md text-lg text-muted-foreground">
              Publicaciones para redes, historias verticales y carteles. Elige una plantilla, pon tus
              imágenes y tu texto, y descárgalo.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12 bg-brand px-6 text-base text-brand-foreground hover:bg-brand/90">
                <Link to="/designs">
                  Empezar a diseñar <ArrowRight />
                </Link>
              </Button>
            </div>
          </div>

          <div aria-hidden="true" className="relative mx-auto h-[26rem] w-full max-w-lg sm:h-[30rem]">
            <div className="absolute top-6 right-2 size-56 rounded-full bg-sun sm:size-72" />
            {post && (
              <DesignView
                design={post.design}
                width={230}
                className="absolute top-2 left-0 -rotate-6 rounded-xl shadow-artboard"
              />
            )}
            {poster && (
              <DesignView
                design={poster.design}
                width={210}
                className="absolute right-0 bottom-0 rotate-6 rounded-xl shadow-artboard"
              />
            )}
            {story && (
              <DesignView
                design={story.design}
                width={200}
                className="absolute top-12 left-1/2 -translate-x-1/2 rounded-xl shadow-artboard"
              />
            )}
          </div>
        </section>

        <section className="border-t border-border bg-card">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title}>
                <span className="flex size-11 items-center justify-center rounded-xl bg-foreground text-background">
                  <f.icon className="size-5" />
                </span>
                <h2 className="mt-4 text-xl font-bold">{f.title}</h2>
                <p className="mt-2 text-muted-foreground">{f.text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-6xl px-4 py-8 text-sm text-muted-foreground sm:px-6">
        Creative Studio
      </footer>
    </div>
  );
}
