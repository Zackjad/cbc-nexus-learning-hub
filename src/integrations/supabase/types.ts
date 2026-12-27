export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      admin_audit_log: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: string
          target_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: string
          target_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          target_id?: string | null
        }
        Relationships: []
      }
      assignments: {
        Row: {
          class_id: string
          created_at: string
          due_at: string | null
          id: string
          instructions: string
          title: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          due_at?: string | null
          id?: string
          instructions: string
          title: string
        }
        Update: {
          class_id?: string
          created_at?: string
          due_at?: string | null
          id?: string
          instructions?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      class_members: {
        Row: {
          class_id: string
          joined_at: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          joined_at?: string
          student_id: string
        }
        Update: {
          class_id?: string
          joined_at?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_members_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_members_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          created_at: string
          grade: number
          id: string
          join_code: string
          name: string
          subject: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grade: number
          id?: string
          join_code?: string
          name: string
          subject: string
          teacher_id: string
        }
        Update: {
          created_at?: string
          grade?: number
          id?: string
          join_code?: string
          name?: string
          subject?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "classes_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          class_id: string
          content: string
          created_at: string
          id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          content: string
          created_at?: string
          id?: string
          title: string
        }
        Update: {
          class_id?: string
          content?: string
          created_at?: string
          id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "lessons_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      pending_role_grants: {
        Row: {
          created_at: string
          email: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          created_at?: string
          email?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      profiles: {
        Row: {
          account_type: Database["public"]["Enums"]["account_type"] | null
          avatar_path: string | null
          bio: string | null
          created_at: string
          email: string | null
          full_name: string
          grade: number | null
          id: string
          school: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_type?: Database["public"]["Enums"]["account_type"] | null
          avatar_path?: string | null
          bio?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          grade?: number | null
          id: string
          school?: string | null
          updated_at?: string
        }
        Update: {
          account_type?: Database["public"]["Enums"]["account_type"] | null
          avatar_path?: string | null
          bio?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          grade?: number | null
          id?: string
          school?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          about_intro: string
          about_vision: string
          developer_bio: string
          id: boolean
        }
        ComputedFields: never
        Insert: {
          about_intro: string
          about_vision: string
          developer_bio: string
          id?: boolean
        }
        Update: {
          about_intro?: string
          about_vision?: string
          developer_bio?: string
          id?: boolean
        }
        Relationships: []
      }
      submissions: {
        Row: {
          answer: string
          assignment_id: string
          feedback: string | null
          graded_at: string | null
          id: string
          level: Database["public"]["Enums"]["cbc_level"] | null
          student_id: string
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          assignment_id: string
          feedback?: string | null
          graded_at?: string | null
          id?: string
          level?: Database["public"]["Enums"]["cbc_level"] | null
          student_id: string
          submitted_at?: string
        }
        Update: {
          answer?: string
          assignment_id?: string
          feedback?: string | null
          graded_at?: string | null
          id?: string
          level?: Database["public"]["Enums"]["cbc_level"] | null
          student_id?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      support_links: {
        Row: {
          created_at: string
          id: string
          kind: string
          label: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          label: string
          value: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          label?: string
          value?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_activity: {
        Args: { _limit: number }
        Returns: {
          action: string
          actor_name: string
          created_at: string
          id: string
          target_email: string
          target_name: string
        }[]
      }
      admin_list_classes: {
        Args: { _limit: number; _offset: number; _search: string }
        Returns: {
          assignment_count: number
          created_at: string
          grade: number
          id: string
          lesson_count: number
          name: string
          student_count: number
          subject: string
          teacher_email: string
          teacher_name: string
          total: number
        }[]
      }
      admin_list_users: {
        Args: {
          _limit: number
          _offset: number
          _search: string
          _type: string
        }
        Returns: {
          account_type: Database["public"]["Enums"]["account_type"]
          created_at: string
          email: string
          full_name: string
          grade: number
          id: string
          roles: Database["public"]["Enums"]["app_role"][]
          school: string
          total: number
        }[]
      }
      admin_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_set_admin: {
        Args: { _make_admin: boolean; _user_id: string }
        Returns: undefined
      }
      assignment_submissions: {
        Args: { _assignment_id: string }
        Returns: {
          answer: string
          feedback: string
          graded_at: string
          id: string
          level: Database["public"]["Enums"]["cbc_level"]
          student_id: string
          student_name: string
          submitted_at: string
        }[]
      }
      can_view_avatar: { Args: { _owner: string }; Returns: boolean }
      class_roster: {
        Args: { _class_id: string }
        Returns: {
          avatar_path: string
          full_name: string
          grade: number
          joined_at: string
          student_id: string
        }[]
      }
      dashboard_summary: { Args: Record<PropertyKey, never>; Returns: Json }
      grade_submission: {
        Args: {
          _feedback: string
          _level: Database["public"]["Enums"]["cbc_level"]
          _submission_id: string
        }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_assignment_teacher: {
        Args: { _assignment_id: string }
        Returns: boolean
      }
      is_class_member: { Args: { _class_id: string }; Returns: boolean }
      is_class_teacher: { Args: { _class_id: string }; Returns: boolean }
      join_class: { Args: { _code: string }; Returns: string }
      my_assignments: {
        Args: Record<PropertyKey, never>
        Returns: {
          class_id: string
          class_name: string
          created_at: string
          due_at: string
          id: string
          is_teacher: boolean
          my_level: Database["public"]["Enums"]["cbc_level"]
          submission_count: number
          submitted: boolean
          title: string
          to_mark_count: number
        }[]
      }
      my_classes: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          grade: number
          id: string
          is_teacher: boolean
          join_code: string
          name: string
          student_count: number
          subject: string
          teacher_name: string
        }[]
      }
      submit_assignment: {
        Args: { _answer: string; _assignment_id: string }
        Returns: undefined
      }
    }
    Enums: {
      account_type: "student" | "teacher"
      app_role: "admin" | "super_admin"
      cbc_level: "EE" | "ME" | "AE" | "BE"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      account_type: ["student", "teacher"],
      app_role: ["admin", "super_admin"],
      cbc_level: ["EE", "ME", "AE", "BE"],
    },
  },
} as const
