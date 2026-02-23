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
      templates: {
        Row: {
          id: string;
          name: string;
          category: string;
          industry: string | null;
          config: Json;
          preview_url: string | null;
          is_premium: boolean;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id: string;
          name: string;
          category: string;
          industry?: string | null;
          config: Json;
          preview_url?: string | null;
          is_premium?: boolean;
          sort_order?: number;
        };
        Update: {
          name?: string;
          category?: string;
          industry?: string | null;
          config?: Json;
          preview_url?: string | null;
          is_premium?: boolean;
          sort_order?: number;
        };
        Relationships: [];
      };
      enrichment_cache: {
        Row: {
          id: string;
          domain: string;
          result: Json;
          created_at: string;
          expires_at: string;
        };
        Insert: {
          id?: string;
          domain: string;
          result: Json;
        };
        Update: {
          domain?: string;
          result?: Json;
          expires_at?: string;
        };
        Relationships: [];
      };
      signature_versions: {
        Row: {
          id: string;
          signature_id: string;
          version: number;
          config: Json;
          html: string | null;
          change_summary: string | null;
          changed_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          signature_id: string;
          version: number;
          config: Json;
          html?: string | null;
          change_summary?: string | null;
          changed_by?: string | null;
        };
        Update: {
          config?: Json;
          html?: string | null;
          change_summary?: string | null;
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
