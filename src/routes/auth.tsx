import { useEffect, useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar · Creative Studio" },
      { name: "description", content: "Entra o crea tu cuenta para guardar tus diseños en Creative Studio." },
      { property: "og:title", content: "Entrar · Creative Studio" },
      { property: "og:description", content: "Entra o crea tu cuenta para guardar tus diseños." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

const emailSchema = z.string().trim().email("Escribe un correo válido.").max(255);
const passwordSchema = z.string().min(8, "La contraseña necesita al menos 8 caracteres.").max(72);

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Already signed in, or just back from Google or a confirmation link: go to the designs.
  useEffect(() => {
    const go = () => void navigate({ to: "/designs", replace: true });
    void supabase.auth.getSession().then(({ data }) => data.session && go());
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) go();
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  async function social(provider: "google" | "lovable") {
    setError(null);
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: `${window.location.origin}/auth`,
    });
    if (result.error) {
      setError("No se pudo entrar con ese método. Inténtalo de nuevo.");
      return;
    }
    if (result.redirected) return;
    void navigate({ to: "/designs", replace: true });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const parsedEmail = emailSchema.safeParse(email);
    if (!parsedEmail.success) {
      setError(parsedEmail.error.issues[0]?.message ?? "Correo no válido.");
      return;
    }
    if (mode !== "forgot") {
      const parsedPassword = passwordSchema.safeParse(password);
      if (!parsedPassword.success) {
        setError(parsedPassword.error.issues[0]?.message ?? "Contraseña no válida.");
        return;
      }
    }
    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error: err } = await supabase.auth.resetPasswordForEmail(parsedEmail.data, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (err) throw err;
        setNotice("Si ese correo tiene cuenta, te enviamos un enlace para cambiar la contraseña.");
      } else if (mode === "signup") {
        const { data, error: err } = await supabase.auth.signUp({
          email: parsedEmail.data,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth` },
        });
        if (err) throw err;
        if (!data.session) setNotice("Revisa tu correo y confirma tu cuenta para entrar.");
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email: parsedEmail.data, password });
        if (err) throw err;
        toast.success("¡Hola de nuevo!");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(
        /invalid login/i.test(message)
          ? "Correo o contraseña incorrectos."
          : /not confirmed/i.test(message)
            ? "Confirma tu correo antes de entrar."
            : /already registered/i.test(message)
              ? "Ya existe una cuenta con ese correo."
              : "No se pudo completar. Inténtalo de nuevo.",
      );
    } finally {
      setBusy(false);
    }
  }

  const title = mode === "signin" ? "Entra en tu estudio" : mode === "signup" ? "Crea tu cuenta" : "Recupera tu contraseña";

  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link to="/" aria-label="Creative Studio, inicio" className="self-start">
          <Logo />
        </Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="text-3xl font-extrabold">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {mode === "forgot"
              ? "Escribe tu correo y te enviaremos un enlace."
              : "Tus diseños se guardan en tu cuenta para que sigas donde lo dejaste."}
          </p>

          {mode !== "forgot" && (
            <>
              <div className="mt-8 grid gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 w-full gap-2.5 border-[#747775] bg-[#ffffff] px-3 text-[#1f1f1f] hover:bg-[#f2f2f2] hover:text-[#1f1f1f]"
                  onClick={() => void social("google")}
                >
                  <GoogleLogo />
                  Continuar con Google
                </Button>
                <Button type="button" variant="outline" className="h-10 w-full gap-2.5" onClick={() => void social("lovable")}>
                  <LovableMark className="size-[18px]" />
                  Continuar con Lovable
                </Button>
              </div>
              <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />o con tu correo
                <span className="h-px flex-1 bg-border" />
              </div>
            </>
          )}

          <form onSubmit={(e) => void submit(e)} className={mode === "forgot" ? "mt-8 space-y-4" : "space-y-4"} noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email">Correo</Label>
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {mode !== "forgot" && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Contraseña</Label>
                  {mode === "signin" && (
                    <button type="button" className="text-xs text-muted-foreground underline-offset-4 hover:underline" onClick={() => { setMode("forgot"); setError(null); setNotice(null); }}>
                      ¿La olvidaste?
                    </button>
                  )}
                </div>
                <Input
                  id="password"
                  type="password"
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            {notice && (
              <p role="status" className="rounded-lg bg-muted p-3 text-sm">
                {notice}
              </p>
            )}
            <Button type="submit" className="h-10 w-full" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              {mode === "signin" ? "Entrar" : mode === "signup" ? "Crear cuenta" : "Enviar enlace"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {mode === "signin" ? "¿Aún no tienes cuenta?" : mode === "signup" ? "¿Ya tienes cuenta?" : "¿La recordaste?"}{" "}
            <button
              type="button"
              className="font-semibold text-foreground underline-offset-4 hover:underline"
              onClick={() => {
                setMode(mode === "signin" ? "signup" : "signin");
                setError(null);
                setNotice(null);
              }}
            >
              {mode === "signin" ? "Crear cuenta" : "Entrar"}
            </button>
          </p>
        </div>
      </div>

      <div aria-hidden="true" className="relative hidden overflow-hidden bg-foreground lg:block">
        <div className="absolute -top-24 -right-24 size-[28rem] rounded-full bg-brand" />
        <div className="absolute bottom-24 left-16 size-64 rounded-3xl bg-sun" />
        <div className="absolute right-24 bottom-10 size-40 rounded-full border-[18px] border-background" />
        <p className="absolute bottom-12 left-16 max-w-xs font-display text-4xl leading-none font-extrabold text-foreground">
          Hazlo tuyo.
        </p>
      </div>
    </div>
  );
}
