import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { z } from "zod";

import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { isUuid, type CbcLevel } from "@/lib/learning-schemas";

// The generated types mark every returned column as present; these are the ones that can be empty.
export type ClassRow = {
  id: string;
  name: string;
  subject: string;
  grade: number;
  teacher_name: string;
  is_teacher: boolean;
  join_code: string | null;
  student_count: number;
  created_at: string;
};
export type AssignmentRow = {
  id: string;
  class_id: string;
  class_name: string;
  title: string;
  due_at: string | null;
  created_at: string;
  is_teacher: boolean;
  submitted: boolean;
  my_level: CbcLevel | null;
  submission_count: number | null;
  to_mark_count: number | null;
};
export type SubmissionRow = {
  id: string;
  student_id: string;
  student_name: string;
  answer: string;
  submitted_at: string;
  level: CbcLevel | null;
  feedback: string | null;
  graded_at: string | null;
};
export type RosterRow = {
  student_id: string;
  full_name: string;
  grade: number | null;
  joined_at: string;
  avatar_path: string | null;
};

const LIST_LIMIT = 200;

const summarySchema = z.object({
  classes_teaching: z.number(),
  classes_joined: z.number(),
  students: z.number(),
  todo: z.number(),
  to_mark: z.number(),
  marked: z.number(),
});

/** Real totals for the signed-in person, counted by the database. */
export const dashboardSummaryQuery = () =>
  queryOptions({
    queryKey: ["summary"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) {
        return {
          classes_teaching: 0,
          classes_joined: 0,
          students: 0,
          todo: 0,
          to_mark: 0,
          marked: 0,
        };
      }
      const { data, error } = await supabase.rpc("dashboard_summary");
      if (error) throw error;
      return summarySchema.parse(data);
    },
  });

export const myClassesQuery = () =>
  queryOptions({
    queryKey: ["classes"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await supabase.rpc("my_classes").limit(LIST_LIMIT);
      if (error) throw error;
      return data as ClassRow[];
    },
  });

export const classQuery = (classId: string) =>
  queryOptions({
    queryKey: ["classes", classId],
    queryFn: async () => {
      if (!isUuid(classId)) throw notFound();
      const { data, error } = await supabase.rpc("my_classes").eq("id", classId).maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return data as ClassRow;
    },
  });

export const lessonsQuery = (classId: string) =>
  queryOptions({
    queryKey: ["lessons", classId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lessons")
        .select("id, title, content, created_at")
        .eq("class_id", classId)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(LIST_LIMIT);
      if (error) throw error;
      return data;
    },
  });

export const rosterQuery = (classId: string) =>
  queryOptions({
    queryKey: ["classes", classId, "roster"],
    queryFn: async () => {
      const { data, error } = await supabase
        .rpc("class_roster", { _class_id: classId })
        .limit(LIST_LIMIT);
      if (error) throw error;
      return data as RosterRow[];
    },
  });

/** Assignments of every class the person teaches or joined, or of one class. */
export const myAssignmentsQuery = (classId?: string) =>
  queryOptions({
    queryKey: ["assignments", "list", classId ?? "all"],
    queryFn: async () => {
      if (!isSupabaseConfigured()) return [];
      let query = supabase.rpc("my_assignments");
      if (classId) query = query.eq("class_id", classId);
      const { data, error } = await query.limit(LIST_LIMIT);
      if (error) throw error;
      return data as AssignmentRow[];
    },
  });

export const assignmentQuery = (assignmentId: string) =>
  queryOptions({
    queryKey: ["assignments", "detail", assignmentId],
    queryFn: async () => {
      if (!isUuid(assignmentId)) throw notFound();
      const { data, error } = await supabase
        .from("assignments")
        .select("id, class_id, title, instructions, due_at, classes(name, teacher_id)")
        .eq("id", assignmentId)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return data;
    },
  });

/** The signed-in learner's own answer, if any. */
export const mySubmissionQuery = (assignmentId: string, userId: string) =>
  queryOptions({
    queryKey: ["submissions", assignmentId, "mine", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("submissions")
        .select("id, answer, submitted_at, level, feedback, graded_at")
        .eq("assignment_id", assignmentId)
        .eq("student_id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

/** Every answer to an assignment. The database returns rows to the class owner only. */
export const assignmentSubmissionsQuery = (assignmentId: string) =>
  queryOptions({
    queryKey: ["submissions", assignmentId, "all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .rpc("assignment_submissions", { _assignment_id: assignmentId })
        .limit(LIST_LIMIT);
      if (error) throw error;
      return data as SubmissionRow[];
    },
  });

const MESSAGES: Record<string, string> = {
  CLASS_NOT_FOUND: "No class uses that code. Check it and try again.",
  OWN_CLASS: "That is the code of your own class.",
  NOT_IN_CLASS: "Join the class before answering its assignments.",
  ALREADY_MARKED: "This answer has been marked and can no longer be changed.",
  NOT_ALLOWED: "Only the teacher of this class can mark answers.",
};

export function describeLearningError(error: unknown): string {
  const text = error instanceof Error ? error.message : String((error as { message?: unknown })?.message ?? "");
  for (const [code, message] of Object.entries(MESSAGES)) {
    if (text.includes(code)) return message;
  }
  return "Something went wrong. Please try again.";
}
