-- ============================================================
-- Email Siggy — Full Initial Schema
-- Phase 0: All tables, indexes, RLS policies
-- ============================================================

-- ============================================================
-- CORE USER & AUTH
-- ============================================================

CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  email TEXT,
  company TEXT,
  title TEXT,
  pronouns TEXT,
  credentials TEXT,
  avatar_url TEXT,
  phone TEXT,
  website TEXT,
  address TEXT,
  plan TEXT DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'business', 'enterprise')),
  plan_expires_at TIMESTAMPTZ,
  onboarding_completed BOOLEAN DEFAULT false,
  enrichment_data JSONB,
  enrichment_updated_at TIMESTAMPTZ,
  notification_preferences JSONB DEFAULT '{"weekly_digest": true, "milestone_alerts": true, "stale_alerts": true}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- ORGANIZATIONS (Business/Enterprise)
-- ============================================================

CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  domain TEXT,
  owner_id UUID REFERENCES profiles(id),
  logo_url TEXT,
  animated_logo_url TEXT,
  brand_kit JSONB NOT NULL DEFAULT '{}',
  default_template_id TEXT,
  compliance_rules JSONB DEFAULT '{}',
  integrations JSONB DEFAULT '{}',
  timezone TEXT DEFAULT 'America/New_York',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TRIGGER organizations_updated_at
  BEFORE UPDATE ON organizations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TABLE departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  template_id TEXT,
  brand_overrides JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE org_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  role TEXT DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'dept_admin', 'member')),
  signature_status TEXT DEFAULT 'pending' CHECK (signature_status IN ('pending', 'active', 'stale', 'non_compliant')),
  last_signature_install TIMESTAMPTZ,
  invited_at TIMESTAMPTZ DEFAULT NOW(),
  joined_at TIMESTAMPTZ,
  UNIQUE(org_id, user_id)
);

-- ============================================================
-- SIGNATURES
-- ============================================================

CREATE TABLE signatures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  config JSONB NOT NULL,
  html TEXT,
  is_active BOOLEAN DEFAULT false,
  template_id TEXT,
  version INTEGER DEFAULT 1,
  last_deployed_at TIMESTAMPTZ,
  schedule_config JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TRIGGER signatures_updated_at
  BEFORE UPDATE ON signatures
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE INDEX idx_signatures_user_active ON signatures(user_id, is_active);

CREATE TABLE signature_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  signature_id UUID REFERENCES signatures(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  config JSONB NOT NULL,
  html TEXT,
  change_summary TEXT,
  changed_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TEMPLATES
-- ============================================================

CREATE TABLE templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  industry TEXT,
  config JSONB NOT NULL,
  preview_url TEXT,
  is_premium BOOLEAN DEFAULT false,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- BANNERS (Nano Banana)
-- ============================================================

CREATE TABLE banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  signature_id UUID REFERENCES signatures(id) ON DELETE SET NULL,
  prompt TEXT NOT NULL,
  style_preset TEXT DEFAULT 'professional',
  image_url TEXT NOT NULL,
  thumbnail_url TEXT,
  dimensions TEXT NOT NULL,
  link_url TEXT,
  alt_text TEXT,
  is_active BOOLEAN DEFAULT true,
  ab_variant TEXT,
  ab_test_id UUID,
  impressions INTEGER DEFAULT 0,
  clicks INTEGER DEFAULT 0,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'scheduled', 'expired', 'draft', 'pending_approval')),
  approved_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_banners_sig_ab ON banners(signature_id, is_active);

-- ============================================================
-- CAMPAIGNS & SCHEDULING
-- ============================================================

CREATE TABLE campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT,
  content_type TEXT NOT NULL CHECK (content_type IN ('banner', 'announcement', 'cta', 'full_signature')),
  content_config JSONB NOT NULL,
  default_content_config JSONB,
  schedule_type TEXT NOT NULL CHECK (schedule_type IN ('one_time', 'recurring', 'rotating')),
  schedule_rules JSONB NOT NULL,
  target_scope TEXT DEFAULT 'self' CHECK (target_scope IN ('self', 'team', 'department', 'org')),
  target_ids UUID[],
  status TEXT DEFAULT 'scheduled' CHECK (status IN ('draft', 'scheduled', 'active', 'completed', 'paused')),
  timezone TEXT DEFAULT 'America/New_York',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TRIGGER campaigns_updated_at
  BEFORE UPDATE ON campaigns
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- ANALYTICS
-- ============================================================

