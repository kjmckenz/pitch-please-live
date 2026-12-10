import { createMiddleware } from "@tanstack/react-start";

import { supabase } from "@/integrations/supabase/client";

// Sends the signed-in user's token with every server function call, so functions that use
// requireSupabaseAuth can verify the caller. Signed-out calls go through without it.
export const attachSupabaseAuth = createMiddleware({ type: "function" }).client(
  async ({ next }) => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return next(token ? { headers: { Authorization: `Bearer ${token}` } } : {});
  },
);
