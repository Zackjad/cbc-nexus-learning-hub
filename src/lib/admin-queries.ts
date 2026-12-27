import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { ADMIN_PAGE_SIZE } from "@/lib/admin-search";

// Every read here goes through a database function that returns nothing to non-administrators.

export type AppRole = "admin" | "super_admin";
export type AdminUserRow = {
  id: string;
  full_name: string;
  email: string | null;
  account_type: "student" | "teacher" | null;
  grade: number | null;
  school: string | null;
  created_at: string;
  roles: AppRole[];
  total: number;
};
export type AdminClassRow = {
  id: string;
  name: string;
  subject: string;
  grade: number;
  teacher_name: string;
  teacher_email: string | null;
  student_count: number;
  lesson_count: number;
  assignment_count: number;
  created_at: string;
  total: number;
};
export type AdminActivityRow = {
  id: string;
  action: "admin_granted" | "admin_removed";
  actor_name: string | null;
  target_name: string | null;
  target_email: string | null;
  created_at: string;
};

const overviewSchema = z.object({
  users: z.number(),
  students: z.number(),
  teachers: z.number(),
  admins: z.number(),
  classes: z.number(),
  lessons: z.number(),
  assignments: z.number(),
  submissions: z.number(),
  marked: z.number(),
  signups: z.array(z.object({ day: z.string(), count: z.number() })),
});

/** Platform-wide totals, counted by the database. */
export const adminOverviewQuery = () =>
  queryOptions({
    queryKey: ["admin", "overview"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) {
        return {
          users: 0,
          students: 0,
          teachers: 0,
          admins: 0,
          classes: 0,
          lessons: 0,
          assignments: 0,
          submissions: 0,
          marked: 0,
          signups: [],
        };
      }
      const { data, error } = await supabase.rpc("admin_overview");
      if (error) throw error;
      return overviewSchema.parse(data);
    },
  });

type UsersParams = { q?: string | undefined; type?: string | undefined; page?: number | undefined };

export const adminUsersQuery = (params: UsersParams = {}) => {
  const q = params.q ?? "";
  const type = params.type ?? "";
  const page = params.page ?? 1;
  return queryOptions({
    queryKey: ["admin", "users", { q, type, page }],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await supabase.rpc("admin_list_users", {
        _search: q,
        _type: type,
        _limit: ADMIN_PAGE_SIZE,
        _offset: (page - 1) * ADMIN_PAGE_SIZE,
      });
      if (error) throw error;
      return data as AdminUserRow[];
    },
  });
};

type ListParams = { q?: string | undefined; page?: number | undefined };

export const adminClassesQuery = (params: ListParams = {}) => {
  const q = params.q ?? "";
  const page = params.page ?? 1;
  return queryOptions({
    queryKey: ["admin", "classes", { q, page }],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await supabase.rpc("admin_list_classes", {
        _search: q,
        _limit: ADMIN_PAGE_SIZE,
        _offset: (page - 1) * ADMIN_PAGE_SIZE,
      });
      if (error) throw error;
      return data as AdminClassRow[];
    },
  });
};

export const adminActivityQuery = () =>
  queryOptions({
    queryKey: ["admin", "activity"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await supabase.rpc("admin_activity", { _limit: 10 });
      if (error) throw error;
      return data as AdminActivityRow[];
    },
  });

/** Only used to decide which buttons to show; the database enforces the rule. */
export const isSuperAdminQuery = (userId: string) =>
  queryOptions({
    queryKey: ["is-super-admin", userId],
    queryFn: async () => {
      if (!isSupabaseConfigured() || !userId) return false;
      const { data, error } = await supabase.rpc("has_role", {
        _user_id: userId,
        _role: "super_admin",
      });
      if (error) throw error;
      return data === true;
    },
  });

const MESSAGES: Record<string, string> = {
  NOT_ALLOWED: "Only a super administrator can change administrator access.",
  OWN_ACCOUNT: "You cannot change your own access.",
  USER_NOT_FOUND: "That account no longer exists.",
};

export function describeAdminError(error: unknown): string {
  const text =
    error instanceof Error ? error.message : String((error as { message?: unknown })?.message ?? "");
  for (const [code, message] of Object.entries(MESSAGES)) {
    if (text.includes(code)) return message;
  }
  return "Something went wrong. Please try again.";
}
