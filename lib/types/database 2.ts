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
      analytics_events: {
        Row: {
          id: number;
          signature_id: string;
          user_id: string | null;
          org_id: string | null;
          event_type: string;
          link_id: string | null;
          banner_id: string | null;
          campaign_id: string | null;
          recipient_hash: string | null;
          user_agent: string | null;
          device_type: string | null;
          email_client: string | null;
          country: string | null;
          city: string | null;
          timezone: string | null;
          ab_variant: string | null;
          created_at: string;
        };
        Insert: {
          signature_id: string;
          event_type: string;
          user_id?: string | null;
          org_id?: string | null;
          link_id?: string | null;
          banner_id?: string | null;
          campaign_id?: string | null;
          recipient_hash?: string | null;
          user_agent?: string | null;
          device_type?: string | null;
          email_client?: string | null;
          country?: string | null;
          city?: string | null;
          timezone?: string | null;
          ab_variant?: string | null;
        };
        Update: {
          event_type?: string;
          user_agent?: string | null;
          device_type?: string | null;
          email_client?: string | null;
        };
        Relationships: [];
      };
      tracked_links: {
        Row: {
          id: string;
          signature_id: string;
          destination_url: string;
          label: string | null;
          short_code: string;
          utm_source: string | null;
          utm_medium: string | null;
          utm_campaign: string | null;
          clicks: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          signature_id: string;
          destination_url: string;
          short_code: string;
          label?: string | null;
          utm_source?: string | null;
          utm_medium?: string | null;
          utm_campaign?: string | null;
          clicks?: number;
        };
        Update: {
          destination_url?: string;
          label?: string | null;
          clicks?: number;
        };
        Relationships: [];
      };
      banners: {
        Row: {
          id: string;
          user_id: string;
          org_id: string | null;
          signature_id: string | null;
          prompt: string;
          style_preset: string;
          image_url: string;
          thumbnail_url: string | null;
          dimensions: string;
          link_url: string | null;
          alt_text: string | null;
          is_active: boolean;
          ab_variant: string | null;
          ab_test_id: string | null;
          impressions: number;
          clicks: number;
          status: string;
          approved_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          prompt: string;
          image_url: string;
          dimensions: string;
          style_preset?: string;
          org_id?: string | null;
          signature_id?: string | null;
          thumbnail_url?: string | null;
          link_url?: string | null;
          alt_text?: string | null;
          is_active?: boolean;
          ab_variant?: string | null;
          ab_test_id?: string | null;
          status?: string;
        };
        Update: {
          signature_id?: string | null;
          image_url?: string;
          link_url?: string | null;
          alt_text?: string | null;
          is_active?: boolean;
          status?: string;
          impressions?: number;
          clicks?: number;
        };
        Relationships: [];
      };
      dynamic_blocks: {
        Row: {
          id: string;
          user_id: string;
          signature_id: string | null;
          block_type: string;
          config: Json;
          cache_ttl: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          signature_id?: string | null;
          block_type: string;
          config: Json;
          cache_ttl?: number;
        };
        Update: {
          signature_id?: string | null;
          block_type?: string;
          config?: Json;
          cache_ttl?: number;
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
