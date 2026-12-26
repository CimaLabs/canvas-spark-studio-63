import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { designSchema, type Design } from "@/lib/editor/types";

export type SavedDesign = { id: string; name: string; updatedAt: string; design: Design };

type Row = { id: string; name: string; updated_at: string; data: Json };

function toSaved(row: Row): SavedDesign | null {
  const parsed = designSchema.safeParse(row.data);
  if (!parsed.success) return null;
  return { id: row.id, name: row.name, updatedAt: row.updated_at, design: parsed.data };
}

const COLUMNS = "id, name, updated_at, data";

export const designsQuery = queryOptions({
  queryKey: ["designs"],
  queryFn: async (): Promise<SavedDesign[]> => {
    const { data, error } = await supabase
      .from("designs")
      .select(COLUMNS)
      .order("updated_at", { ascending: false })
      .order("id")
      .limit(60);
    if (error) throw new Error("No se pudieron cargar tus diseños.");
    return data.map(toSaved).filter((d): d is SavedDesign => d !== null);
  },
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const designQuery = (id: string) =>
  queryOptions({
    queryKey: ["design", id],
    queryFn: async (): Promise<SavedDesign> => {
      if (!UUID.test(id)) throw notFound();
      const { data, error } = await supabase.from("designs").select(COLUMNS).eq("id", id).maybeSingle();
      if (error) throw new Error("No se pudo abrir el diseño.");
      const saved = data ? toSaved(data) : null;
      if (!saved) throw notFound();
      return saved;
    },
    // The editor owns the design while it is open; a background refetch must not fight it.
    staleTime: Infinity,
    gcTime: 0,
  });

export async function createDesign(name: string, design: Design): Promise<string> {
  const { data, error } = await supabase
    .from("designs")
    .insert({ name, width: design.width, height: design.height, data: design as unknown as Json & object })
    .select("id")
    .single();
  if (error) throw new Error("No se pudo crear el diseño.");
  return data.id;
}

export async function saveDesign(id: string, name: string, design: Design): Promise<void> {
  const { error } = await supabase
    .from("designs")
    .update({ name, width: design.width, height: design.height, data: design as unknown as Json & object })
    .eq("id", id);
  if (error) throw new Error("No se pudo guardar el diseño.");
}

export async function deleteDesign(id: string): Promise<void> {
  const { error } = await supabase.from("designs").delete().eq("id", id);
  if (error) throw new Error("No se pudo borrar el diseño.");
}
