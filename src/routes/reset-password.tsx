import { useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nueva contraseña · Creative Studio" },
      { name: "description", content: "Elige una nueva contraseña para tu cuenta de Creative Studio." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8 || password.length > 72) {
      setError("La contraseña necesita al menos 8 caracteres.");
      return;
    }
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) {
      setError("No se pudo cambiar la contraseña. Abre de nuevo el enlace del correo.");
      return;
    }
    toast.success("Contraseña cambiada");
    void navigate({ to: "/designs", replace: true });
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background px-6 py-8">
      <Link to="/" aria-label="Creative Studio, inicio" className="self-start">
        <Logo />
      </Link>
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">
        <h1 className="text-3xl font-extrabold">Elige una nueva contraseña</h1>
        <form onSubmit={(e) => void submit(e)} className="mt-8 space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="new-password">Nueva contraseña</Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" className="h-10 w-full" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />}
            Guardar contraseña
          </Button>
        </form>
      </div>
    </div>
  );
}
