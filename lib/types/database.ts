export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          email: string | null;
          company: string | null;
          title: string | null;
          avatar_url: string | null;
          plan: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          email?: string | null;
          company?: string | null;
          title?: string | null;
          avatar_url?: string | null;
          plan?: string;
        };
        Update: {
          full_name?: string | null;
          email?: string | null;
          company?: string | null;
          title?: string | null;
          avatar_url?: string | null;
          plan?: string;
        };
        Relationships: [];
      };
      signatures: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          config: Json;
          html: string | null;
          version: number;
          is_default: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name?: string;
          config: Json;
          html?: string | null;
          is_default?: boolean;
        };
        Update: {
          name?: string;
          config?: Json;
          html?: string | null;
          version?: number;
          is_default?: boolean;
        };
        Relationships: [];
      };
    };
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    Views: {};
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    Functions: {};
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    Enums: {};
  };
}
