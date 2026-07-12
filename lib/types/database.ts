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
          phone: string | null;
          website: string | null;
          address: string | null;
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
          phone?: string | null;
          website?: string | null;
          address?: string | null;
          avatar_url?: string | null;
          plan?: string;
        };
        Update: {
          full_name?: string | null;
          email?: string | null;
          company?: string | null;
          title?: string | null;
          phone?: string | null;
          website?: string | null;
          address?: string | null;
          avatar_url?: string | null;
          plan?: string;
        };
        Relationships: [];
      };
      agent_profiles: {
        Row: {
          id: string;
          user_id: string;
          role_title: string;
          role_template: string;
          tone: string;
          authority_level: string;
          work_hours: Json | null;
          brand_voice: string | null;
          banned_phrases: string[] | null;
          icp_definitions: Json | null;
          primary_offer: string | null;
          guardrails: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          role_title?: string;
          role_template?: string;
          tone?: string;
          authority_level?: string;
          work_hours?: Json | null;
          brand_voice?: string | null;
          banned_phrases?: string[] | null;
          icp_definitions?: Json | null;
          primary_offer?: string | null;
          guardrails?: Json | null;
        };
        Update: {
          role_title?: string;
          role_template?: string;
          tone?: string;
          authority_level?: string;
          work_hours?: Json | null;
          brand_voice?: string | null;
          banned_phrases?: string[] | null;
          icp_definitions?: Json | null;
          primary_offer?: string | null;
          guardrails?: Json | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      agent_tasks: {
        Row: {
          id: string;
          user_id: string;
          type: string;
          title: string;
          description: string | null;
          status: string;
          priority: number;
          payload: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: string;
          title: string;
          description?: string | null;
          status?: string;
          priority?: number;
          payload?: Json | null;
        };
        Update: {
          type?: string;
          title?: string;
          description?: string | null;
          status?: string;
          priority?: number;
          payload?: Json | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      agent_runs: {
        Row: {
          id: string;
          user_id: string;
          run_type: string | null;
          started_at: string | null;
          completed_at: string | null;
          start_time: string | null;
          end_time: string | null;
          status: string | null;
          input: Json | null;
          output: Json | null;
          error: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          run_type?: string | null;
          started_at?: string | null;
          completed_at?: string | null;
          start_time?: string | null;
          end_time?: string | null;
          status?: string | null;
          input?: Json | null;
          output?: Json | null;
          error?: string | null;
        };
        Update: {
          run_type?: string | null;
          started_at?: string | null;
          completed_at?: string | null;
          start_time?: string | null;
          end_time?: string | null;
          status?: string | null;
          input?: Json | null;
          output?: Json | null;
          error?: string | null;
        };
        Relationships: [];
      };
      agent_memory: {
        Row: {
          id: string;
          user_id: string;
          memory_type: string;
          key: string;
          value: Json;
          confidence: number;
          source: string | null;
          expires_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          memory_type: string;
          key: string;
          value: Json;
          confidence?: number;
          source?: string | null;
          expires_at?: string | null;
          updated_at?: string;
        };
        Update: {
          memory_type?: string;
          key?: string;
          value?: Json;
          confidence?: number;
          source?: string | null;
          expires_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      organizations: {
        Row: {
          id: string;
          name: string;
          slug: string | null;
          domain: string | null;
          owner_id: string | null;
          logo_url: string | null;
          animated_logo_url: string | null;
          brand_kit: Json | null;
          default_template_id: string | null;
          compliance_rules: Json | null;
          integrations: Json | null;
          timezone: string;
          plan: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug?: string | null;
          domain?: string | null;
          owner_id?: string | null;
          logo_url?: string | null;
          animated_logo_url?: string | null;
          brand_kit?: Json | null;
          default_template_id?: string | null;
          compliance_rules?: Json | null;
          integrations?: Json | null;
          timezone?: string;
          plan?: string | null;
        };
        Update: {
          name?: string;
          slug?: string | null;
          domain?: string | null;
          owner_id?: string | null;
          logo_url?: string | null;
          animated_logo_url?: string | null;
          brand_kit?: Json | null;
          default_template_id?: string | null;
          compliance_rules?: Json | null;
          integrations?: Json | null;
          timezone?: string;
          plan?: string | null;
        };
        Relationships: [];
      };
      departments: {
        Row: {
          id: string;
          org_id: string;
          name: string;
          template_id: string | null;
          brand_overrides: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          name: string;
          template_id?: string | null;
          brand_overrides?: Json | null;
        };
        Update: {
          org_id?: string;
          name?: string;
          template_id?: string | null;
          brand_overrides?: Json | null;
        };
        Relationships: [];
      };
      org_members: {
        Row: {
          id: string;
          org_id: string;
          user_id: string | null;
          department_id: string | null;
          role: string;
          signature_status: string | null;
          last_signature_install: string | null;
          invited_at: string | null;
          joined_at: string | null;
          email: string | null;
          display_name: string | null;
          signature_id: string | null;
          is_active: boolean | null;
        };
        Insert: {
          id?: string;
          org_id: string;
          user_id?: string | null;
          department_id?: string | null;
          role?: string;
          signature_status?: string | null;
          last_signature_install?: string | null;
          invited_at?: string | null;
          joined_at?: string | null;
          email?: string | null;
          display_name?: string | null;
          signature_id?: string | null;
          is_active?: boolean | null;
        };
        Update: {
          org_id?: string;
          user_id?: string | null;
          department_id?: string | null;
          role?: string;
          signature_status?: string | null;
          last_signature_install?: string | null;
          invited_at?: string | null;
          joined_at?: string | null;
          email?: string | null;
          display_name?: string | null;
          signature_id?: string | null;
          is_active?: boolean | null;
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
          is_active: boolean;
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
          is_active?: boolean;
        };
        Update: {
          name?: string;
          config?: Json;
          html?: string | null;
          version?: number;
          is_default?: boolean;
          is_active?: boolean;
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
      account_deletion_audit: {
        Row: {
          id: string;
          user_id: string;
          email_hash: string | null;
          requested_via: string;
          status: string;
          detail: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          email_hash?: string | null;
          requested_via?: string;
          status?: string;
          detail?: Json;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          email_hash?: string | null;
          requested_via?: string;
          status?: string;
          detail?: Json;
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
      daily_signature_stats: {
        Row: {
          day: string;
          signature_id: string;
          user_id: string | null;
          org_id: string | null;
          opens: number;
          unique_opens: number;
          clicks: number;
          unique_clicks: number;
          banner_impressions: number;
          dynamic_impressions: number;
          top_links: Json;
          device_breakdown: Json;
          email_client_breakdown: Json;
          geo_breakdown: Json;
          banner_performance: Json;
          raw_event_count: number;
          recomputed_at: string;
        };
        Insert: {
          day: string;
          signature_id: string;
          user_id?: string | null;
          org_id?: string | null;
          opens?: number;
          unique_opens?: number;
          clicks?: number;
          unique_clicks?: number;
          banner_impressions?: number;
          dynamic_impressions?: number;
          top_links?: Json;
          device_breakdown?: Json;
          email_client_breakdown?: Json;
          geo_breakdown?: Json;
          banner_performance?: Json;
          raw_event_count?: number;
          recomputed_at?: string;
        };
        Update: {
          user_id?: string | null;
          org_id?: string | null;
          opens?: number;
          unique_opens?: number;
          clicks?: number;
          unique_clicks?: number;
          banner_impressions?: number;
          dynamic_impressions?: number;
          top_links?: Json;
          device_breakdown?: Json;
          email_client_breakdown?: Json;
          geo_breakdown?: Json;
          banner_performance?: Json;
          raw_event_count?: number;
          recomputed_at?: string;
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
      signature_clicks: {
        Row: {
          id: string;
          user_id: string | null;
          signature_id: string | null;
          variant_id: string | null;
          timestamp: string | null;
          clicked_at: string | null;
          target_url: string | null;
          tracking_slug: string;
          referrer: string | null;
          user_agent: string | null;
          device_type: string | null;
          ip_address: string | null;
          ip_hash: string | null;
          utm_source: string | null;
          utm_medium: string | null;
          utm_campaign: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          signature_id?: string | null;
          variant_id?: string | null;
          timestamp?: string | null;
          clicked_at?: string | null;
          target_url?: string | null;
          tracking_slug: string;
          referrer?: string | null;
          user_agent?: string | null;
          device_type?: string | null;
          ip_address?: string | null;
          ip_hash?: string | null;
          utm_source?: string | null;
          utm_medium?: string | null;
          utm_campaign?: string | null;
        };
        Update: {
          user_id?: string | null;
          signature_id?: string | null;
          variant_id?: string | null;
          timestamp?: string | null;
          clicked_at?: string | null;
          target_url?: string | null;
          tracking_slug?: string;
          referrer?: string | null;
          user_agent?: string | null;
          device_type?: string | null;
          ip_address?: string | null;
          ip_hash?: string | null;
          utm_source?: string | null;
          utm_medium?: string | null;
          utm_campaign?: string | null;
        };
        Relationships: [];
      };
      campaigns: {
        Row: {
          id: string;
          user_id: string | null;
          org_id: string | null;
          name: string;
          description: string | null;
          content_type: string;
          content_config: Json;
          default_content_config: Json | null;
          schedule_type: string;
          schedule_rules: Json;
          target_scope: string;
          target_ids: string[] | null;
          status: string;
          timezone: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          org_id?: string | null;
          name: string;
          description?: string | null;
          content_type: string;
          content_config: Json;
          default_content_config?: Json | null;
          schedule_type: string;
          schedule_rules: Json;
          target_scope?: string;
          target_ids?: string[] | null;
          status?: string;
          timezone?: string;
        };
        Update: {
          user_id?: string | null;
          org_id?: string | null;
          name?: string;
          description?: string | null;
          content_type?: string;
          content_config?: Json;
          default_content_config?: Json | null;
          schedule_type?: string;
          schedule_rules?: Json;
          target_scope?: string;
          target_ids?: string[] | null;
          status?: string;
          timezone?: string;
        };
        Relationships: [];
      };
      agent_campaigns: {
        Row: {
          id: string;
          user_id: string;
          agent_task_id: string | null;
          name: string;
          channel: string;
          status: string;
          goals: Json;
          audience: Json;
          schedule: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          agent_task_id?: string | null;
          name: string;
          channel?: string;
          status?: string;
          goals?: Json;
          audience?: Json;
          schedule?: Json;
        };
        Update: {
          user_id?: string;
          agent_task_id?: string | null;
          name?: string;
          channel?: string;
          status?: string;
          goals?: Json;
          audience?: Json;
          schedule?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      campaign_variants: {
        Row: {
          id: string;
          campaign_id: string;
          user_id: string;
          name: string;
          subject_line: string | null;
          body_copy: string;
          hook: string | null;
          cta_signature_variant_id: string | null;
          is_control: boolean;
          weight: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          campaign_id: string;
          user_id: string;
          name: string;
          subject_line?: string | null;
          body_copy: string;
          hook?: string | null;
          cta_signature_variant_id?: string | null;
          is_control?: boolean;
          weight?: number;
        };
        Update: {
          campaign_id?: string;
          user_id?: string;
          name?: string;
          subject_line?: string | null;
          body_copy?: string;
          hook?: string | null;
          cta_signature_variant_id?: string | null;
          is_control?: boolean;
          weight?: number;
        };
        Relationships: [];
      };
      signature_variants: {
        Row: {
          id: string;
          user_id: string;
          signature_id: string;
          name: string;
          variant_type: string;
          html: string;
          cta_type: string | null;
          cta_label: string | null;
          cta_destination_url: string | null;
          tracking_slug: string | null;
          is_active: boolean;
          is_control: boolean;
          weight: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          signature_id: string;
          name: string;
          variant_type?: string;
          html: string;
          cta_type?: string | null;
          cta_label?: string | null;
          cta_destination_url?: string | null;
          tracking_slug?: string | null;
          is_active?: boolean;
          is_control?: boolean;
          weight?: number;
        };
        Update: {
          user_id?: string;
          signature_id?: string;
          name?: string;
          variant_type?: string;
          html?: string;
          cta_type?: string | null;
          cta_label?: string | null;
          cta_destination_url?: string | null;
          tracking_slug?: string | null;
          is_active?: boolean;
          is_control?: boolean;
          weight?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string | null;
          type: string;
          title: string;
          body: string | null;
          action_url: string | null;
          metadata: Json | null;
          is_read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          type: string;
          title: string;
          body?: string | null;
          action_url?: string | null;
          metadata?: Json | null;
          is_read?: boolean;
        };
        Update: {
          user_id?: string | null;
          type?: string;
          title?: string;
          body?: string | null;
          action_url?: string | null;
          metadata?: Json | null;
          is_read?: boolean;
        };
        Relationships: [];
      };
      automation_rules: {
        Row: {
          id: string;
          user_id: string | null;
          org_id: string | null;
          rule_type: string;
          config: Json;
          is_active: boolean;
          last_triggered_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          org_id?: string | null;
          rule_type: string;
          config: Json;
          is_active?: boolean;
          last_triggered_at?: string | null;
        };
        Update: {
          user_id?: string | null;
          org_id?: string | null;
          rule_type?: string;
          config?: Json;
          is_active?: boolean;
          last_triggered_at?: string | null;
        };
        Relationships: [];
      };
      experiment_results: {
        Row: {
          id: string;
          user_id: string | null;
          experiment_type: string;
          experiment_id: string;
          control_variant_id: string | null;
          winner_variant_id: string | null;
          control_ctr: number | null;
          variant_ctr: number | null;
          uplift: number | null;
          is_significant: boolean;
          sample_size: number | null;
          evaluated_at: string;
          status: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          experiment_type: string;
          experiment_id: string;
          control_variant_id?: string | null;
          winner_variant_id?: string | null;
          control_ctr?: number | null;
          variant_ctr?: number | null;
          uplift?: number | null;
          is_significant?: boolean;
          sample_size?: number | null;
          evaluated_at?: string;
          status?: string;
        };
        Update: {
          user_id?: string | null;
          experiment_type?: string;
          experiment_id?: string;
          control_variant_id?: string | null;
          winner_variant_id?: string | null;
          control_ctr?: number | null;
          variant_ctr?: number | null;
          uplift?: number | null;
          is_significant?: boolean;
          sample_size?: number | null;
          evaluated_at?: string;
          status?: string;
        };
        Relationships: [];
      };
      animated_assets: {
        Row: {
          id: string;
          user_id: string;
          source_image_url: string | null;
          animated_gif_url: string | null;
          static_fallback_url: string | null;
          first_frame_url: string | null;
          width: number | null;
          height: number | null;
          byte_size: number | null;
          frame_count: number | null;
          duration_ms: number | null;
          status: string;
          provider: string | null;
          provider_metadata: Json;
          moderation_state: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          source_image_url?: string | null;
          animated_gif_url?: string | null;
          static_fallback_url?: string | null;
          first_frame_url?: string | null;
          width?: number | null;
          height?: number | null;
          byte_size?: number | null;
          frame_count?: number | null;
          duration_ms?: number | null;
          status?: string;
          provider?: string | null;
          provider_metadata?: Json;
          moderation_state?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          source_image_url?: string | null;
          animated_gif_url?: string | null;
          static_fallback_url?: string | null;
          first_frame_url?: string | null;
          width?: number | null;
          height?: number | null;
          byte_size?: number | null;
          frame_count?: number | null;
          duration_ms?: number | null;
          status?: string;
          provider?: string | null;
          provider_metadata?: Json;
          moderation_state?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      banners: {
        Row: {
          id: string;
          user_id: string;
          org_id: string | null;
          signature_id: string | null;
          name: string | null;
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
          copy_headline: string | null;
          copy_subtext: string | null;
          copy_cta: string | null;
          copy_variants: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name?: string | null;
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
          copy_headline?: string | null;
          copy_subtext?: string | null;
          copy_cta?: string | null;
          copy_variants?: Json | null;
          status?: string;
        };
        Update: {
          signature_id?: string | null;
          name?: string | null;
          image_url?: string;
          link_url?: string | null;
          alt_text?: string | null;
          is_active?: boolean;
          ab_variant?: string | null;
          ab_test_id?: string | null;
          copy_headline?: string | null;
          copy_subtext?: string | null;
          copy_cta?: string | null;
          copy_variants?: Json | null;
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
      integrations: {
        Row: {
          id: string;
          user_id: string | null;
          org_id: string | null;
          provider: string;
          config: Json;
          status: string;
          last_sync_at: string | null;
          error_message: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          org_id?: string | null;
          provider: string;
          config?: Json;
          status?: string;
          last_sync_at?: string | null;
          error_message?: string | null;
        };
        Update: {
          provider?: string;
          config?: Json;
          status?: string;
          last_sync_at?: string | null;
          error_message?: string | null;
        };
        Relationships: [];
      };
      signature_impressions: {
        Row: {
          id: string;
          variant_id: string;
          user_id: string;
          viewed_at: string;
        };
        Insert: {
          id?: string;
          variant_id: string;
          user_id: string;
          viewed_at?: string;
        };
        Update: {
          variant_id?: string;
          user_id?: string;
          viewed_at?: string;
        };
        Relationships: [];
      };
      crm_events_queue: {
        Row: {
          id: string;
          user_id: string;
          integration_id: string | null;
          event_type: string;
          payload: Json;
          status: string;
          retry_count: number;
          created_at: string;
          processed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          integration_id?: string | null;
          event_type: string;
          payload: Json;
          status?: string;
          retry_count?: number;
          created_at?: string;
          processed_at?: string | null;
        };
        Update: {
          integration_id?: string | null;
          event_type?: string;
          payload?: Json;
          status?: string;
          retry_count?: number;
          processed_at?: string | null;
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
