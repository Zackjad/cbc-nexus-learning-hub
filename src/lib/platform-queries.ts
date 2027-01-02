import { queryOptions } from "@tanstack/react-query";

import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";

/** Helper to safely query extended upgrade tables that exist once supabase-upgrade.sql is applied. */
type GenericQueryResult<T> = Promise<{ data: T | null; error: { message?: string } | null }>;
type DynamicClient = {
  from: (table: string) => {
    select: (cols: string) => {
      eq: (col: string, val: unknown) => {
        order: (col: string, opts?: { ascending?: boolean }) => {
          limit: (n: number) => GenericQueryResult<unknown[]>;
        };
        limit: (n: number) => GenericQueryResult<unknown[]>;
        maybeSingle: () => GenericQueryResult<unknown>;
      };
      order: (col: string, opts?: { ascending?: boolean }) => {
        limit: (n: number) => GenericQueryResult<unknown[]>;
      };
      maybeSingle: () => GenericQueryResult<unknown>;
      limit: (n: number) => GenericQueryResult<unknown[]>;
    };
    insert: (row: Record<string, unknown>) => GenericQueryResult<unknown>;
    upsert: (
      row: Record<string, unknown>,
      options?: { onConflict?: string },
    ) => GenericQueryResult<unknown>;
    update: (row: Record<string, unknown>) => {
      eq: (col: string, val: unknown) => GenericQueryResult<unknown>;
    };
    delete: () => {
      eq: (col: string, val: unknown) => GenericQueryResult<unknown>;
    };
  };
};

export const dynamicDb = () => supabase as unknown as DynamicClient;

export type LearningResource = {
  id: string;
  uploader_id: string;
  title: string;
  description: string | null;
  resource_type: "pdf" | "image" | "link" | "notes" | "video" | "revision" | "assessment";
  grade: number;
  subject: string;
  learning_area: string | null;
  strand: string | null;
  sub_strand: string | null;
  file_path: string | null;
  file_name: string | null;
  file_size_bytes: number | null;
  mime_type: string | null;
  external_url: string | null;
  is_premium: boolean;
  status: "pending" | "approved" | "rejected" | "correction_requested";
  moderation_note: string | null;
  view_count: number;
  download_count: number;
  created_at: string;
};

export type AppNotification = {
  id: string;
  user_id: string;
  kind: string;
  title: string;
  body: string;
  link_path: string | null;
  read_at: string | null;
  created_at: string;
};

export type Announcement = {
  id: string;
  title: string;
  body: string;
  audience: "all" | "students" | "teachers";
  category: "notice" | "important" | "update" | "maintenance";
  published_at: string;
  scheduled_for: string | null;
};

export type TimetableSlot = {
  id: string;
  subject: string;
  topic: string;
  start_time: string;
  day_of_week: number;
  session_type: "video" | "study" | "assessment";
};

export type TeacherVerification = {
  id: string;
  teacher_id: string;
  tsc_number: string | null;
  qualifications: string;
  document_path: string | null;
  notes: string | null;
  status: "pending" | "approved" | "rejected" | "info_requested";
  reviewer_notes: string | null;
  created_at: string;
};

export type CurriculumSubject = {
  id: string;
  grade: number;
  name: string;
  learning_area: string;
  pathway: "Core" | "STEM" | "Social Sciences" | "Arts and Sports Science" | null;
};

export type CurriculumStrand = {
  id: string;
  subject_id: string;
  strand_number: number;
  title: string;
  sub_strand: string | null;
  learning_outcome: string | null;
};

export type MpesaTransaction = {
  id: string;
  user_id: string;
  phone_number: string;
  amount_ksh: number;
  duration_days: number;
  checkout_request_id: string | null;
  mpesa_receipt_number: string | null;
  status: "pending" | "success" | "failed" | "cancelled";
  result_desc: string | null;
  created_at: string;
  verified_at: string | null;
};

export type PlatformSettings = {
  platform_name: string;
  premium_price_ksh: number;
  premium_duration_days: number;
  maintenance_mode: boolean;
  maintenance_message: string;
};

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  platform_name: "CBC NEXUS",
  premium_price_ksh: 100,
  premium_duration_days: 30,
  maintenance_mode: false,
  maintenance_message: "CBC NEXUS is undergoing scheduled maintenance.",
};

export type DeveloperProfile = {
  name: string;
  role_title: string;
  avatar_url: string | null;
  intro: string;
  bio: string;
  description: string;
  mission: string;
  vision: string;
  contact_email: string | null;
  contact_phone: string | null;
  social_links: { label: string; url: string }[];
};

export const INITIAL_DEVELOPER_PROFILE: DeveloperProfile = {
  name: "Daemyn Zaccur",
  role_title: "Founder and Developer of CBC NEXUS",
  avatar_url: null,
  intro: "Building accessible, modern digital education tools for Kenyan learners.",
  bio: "A passionate technology enthusiast, dedicated to building innovative solutions through digital education and technology.",
  description:
    "CBC NEXUS connects students, teachers, and administrators across Grades 6 to 12 with curriculum-aligned resources, competency-based assessments, and intelligent learning support.",
  mission:
    "To make CBC learning interactive, accessible, and personalized for every learner across Kenya.",
  vision:
    "To build a trusted digital learning ecosystem aligned with the Kenyan Competency-Based Curriculum.",
  contact_email: null,
  contact_phone: null,
  social_links: [],
};

export type CareerPathway = {
  id: string;
  pathway_name: "STEM" | "Social Sciences" | "Arts and Sports Science";
  career_title: string;
  summary: string;
  required_subjects: string[];
  key_skills: string[];
  training_routes: string | null;
};

