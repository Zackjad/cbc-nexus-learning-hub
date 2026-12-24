import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

/** The signed-in person's own profile. */
export const profileQuery = (userId: string) =>
  queryOptions({
    queryKey: ["profile", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, email, account_type, grade, school")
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
      const { data, error } = await supabase.rpc("is_admin", { _user_id: userId });
      if (error) throw error;
      return data === true;
    },
  });

export const ADMIN_USERS_PAGE_SIZE = 50;

async function countProfiles(type?: "student" | "teacher") {
  let query = supabase.from("profiles").select("id", { count: "exact", head: true });
  if (type) query = query.eq("account_type", type);
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}

/** Live totals and the newest accounts. Only administrators receive other people's rows. */
export const adminUsersQuery = () =>
  queryOptions({
    queryKey: ["admin", "users"],
    queryFn: async () => {
      const [total, students, teachers, list] = await Promise.all([
        countProfiles(),
        countProfiles("student"),
        countProfiles("teacher"),
        supabase
          .from("profiles")
          .select("id, full_name, email, account_type, grade, school, created_at")
          .order("created_at", { ascending: false })
          .order("id")
          .limit(ADMIN_USERS_PAGE_SIZE),
      ]);
      if (list.error) throw list.error;
      return { total, students, teachers, users: list.data };
    },
  });
