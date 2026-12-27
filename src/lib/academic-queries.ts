import { queryOptions } from "@tanstack/react-query";

import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";

/** Extended dynamic Supabase client supporting all Academic Management tables in docs/supabase-academic-upgrade.sql. */
type AcademicResult<T> = Promise<{ data: T | null; error: { message?: string } | null }>;
type Chainable = {
  select: (cols?: string) => Chainable;
  insert: (row: Record<string, unknown> | Record<string, unknown>[]) => Chainable;
  upsert: (row: Record<string, unknown> | Record<string, unknown>[], opts?: { onConflict?: string }) => Chainable;
  update: (row: Record<string, unknown>) => Chainable;
  delete: () => Chainable;
  eq: (col: string, val: unknown) => Chainable;
  in: (col: string, vals: unknown[]) => Chainable;
  order: (col: string, opts?: { ascending?: boolean }) => Chainable;
  limit: (n: number) => Chainable;
  maybeSingle: () => AcademicResult<unknown>;
  single: () => AcademicResult<unknown>;
  then: Promise<{ data: unknown[] | null; error: { message?: string } | null }>["then"];
};

export const academicDb = () =>
  supabase as unknown as {
    from: (table: string) => Chainable;
  };

// =========================================================================
// TYPES
// =========================================================================
export type WhiteboardElement =
  | {
      id: string;
      kind: "stroke";
      color: string;
      width: number;
      tool: "pen" | "highlighter" | "eraser";
      points: { x: number; y: number }[];
    }
  | {
      id: string;
      kind: "line" | "rect" | "circle" | "arrow";
      color: string;
      width: number;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
    }
  | {
      id: string;
      kind: "text" | "equation";
      color: string;
      width: number;
      x: number;
      y: number;
      text: string;
    };

export type WhiteboardSession = {
  id: string;
  class_id: string | null;
  created_by: string;
  title: string;
  grade: number;
  subject: string;
  topic: string | null;
  board_state: { elements: WhiteboardElement[]; bg?: "obsidian" | "grid" | "lined" };
  document_url: string | null;
  is_shared: boolean;
  created_at: string;
  updated_at: string;
};

export type DiscussionPost = {
  id: string;
  class_id: string;
  author_id: string;
  parent_id: string | null;
  topic: string | null;
  body: string;
  is_pinned: boolean;
  is_resolved: boolean;
  created_at: string;
};

export type QuestionType =
  | "mcq"
  | "true_false"
  | "short_answer"
  | "structured"
  | "essay"
  | "math"
  | "image";

export type QuestionRow = {
  id: string;
  teacher_id: string;
  grade: number;
  subject: string;
  strand: string | null;
  topic: string | null;
  question_type: QuestionType;
  prompt: string;
  image_url: string | null;
  options: string[];
  marks: number;
  difficulty: "easy" | "medium" | "hard";
  created_at: string;
};

export type QuestionAnswerKey = {
  question_id: string;
  correct_answer: string | null;
  marking_scheme: string | null;
};

export type ExamRow = {
  id: string;
  class_id: string | null;
  teacher_id: string;
  title: string;
  instructions: string;
  grade: number;
  subject: string;
  term_id: string | null;
  duration_minutes: number;
  total_marks: number;
  randomize_questions: boolean;
  randomize_options: boolean;
  status: "draft" | "published" | "closed";
  results_published: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
};

export type ExamAttemptRow = {
  id: string;
  exam_id: string;
  student_id: string;
  answers: Record<string, string>;
  question_scores: Record<string, number>;
  started_at: string;
  submitted_at: string | null;
  auto_score: number;
  manual_score: number;
  total_score: number | null;
  feedback: string | null;
  status: "in_progress" | "submitted" | "marked" | "published";
};

export type AcademicTerm = {
  id: string;
  name: string;
  academic_year: number;
  start_date: string;
  end_date: string;
  is_current: boolean;
};

export type AcademicEvent = {
  id: string;
  title: string;
  event_type: "lesson" | "exam" | "assignment" | "event" | "holiday";
  class_id: string | null;
  teacher_id: string | null;
  created_by: string;
  subject: string | null;
  grade: number | null;
  room: string | null;
  start_at: string;
  end_at: string;
  notes: string | null;
  created_at: string;
};

