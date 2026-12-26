CREATE TABLE public.designs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL DEFAULT 'Diseño sin título',
  width integer NOT NULL,
  height integer NOT NULL,
  data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX designs_user_updated_idx ON public.designs (user_id, updated_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.designs TO authenticated;
GRANT ALL ON public.designs TO service_role;

ALTER TABLE public.designs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners read their designs" ON public.designs
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Owners create their designs" ON public.designs
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners update their designs" ON public.designs
  FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners delete their designs" ON public.designs
  FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER designs_set_updated_at
  BEFORE UPDATE ON public.designs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Owners read their design images" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'design-images' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Owners upload their design images" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'design-images' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Owners delete their design images" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'design-images' AND (storage.foldername(name))[1] = (select auth.uid())::text);