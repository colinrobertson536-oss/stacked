export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      books: {
        Row: {
          author: string;
          cover_url: string | null;
          created_at: string;
          current_page: number;
          custom_shelves: string[];
          date_added: string;
          date_finished: string | null;
          date_started: string | null;
          favorite: boolean;
          genres: string[];
          goodreads_id: string | null;
          id: string;
          isbn: string | null;
          isbn13: string | null;
          ol_key: string | null;
          page_count: number | null;
          rating: number | null;
          review: string | null;
          series_name: string | null;
          series_number: number | null;
          status: string;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          author?: string;
          cover_url?: string | null;
          created_at?: string;
          current_page?: number;
          custom_shelves?: string[];
          date_added?: string;
          date_finished?: string | null;
          date_started?: string | null;
          favorite?: boolean;
          genres?: string[];
          goodreads_id?: string | null;
          id?: string;
          isbn?: string | null;
          isbn13?: string | null;
          ol_key?: string | null;
          page_count?: number | null;
          rating?: number | null;
          review?: string | null;
          series_name?: string | null;
          series_number?: number | null;
          status?: string;
          title: string;
          user_id?: string;
        };
        Update: {
          author?: string;
          cover_url?: string | null;
          created_at?: string;
          current_page?: number;
          custom_shelves?: string[];
          date_added?: string;
          date_finished?: string | null;
          date_started?: string | null;
          favorite?: boolean;
          genres?: string[];
          goodreads_id?: string | null;
          id?: string;
          isbn?: string | null;
          isbn13?: string | null;
          ol_key?: string | null;
          page_count?: number | null;
          rating?: number | null;
          review?: string | null;
          series_name?: string | null;
          series_number?: number | null;
          status?: string;
          title?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      club_members: {
        Row: {
          club_id: string;
          joined_at: string;
          role: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          joined_at?: string;
          role?: string;
          user_id?: string;
        };
        Update: {
          club_id?: string;
          joined_at?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "club_members_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      clubs: {
        Row: {
          created_at: string;
          current_author: string | null;
          current_cover: string | null;
          current_title: string | null;
          id: string;
          invite_code: string;
          name: string;
          owner_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          current_author?: string | null;
          current_cover?: string | null;
          current_title?: string | null;
          id?: string;
          invite_code: string;
          name: string;
          owner_id?: string;
        };
        Update: {
          created_at?: string;
          current_author?: string | null;
          current_cover?: string | null;
          current_title?: string | null;
          id?: string;
          invite_code?: string;
          name?: string;
          owner_id?: string;
        };
        Relationships: [];
      };
      custom_shelves: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      decorations: {
        Row: {
          created_at: string;
          id: string;
          kind: string;
          shelf_key: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          kind: string;
          shelf_key: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          kind?: string;
          shelf_key?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      feedback: {
        Row: {
          created_at: string;
          device: string | null;
          email: string | null;
          id: string;
          kind: string;
          message: string;
          page: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          device?: string | null;
          email?: string | null;
          id?: string;
          kind?: string;
          message: string;
          page?: string | null;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          device?: string | null;
          email?: string | null;
          id?: string;
          kind?: string;
          message?: string;
          page?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      posts: {
        Row: {
          author_id: string;
          body: string;
          club_id: string;
          created_at: string;
          edited_at: string | null;
          id: string;
          spoiler_chapter: number | null;
          thread_id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string;
          body: string;
          club_id: string;
          created_at?: string;
          edited_at?: string | null;
          id?: string;
          spoiler_chapter?: number | null;
          thread_id: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          club_id?: string;
          created_at?: string;
          edited_at?: string | null;
          id?: string;
          spoiler_chapter?: number | null;
          thread_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "posts_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "posts_thread_id_fkey";
            columns: ["thread_id"];
            isOneToOne: false;
            referencedRelation: "threads";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar: string;
          created_at: string;
          display_name: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          avatar?: string;
          created_at?: string;
          display_name?: string;
          user_id?: string;
        };
        Update: {
          avatar?: string;
          created_at?: string;
          display_name?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      quotes: {
        Row: {
          book_id: string;
          created_at: string;
          id: string;
          page: number | null;
          text: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          book_id: string;
          created_at?: string;
          id?: string;
          page?: number | null;
          text: string;
          user_id?: string;
        };
        Update: {
          book_id?: string;
          created_at?: string;
          id?: string;
          page?: number | null;
          text?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "quotes_book_id_fkey";
            columns: ["book_id"];
            isOneToOne: false;
            referencedRelation: "books";
            referencedColumns: ["id"];
          },
        ];
      };
      reactions: {
        Row: {
          emoji: string;
          post_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          emoji: string;
          post_id: string;
          user_id?: string;
        };
        Update: {
          emoji?: string;
          post_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reactions_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
        ];
      };
      reader_settings: {
        Row: {
          love_notes: NonNullable<Json>;
          seen_milestones: number[];
          updated_at: string;
          user_id: string;
          yearly_goal: number;
        };
        ComputedFields: never;
        Insert: {
          love_notes?: NonNullable<Json>;
          seen_milestones?: number[];
          updated_at?: string;
          user_id?: string;
          yearly_goal?: number;
        };
        Update: {
          love_notes?: NonNullable<Json>;
          seen_milestones?: number[];
          updated_at?: string;
          user_id?: string;
          yearly_goal?: number;
        };
        Relationships: [];
      };
      reading_sessions: {
        Row: {
          book_id: string | null;
          created_at: string;
          duration_seconds: number;
          id: string;
          pages_read: number;
          session_date: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          book_id?: string | null;
          created_at?: string;
          duration_seconds?: number;
          id?: string;
          pages_read?: number;
          session_date?: string;
          user_id?: string;
        };
        Update: {
          book_id?: string | null;
          created_at?: string;
          duration_seconds?: number;
          id?: string;
          pages_read?: number;
          session_date?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reading_sessions_book_id_fkey";
            columns: ["book_id"];
            isOneToOne: false;
            referencedRelation: "books";
            referencedColumns: ["id"];
          },
        ];
      };
      thread_reads: {
        Row: {
          last_read_at: string;
          thread_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          last_read_at?: string;
          thread_id: string;
          user_id?: string;
        };
        Update: {
          last_read_at?: string;
          thread_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "thread_reads_thread_id_fkey";
            columns: ["thread_id"];
            isOneToOne: false;
            referencedRelation: "threads";
            referencedColumns: ["id"];
          },
        ];
      };
      threads: {
        Row: {
          author_id: string;
          chapter: number | null;
          club_id: string;
          created_at: string;
          id: string;
          last_post_at: string;
          pinned: boolean;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string;
          chapter?: number | null;
          club_id: string;
          created_at?: string;
          id?: string;
          last_post_at?: string;
          pinned?: boolean;
          title: string;
        };
        Update: {
          author_id?: string;
          chapter?: number | null;
          club_id?: string;
          created_at?: string;
          id?: string;
          last_post_at?: string;
          pinned?: boolean;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "threads_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      create_club: {
        Args: { p_name: string };
        Returns: {
          created_at: string;
          current_author: string | null;
          current_cover: string | null;
          current_title: string | null;
          id: string;
          invite_code: string;
          name: string;
          owner_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "clubs";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      is_club_member: { Args: { cid: string }; Returns: boolean };
      is_club_owner: { Args: { cid: string }; Returns: boolean };
      join_club: {
        Args: { p_code: string };
        Returns: {
          created_at: string;
          current_author: string | null;
          current_cover: string | null;
          current_title: string | null;
          id: string;
          invite_code: string;
          name: string;
          owner_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "clubs";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      leave_club: { Args: { p_club: string }; Returns: undefined };
      shares_club: { Args: { other: string }; Returns: boolean };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
