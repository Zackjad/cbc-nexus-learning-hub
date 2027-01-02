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
      activity_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity_id: string | null
          entity_type: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string | null
          entity_type?: string | null
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string | null
          entity_type?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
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
      ai_conversations: {
        Row: {
          created_at: string
          grade: number | null
          id: string
          subject: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grade?: number | null
          id?: string
          subject?: string | null
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          grade?: number | null
          id?: string
          subject?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_conversations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          audience: string
          author_id: string
          body: string
          category: string
          created_at: string
          id: string
          published_at: string
          scheduled_for: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          author_id: string
          body: string
          category?: string
          created_at?: string
          id?: string
          published_at?: string
          scheduled_for?: string | null
          title: string
        }
        Update: {
          audience?: string
          author_id?: string
          body?: string
          category?: string
          created_at?: string
          id?: string
          published_at?: string
          scheduled_for?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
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
      career_pathways: {
        Row: {
          career_title: string
          created_at: string
          id: string
          key_skills: string[]
          pathway_name: string
          required_subjects: string[]
          summary: string
          training_routes: string | null
        }
        ComputedFields: never
        Insert: {
          career_title: string
          created_at?: string
          id?: string
          key_skills?: string[]
          pathway_name: string
          required_subjects?: string[]
          summary: string
          training_routes?: string | null
        }
        Update: {
          career_title?: string
          created_at?: string
          id?: string
          key_skills?: string[]
          pathway_name?: string
          required_subjects?: string[]
          summary?: string
          training_routes?: string | null
        }
        Relationships: []
      }
      class_announcements: {
        Row: {
          author_id: string
          body: string
          class_id: string
          created_at: string
          id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          class_id: string
          created_at?: string
          id?: string
          title: string
        }
        Update: {
          author_id?: string
          body?: string
          class_id?: string
          created_at?: string
          id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_announcements_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_announcements_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      class_conversations: {
        Row: {
          class_id: string
          created_at: string
          id: string
          learner_id: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          id?: string
          learner_id: string
          teacher_id: string
        }
        Update: {
          class_id?: string
          created_at?: string
          id?: string
          learner_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_conversations_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_conversations_learner_id_fkey"
            columns: ["learner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_conversations_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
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
      class_messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          id?: string
          sender_id: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "class_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_messages_sender_id_fkey"
            columns: ["sender_id"]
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
      curriculum_strands: {
        Row: {
          created_at: string
          id: string
          learning_outcome: string | null
          strand_number: number
          sub_strand: string | null
          subject_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          learning_outcome?: string | null
          strand_number?: number
          sub_strand?: string | null
          subject_id: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          learning_outcome?: string | null
          strand_number?: number
          sub_strand?: string | null
          subject_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_strands_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "curriculum_subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      curriculum_subjects: {
        Row: {
          created_at: string
          grade: number
          id: string
          learning_area: string
          name: string
          pathway: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grade: number
          id?: string
          learning_area: string
          name: string
          pathway?: string | null
        }
        Update: {
          created_at?: string
          grade?: number
          id?: string
          learning_area?: string
          name?: string
          pathway?: string | null
        }
        Relationships: []
      }
      developer_profile: {
        Row: {
          avatar_url: string | null
          bio: string
          contact_email: string | null
          contact_phone: string | null
          description: string
          id: boolean
          intro: string
          mission: string
          name: string
          role_title: string
          social_links: NonNullable<Json>
          updated_at: string
          vision: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string
          contact_email?: string | null
          contact_phone?: string | null
          description?: string
          id?: boolean
          intro?: string
          mission?: string
          name?: string
          role_title?: string
          social_links?: NonNullable<Json>
          updated_at?: string
          vision?: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string
          contact_email?: string | null
          contact_phone?: string | null
          description?: string
          id?: boolean
          intro?: string
          mission?: string
          name?: string
          role_title?: string
          social_links?: NonNullable<Json>
          updated_at?: string
          vision?: string
        }
        Relationships: []
      }
      learning_resources: {
        Row: {
          created_at: string
          description: string | null
          download_count: number
          external_url: string | null
          file_name: string | null
          file_path: string | null
          file_size_bytes: number | null
          grade: number
          id: string
          is_premium: boolean
          learning_area: string | null
          mime_type: string | null
          moderated_at: string | null
          moderated_by: string | null
          moderation_note: string | null
          resource_type: string
          status: string
          strand: string | null
          sub_strand: string | null
          subject: string
          title: string
          uploader_id: string
          view_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          download_count?: number
          external_url?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size_bytes?: number | null
          grade: number
          id?: string
          is_premium?: boolean
          learning_area?: string | null
          mime_type?: string | null
          moderated_at?: string | null
          moderated_by?: string | null
          moderation_note?: string | null
          resource_type: string
          status?: string
          strand?: string | null
          sub_strand?: string | null
          subject: string
          title: string
          uploader_id: string
          view_count?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          download_count?: number
          external_url?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size_bytes?: number | null
          grade?: number
          id?: string
          is_premium?: boolean
          learning_area?: string | null
          mime_type?: string | null
          moderated_at?: string | null
          moderated_by?: string | null
          moderation_note?: string | null
          resource_type?: string
          status?: string
          strand?: string | null
          sub_strand?: string | null
          subject?: string
          title?: string
          uploader_id?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "learning_resources_moderated_by_fkey"
            columns: ["moderated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_resources_uploader_id_fkey"
            columns: ["uploader_id"]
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
      manual_mpesa_payments: {
        Row: {
          amount_ksh: number
          approved_at: string | null
          approved_by: string | null
          created_at: string
          description: string | null
          duration_days_snapshot: number
          id: string
          payment_reference: string
          plan_id: string
          plan_name_snapshot: string
          recipient_phone_snapshot: string
          rejection_reason: string | null
          reversal_reason: string | null
          sender_phone: string
          status: string
          student_id: string
          transaction_code: string
          verified_amount_ksh: number | null
        }
        ComputedFields: never
        Insert: {
          amount_ksh: number
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          description?: string | null
          duration_days_snapshot: number
          id?: string
          payment_reference: string
          plan_id: string
          plan_name_snapshot: string
          recipient_phone_snapshot: string
          rejection_reason?: string | null
          reversal_reason?: string | null
          sender_phone: string
          status?: string
          student_id: string
          transaction_code: string
          verified_amount_ksh?: number | null
        }
        Update: {
          amount_ksh?: number
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          description?: string | null
          duration_days_snapshot?: number
          id?: string
          payment_reference?: string
          plan_id?: string
          plan_name_snapshot?: string
          recipient_phone_snapshot?: string
          rejection_reason?: string | null
          reversal_reason?: string | null
          sender_phone?: string
          status?: string
          student_id?: string
          transaction_code?: string
          verified_amount_ksh?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "manual_mpesa_payments_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_mpesa_payments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_mpesa_payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_mpesa_receipts: {
        Row: {
          created_at: string
          current_status: string
          details: NonNullable<Json>
          id: string
          payment_id: string
          receipt_number: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_status?: string
          details: NonNullable<Json>
          id?: string
          payment_id: string
          receipt_number: string
          student_id: string
        }
        Update: {
          created_at?: string
          current_status?: string
          details?: NonNullable<Json>
          id?: string
          payment_id?: string
          receipt_number?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_mpesa_receipts_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: true
            referencedRelation: "manual_mpesa_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_mpesa_receipts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_mpesa_settings: {
        Row: {
          available_methods: string[]
          id: boolean
          instructions: string[]
          recipient_name: string | null
          recipient_number: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available_methods?: string[]
          id?: boolean
          instructions?: string[]
          recipient_name?: string | null
          recipient_number?: string
          updated_at?: string
        }
        Update: {
          available_methods?: string[]
          id?: boolean
          instructions?: string[]
          recipient_name?: string | null
          recipient_number?: string
          updated_at?: string
        }
        Relationships: []
      }
      mpesa_transactions: {
        Row: {
          amount_ksh: number
          checkout_request_id: string | null
          created_at: string
          duration_days: number
          id: string
          idempotency_key: string
          merchant_request_id: string | null
          mpesa_receipt_number: string | null
          phone_number: string
          result_desc: string | null
          status: string
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_ksh: number
          checkout_request_id?: string | null
          created_at?: string
          duration_days: number
          id?: string
          idempotency_key: string
          merchant_request_id?: string | null
          mpesa_receipt_number?: string | null
          phone_number: string
          result_desc?: string | null
          status?: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          amount_ksh?: number
          checkout_request_id?: string | null
          created_at?: string
          duration_days?: number
          id?: string
          idempotency_key?: string
          merchant_request_id?: string | null
          mpesa_receipt_number?: string | null
          phone_number?: string
          result_desc?: string | null
          status?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mpesa_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          kind: string
          link_path: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          kind?: string
          link_path?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          kind?: string
          link_path?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      office_hour_bookings: {
        Row: {
          class_id: string
          created_at: string
          id: string
          learner_id: string
          slot_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          id?: string
          learner_id: string
          slot_id: string
        }
        Update: {
          class_id?: string
          created_at?: string
          id?: string
          learner_id?: string
          slot_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "office_hour_bookings_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "office_hour_bookings_learner_id_fkey"
            columns: ["learner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "office_hour_bookings_slot_id_class_id_fkey"
            columns: ["slot_id", "class_id"]
            isOneToOne: false
            referencedRelation: "teacher_office_hours"
            referencedColumns: ["id", "class_id"]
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
      platform_settings: {
        Row: {
          id: boolean
          maintenance_message: string
          maintenance_mode: boolean
          platform_name: string
          premium_duration_days: number
          premium_price_ksh: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          maintenance_message?: string
          maintenance_mode?: boolean
          platform_name?: string
          premium_duration_days?: number
          premium_price_ksh?: number
          updated_at?: string
        }
        Update: {
          id?: boolean
          maintenance_message?: string
          maintenance_mode?: boolean
          platform_name?: string
          premium_duration_days?: number
          premium_price_ksh?: number
          updated_at?: string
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
          is_premium: boolean
          is_suspended: boolean
          is_verified: boolean
          premium_expires_at: string | null
          privacy_public_profile: boolean
          qualifications: string | null
          school: string | null
          subjects_taught: string[]
          updated_at: string
          username: string | null
          verification_status: string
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
          is_premium?: boolean
          is_suspended?: boolean
          is_verified?: boolean
          premium_expires_at?: string | null
          privacy_public_profile?: boolean
          qualifications?: string | null
          school?: string | null
          subjects_taught?: string[]
          updated_at?: string
          username?: string | null
          verification_status?: string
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
          is_premium?: boolean
          is_suspended?: boolean
          is_verified?: boolean
          premium_expires_at?: string | null
          privacy_public_profile?: boolean
          qualifications?: string | null
          school?: string | null
          subjects_taught?: string[]
          updated_at?: string
          username?: string | null
          verification_status?: string
        }
        Relationships: []
      }
      resource_bookmarks: {
        Row: {
          created_at: string
          resource_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          resource_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          resource_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_bookmarks_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "learning_resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_bookmarks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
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
      study_timetable: {
        Row: {
          created_at: string
          day_of_week: number
          id: string
          session_type: string
          start_time: string
          subject: string
          topic: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_of_week: number
          id?: string
          session_type?: string
          start_time: string
          subject: string
          topic: string
          user_id: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          id?: string
          session_type?: string
          start_time?: string
          subject?: string
          topic?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_timetable_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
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
      subscription_plans: {
        Row: {
          created_at: string
          description: string | null
          duration_days: number
          id: string
          is_active: boolean
          name: string
          price_ksh: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          duration_days: number
          id?: string
          is_active?: boolean
          name: string
          price_ksh: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duration_days?: number
          id?: string
          is_active?: boolean
          name?: string
          price_ksh?: number
          updated_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          amount_ksh: number
          created_at: string
          expires_at: string
          id: string
          manual_payment_id: string | null
          plan: string
          starts_at: string
          status: string
          transaction_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_ksh: number
          created_at?: string
          expires_at: string
          id?: string
          manual_payment_id?: string | null
          plan?: string
          starts_at?: string
          status?: string
          transaction_id?: string | null
          user_id: string
        }
        Update: {
          amount_ksh?: number
          created_at?: string
          expires_at?: string
          id?: string
          manual_payment_id?: string | null
          plan?: string
          starts_at?: string
          status?: string
          transaction_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_manual_payment_id_fkey"
            columns: ["manual_payment_id"]
            isOneToOne: false
            referencedRelation: "manual_mpesa_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "mpesa_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_user_id_fkey"
            columns: ["user_id"]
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
      support_tickets: {
        Row: {
          admin_reply: string | null
          category: string
          created_at: string
          id: string
          message: string
          replied_at: string | null
          replied_by: string | null
          status: string
          subject: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_reply?: string | null
          category: string
          created_at?: string
          id?: string
          message: string
          replied_at?: string | null
          replied_by?: string | null
          status?: string
          subject: string
          user_id: string
        }
        Update: {
          admin_reply?: string | null
          category?: string
          created_at?: string
          id?: string
          message?: string
          replied_at?: string | null
          replied_by?: string | null
          status?: string
          subject?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_replied_by_fkey"
            columns: ["replied_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_office_hours: {
        Row: {
          class_id: string
          created_at: string
          ends_at: string
          id: string
          is_booked: boolean
          notes: string | null
          starts_at: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          ends_at: string
          id?: string
          is_booked?: boolean
          notes?: string | null
          starts_at: string
          teacher_id: string
        }
        Update: {
          class_id?: string
          created_at?: string
          ends_at?: string
          id?: string
          is_booked?: boolean
          notes?: string | null
          starts_at?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_office_hours_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_office_hours_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_verifications: {
        Row: {
          created_at: string
          document_path: string | null
          id: string
          notes: string | null
          qualifications: string
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_notes: string | null
          status: string
          teacher_id: string
          tsc_number: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_path?: string | null
          id?: string
          notes?: string | null
          qualifications: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          status?: string
          teacher_id: string
          tsc_number?: string | null
        }
        Update: {
          created_at?: string
          document_path?: string | null
          id?: string
          notes?: string | null
          qualifications?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          status?: string
          teacher_id?: string
          tsc_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "teacher_verifications_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_verifications_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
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
      book_teacher_office_hour: { Args: { _slot_id: string }; Returns: string }
      can_read_classroom_file: { Args: { _name: string }; Returns: boolean }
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
      classroom_file_class_id: { Args: { _name: string }; Returns: string }
      complete_mpesa_payment: {
        Args: { _desc: string; _receipt: string; _tx_id: string }
        Returns: string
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
      admin_record_manual_mpesa_reversal: {
        Args: {
          _payment_id: string
          _reason: string
          _status: string
        }
        Returns: Json
      }
      admin_review_manual_mpesa_payment: {
        Args: {
          _decision: string
          _payment_id: string
          _rejection_reason?: string | null
        }
        Returns: Json
      }
      admin_save_manual_mpesa_settings: {
        Args: {
          _available_methods: string[]
          _instructions: string[]
          _plans: Json
          _recipient_name: string | null
          _recipient_number: string
        }
        Returns: Json
      }
      get_admin_manual_mpesa_data: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_my_manual_mpesa_data: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      record_manual_mpesa_reversal: {
        Args: {
          _admin_id: string
          _payment_id: string
          _reason: string
          _status: string
        }
        Returns: undefined
      }
      review_manual_mpesa_payment: {
        Args: {
          _admin_id: string
          _decision: string
          _payment_id: string
          _rejection_reason: string
        }
        Returns: undefined
      }
      save_manual_mpesa_settings: {
        Args: {
          _admin_id: string
          _available_methods: string[]
          _instructions: string[]
          _plans: Json
          _recipient_name: string
          _recipient_number: string
        }
        Returns: undefined
      }
      submit_assignment: {
        Args: { _answer: string; _assignment_id: string }
        Returns: undefined
      }
      submit_manual_mpesa_payment: {
        Args: {
          _amount_ksh: number
          _description: string
          _payment_reference: string
          _plan_id: string
          _sender_phone: string
          _student_id: string
          _transaction_code: string
        }
        Returns: string
      }
      submit_my_manual_mpesa_payment: {
        Args: {
          _description?: string | null
          _plan_id: string
          _sender_phone: string
          _transaction_code: string
        }
        Returns: Json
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