CREATE TABLE analytics_events (
  id BIGSERIAL PRIMARY KEY,
  signature_id UUID NOT NULL,
  user_id UUID,
  org_id UUID,
  event_type TEXT NOT NULL CHECK (event_type IN ('open', 'click', 'banner_impression', 'banner_click', 'qr_scan')),
  link_id UUID,
  banner_id UUID,
  campaign_id UUID,
  recipient_hash TEXT,
  user_agent TEXT,
  device_type TEXT,
  email_client TEXT,
  country TEXT,
  city TEXT,
  timezone TEXT,
  ab_variant TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_analytics_sig_date ON analytics_events(signature_id, created_at);
CREATE INDEX idx_analytics_org_date ON analytics_events(org_id, created_at);
CREATE INDEX idx_analytics_event_type ON analytics_events(event_type, created_at);
CREATE INDEX idx_analytics_campaign ON analytics_events(campaign_id, created_at);
CREATE INDEX idx_analytics_user_date ON analytics_events(user_id, created_at);

-- Materialized view for fast dashboard queries
CREATE MATERIALIZED VIEW analytics_daily AS
SELECT
  date_trunc('day', created_at) AS day,
  signature_id,
  user_id,
  org_id,
  event_type,
  email_client,
  device_type,
  country,
  campaign_id,
  ab_variant,
  COUNT(*) AS event_count,
  COUNT(DISTINCT recipient_hash) AS unique_count
FROM analytics_events
GROUP BY 1, 2, 3, 4, 5, 6, 7, 8, 9, 10;

CREATE UNIQUE INDEX idx_analytics_daily_unique
  ON analytics_daily(day, signature_id, event_type, email_client, device_type, country, campaign_id, ab_variant);

-- ============================================================
-- TRACKED LINKS
-- ============================================================

CREATE TABLE tracked_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  signature_id UUID REFERENCES signatures(id) ON DELETE CASCADE,
  destination_url TEXT NOT NULL,
  label TEXT,
  short_code TEXT UNIQUE NOT NULL,
  utm_source TEXT DEFAULT 'email_siggy',
  utm_medium TEXT DEFAULT 'email_signature',
  utm_campaign TEXT,
  clicks INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- DYNAMIC CONTENT BLOCKS
-- ============================================================

CREATE TABLE dynamic_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  signature_id UUID REFERENCES signatures(id) ON DELETE SET NULL,
  block_type TEXT NOT NULL CHECK (block_type IN ('countdown', 'testimonial_rotator', 'meeting_scheduler', 'qr_code', 'video_thumb')),
  config JSONB NOT NULL,
  cache_ttl INTEGER DEFAULT 300,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TRIGGER dynamic_blocks_updated_at
  BEFORE UPDATE ON dynamic_blocks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- INTEGRATIONS
-- ============================================================

CREATE TABLE integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  provider TEXT NOT NULL,
  credentials JSONB NOT NULL,
  config JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT true,
  last_sync_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- NOTIFICATIONS & AUTOMATIONS
-- ============================================================

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  action_url TEXT,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE automation_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  rule_type TEXT NOT NULL,
  config JSONB NOT NULL,
  is_active BOOLEAN DEFAULT true,
  last_triggered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE signatures ENABLE ROW LEVEL SECURITY;
ALTER TABLE signature_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE tracked_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE dynamic_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE automation_rules ENABLE ROW LEVEL SECURITY;

-- Profiles: users can read/update their own profile
CREATE POLICY "Users can view own profile" ON profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

-- Organizations: members can read, owners/admins can modify
CREATE POLICY "Org members can view org" ON organizations
  FOR SELECT USING (
    id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid())
  );
CREATE POLICY "Org owners can update org" ON organizations
  FOR UPDATE USING (owner_id = auth.uid());
CREATE POLICY "Authenticated users can create orgs" ON organizations
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Departments: org members can read, admins can modify
CREATE POLICY "Org members can view departments" ON departments
  FOR SELECT USING (
    org_id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid())
  );
CREATE POLICY "Org admins can manage departments" ON departments
  FOR ALL USING (
    org_id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid() AND role IN ('owner', 'admin'))
  );

-- Org members: members can view, admins can manage
CREATE POLICY "Org members can view members" ON org_members
  FOR SELECT USING (
    org_id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid())
  );
CREATE POLICY "Org admins can manage members" ON org_members
  FOR ALL USING (
    org_id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid() AND role IN ('owner', 'admin'))
  );

-- Signatures: users can manage own, org members can view org signatures
CREATE POLICY "Users can manage own signatures" ON signatures
  FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Org members can view org signatures" ON signatures
  FOR SELECT USING (
    org_id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid())
  );

-- Signature versions: same as signatures
CREATE POLICY "Users can view own signature versions" ON signature_versions
  FOR SELECT USING (
    signature_id IN (SELECT id FROM signatures WHERE user_id = auth.uid())
  );

-- Templates: everyone can read
CREATE POLICY "Anyone can view templates" ON templates
  FOR SELECT USING (true);

-- Banners: users manage own, org members view org banners
CREATE POLICY "Users can manage own banners" ON banners
  FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Org members can view org banners" ON banners
  FOR SELECT USING (
    org_id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid())
  );

-- Campaigns: users manage own, org admins manage org campaigns
CREATE POLICY "Users can manage own campaigns" ON campaigns
  FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Org members can view org campaigns" ON campaigns
  FOR SELECT USING (
    org_id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid())
  );

-- Analytics: users can read own, org members can read org
CREATE POLICY "Users can view own analytics" ON analytics_events
  FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Org members can view org analytics" ON analytics_events
  FOR SELECT USING (
    org_id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid())
  );
-- Analytics insert is done by service role (edge functions/workers)

-- Tracked links: follow signature ownership
CREATE POLICY "Users can manage own tracked links" ON tracked_links
  FOR ALL USING (
    signature_id IN (SELECT id FROM signatures WHERE user_id = auth.uid())
  );

-- Dynamic blocks: users manage own
CREATE POLICY "Users can manage own dynamic blocks" ON dynamic_blocks
  FOR ALL USING (user_id = auth.uid());

-- Integrations: users manage own
CREATE POLICY "Users can manage own integrations" ON integrations
  FOR ALL USING (user_id = auth.uid());

-- Notifications: users read own
CREATE POLICY "Users can manage own notifications" ON notifications
  FOR ALL USING (user_id = auth.uid());

-- Automation rules: users manage own
CREATE POLICY "Users can manage own automation rules" ON automation_rules
  FOR ALL USING (user_id = auth.uid());