export type AttendanceSession = {
  id: string;
  class_id: string;
  teacher_id: string;
  term_id: string | null;
  subject: string;
  session_date: string;
  notes: string | null;
  created_at: string;
};

export type AttendanceRecord = {
  id: string;
  session_id: string;
  student_id: string;
  status: "present" | "absent" | "late";
  remarks: string | null;
  updated_at: string;
};

export type GradingScale = {
  id: string;
  code: string;
  label: string;
  min_pct: number;
  max_pct: number;
  description: string | null;
  sort_order: number;
  is_active: boolean;
};

export type StudentResultRow = {
  id: string;
  student_id: string;
  class_id: string | null;
  term_id: string | null;
  grade: number;
  subject: string;
  assessment_title: string;
  source_type: "assignment" | "exam" | "manual";
  source_id: string | null;
  score: number;
  max_score: number;
  level_code: string | null;
  teacher_comment: string | null;
  published: boolean;
  published_at: string | null;
  created_at: string;
};

export type NotificationPreferences = {
  user_id: string;
  email_enabled: boolean;
  assignments: boolean;
  exams: boolean;
  results: boolean;
  timetable: boolean;
  attendance: boolean;
  announcements: boolean;
  security: boolean;
  reminder_hours_before: number;
};

export type PlannerTask = {
  id: string;
  user_id: string;
  title: string;
  subject: string;
  task_type: "study" | "revision" | "task";
  priority: "low" | "medium" | "high";
  due_at: string | null;
  duration_minutes: number;
  notes: string | null;
  completed: boolean;
  completed_at: string | null;
  created_at: string;
};

export const DEFAULT_GRADING_SCALES: GradingScale[] = [
  {
    id: "default-ee",
    code: "EE",
    label: "Exceeding Expectations",
    min_pct: 80,
    max_pct: 100,
    description: "Consistently demonstrates mastery above strand targets.",
    sort_order: 1,
    is_active: true,
  },
  {
    id: "default-me",
    code: "ME",
    label: "Meeting Expectations",
    min_pct: 60,
    max_pct: 79.99,
    description: "Reliably demonstrates expected CBC competencies.",
    sort_order: 2,
    is_active: true,
  },
  {
    id: "default-ae",
    code: "AE",
    label: "Approaching Expectations",
    min_pct: 40,
    max_pct: 59.99,
    description: "Developing competency; benefits from targeted practice.",
    sort_order: 3,
    is_active: true,
  },
  {
    id: "default-be",
    code: "BE",
    label: "Below Expectations",
    min_pct: 0,
    max_pct: 39.99,
    description: "Needs foundational support and guided revision.",
    sort_order: 4,
    is_active: true,
  },
];

// =========================================================================
// PURE DOMAIN HELPERS (real math, zero simulation)
// =========================================================================
export function resolveGradingLevel(percentage: number, scales: GradingScale[]): GradingScale | null {
  const active = scales.filter((s) => s.is_active).sort((a, b) => b.min_pct - a.min_pct);
  const pool = active.length > 0 ? active : DEFAULT_GRADING_SCALES;
  for (const s of pool) {
    if (percentage >= Number(s.min_pct) && percentage <= Number(s.max_pct)) return s;
  }
  return pool[pool.length - 1] ?? null;
}

export function computeAttendancePercentage(records: Pick<AttendanceRecord, "status">[]): number | null {
  if (records.length === 0) return null;
  const attended = records.filter((r) => r.status === "present" || r.status === "late").length;
  return Math.round((attended / records.length) * 1000) / 10;
}

