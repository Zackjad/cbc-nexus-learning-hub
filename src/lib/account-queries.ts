import { queryOptions } from "@tanstack/react-query";

import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";

/** The signed-in person's own profile. */
export const profileQuery = (userId: string) =>
  queryOptions({
    queryKey: ["profile", userId],
    queryFn: async () => {
      if (!isSupabaseConfigured() || !userId) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, email, account_type, grade, school, bio, avatar_path")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

/** Whether the person holds an administrator role. Decided by the database, not the browser. */
export const isAdminQuery = (userId: string) =>
  queryOptions({
    queryKey: ["is-admin", userId],
    queryFn: async () => {
      if (!isSupabaseConfigured() || !userId) return false;
      const { data, error } = await supabase.rpc("is_admin", { _user_id: userId });
      if (error) throw error;
      return data === true;
    },
  });