export type SupportTicket = {
  id: string;
  user_id: string;
  category: "account" | "learning" | "payment" | "technical" | "other";
  subject: string;
  message: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  admin_reply: string | null;
  created_at: string;
};

export type ActivityLogRow = {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
};

export const CBC_SUBJECTS = [
  "Mathematics",
  "English",
  "Kiswahili",
  "Integrated Science",
  "Physics",
  "Chemistry",
  "Biology",
  "Social Studies",
  "Agriculture",
  "Computer Science",
  "Business Studies",
  "Pre-Technical Studies",
  "Creative Arts & Sports",
  "Religious Education",
  "Home Science",
] as const;

export const notificationsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["notifications", userId],
    queryFn: async (): Promise<AppNotification[]> => {
      if (!isSupabaseConfigured() || !userId) return [];
      const { data, error } = await dynamicDb()
        .from("notifications")
        .select("id, user_id, kind, title, body, link_path, read_at, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error || !data) return [];
      return data as AppNotification[];
    },
  });

export const announcementsQuery = () =>
  queryOptions({
    queryKey: ["announcements"],
    queryFn: async (): Promise<Announcement[]> => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await dynamicDb()
        .from("announcements")
        .select("id, title, body, audience, category, published_at, scheduled_for")
        .order("published_at", { ascending: false })
        .limit(30);
      if (error || !data) return [];
      return data as Announcement[];
    },
  });

export const resourcesQuery = () =>
  queryOptions({
    queryKey: ["learning-resources"],
    queryFn: async (): Promise<LearningResource[]> => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await dynamicDb()
        .from("learning_resources")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error || !data) return [];
      return data as LearningResource[];
    },
  });

export const timetableQuery = (userId: string) =>
  queryOptions({
    queryKey: ["study-timetable", userId],
    queryFn: async (): Promise<TimetableSlot[]> => {
      if (!isSupabaseConfigured() || !userId) return [];
      const { data, error } = await dynamicDb()
        .from("study_timetable")
        .select("id, subject, topic, start_time, day_of_week, session_type")
        .eq("user_id", userId)
        .order("start_time", { ascending: true })
        .limit(50);
      if (error || !data) return [];
      return data as TimetableSlot[];
    },
  });

export const verificationsQuery = () =>
  queryOptions({
    queryKey: ["teacher-verifications"],
    queryFn: async (): Promise<TeacherVerification[]> => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await dynamicDb()
        .from("teacher_verifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error || !data) return [];
      return data as TeacherVerification[];
    },
  });

export const curriculumSubjectsQuery = () =>
  queryOptions({
    queryKey: ["curriculum-subjects"],
    queryFn: async (): Promise<CurriculumSubject[]> => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await dynamicDb()
        .from("curriculum_subjects")
        .select("id, grade, name, learning_area, pathway")
        .order("grade", { ascending: true })
        .limit(200);
      if (error || !data) return [];
      return data as CurriculumSubject[];
    },
  });

export const mpesaTransactionsQuery = () =>
  queryOptions({
    queryKey: ["mpesa-transactions"],
    queryFn: async (): Promise<MpesaTransaction[]> => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await dynamicDb()
        .from("mpesa_transactions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error || !data) return [];
      return data as MpesaTransaction[];
    },
  });

export const platformSettingsQuery = () =>
  queryOptions({
    queryKey: ["platform-settings"],
    queryFn: async (): Promise<PlatformSettings> => {
      if (!isSupabaseConfigured()) return DEFAULT_PLATFORM_SETTINGS;
      const { data, error } = await dynamicDb()
        .from("platform_settings")
        .select("platform_name, premium_price_ksh, premium_duration_days, maintenance_mode, maintenance_message")
        .maybeSingle();
      if (error || !data) return DEFAULT_PLATFORM_SETTINGS;
      return data as PlatformSettings;
    },
  });

export const developerProfileQuery = () =>
  queryOptions({
    queryKey: ["developer-profile"],
    queryFn: async (): Promise<DeveloperProfile> => {
      if (!isSupabaseConfigured()) return INITIAL_DEVELOPER_PROFILE;
      const { data, error } = await dynamicDb()
        .from("developer_profile")
        .select("*")
        .maybeSingle();
      if (error || !data) return INITIAL_DEVELOPER_PROFILE;
      return data as DeveloperProfile;
    },
  });

export const careerPathwaysQuery = () =>
  queryOptions({
    queryKey: ["career-pathways"],
    queryFn: async (): Promise<CareerPathway[]> => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await dynamicDb()
        .from("career_pathways")
        .select("*")
        .order("pathway_name", { ascending: true })
        .limit(100);
      if (error || !data) return [];
      return data as CareerPathway[];
    },
  });

export const supportTicketsQuery = () =>
  queryOptions({
    queryKey: ["support-tickets"],
    queryFn: async (): Promise<SupportTicket[]> => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await dynamicDb()
        .from("support_tickets")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error || !data) return [];
      return data as SupportTicket[];
    },
  });

export const activityLogsQuery = () =>
  queryOptions({
    queryKey: ["activity-logs"],
    queryFn: async (): Promise<ActivityLogRow[]> => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await dynamicDb()
        .from("activity_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(150);
      if (error || !data) return [];
      return data as ActivityLogRow[];
    },
  });

export function formatKsh(amount: number): string {
  return `KSh ${amount.toLocaleString("en-KE")}`;
}