export function detectScheduleConflicts(
  candidate: { id?: string; start_at: string; end_at: string; class_id?: string | null; teacher_id?: string | null; room?: string | null },
  existing: AcademicEvent[],
): AcademicEvent[] {
  const s1 = new Date(candidate.start_at).getTime();
  const e1 = new Date(candidate.end_at).getTime();
  if (Number.isNaN(s1) || Number.isNaN(e1)) return [];
  return existing.filter((ev) => {
    if (candidate.id && ev.id === candidate.id) return false;
    const s2 = new Date(ev.start_at).getTime();
    const e2 = new Date(ev.end_at).getTime();
    const overlaps = s1 < e2 && s2 < e1;
    if (!overlaps) return false;
    const sameClass = Boolean(candidate.class_id && ev.class_id === candidate.class_id);
    const sameTeacher = Boolean(candidate.teacher_id && ev.teacher_id === candidate.teacher_id);
    const sameRoom = Boolean(
      candidate.room && ev.room && candidate.room.trim().toLowerCase() === ev.room.trim().toLowerCase(),
    );
    return sameClass || sameTeacher || sameRoom;
  });
}

export function formatCountdown(isoDate: string | null | undefined, nowMs: number = Date.now()): string {
  if (!isoDate) return "No deadline";
  const diff = new Date(isoDate).getTime() - nowMs;
  if (Number.isNaN(diff)) return "Invalid date";
  if (diff <= 0) return "Past due";
  const totalMinutes = Math.floor(diff / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${mins}m left`;
}

export function autoScoreObjectiveQuestions(
  questions: QuestionRow[],
  answerKeys: QuestionAnswerKey[],
  answers: Record<string, string>,
): { autoScore: number; scores: Record<string, number> } {
  const keyMap = new Map(answerKeys.map((k) => [k.question_id, k.correct_answer ?? ""]));
  let autoScore = 0;
  const scores: Record<string, number> = {};
  for (const q of questions) {
    if (q.question_type !== "mcq" && q.question_type !== "true_false") continue;
    const expected = (keyMap.get(q.id) ?? "").trim().toLowerCase();
    const actual = (answers[q.id] ?? "").trim().toLowerCase();
    if (expected && actual === expected) {
      scores[q.id] = Number(q.marks);
      autoScore += Number(q.marks);
    } else {
      scores[q.id] = 0;
    }
  }
  return { autoScore, scores };
}

// =========================================================================
// REACT QUERY OPTIONS
// =========================================================================
export const whiteboardsQuery = (classId?: string) =>
  queryOptions({
    queryKey: ["whiteboards", classId ?? "all"],
    queryFn: async (): Promise<WhiteboardSession[]> => {
      if (!isSupabaseConfigured()) return [];
      let q = academicDb().from("classroom_whiteboards").select("*");
      if (classId) q = q.eq("class_id", classId);
      const { data, error } = await q.order("updated_at", { ascending: false }).limit(60);
      if (error || !data) return [];
      return data as WhiteboardSession[];
    },
  });

export const discussionsQuery = (classId: string) =>
  queryOptions({
    queryKey: ["discussions", classId],
    queryFn: async (): Promise<DiscussionPost[]> => {
      if (!isSupabaseConfigured() || !classId) return [];
      const { data, error } = await academicDb()
        .from("classroom_discussions")
        .select("*")
        .eq("class_id", classId)
        .order("created_at", { ascending: false })
        .limit(120);
      if (error || !data) return [];
      return data as DiscussionPost[];
    },
  });

export const questionBankQuery = () =>
  queryOptions({
    queryKey: ["question-bank"],
    queryFn: async (): Promise<QuestionRow[]> => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await academicDb()
        .from("question_bank")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error || !data) return [];
      return data as QuestionRow[];
    },
  });

export const answerKeysQuery = () =>
  queryOptions({
    queryKey: ["question-answer-keys"],
    queryFn: async (): Promise<QuestionAnswerKey[]> => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await academicDb().from("question_answer_keys").select("*").limit(200);
      if (error || !data) return [];
      return data as QuestionAnswerKey[];
    },
  });

export const examsQuery = () =>
  queryOptions({
    queryKey: ["exams"],
    queryFn: async (): Promise<ExamRow[]> => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await academicDb()
        .from("exams")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error || !data) return [];
      return data as ExamRow[];
    },
  });

export const examAttemptsQuery = (examId?: string) =>
  queryOptions({
    queryKey: ["exam-attempts", examId ?? "all"],
    queryFn: async (): Promise<ExamAttemptRow[]> => {
      if (!isSupabaseConfigured()) return [];
      let q = academicDb().from("exam_attempts").select("*");
      if (examId) q = q.eq("exam_id", examId);
      const { data, error } = await q.order("started_at", { ascending: false }).limit(200);
      if (error || !data) return [];
      return data as ExamAttemptRow[];
    },
  });

export const academicTermsQuery = () =>
  queryOptions({
    queryKey: ["academic-terms"],
    queryFn: async (): Promise<AcademicTerm[]> => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await academicDb()
        .from("academic_terms")
        .select("*")
        .order("start_date", { ascending: false })
        .limit(30);
      if (error || !data) return [];
      return data as AcademicTerm[];
    },
  });

export const academicEventsQuery = () =>
  queryOptions({
    queryKey: ["academic-events"],
    queryFn: async (): Promise<AcademicEvent[]> => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await academicDb()
        .from("academic_events")
        .select("*")
        .order("start_at", { ascending: true })
        .limit(300);
      if (error || !data) return [];
      return data as AcademicEvent[];
    },
  });

export const attendanceSessionsQuery = (classId?: string) =>
  queryOptions({
    queryKey: ["attendance-sessions", classId ?? "all"],
    queryFn: async (): Promise<AttendanceSession[]> => {
      if (!isSupabaseConfigured()) return [];
      let q = academicDb().from("attendance_sessions").select("*");
      if (classId) q = q.eq("class_id", classId);
      const { data, error } = await q.order("session_date", { ascending: false }).limit(150);
      if (error || !data) return [];
      return data as AttendanceSession[];
    },
  });

export const attendanceRecordsQuery = (sessionId?: string) =>
  queryOptions({
    queryKey: ["attendance-records", sessionId ?? "all"],
    queryFn: async (): Promise<AttendanceRecord[]> => {
      if (!isSupabaseConfigured()) return [];
      let q = academicDb().from("attendance_records").select("*");
      if (sessionId) q = q.eq("session_id", sessionId);
      const { data, error } = await q.order("updated_at", { ascending: false }).limit(500);
      if (error || !data) return [];
      return data as AttendanceRecord[];
    },
  });

export const gradingScalesQuery = () =>
  queryOptions({
    queryKey: ["grading-scales"],
    queryFn: async (): Promise<GradingScale[]> => {
      if (!isSupabaseConfigured()) return DEFAULT_GRADING_SCALES;
      const { data, error } = await academicDb()
        .from("grading_scales")
        .select("*")
        .order("sort_order", { ascending: true })
        .limit(20);
      if (error || !data || data.length === 0) return DEFAULT_GRADING_SCALES;
      return data as GradingScale[];
    },
  });

export const studentResultsQuery = () =>
  queryOptions({
    queryKey: ["student-results"],
    queryFn: async (): Promise<StudentResultRow[]> => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await academicDb()
        .from("student_results")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(300);
      if (error || !data) return [];
      return data as StudentResultRow[];
    },
  });

export const notificationPrefsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["notification-prefs", userId],
    queryFn: async (): Promise<NotificationPreferences> => {
      const defaults: NotificationPreferences = {
        user_id: userId,
        email_enabled: false,
        assignments: true,
        exams: true,
        results: true,
        timetable: true,
        attendance: true,
        announcements: true,
        security: true,
        reminder_hours_before: 24,
      };
      if (!isSupabaseConfigured() || !userId) return defaults;
      const { data, error } = await academicDb()
        .from("notification_preferences")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      if (error || !data) return defaults;
      return data as NotificationPreferences;
    },
  });

export const plannerTasksQuery = (userId: string) =>
  queryOptions({
    queryKey: ["planner-tasks", userId],
    queryFn: async (): Promise<PlannerTask[]> => {
      if (!isSupabaseConfigured() || !userId) return [];
      const { data, error } = await academicDb()
        .from("planner_tasks")
        .select("*")
        .eq("user_id", userId)
        .order("due_at", { ascending: true })
        .limit(200);
      if (error || !data) return [];
      return data as PlannerTask[];
    },
  });
