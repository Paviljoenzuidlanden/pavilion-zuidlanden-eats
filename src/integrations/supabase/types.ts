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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      availability: {
        Row: {
          created_at: string
          date: string
          end_time: string
          id: string
          note: string | null
          start_time: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          end_time: string
          id?: string
          note?: string | null
          start_time: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          date?: string
          end_time?: string
          id?: string
          note?: string | null
          start_time?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      event_signups: {
        Row: {
          created_at: string
          email: string
          event_date: string
          event_title: string
          id: string
          name: string
          phone: string | null
          reserve: boolean
          team_name: string | null
          team_size: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          event_date: string
          event_title: string
          id?: string
          name: string
          phone?: string | null
          reserve?: boolean
          team_name?: string | null
          team_size?: number | null
        }
        Update: {
          created_at?: string
          email?: string
          event_date?: string
          event_title?: string
          id?: string
          name?: string
          phone?: string | null
          reserve?: boolean
          team_name?: string | null
          team_size?: number | null
        }
        Relationships: []
      }
      internal_agenda: {
        Row: {
          agreements: string | null
          created_at: string
          email: string | null
          end_time: string | null
          event_date: string | null
          guests: number | null
          id: string
          kind: string
          message: string | null
          name: string | null
          occasion: string | null
          phone: string | null
          quote_amount: number | null
          source: string
          start_time: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agreements?: string | null
          created_at?: string
          email?: string | null
          end_time?: string | null
          event_date?: string | null
          guests?: number | null
          id?: string
          kind?: string
          message?: string | null
          name?: string | null
          occasion?: string | null
          phone?: string | null
          quote_amount?: number | null
          source?: string
          start_time?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          agreements?: string | null
          created_at?: string
          email?: string | null
          end_time?: string | null
          event_date?: string | null
          guests?: number | null
          id?: string
          kind?: string
          message?: string | null
          name?: string | null
          occasion?: string | null
          phone?: string | null
          quote_amount?: number | null
          source?: string
          start_time?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          created_at: string
          customer_address: string
          customer_name: string
          customer_phone: string
          id: string
          items: NonNullable<Json>
          time_slot: string
          total_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_address: string
          customer_name: string
          customer_phone: string
          id?: string
          items: NonNullable<Json>
          time_slot: string
          total_price: number
        }
        Update: {
          created_at?: string
          customer_address?: string
          customer_name?: string
          customer_phone?: string
          id?: string
          items?: NonNullable<Json>
          time_slot?: string
          total_price?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          email: string
          iban: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          email: string
          iban?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          email?: string
          iban?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      quote_arrangements: {
        Row: {
          created_at: string
          drinks_text: string | null
          id: string
          intro: string | null
          items: NonNullable<Json>
          name: string
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          drinks_text?: string | null
          id?: string
          intro?: string | null
          items?: NonNullable<Json>
          name: string
          notes?: string | null
        }
        Update: {
          created_at?: string
          drinks_text?: string | null
          id?: string
          intro?: string | null
          items?: NonNullable<Json>
          name?: string
          notes?: string | null
        }
        Relationships: []
      }
      quote_publications: {
        Row: {
          access_token: string
          created_at: string
          expires_at: string
          id: string
          quote_id: string
          sent_at: string | null
          snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          access_token: string
          created_at?: string
          expires_at?: string
          id: string
          quote_id: string
          sent_at?: string | null
          snapshot: NonNullable<Json>
        }
        Update: {
          access_token?: string
          created_at?: string
          expires_at?: string
          id?: string
          quote_id?: string
          sent_at?: string | null
          snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "quote_publications_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          agenda_id: string | null
          client_email: string | null
          client_name: string
          created_at: string
          drink_tokens_per_guest: number
          drinks_text: string | null
          end_time: string | null
          event_date: string | null
          guests_count: number
          guests_text: string | null
          id: string
          intro: string | null
          items: NonNullable<Json>
          location: string
          notes: string | null
          occasion: string | null
          quote_number: string
          sent_at: string | null
          signed_by: string
          start_time: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agenda_id?: string | null
          client_email?: string | null
          client_name?: string
          created_at?: string
          drink_tokens_per_guest?: number
          drinks_text?: string | null
          end_time?: string | null
          event_date?: string | null
          guests_count?: number
          guests_text?: string | null
          id?: string
          intro?: string | null
          items?: NonNullable<Json>
          location?: string
          notes?: string | null
          occasion?: string | null
          quote_number: string
          sent_at?: string | null
          signed_by?: string
          start_time?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          agenda_id?: string | null
          client_email?: string | null
          client_name?: string
          created_at?: string
          drink_tokens_per_guest?: number
          drinks_text?: string | null
          end_time?: string | null
          event_date?: string | null
          guests_count?: number
          guests_text?: string | null
          id?: string
          intro?: string | null
          items?: NonNullable<Json>
          location?: string
          notes?: string | null
          occasion?: string | null
          quote_number?: string
          sent_at?: string | null
          signed_by?: string
          start_time?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quotes_agenda_id_fkey"
            columns: ["agenda_id"]
            isOneToOne: false
            referencedRelation: "internal_agenda"
            referencedColumns: ["id"]
          },
        ]
      }
      shifts: {
        Row: {
          created_at: string
          date: string
          end_time: string
          id: string
          note: string | null
          published: boolean
          start_time: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          end_time: string
          id?: string
          note?: string | null
          published?: boolean
          start_time: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          date?: string
          end_time?: string
          id?: string
          note?: string | null
          published?: boolean
          start_time?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      work_hours: {
        Row: {
          created_at: string
          date: string
          end_time: string
          id: string
          note: string | null
          start_time: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          end_time: string
          id?: string
          note?: string | null
          start_time: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          date?: string
          end_time?: string
          id?: string
          note?: string | null
          start_time?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_slot_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          order_count: number
          time_slot: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      place_order: {
        Args: {
          _address: string
          _items: Json
          _name: string
          _phone: string
          _time_slot: string
          _total_price: number
        }
        Returns: string
      }
      quiz_team_count: {
        Args: { _event_date: string; _event_title: string }
        Returns: number
      }
      register_quiz_team: {
        Args: {
          _email: string
          _event_date: string
          _event_title: string
          _name: string
          _phone: string
          _team_name: string
          _team_size: number
        }
        Returns: string
      }
      set_quiz_team_admission: {
        Args: { _admitted: boolean; _signup_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "staff"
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
      app_role: ["admin", "staff"],
    },
  },
} as const
