import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const BUCKET = "design-images";
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED = ["image/png", "image/jpeg", "image/webp", "image/gif"];

const cache = new Map<string, Promise<string>>();

/** A private upload becomes a local address the page (and the PNG export) can read. */
export function resolvePath(path: string): Promise<string> {
  let hit = cache.get(path);
  if (!hit) {
    hit = supabase.storage
      .from(BUCKET)
      .download(path)
      .then(({ data, error }) => {
        if (error || !data) throw error ?? new Error("No se pudo cargar la imagen");
        return URL.createObjectURL(data);
      });
    hit.catch(() => cache.delete(path));
    cache.set(path, hit);
  }
  return hit;
}

export function resolveImage(image: { src: string | null; path: string | null }): Promise<string> {
  if (image.src) return Promise.resolve(image.src);
  if (image.path) return resolvePath(image.path);
  return Promise.reject(new Error("Imagen sin origen"));
}

export function useImageUrl(src: string | null, path: string | null): string | null {
  const [url, setUrl] = useState<string | null>(src);
  useEffect(() => {
    if (src) {
      setUrl(src);
      return;
    }
    if (!path) {
      setUrl(null);
      return;
    }
    let alive = true;
    setUrl(null);
    resolvePath(path).then(
      (u) => alive && setUrl(u),
      () => alive && setUrl(null),
    );
    return () => {
      alive = false;
    };
  }, [src, path]);
  return url;
}

export function validateUpload(file: File): string | null {
  if (!ALLOWED.includes(file.type)) return "Sube una imagen PNG, JPG, WebP o GIF.";
  if (file.size > MAX_UPLOAD_BYTES) return "La imagen pesa más de 10 MB.";
  return null;
}

export async function uploadImage(file: File): Promise<{ path: string; ratio: number }> {
  const problem = validateUpload(file);
  if (problem) throw new Error(problem);
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Inicia sesión para subir imágenes.");
  const ext = file.type.split("/")[1] ?? "png";
  const path = `${auth.user.id}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type });
  if (error) throw new Error("No se pudo subir la imagen.");
  const local = URL.createObjectURL(file);
  cache.set(path, Promise.resolve(local));
  const ratio = await new Promise<number>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth / Math.max(1, img.naturalHeight));
    img.onerror = () => resolve(1);
    img.src = local;
  });
  return { path, ratio };
}

export async function listUploads(): Promise<string[]> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return [];
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .list(auth.user.id, { limit: 60, sortBy: { column: "created_at", order: "desc" } });
  if (error) throw error;
  const uid = auth.user.id;
  return (data ?? []).filter((f) => f.id !== null).map((f) => `${uid}/${f.name}`);
}
