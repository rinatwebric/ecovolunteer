/**
 * Hand-written Database types mirroring supabase/schema.sql.
 * (Regenerate with `supabase gen types typescript` when the schema changes.)
 */

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          name: string;
          city: string | null;
          avatar_url: string | null;
          points_total: number;
          points_week: number;
          points_month: number;
          week_key: string;
          month_key: string;
          is_admin: boolean;
          created_at: string;
        };
        Insert: {
          id: string;
          username: string;
          name: string;
          city?: string | null;
          avatar_url?: string | null;
          points_total?: number;
          points_week?: number;
          points_month?: number;
          week_key?: string;
          month_key?: string;
          is_admin?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          username?: string;
          name?: string;
          city?: string | null;
          avatar_url?: string | null;
          points_total?: number;
          points_week?: number;
          points_month?: number;
          week_key?: string;
          month_key?: string;
          is_admin?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      events: {
        Row: {
          id: string;
          title: string;
          description: string;
          category: string;
          start_at: string;
          end_at: string;
          lat: number;
          lng: number;
          address: string | null;
          image_url: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          description: string;
          category: string;
          start_at: string;
          end_at: string;
          lat: number;
          lng: number;
          address?: string | null;
          image_url?: string | null;
          created_by: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          description?: string;
          category?: string;
          start_at?: string;
          end_at?: string;
          lat?: number;
          lng?: number;
          address?: string | null;
          image_url?: string | null;
          created_by?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "events_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      tasks: {
        Row: {
          id: string;
          event_id: string;
          title: string;
          description: string;
          points: number;
        };
        Insert: {
          id?: string;
          event_id: string;
          title: string;
          description: string;
          points: number;
        };
        Update: {
          id?: string;
          event_id?: string;
          title?: string;
          description?: string;
          points?: number;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          }
        ];
      };
      event_participants: {
        Row: {
          id: string;
          event_id: string;
          user_id: string;
          status: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          user_id: string;
          status?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          event_id?: string;
          user_id?: string;
          status?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "event_participants_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "event_participants_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      reports: {
        Row: {
          id: string;
          user_id: string;
          event_id: string;
          task_id: string;
          comment: string;
          photo_urls: string[];
          geo_lat: number | null;
          geo_lng: number | null;
          moderation_status: string;
          moderation_reason: string | null;
          points_awarded: number | null;
          moderated_by: string | null;
          moderated_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          event_id: string;
          task_id: string;
          comment?: string;
          photo_urls?: string[];
          geo_lat?: number | null;
          geo_lng?: number | null;
          moderation_status?: string;
          moderation_reason?: string | null;
          points_awarded?: number | null;
          moderated_by?: string | null;
          moderated_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          event_id?: string;
          task_id?: string;
          comment?: string;
          photo_urls?: string[];
          geo_lat?: number | null;
          geo_lng?: number | null;
          moderation_status?: string;
          moderation_reason?: string | null;
          points_awarded?: number | null;
          moderated_by?: string | null;
          moderated_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reports_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_moderated_by_fkey";
            columns: ["moderated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          }
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      moderate_report: {
        Args: {
          p_report_id: string;
          p_approve: boolean;
          p_reason: string | null;
        };
        Returns: Database["public"]["Tables"]["reports"]["Row"];
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
