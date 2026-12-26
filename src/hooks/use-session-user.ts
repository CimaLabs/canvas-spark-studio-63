import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Who is signed in on this device, read once the page is in the browser. */
export function useSessionUser(): { email: string | null; signedIn: boolean; ready: boolean } {
  const [state, setState] = useState({ email: null as string | null, signedIn: false, ready: false });
  useEffect(() => {
    let alive = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setState({ email: data.session?.user.email ?? null, signedIn: !!data.session, ready: true });
    });
    return () => {
      alive = false;
    };
  }, []);
  return state;
}
