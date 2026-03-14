# email-signature-generator-analytics-too-ios
email-signature-generator-analytics-too-ios
# Email Siggy — Product Requirements Document V2
## "Signatures that sell." 🚬

**Version:** 2.0
**Author:** Spencer Steliga
**Date:** February 19, 2026
**Build Tool:** Claude Code
**Platform:** iOS (React Native w/ Expo) → Web → Android

## Current Implementation Snapshot (March 12, 2026)

This document contains both product vision and implementation details. For release and execution decisions, use the implementation-truth docs first:

- `docs/FEATURE_STATUS_MATRIX.md`
- `docs/EDGE_FUNCTION_PARITY_MATRIX.md`
- `docs/SUPABASE_FUNCTIONS_RUNBOOK.md`

Canonical project tracker for implementation status: Linear `DRA-130` (Phase 3 gate) and linked issues.

---

## 1. EXECUTIVE SUMMARY

Email Siggy is the world's most advanced email signature platform — a mobile-first iOS app that generates pixel-perfect, analytics-tracked, AI-powered email signatures with embedded banner ads, automated social enrichment, animated logos, intelligent scheduling, and full organizational deployment.

Every email you send becomes a trackable, convertible, dynamically-updated billboard. No other tool does this.

**Target: $1,500 MRR by Day 30. $10K MRR by Day 90.**

**What makes this different from everything else on Earth:**
- **Nano Banana AI Engine** — Text prompt → 4 banner creatives in your brand colors. Swap banners without reinstalling signatures.
- **Social Intelligence Engine** — Auto-enriches signatures with social profiles, headshots, and company data from LinkedIn/domain scraping. Individual OR company level.
- **Animated Logo Engine** — Upload a static logo → we generate a subtle, email-safe animated GIF version with smart first-frame fallback.
- **Analytics That Act** — Not just dashboards. Automated responses: low CTR → auto-suggest new banner. High performer → auto-promote across team. Weekly digest → Slack/email.
- **Organization Command Center** — Company-wide signature deployment, brand enforcement, department templates, role-based permissions, new hire onboarding, compliance monitoring.
- **Smart Scheduling** — Schedule banner rotations: holiday banners, event promos, seasonal campaigns. Calendar-aware. Timezone-aware.
- **Cross-Client Perfection** — Table-based, inline-styled HTML with MSO conditionals renders identically in Gmail, Outlook (Word engine), Apple Mail, Yahoo.
- **Dynamic Content Blocks** — Meeting schedulers, QR codes, testimonial rotators, countdown timers, video thumbnails — all rendered as server-side images for universal compatibility.

**Competitive landscape:** WiseStamp, Exclaimer, Newoldstamp, and Sigstr are desktop-first, ugly, enterprise-priced, and lack AI. None have mobile-first UX, analytics automation, social enrichment, or animated logos. We obsolete all of them on Day 1.

---

## 2. PRODUCT VISION

### 2.1 The Problem (Expanded)
- Email signatures are the largest untapped distribution channel in business (~40 emails/day × 260 working days = **10,400 annual impressions PER USER**)
- A 50-person company sends **520,000 branded impressions per year** — yet most use plain text or broken HTML signatures
- Existing tools produce generic, dated signatures that don't convert and cost enterprise prices ($3-5/user/mo for basic features)
- Zero mobile-first solutions exist — every competitor is desktop-web-only
- Small businesses have no way to track signature-driven traffic, attribute conversions, or automate creative optimization
- Social media links in signatures are always stale — people change jobs, update profiles, create new content — signatures never update
- Company branding across a team's signatures is impossible to maintain without IT intervention
- Banner ads within signatures are proven (2-8% CTR) but require design skills nobody on the team has

### 2.2 The Solution
Email Siggy turns every email into a billboard. Users create stunning signatures in under 60 seconds, attach AI-generated banner ads, get real analytics on every impression and click, auto-enrich with social data, animate their logos, schedule banner campaigns, and deploy company-wide — all from their iPhone.

### 2.3 The 10 Pillars (What Makes This Best-in-Class)

| # | Pillar | What It Does | Nobody Else Has This |
|---|--------|-------------|---------------------|
| 1 | **Nano Banana AI Engine** | Text → 4 banner creatives in brand colors | AI banner generation + A/B testing |
| 2 | **Social Intelligence Engine** | Auto-pull social profiles, headshots, company data | Zero-input signature population |
| 3 | **Animated Logo Engine** | Static logo → email-safe animated GIF | Automated logo animation |
| 4 | **Analytics Automation** | Dashboards + automated actions + weekly digests | Analytics that ACT, not just display |
| 5 | **Organization Command Center** | Company-wide deploy, brand lock, compliance | Mobile-first org management |
| 6 | **Smart Scheduler** | Time-based banner/announcement rotation | Calendar-aware signature content |
| 7 | **Dynamic Content Blocks** | QR codes, schedulers, countdowns, video thumbs | Server-rendered dynamic blocks |
| 8 | **Cross-Client Perfection** | Table-based HTML, MSO conditionals, dark mode | Military-grade email compatibility |
| 9 | **One-Tap Deploy** | MDM, deep links, clipboard, test email | Fastest install flow in the category |
| 10 | **CRM & Webhook Integration** | Push engagement data to HubSpot, Salesforce, Slack | Signature analytics → sales pipeline |

---

## 3. USER PERSONAS

### Persona 1: Solo Professional (Primary — 70% of users)
- **Who:** Freelancer, consultant, realtor, loan officer, insurance agent, lawyer, accountant
- **Sends:** 30-60 emails/day
- **Needs:** Look professional, promote offers/events, track what works
- **Pain:** No design skills, can't tell if signatures drive any results
- **Willingness to pay:** $5-15/mo for something that visibly drives leads
- **Key features:** Signature builder, Nano Banana, analytics dashboard, social auto-fill

### Persona 2: Small Business Owner / Team Lead (Secondary — 20%)
- **Who:** Runs a team of 5-50 (agency, brokerage, clinic, law firm)
- **Sends:** Team collectively sends 200-2,000 emails/day
- **Needs:** Brand-consistent signatures across entire team, push campaigns/announcements, track team performance
- **Pain:** Can't enforce brand standards, no visibility into team signature compliance, updating is manual nightmare
- **Willingness to pay:** $15-30/user/mo for organization tools
- **Key features:** Org Command Center, brand enforcement, mass deploy, team analytics, scheduled campaigns

### Persona 3: Creator / Personal Brand (Tertiary — 10%)
- **Who:** Content creator, thought leader, podcaster, author, speaker
- **Sends:** 10-30 emails/day but every one is a branding opportunity
- **Needs:** Signature that reflects evolving brand, drives followers, promotes latest content
- **Pain:** Updates content frequently but signature is always stale
- **Willingness to pay:** $10-15/mo
- **Key features:** Nano Banana, dynamic content blocks (latest episode, new video), social auto-update, scheduling

---

## 4. CORE FEATURES (COMPREHENSIVE)

### 4.1 Signature Builder

The signature editor is the heart of the app. It MUST produce signatures that are genuinely the best anyone has ever seen.

#### 4.1.1 Signature Block System

Every signature is composed of modular blocks that snap together. Blocks are the atomic units — users can add, remove, reorder, and customize every block independently.

| Block | Description | Customizable Properties |
|-------|-------------|------------------------|
| **Identity** | Name, title, company, pronouns, credentials | Font, size, color, weight, spacing, suffix (PhD, CPA, etc.) |
| **Contact** | Phone, email, address, fax | Icon style, layout (h/v), dividers, click-to-call |
| **Social Icons** | LinkedIn, X, Instagram, TikTok, YouTube, GitHub, Threads, Bluesky, Mastodon, Facebook, Pinterest, Dribbble, Behance, Medium, Substack | Icon style (filled/outline/rounded/brand-color/monochrome), size, color, spacing, layout (row/grid) |
| **Logo** | Company or personal logo | Size, position, shape (square/circle/rounded), link URL, **animated** (GIF toggle) |
| **Headshot** | Professional photo | Shape (circle/rounded-sq/square), border, shadow, size, **AI background removal** |
| **CTA Button** | "Book a call", "Visit website", etc. | Text, URL, color, border-radius, padding, icon prefix |
| **Banner Ad** | Nano Banana AI-generated or custom upload | Size (4 options), link URL, alt text, A/B variant |
| **Announcement** | Text-based promo strip | Background color, text, icon, link, **scheduled visibility** |
| **Divider** | Visual separator | Style (line/dots/gradient/space/branded), color, thickness |
| **Disclaimer** | Legal/confidentiality text | Font size, color, max-width, **compliance template** picker |
| **Meeting Scheduler** | Calendly/Cal.com/Google Calendar booking link | Rendered as styled button or mini-calendar image |
| **QR Code** | vCard QR, booking link QR, website QR | Size, foreground color, logo overlay, error correction level |
| **Video Thumbnail** | YouTube/Vimeo/Loom thumbnail with play button overlay | Video URL → auto-generate thumbnail, custom overlay, size |
| **Testimonial** | Client quote with attribution | Quote text, author, company, star rating, **rotation** (multiple quotes cycle server-side) |
| **Countdown Timer** | Days/hours until event | Target date, label, style, **server-rendered as image** that updates per request |
| **App Download** | App Store / Google Play badges | App URL, badge style, platform auto-detect |
| **Green Dot** | "Available for work/projects" status indicator | Color (green/amber/red), label text, link |

#### 4.1.2 Layout System
- **Horizontal**: Photo | Info | Social (classic corporate)
- **Vertical**: Stacked blocks (modern/mobile)
- **Hybrid**: Photo+Info horizontal, everything else vertical below
- **Two-Column**: Info left, social+logo right (executive)
- **Card**: Contained within a bordered/shadowed box
- All layouts use HTML `<table>` elements with inline styles for email client compatibility
- Drag-and-drop block reordering in the editor

#### 4.1.3 Template Library — 40 Templates Across 8 Categories

| Category | Count | Vibe | Key Traits |
|----------|-------|------|------------|
| **Minimal** | 5 | Clean Slate, Zen, Whisper, Outline, Air | Text-forward, monochrome/single accent, generous whitespace |
| **Corporate** | 5 | Executive, Boardroom, Enterprise, Pinnacle, Atlas | Structured, logo-prominent, brand-color accents, formal |
| **Creative** | 5 | Spark, Neon, Canvas, Maverick, Prism | Bold typography, asymmetric, gradient accents, personality |
| **Tech** | 5 | Terminal, Circuit, Deploy, Stack, Matrix | Dark mode inspired, monospace accents, gradient borders |
| **Sales** | 5 | Closer, Pipeline, Catalyst, Momentum, Deal | CTA-heavy, banner-prominent, conversion-optimized |
| **Personal Brand** | 5 | Spotlight, Persona, Voice, Stage, Signal | Headshot-forward, social-prominent, creator-friendly |
| **Real Estate** | 5 | Listing, Open House, Luxury, Neighborhood, Closing | Property photo ready, MLS number, license info, brokerage logo |
| **Healthcare** | 5 | Practice, Wellness, Clinical, Vitals, Care | Credential-prominent, compliance disclaimer, appointment booking |

Each template fully customizable post-selection. Premium templates gated to Pro plan.

#### 4.1.4 Design System
- Color picker with **AI brand extraction** from logo upload
- Font selection from email-safe stack: Arial, Helvetica, Georgia, Trebuchet MS, Verdana, Times New Roman, Courier New, Tahoma, Palatino, Garamond
- 4px grid spacing system
- Real-time preview showing Gmail, Outlook, Apple Mail, and Dark Mode rendering
- Global style panel: colors, fonts, spacing all adjustable at signature level

---

### 4.2 Social Intelligence Engine

**This is a major differentiator. No competitor does this.**

The Social Intelligence Engine auto-populates signature fields by enriching user data from public sources. It answers the core question: **"Where does social media data come from — the company or the individual?"**

**Answer: BOTH. User chooses. System supports layered resolution.**

#### 4.2.1 How Social Enrichment Works

```
Step 1: User enters email address (e.g., spencer@shuddl.com)
Step 2: System extracts domain → shuddl.com
Step 3: Two parallel enrichment paths:

  PATH A — INDIVIDUAL ENRICHMENT
  ├── Email → LinkedIn profile lookup (Proxycurl API / scraping)
  ├── Pull: Full name, title, headshot, LinkedIn URL
  ├── Pull: Twitter/X handle (from LinkedIn or domain-associated)
  ├── Pull: GitHub, personal website (from LinkedIn)
  └── Confidence score for each field

  PATH B — COMPANY ENRICHMENT
  ├── Domain → Company data (Clearbit API / scraping)
  ├── Pull: Company name, logo URL, industry, description
  ├── Pull: Company social accounts (LinkedIn page, Twitter, Facebook, Instagram)
  ├── Pull: Company website, address, phone
  └── Pull: Brand colors from website CSS / logo analysis

Step 4: Merge results → user reviews & confirms
Step 5: User chooses per-field: use individual OR company social
```

#### 4.2.2 Individual vs. Company Social — The Rules

| Field | Default Source | Override Allowed | Example |
|-------|---------------|-----------------|---------|
| **LinkedIn** | Individual | Yes → can use company page | linkedin.com/in/spencersteliga |
| **Twitter/X** | Individual (if exists), else company | Yes | @spencersteliga or @shuddl |
| **Instagram** | Company (business accounts) | Yes → individual if creator | @shuddl |
| **YouTube** | Company (if exists) | Yes → individual channel | youtube.com/@shuddl |
| **TikTok** | Individual (if creator), else company | Yes | @spencersteliga |
| **GitHub** | Individual | Yes → company org | github.com/spencersteliga |
| **Facebook** | Company | Yes → individual | facebook.com/shuddl |
| **Website** | Company | Yes → personal site | shuddl.com |
| **Logo** | Company | No (always company in org mode) | — |
| **Headshot** | Individual (LinkedIn) | Yes → upload custom | — |

#### 4.2.3 Social Auto-Update (Pro Feature)
- System periodically re-checks enrichment sources (monthly)
- If a user's LinkedIn title changes → notification: "Your title changed to [X]. Update signature?"
- If company changes logo on their website → notification to org admin
- User can enable **auto-accept** for non-breaking changes (new profile photo, updated bio)
- Breaking changes (new company, new title) always require confirmation

#### 4.2.4 Enrichment Data Sources (Priority Order)
1. **User input** (always highest priority)
2. **LinkedIn API / Proxycurl** (professional data)
3. **Clearbit / similar** (company data)
4. **Domain scraping** (logo, brand colors, social links from website)
5. **Google Knowledge Panel** (company info fallback)
6. **Gravatar** (headshot fallback)

#### 4.2.5 Team Context — How Social Works in Organizations
In Organization mode (Business plan), social enrichment has an additional layer:
- **Org Admin** sets which company social accounts are mandatory in all signatures
- **Individual members** can add their own personal social accounts alongside company ones
- **Conflict resolution:** If org requires company LinkedIn page but individual wants personal LinkedIn → both can be shown, or admin can enforce "company only"
- Org admin can set "required social platforms" (e.g., every employee must include company LinkedIn and Twitter)
- Admin can toggle per-platform: "show individual", "show company", "show both", "enforce company only"

---

### 4.3 Animated Logo Engine

**Upload a static logo → we generate a subtle, email-safe animated GIF version.**

#### 4.3.1 How It Works

```
Step 1: User uploads static logo (PNG/SVG/JPG)
Step 2: AI analyzes logo structure (shape, colors, complexity)
Step 3: System generates 3-4 animation options:
  - Subtle pulse/breathe (logo gently scales 100%→103%→100%)
  - Shimmer sweep (light gradient sweeps across left→right)
  - Fade-in reveal (logo fades from 0→100% opacity)
  - Color shift (accent color subtly cycles through brand palette)
  - Gentle rotation (for circular/symmetrical logos, slight wobble)
Step 4: User previews and selects animation style
Step 5: System renders as optimized GIF (< 150KB, 2-4 second loop)
Step 6: Generates smart first-frame (static version of best moment)
```

#### 4.3.2 Email Client Compatibility for Animated Logos

| Client | GIF Support | Behavior |
|--------|------------|----------|
| **Gmail (Web)** | ✅ Full | Animates on load |
| **Gmail (iOS/Android)** | ✅ Full | Animates on load |
| **Apple Mail** | ✅ Full | Animates on load |
| **Outlook (Mac)** | ✅ Full | Animates on load |
| **Outlook (Windows/Word engine)** | ❌ First frame only | Shows static first frame — this is why first-frame optimization matters |
| **Outlook (Web)** | ✅ Full | Animates on load |
| **Yahoo Mail** | ✅ Full | Animates on load |
| **Thunderbird** | ✅ Full | Animates on load |

**Strategy:** ~80% of email clients support GIF animation. For the ~20% that don't (Outlook Windows), the first frame is designed to look perfect as a static logo. This is why we optimize the "best moment" as frame 1 — it's the fallback.

#### 4.3.3 Animation Generation Technical Pipeline

```
Static PNG/SVG → Sharp/ImageMagick analysis →
  Detect: logo bounds, primary colors, symmetry, transparency →
  Generate animation keyframes (10-20 frames at 100ms intervals) →
  Render GIF with optimization (lossy compression, limited palette) →
  Ensure first frame = clean static fallback →
  Upload to CDN → Return animated + static URLs
```

#### 4.3.4 Logo Animation Controls
- **Speed:** Slow (4s loop), Medium (2s), Fast (1s)
- **Intensity:** Subtle (2% movement), Medium (5%), Bold (10%)
- **Delay:** Loop continuously, play once on load, play once then hold
- **Toggle:** User can switch between animated and static at any time
- **File size cap:** Animations auto-optimized to stay under 150KB (email deliverability)

---

### 4.4 Nano Banana AI Ad Engine

The AI-powered creative generator for in-signature banner ads and announcements.

#### 4.4.1 How It Works
1. User enters a text prompt: "Spring sale 20% off all services" or "New podcast episode: AI in Real Estate"
2. User selects style preset and brand colors (auto-filled from signature)
3. Nano Banana generates **4 banner creative options** in the signature's brand colors
4. User selects, optionally tweaks, and attaches to signature
5. Banner is served as a hosted image with click tracking
6. User can regenerate or swap banners anytime **without reinstalling signature**

#### 4.4.2 Banner Types
| Type | Dimensions | Use Case |
|------|-----------|----------|
| **Slim Strip** | 600×80 | Subtle announcement bar |
| **Standard** | 600×120 | Primary ad placement |
| **Hero** | 600×200 | Maximum visual impact |
| **Square** | 200×200 | Sidebar placement (Outlook) |

#### 4.4.3 AI Generation Parameters
- **Style presets:** Professional, Bold, Minimal, Playful, Luxury, Tech, Festive, Urgent
- **Brand color matching:** Auto-extract from signature palette
- **Text overlay:** Headline, subhead, CTA text (AI-suggested from prompt)
- **Background:** Gradient, solid, pattern, image-based
- **Output format:** PNG optimized for email (< 100KB)

#### 4.4.4 Dynamic Banner Serving
- Banners served via Email Siggy CDN: `https://cdn.emailsiggy.app/banners/{user_id}/{banner_id}.png`
- **Server-side image swap:** User changes banner in app → all existing signatures auto-update (same URL, new image, cache purge)
- No need to reinstall signature in email client
- **A/B testing:** Serve variant A to 50% of renders, variant B to 50%. Auto-declare winner after significance threshold.

#### 4.4.5 Banner Scheduling (Smart Scheduler)
This is where Email Siggy becomes a **campaign platform**, not just a signature tool:

```
Banner Schedule Example:
├── Mon-Fri:  "Book a Free Consultation" banner (lead gen)
├── Sat-Sun:  Hidden (no banner on weekends)
├── Dec 15-31: "Holiday Sale — 25% Off" banner (seasonal campaign)
├── Jan 1:     Auto-revert to default lead gen banner
├── Mar 15 (one-time): "Join Our Webinar Tomorrow" banner → auto-remove Mar 17
└── Quarterly: Rotate through 4 testimonial banners (1 per quarter)
```

**Scheduling capabilities:**
- Date range (start → end, auto-revert to default)
- Recurring (specific days of week)
- One-time events (auto-remove after date)
- Timezone-aware (show time-sensitive banners in recipient's timezone via Cloudflare Worker geo)
- Queue-based: stack multiple scheduled banners, system resolves priority (most specific wins)

---

### 4.5 Analytics System — WHERE IT GOES, HOW IT'S ACTED ON

**The V1 PRD treated analytics as a dashboard. V2 treats analytics as a system that ACTS.**

#### 4.5.1 Tracking Mechanisms (What We Capture)

| Mechanism | How | What's Captured |
|-----------|-----|-----------------|
| **Open Tracking** | 1×1 transparent pixel appended to HTML | Timestamp, email client (UA), device type, country/city (IP→geo), recipient hash |
| **Click Tracking** | All links wrapped in redirect URLs | Timestamp, destination URL, device, geo, which link specifically |
| **Banner Impressions** | Banner image request via CDN Worker | Timestamp, which banner variant, device, geo |
| **Banner Clicks** | Banner link wrapped in redirect | Timestamp, destination, device, banner ID, A/B variant |
| **QR Scans** | QR code destination includes tracking params | Scan count, device type, location |

#### 4.5.2 Where Analytics GO (The 6 Destinations)

This was a critical gap in V1. Analytics don't just live in a dashboard. They flow to multiple destinations:

**Destination 1: In-App Dashboard (Default — All Users)**
- Real-time metrics, charts, breakdowns
- Per-signature, per-banner, per-link performance
- Free = 7-day history, Pro = full history, Business = full + team + export

**Destination 2: Weekly Email Digest (Pro+)**
- Every Monday morning, user receives a performance summary email
- Subject: "🚬 Your Email Siggy Weekly: 2,340 impressions, 89 clicks (3.8% CTR)"
- Contains: top-performing links, banner CTR, device split, week-over-week trends
- One-tap deep link into app for details

**Destination 3: Slack / Microsoft Teams Notifications (Pro+)**
- Connect Slack workspace → choose channel
- Real-time alerts for milestones: "🎉 Your CTA button hit 100 clicks this week!"
- Daily summary post in chosen channel
- Team leaderboard (Business plan): "Top signature performer this week: Sarah M. (4.2% CTR)"

**Destination 4: CRM Integration — HubSpot, Salesforce, Pipedrive (Business)**
- Push signature engagement data as contact activities
- When a tracked email is opened → log "Email signature opened" on the contact record
- When a CTA is clicked → log "Clicked [CTA text] from email signature"
- When a banner is clicked → log "Clicked banner: [campaign name]"
- Sales teams see: "This prospect opened your email 3 times and clicked your booking link twice" — right inside their CRM
- See §4.9 for full CRM integration detail

**Destination 5: Webhook / Zapier (Business)**
- Generic webhook endpoint for any event type
- Send analytics events to: Google Sheets, Airtable, custom dashboards, data warehouses
- Zapier integration for non-technical users
- Event payload: event_type, signature_id, user_id, link_id, banner_id, metadata

**Destination 6: CSV/PDF Export (Pro+)**
- Export raw analytics as CSV for custom analysis
- Export formatted PDF report (branded with company logo) for client/stakeholder presentations
- Scheduled exports: auto-email CSV every Friday

#### 4.5.3 How Analytics Are ACTED ON (The 7 Automation Rules)

This is the killer feature. Analytics aren't just observed — they trigger automated responses:

**Auto-Action 1: Low-Performing Banner Alert**
```
IF banner CTR < 1% over 7 days AND impressions > 100
THEN → Notify user: "Your banner is underperforming. Want Nano Banana to generate fresh options?"
       → One-tap to auto-generate 4 new banners from same prompt with different styles
```

**Auto-Action 2: High-Performing Banner Promotion (Team)**
```
IF banner CTR > 5% over 7 days AND user is in a team
THEN → Notify team admin: "[User]'s banner is crushing it at 5.2% CTR. Push to entire team?"
       → One-tap to deploy winning banner across all team signatures
```

**Auto-Action 3: A/B Test Auto-Winner**
```
IF A/B test has >500 impressions per variant AND statistical significance > 95%
THEN → Auto-promote winner to 100% traffic
       → Notify user: "Banner A won with 4.1% CTR vs Banner B's 2.3%. We promoted Banner A."
       → Suggest: "Want to test a new variant against the winner?"
```

**Auto-Action 4: Stale Signature Alert**
```
IF signature hasn't been updated in 90 days AND user is active
THEN → Notify: "Your signature is 90 days old. Fresh signatures get 23% more clicks. Want a refresh?"
       → Suggest new templates or banner updates
```

**Auto-Action 5: Dead Link Detection**
```
IF a specific link has 0 clicks over 30 days AND other links are getting clicks
THEN → Notify: "Your [link label] hasn't been clicked in 30 days. Consider replacing or removing it."
```

**Auto-Action 6: Weekly Team Report (Business)**
```
EVERY Monday at 9 AM (org timezone)
THEN → Send team admin a report:
  - Total team impressions/clicks this week
  - Top 3 performing team members (by CTR)
  - Bottom 3 (may need signature refresh)
  - Campaign performance (if scheduled banners active)
  - Compliance score (% of team with up-to-date signatures)
```

**Auto-Action 7: Seasonal Banner Suggestion**
```
IF it's 2 weeks before a major holiday (Thanksgiving, Christmas, New Year, etc.)
AND user has no scheduled holiday banner
THEN → Notify: "The holidays are coming! Want Nano Banana to create a festive banner?"
       → One-tap generation with holiday-themed presets
```

#### 4.5.4 Analytics Dashboard UI (Detailed)

**Summary Cards (Top)**
4 cards in 2×2 grid:
- Total Impressions (with % change from previous period and sparkline)
- Total Clicks (with % change and sparkline)
- Click-Through Rate (with % change and sparkline)
- Top Performing Link (name + click count)

**Time Series Chart (Middle)**
- Line chart with gradient fill under line
- Toggle: 7D / 30D / 90D / All
- Impressions line (blue) + Clicks line (amber)
- Tap data points for detail tooltip
- Smooth animation on period change

**Breakdowns (Bottom — Scrollable)**
- **By Device:** Horizontal bar chart (Desktop / Mobile / Tablet)
- **By Email Client:** Donut chart (Gmail / Outlook / Apple Mail / Yahoo / Other)
- **By Link:** Sortable table with sparklines and CTR
- **By Banner:** Card comparison with thumbnail + metrics + A/B results
- **By Geo:** Map visualization with heat markers (Pro)
- **By Team Member:** Leaderboard table (Business plan)

---

### 4.6 Organization Command Center

**This section answers: "Is 'team' the company version? Who controls what? Can the whole company update at once?"**

**Answer: Yes, and it goes much deeper than "team version." This is a full organizational deployment platform.**

#### 4.6.1 Organizational Hierarchy

```
Organization (Company)
├── Settings (brand kit, compliance rules, integrations)
├── Departments (optional grouping)
│   ├── Marketing
│   │   ├── Team Lead (Department Admin)
│   │   └── Members
│   ├── Sales
│   │   ├── Team Lead
│   │   └── Members
│   └── Engineering
│       ├── Team Lead
│       └── Members
└── All Members (flat list for small orgs that don't need departments)
```

#### 4.6.2 Role-Based Permissions

| Role | Create Sig | Edit Own | Edit Others | Manage Templates | Manage Brand | Deploy Company-Wide | View Team Analytics | Manage Billing | Invite/Remove |
|------|-----------|---------|-------------|-----------------|-------------|-------------------|-------------------|---------------|---------------|
| **Org Owner** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Org Admin** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ |
| **Dept Admin** | ✅ | ✅ | ✅ (dept only) | ✅ (dept only) | ❌ | ✅ (dept only) | ✅ (dept only) | ❌ | ✅ (dept only) |
| **Member** | ✅ | ✅ (within brand rules) | ❌ | ❌ | ❌ | ❌ | Own stats only | ❌ | ❌ |

#### 4.6.3 Brand Enforcement System

Org Admin defines a **Brand Kit** that constrains what members can and cannot customize:

```json
{
  "brand_kit": {
    "locked_fields": {
      "logo": { "url": "https://cdn.emailsiggy.app/orgs/acme/logo.png", "locked": true },
      "animated_logo": { "url": "https://cdn.emailsiggy.app/orgs/acme/logo-animated.gif", "locked": true },
      "disclaimer": { "text": "Confidentiality notice...", "locked": true },
      "company_name": { "value": "ACME Corp", "locked": true }
    },
    "allowed_colors": {
      "primary": ["#0066FF", "#003399"],
      "secondary": ["#333333", "#666666"],
      "accent": ["#FF6600"]
    },
    "allowed_fonts": ["Arial", "Helvetica"],
    "required_blocks": ["identity", "contact", "logo", "social", "disclaimer"],
    "prohibited_blocks": ["testimonial", "countdown"],
    "required_social": ["linkedin_company", "twitter_company"],
    "optional_social": ["linkedin_personal", "github_personal"],
    "social_policy": {
      "linkedin": "show_both",
      "twitter": "enforce_company",
      "instagram": "show_company",
      "tiktok": "hide"
    },
    "max_signature_width": 600,
    "banner_approval_required": true,
    "custom_cta_allowed": false,
    "approved_cta_options": [
      { "text": "Book a Demo", "url": "https://acme.com/demo" },
      { "text": "Visit ACME", "url": "https://acme.com" }
    ]
  }
}
```

**What this means in practice:**
- Logo is locked — nobody can change it
- Company disclaimer is mandatory and uneditable
- Members can only choose from approved brand colors
- Members MUST include identity, contact, logo, social, and disclaimer blocks
- Members CAN add other blocks (CTA, headshot, banner) but NOT testimonials or countdowns
- Members must show company LinkedIn and Twitter; can optionally add personal LinkedIn and GitHub
- Banner campaigns require admin approval before going live
- CTA buttons must use pre-approved options (prevents rogue links)
- Members see locked elements with a 🔒 icon in the editor — they understand what they can/can't change

#### 4.6.4 Mass Deployment — Whole Company Updates at Once

**Scenario:** CEO says "We just rebranded. Update every signature across the company NOW."

**How it works:**

```
Step 1: Org Admin goes to Command Center → "Deploy Update"
Step 2: Chooses scope:
  ├── Entire Organization
  ├── Specific Department(s)
  └── Custom member selection
Step 3: Chooses what to update:
  ├── Logo only (new logo replaces old in ALL signatures)
  ├── Brand colors (all signatures re-render with new palette)
  ├── Banner campaign (push new banner to all signatures)
  ├── Disclaimer (update legal text across all)
  ├── Template change (move everyone to new template)
  ├── Full reset (re-generate all signatures from brand kit)
  └── Custom (pick specific fields to update)
Step 4: Preview shows "Before" and "After" for sample signatures
Step 5: Confirm → System batch-updates all signatures
Step 6: Two paths depending on change type:

  INSTANT CHANGES (server-side swap, zero user action):
  ├── Logo swap (image served from CDN — new image, same URL, cache purge)
  ├── Banner swap (same mechanism)
  └── Dynamic block content changes

  STRUCTURAL CHANGES (require reinstall):
  ├── New blocks added or removed
  ├── Layout change
  ├── New tracked links
  └── → System sends push notification to all affected members:
        "Your signature was updated by [Admin]. Tap to reinstall."
        → One-tap leads to pre-copied HTML + install guide

Step 7: Compliance dashboard shows:
  "47/50 members using latest version, 3 need to reinstall"
  → Auto-reminder at 24h, 48h, 72h for stragglers
```

#### 4.6.5 New Hire Onboarding Flow

```
Step 1: Admin adds new team member (email invite or bulk CSV import)
Step 2: New hire downloads app, signs up with org invite link
Step 3: System auto-enriches their profile (Social Intelligence Engine):
  ├── Pulls LinkedIn photo, name, title
  ├── Pre-fills company social accounts (from org brand kit)
  ├── Applies org's default template + brand kit constraints
  └── Pre-generates animated logo (already done at org level)
Step 4: New hire sees pre-built signature → reviews and confirms
Step 5: Guided installation flow for their email client
Step 6: Admin dashboard shows new hire's status: ✅ Active
Total time from invite to live signature: < 3 minutes
```

#### 4.6.6 Compliance Monitoring

Org Admin dashboard includes a **Compliance Panel:**

| Metric | Description |
|--------|-------------|
| **Adoption Rate** | % of invited members with active signatures |
| **Version Currency** | % of members on latest signature version |
| **Brand Compliance** | % of signatures that match brand kit rules |
| **Stale Signatures** | Members whose signatures haven't been updated in 90+ days |
| **Missing Blocks** | Members missing required blocks (e.g., missing disclaimer) |
| **Rogue Links** | Members with unapproved external links (if CTA locking enabled) |

Automated compliance alerts:
- "3 team members haven't installed their updated signature" → auto-reminder push notification
- "New hire John D. hasn't set up their signature in 48 hours" → reminder email
- "Sarah's signature is missing the required disclaimer" → direct notification to Sarah + admin

#### 4.6.7 Organization Pricing

| Tier | Price | Includes |
|------|-------|---------|
| **Business** | $24.99/user/mo | Up to 50 users, brand kit, mass deploy, team analytics, CRM integration, Slack/Teams |
| **Enterprise** | Custom | Unlimited users, SSO/SAML, API access, dedicated support, SLA, custom integrations, white-label option |

Minimum 5 seats for Business plan. Annual discount: 20%.

---

### 4.7 Smart Scheduling System

Signatures are not static. Content should change based on time, campaigns, and events.

#### 4.7.1 What Can Be Scheduled

| Element | Example |
|---------|---------|
| **Banner** | Holiday promo banner Dec 15-31, revert to default Jan 1 |
| **Announcement strip** | "Join our webinar Thursday!" → auto-remove Friday |
| **CTA Button** | "Early Bird Pricing — Ends Friday" → swap to "Register Now" after |
| **Testimonial rotation** | Cycle through 4 client quotes, one per week |
| **Countdown timer** | Days until product launch (server-rendered, updates per request) |
| **Entire signature** | Switch from "holiday mode" signature to "standard" on Jan 2 |

#### 4.7.2 Schedule Types

```
ONE-TIME:     Start date → End date → Revert to default
RECURRING:    Every [Mon-Fri] show banner A, [Sat-Sun] show banner B
ROTATING:     Cycle through items [A, B, C, D] on interval [weekly/monthly]
CAMPAIGN:     Named campaign with start/end, specific content, tracking tag, target scope
CONDITIONAL:  Show/hide based on recipient timezone or geo (via Cloudflare Worker geo)
```

#### 4.7.3 Campaign Management UI

```
Campaigns Tab (inside Nano Banana section or standalone)
├── Active Campaigns (currently running)
│   └── "Holiday Sale" — Dec 15-31 — Banner A — 1,234 impressions, 4.2% CTR
├── Scheduled (upcoming)
│   └── "Q1 Webinar Push" — Jan 15-Feb 1 — Banner B — not yet active
├── Completed (past)
│   └── "Black Friday" — Nov 29-Dec 2 — Banner C — 3,456 impressions, 5.1% CTR (archived)
└── Create Campaign
    ├── Name, date range, content (banner/announcement/CTA)
    ├── Target: My signatures / specific signature / team-wide / department / entire org
    └── Preview → Confirm → Schedule
```

---

### 4.8 Dynamic Content Blocks (Server-Rendered)

These blocks display content that changes without signature reinstallation. They work by rendering content as an image on the server, served via Cloudflare Worker. Every request returns a fresh render.

#### 4.8.1 How Server-Rendered Blocks Work

```
Signature HTML contains:
<img src="https://dyn.emailsiggy.app/block/{block_type}/{block_id}.png" />

When email client loads the image:
1. Cloudflare Worker receives request
2. Looks up block config from KV store
3. Renders current content as PNG image (using Satori/@vercel/og)
4. Returns image with short cache TTL (5 min)
5. Next request after cache expires gets fresh render with updated data
```

#### 4.8.2 Dynamic Block Types

**Countdown Timer:**
- Shows days/hours/minutes until target date, updates on every image load
- After target date → shows "LIVE NOW" or custom text
- Use cases: product launches, events, sale end dates

**Testimonial Rotator:**
- Admin configures 3-5 testimonials with quotes, author names, star ratings
- Server randomly or sequentially serves a different testimonial per request
- Each email gets different social proof — tracks which testimonial drives most clicks

**Video Thumbnail:**
- User provides YouTube/Vimeo/Loom URL → server generates thumbnail with play button overlay
- Click → tracked redirect to video URL
- Thumbnail auto-updates if source video changes

**Meeting Scheduler:**
- Shows "Book a Meeting" with next available slot from Calendly/Cal.com
- Dynamically reads availability, updates text on each render
- Click → booking page (tracked)

**QR Code:**
- Server-renders QR as PNG with brand-colored foreground and optional logo center overlay
- Encodes: vCard (one-scan contact save), booking link, website URL, or custom URL
- vCard QR = the ULTIMATE networking move — one scan saves full contact info

---

### 4.9 CRM & Integration Hub

#### 4.9.1 Supported Integrations

| Integration | Direction | What It Does |
|-------------|-----------|-------------|
| **HubSpot** | Push | Log signature opens/clicks as contact activities. Create/update contacts. |
| **Salesforce** | Push | Log activities on lead/contact records. Custom engagement score field. |
| **Pipedrive** | Push | Log engagement as activities on deals/contacts. |
| **Slack** | Push | Analytics summaries, milestone alerts, team leaderboards. |
| **Microsoft Teams** | Push | Same as Slack — summaries, alerts, leaderboards. |
| **Zapier** | Push | Generic webhook → any Zapier-supported destination. |
| **Webhooks** | Push | Raw event data to any URL endpoint. |
| **Google Calendar** | Pull | Detect upcoming events → suggest relevant banners/announcements. |
| **Calendly / Cal.com** | Pull | Show next available slot in dynamic meeting scheduler block. |
| **LinkedIn** | Pull | Enrich profile data (via Social Intelligence Engine). |
| **Clearbit** | Pull | Enrich company data (logo, industry, size). |

#### 4.9.2 CRM Integration Detail — How Signature Analytics Enter the Sales Pipeline

```
EXAMPLE FLOW: HubSpot Integration

1. User sends email with Email Siggy signature to prospect@company.com
2. Prospect opens email → tracking pixel fires → event captured
3. Cloudflare Worker queues event → batch processor pushes to HubSpot API:
   {
     "signature_owner_email": "spencer@shuddl.com",
     "event": "signature_opened",
     "timestamp": "2026-02-19T14:30:00Z",
     "device": "desktop",
     "email_client": "gmail",
     "country": "US"
   }
4. Prospect clicks "Book a Demo" CTA → click event captured → pushed to HubSpot:
   {
     "event": "signature_cta_clicked",
     "cta_text": "Book a Demo",
     "cta_url": "https://shuddl.com/demo"
   }
5. Sales rep opens HubSpot → sees on timeline:
   - "Opened Spencer's email signature" (Feb 19, 2:30 PM)
   - "Clicked 'Book a Demo' from email signature" (Feb 19, 2:31 PM)
6. Sales rep knows: this prospect is HOT. Follow up immediately.
```

**Important note on recipient identification:**
We cannot identify recipients by email from a tracking pixel alone (only IP/UA). CRM integration works best when:
- The email was sent via a CRM-integrated email tool (HubSpot sequences, Salesforce email) — CRM already knows who the recipient is
- Or the click destination captures prospect info (booking form, landing page with form)
- Or team admins log recipient context manually

For org accounts we correlate: "Spencer's signature → click → form submission" by tracking the full funnel from signature_id through to conversion.

---

### 4.10 Signature Versioning & History

Every change is version-tracked:

- **Version history:** Every saved version with timestamp and change summary
- **Visual diff:** Side-by-side comparison of any two versions
- **One-tap rollback:** Restore any previous version instantly
- **Org audit trail (Business):** Log of who changed what and when — for compliance and accountability
- **Free:** Last 3 versions. **Pro:** Full history. **Business:** Full + audit trail + retention policy.

---

### 4.11 Installation & Deployment

#### 4.11.1 Individual Installation Flow

After saving a signature:
1. **Success screen** with confetti animation
2. **"Install Signature"** primary CTA
3. **Email client picker** (auto-detect installed apps on device)
4. **Client-specific guide** with step-by-step screenshots:
   - **Gmail (iOS):** Copy HTML → Settings → Signature → Paste
   - **Apple Mail:** Copy HTML → Settings → Mail → Signature → Paste
   - **Outlook (iOS):** Copy HTML → Settings → Signature → Paste
   - **Gmail (Web):** Copy HTML → gear → Settings → Signature → Paste
5. **"Copy HTML"** button with animated check confirmation
6. **Deep link** to email client settings (where supported)
7. **"Send Test Email"** — Test email to yourself to verify rendering across clients
8. **"Share Signature"** — Generate preview link: `https://emailsiggy.app/s/{id}`

#### 4.11.2 Enterprise Deployment Options (Business Plan)

| Method | How | Best For |
|--------|-----|----------|
| **In-App Push** | Members get push notification + in-app guide | Small teams (5-20) |
| **Email Instructions** | Auto-generated email with HTML + client-specific steps | Remote/distributed teams |
| **Google Workspace Admin** | Gmail API to programmatically set signatures for all users | Google Workspace orgs |
| **Microsoft 365 / Exchange** | Graph API / PowerShell to deploy signatures | Microsoft shops |
| **MDM (Future)** | Mobile Device Management profile auto-configuration | Enterprise IT departments |

#### 4.11.3 Google Workspace Direct Deploy (Business)

For organizations on Google Workspace — this is the **holy grail**:
1. Org Admin authenticates with Google Workspace admin account
2. Email Siggy uses Gmail Admin API to programmatically set signatures for all users
3. No manual paste required — signatures auto-appear in Gmail
4. When org admin pushes an update → all Gmail signatures update automatically
5. **Zero friction. Zero user action. This alone justifies the Business plan price.**

---

## 5. TECHNICAL ARCHITECTURE

### 5.1 Tech Stack

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| **Mobile App** | React Native + Expo | Cross-platform ready, fast iteration, OTA updates |
| **State Management** | Zustand | Lightweight, simple, performant |
| **UI Framework** | React Native Paper + custom components | Material Design base with custom signature-specific components |
| **Navigation** | Expo Router | File-based routing, deep linking support |
| **Backend** | Supabase | Auth, DB, Storage, Edge Functions, Realtime |
| **Database** | PostgreSQL (Supabase) | Relational data, JSONB for config |
| **Storage** | Supabase Storage + Cloudflare R2 | User assets in Supabase, CDN-served banners/logos in R2 |
| **AI — Banners** | Anthropic Claude API + Replicate Flux / DALL-E 3 | Banner creative generation |
| **AI — Logos** | Sharp + ImageMagick (server-side) | GIF animation rendering |
| **AI — Enrichment** | Proxycurl + Clearbit + custom domain scraping | Social/company data enrichment |
| **Analytics Tracking** | Cloudflare Workers | Edge-deployed pixel, redirects, dynamic blocks |
| **Analytics Storage** | Supabase (Phase 1) → ClickHouse (Phase 2 at scale) | Event ingestion and aggregation |
| **Dynamic Blocks** | Cloudflare Workers + Satori | Server-rendered PNG blocks (countdown, testimonials, etc.) |
| **CDN** | Cloudflare | Banner serving, logo serving, edge compute |
| **Payments** | RevenueCat | iOS subscription management |
| **CRM Integration** | HubSpot API, Salesforce API, Pipedrive API | Push analytics events to sales pipeline |
| **Notifications** | Slack API, MS Teams webhook, Expo Push, Resend | Multi-channel alerts and digests |
| **Scheduling** | Supabase pg_cron + Edge Functions | Banner/campaign scheduling |
| **QR Generation** | qrcode library (server-side) | vCard and URL QR codes |
| **Calendar** | Google Calendar API, Calendly API | Event-aware scheduling |
| **Email (Transactional)** | Resend | Weekly digests, team invites, deploy instructions |

### 5.2 Database Schema

```sql
-- ============================================================
-- CORE USER & AUTH
-- ============================================================

CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id),
  full_name TEXT,
  email TEXT,
  company TEXT,
  title TEXT,
  pronouns TEXT,
  credentials TEXT, -- "PhD, CPA, Esq."
  avatar_url TEXT,
  phone TEXT,
  website TEXT,
  address TEXT,
  plan TEXT DEFAULT 'free', -- free, pro, business
  plan_expires_at TIMESTAMPTZ,
  onboarding_completed BOOLEAN DEFAULT false,
  enrichment_data JSONB, -- cached Social Intelligence Engine data
  enrichment_updated_at TIMESTAMPTZ,
  notification_preferences JSONB DEFAULT '{"weekly_digest": true, "milestone_alerts": true, "stale_alerts": true}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ORGANIZATIONS (Business/Enterprise)
-- ============================================================

CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  domain TEXT, -- e.g., "shuddl.com" for domain-based auto-join
  owner_id UUID REFERENCES profiles(id),
  logo_url TEXT,
  animated_logo_url TEXT,
  brand_kit JSONB NOT NULL DEFAULT '{}', -- See §4.6.3 for full schema
  default_template_id TEXT,
  compliance_rules JSONB DEFAULT '{}',
  integrations JSONB DEFAULT '{}', -- CRM, Slack, etc. connection configs
  timezone TEXT DEFAULT 'America/New_York',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  template_id TEXT, -- department-specific default template
  brand_overrides JSONB, -- department-specific brand tweaks (e.g., different accent color)
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE org_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  role TEXT DEFAULT 'member', -- 'owner', 'admin', 'dept_admin', 'member'
  signature_status TEXT DEFAULT 'pending', -- 'pending', 'active', 'stale', 'non_compliant'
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
  config JSONB NOT NULL, -- Full signature configuration (block system)
  html TEXT, -- Generated HTML output
  is_active BOOLEAN DEFAULT false,
  template_id TEXT,
  version INTEGER DEFAULT 1,
  last_deployed_at TIMESTAMPTZ,
  schedule_config JSONB, -- Scheduling rules
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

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
  ab_variant TEXT, -- 'A', 'B', or NULL
  ab_test_id UUID, -- links A and B variants together
  impressions INTEGER DEFAULT 0,
  clicks INTEGER DEFAULT 0,
  status TEXT DEFAULT 'active', -- 'active', 'scheduled', 'expired', 'draft', 'pending_approval'
  approved_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- CAMPAIGNS & SCHEDULING
-- ============================================================

CREATE TABLE campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT,
  content_type TEXT NOT NULL, -- 'banner', 'announcement', 'cta', 'full_signature'
  content_config JSONB NOT NULL,
  default_content_config JSONB, -- what to revert to after campaign ends
  schedule_type TEXT NOT NULL, -- 'one_time', 'recurring', 'rotating'
  schedule_rules JSONB NOT NULL,
  target_scope TEXT DEFAULT 'self', -- 'self', 'team', 'department', 'org'
  target_ids UUID[],
  status TEXT DEFAULT 'scheduled', -- 'draft', 'scheduled', 'active', 'completed', 'paused'
  timezone TEXT DEFAULT 'America/New_York',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ANALYTICS
-- ============================================================

CREATE TABLE analytics_events (
  id BIGSERIAL PRIMARY KEY,
  signature_id UUID NOT NULL,
  user_id UUID, -- signature owner
  org_id UUID, -- for team-level aggregation
  event_type TEXT NOT NULL, -- 'open', 'click', 'banner_impression', 'banner_click', 'qr_scan'
  link_id UUID,
  banner_id UUID,
  campaign_id UUID,
  recipient_hash TEXT,
  user_agent TEXT,
  device_type TEXT, -- 'desktop', 'mobile', 'tablet'
  email_client TEXT, -- 'gmail', 'outlook', 'apple_mail', 'yahoo', 'other'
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

-- Materialized view for fast dashboard queries (refreshed via pg_cron every 5 min)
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
  block_type TEXT NOT NULL, -- 'countdown', 'testimonial_rotator', 'meeting_scheduler', 'qr_code', 'video_thumb'
  config JSONB NOT NULL,
  cache_ttl INTEGER DEFAULT 300, -- seconds
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INTEGRATIONS
-- ============================================================

CREATE TABLE integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  provider TEXT NOT NULL, -- 'hubspot', 'salesforce', 'slack', 'teams', 'zapier', 'webhook', 'google_workspace', 'calendly'
  credentials JSONB NOT NULL, -- Encrypted API tokens
  config JSONB DEFAULT '{}', -- Provider-specific (channel ID, field mappings, etc.)
  is_active BOOLEAN DEFAULT true,
  last_sync_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TEMPLATES
-- ============================================================

CREATE TABLE templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  industry TEXT, -- 'general', 'real_estate', 'healthcare', 'legal', etc.
  config JSONB NOT NULL,
  preview_url TEXT,
  is_premium BOOLEAN DEFAULT false,
  sort_order INTEGER DEFAULT 0,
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
  action_url TEXT, -- deep link into app
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE automation_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  rule_type TEXT NOT NULL, -- 'low_ctr_alert', 'high_performer_push', 'ab_auto_winner', 'stale_alert', 'dead_link_alert', 'seasonal_suggest'
  config JSONB NOT NULL,
  is_active BOOLEAN DEFAULT true,
  last_triggered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 5.3 API Endpoints (Current Canonical Runtime Surface)

Canonical runtime source of truth:

- `supabase/functions/*`
- `docs/EDGE_FUNCTION_PARITY_MATRIX.md`
- `docs/FEATURE_STATUS_MATRIX.md`

#### Supabase Edge Functions (Canonical Names)
```
-- Signature
POST   /functions/v1/generate-signature
POST   /functions/v1/send-test-email

-- Enrichment & Integrations
POST   /functions/v1/enrich
POST   /functions/v1/enrich-contact
POST   /functions/v1/test-integration
POST   /functions/v1/oauth-callback
POST   /functions/v1/check-calendar-events
POST   /functions/v1/sync-crm-events

-- Analytics & Automation
POST   /functions/v1/analytics-summary
POST   /functions/v1/generate-analytics-insights
POST   /functions/v1/evaluate-automations
POST   /functions/v1/weekly-digest
POST   /functions/v1/compute-daily-agg
POST   /functions/v1/agent-daily-brief
POST   /functions/v1/agent-orchestrator

-- Banners & Campaigns
POST   /functions/v1/generate-banner
POST   /functions/v1/generate-banner-copy
POST   /functions/v1/resolve-ab-winner
POST   /functions/v1/execute-campaigns

-- Dynamic Content
POST   /functions/v1/create-dynamic-block
```

#### Legacy PRD Endpoint Names (Non-Canonical, Mapping Only)
```
generate-html               -> generate-signature
enrich-profile              -> enrich
enrich-company              -> enrich-contact (+ enrich)
analytics/digest            -> weekly-digest
campaigns/evaluate          -> execute-campaigns
automations/evaluate        -> evaluate-automations
integrations/push-event     -> sync-crm-events
integrations/sync           -> check-calendar-events (+ sync-crm-events)
```

Legacy names above are maintained here only for migration context. Endpoints still referenced in old PRD text but not implemented are deferred and tracked in Linear (`DRA-136`, `DRA-140`, `DRA-142`).

#### Cloudflare Workers (Edge)
```
GET    /o/{signature_id}/{hash}              -- Open tracking pixel
GET    /c/{link_id}/{hash}                   -- Click redirect
GET    /b/{user_id}/{banner_id}.png          -- Banner serve + impression + scheduling + A/B
GET    /l/{user_id}/{logo_id}.gif            -- Animated logo serve
GET    /dyn/{block_type}/{block_id}.png      -- Dynamic block render (countdown, testimonial, etc.)
GET    /qr/{qr_id}.png                       -- QR code serve
```

### 5.4 Signature HTML Generation

**CRITICAL: This is the make-or-break technical challenge. The HTML generator is the core IP.**

#### HTML Generation Rules (Non-Negotiable)
1. **Tables only** — No `<div>`, no flexbox, no grid, no CSS classes
2. **Inline styles only** — Every element gets `style="..."` attributes
3. **Table nesting** — Complex layouts via nested `<table>` elements
4. **Image hosting** — All images from HTTPS CDN URLs (no base64, no cid:)
5. **Font stacks** — Always include fallback: `font-family: Georgia, 'Times New Roman', serif`
6. **No background images** — Outlook doesn't support them
7. **Explicit widths** — Every `<td>` and `<img>` gets explicit `width` attribute
8. **Border-collapse** — `border-collapse: collapse` on all tables
9. **Cellpadding/cellspacing** — Set to 0, use padding on `<td>` instead
10. **Link colors** — Explicitly set on every `<a>` tag (Gmail overrides)
11. **Image alt text** — Every `<img>` gets descriptive alt text
12. **Max width** — 600px
13. **MSO conditionals** — `<!--[if mso]>` for Outlook rendering fixes
14. **Auto-tracking** — All links wrapped in redirect URLs, 1×1 pixel appended
15. **UTM auto-tagging** — All links get `?utm_source=email_siggy&utm_medium=email_signature&utm_campaign={name}`
16. **Dark mode data attributes** — Include `data-ogsb` for Apple Mail dark mode

#### Email Client Quirks Reference
```
Gmail:
- Strips <style> tags — all styles must be inline
- Overrides link colors — must use inline color on <a> tags
- Removes class attributes
- Supports animated GIFs ✅

Outlook (Windows — Word rendering engine):
- No border-radius
- No max-width — use <!--[if mso]> conditional tables
- No background images
- Padding unreliable — use spacer cells
- Animated GIFs: FIRST FRAME ONLY ❌ (why first-frame optimization matters)
- VML needed for some advanced layouts

Outlook (Mac/Web):
- Good rendering, similar to Apple Mail
- Supports animated GIFs ✅

Apple Mail:
- Best rendering of all clients
- Dark mode auto-inverts colors — use data-ogsb attribute
- Supports animated GIFs ✅

Yahoo Mail:
- Similar to Gmail restrictions
- May add !important to some styles
- Supports animated GIFs ✅
```

### 5.5 Nano Banana AI Integration

#### Banner Generation Pipeline
```
User prompt → Style enrichment (Claude API prompt engineering) →
Image generation (Replicate Flux / DALL-E 3) →
Post-processing (resize, optimize to <100KB, brand color overlay) →
Upload to Cloudflare R2 → Return 4 variant URLs
```

#### Image Generation Priority
1. **Replicate Flux** — Fast, high quality, cost-effective
2. **OpenAI DALL-E 3** — Excellent text rendering, fallback
3. **Template-based with AI text** — Most reliable, least creative (guaranteed fallback)

### 5.6 Analytics Tracking Architecture

#### Cloudflare Worker — Unified Edge Handler
```javascript
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const [, type, id, hash] = url.pathname.split('/');
    const meta = {
      user_agent: request.headers.get('user-agent'),
      ip: request.headers.get('cf-connecting-ip'),
      country: request.cf?.country,
      city: request.cf?.city,
      timezone: request.cf?.timezone,
      timestamp: Date.now()
    };

    if (type === 'o') {
      // Open tracking pixel
      await env.ANALYTICS_QUEUE.send({ type: 'open', signature_id: id, ...meta });
      return new Response(TRANSPARENT_1X1_PNG, {
        headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-cache, no-store' }
      });
    }

    if (type === 'c') {
      // Click redirect
      const link = await env.LINKS_KV.get(id, { type: 'json' });
      if (!link) return Response.redirect('https://emailsiggy.app', 302);
      await env.ANALYTICS_QUEUE.send({
        type: 'click', link_id: id, signature_id: link.signature_id, ...meta
      });
      return Response.redirect(link.destination_url, 302);
    }

    if (type === 'b') {
      // Banner serve with scheduling + A/B
      const [userId, bannerFile] = [id, hash];
      const bannerId = bannerFile?.replace('.png', '') || id;
      const activeBanner = await resolveActiveBanner(env, userId, bannerId, meta.timezone);
      const variant = await resolveABVariant(env, activeBanner);
      await env.ANALYTICS_QUEUE.send({
        type: 'banner_impression', banner_id: variant.id,
        ab_variant: variant.variant, campaign_id: variant.campaign_id, ...meta
      });
      const image = await env.BANNER_BUCKET.get(variant.image_key);
      return new Response(image.body, {
        headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=300' }
      });
    }

    if (type === 'dyn') {
      return handleDynamicBlock(request, env, id, hash);
    }
  }
};
```

#### Event Queue → Batch Processing
```
Cloudflare Queue → Batch (up to 100 events) →
Parse user-agents (device_type, email_client) →
Batch INSERT into Supabase analytics_events →
If CRM integration active → push to CRM API →
If Slack integration active → check milestones → post if hit
```

---

## 6. UI/UX SPECIFICATION

### 6.1 Design Philosophy: "Opulent Precision"
Think Linear × Stripe × Apple. Every pixel intentional, every animation purposeful.

- **Deep navy (#0A1628)** background, **white (#FFFFFF)** cards
- **Electric blue (#3B82F6)** primary actions
- **Warm amber (#F59E0B)** analytics highlights
- **Purple (#8B5CF6)** AI/Nano Banana features
- **Ember orange (#FF6B35)** accent (from Email Siggy logo)
- SF Pro Display headers (-0.5px tracking), SF Pro Text body (1.5 line-height)
- Spring physics (damping: 15, stiffness: 150) on interactions
- 8px grid. 16px padding. 24px section gaps. 32px screen margins.

### 6.2 Screen Map

```
App Launch
├── Onboarding (4 screens)
│   ├── 1. "Signatures that sell." 🚬 — Value prop + signature animation
│   ├── 2. "AI-powered banners" — Nano Banana demo
│   ├── 3. "Know what's working" — Analytics preview
│   └── 4. "Set up in 60 seconds" — Social enrichment teaser
│
├── Auth (Supabase Auth)
│   ├── Sign Up (email + Apple Sign In)
│   └── Sign In
│
├── First-Time Setup (post-auth)
│   ├── Enter email → Social Intelligence enrichment → auto-populate
│   ├── Review data → confirm/edit → choose individual vs company social
│   ├── Pick a template
│   ├── Optional: Animate your logo
│   └── Your signature is ready → Install
│
├── Tab Bar Navigation
│   ├── 🏠 Home (Signatures)
│   │   ├── Signature List (cards with previews)
│   │   ├── Create New → Template Picker → Editor
│   │   ├── Edit → Editor
│   │   └── Signature Detail (version history, analytics, install)
│   │
│   ├── 🎨 Nano Banana (Banners + Campaigns)
│   │   ├── Banner Gallery
│   │   ├── Create Banner (prompt + style)
│   │   ├── Banner Preview (4 options)
│   │   ├── Campaign Manager
│   │   └── Banner Detail (analytics + A/B)
│   │
│   ├── 📊 Analytics
│   │   ├── Dashboard (summary + charts)
│   │   ├── Per-Signature Detail
│   │   ├── Link Performance
│   │   ├── Banner Performance + A/B
│   │   ├── Team Analytics (Business — leaderboard, compliance)
│   │   └── Export (CSV/PDF)
│   │
│   ├── 🏢 Organization (Business — replaces Settings tab at this tier)
│   │   ├── Command Center (deploy, compliance, overview)
│   │   ├── Brand Kit Editor
│   │   ├── Team Members (invite, roles, status)
│   │   ├── Departments
│   │   ├── Org Templates
│   │   └── Integrations (CRM, Slack, Calendar)
│   │
│   └── ⚙️ Settings
│       ├── Profile & Account
│       ├── Subscription (RevenueCat paywall)
│       ├── Personal Brand Kit (Pro)
│       ├── Notification Preferences
│       ├── Personal Integrations (Slack, CRM)
│       ├── Email Client Setup Guides
│       └── Support / Feedback
│
├── Signature Editor (Full-screen modal)
│   ├── Canvas (live WebView preview)
│   ├── Block Toolbar
│   ├── Block Inspector
│   ├── Style Panel (global colors, fonts, spacing)
│   ├── Preview Toggle (Gmail / Outlook / Apple Mail / Dark Mode)
│   ├── Schedule Panel (banner/content scheduling)
│   └── Actions (Save, Install, Share, Copy HTML, Send Test)
│
└── Paywall (RevenueCat)
    ├── Free vs Pro vs Business comparison
    ├── 7-day free trial CTA
    └── Annual vs Monthly toggle
```

---

## 7. MONETIZATION

### 7.1 Pricing Tiers

| Feature | Free | Pro ($9.99/mo) | Business ($24.99/user/mo) | Enterprise (Custom) |
|---------|------|----------------|--------------------------|-------------------|
| Signatures | 1 | Unlimited | Unlimited | Unlimited |
| Templates | 8 basic | All 40+ | All + custom org templates | All + white-label |
| Banner Generation | 3/month | 30/month | Unlimited | Unlimited |
| Analytics | 7-day, in-app only | Full history + digest + export | Full + team + CRM push | Full + API + warehouse |
| Social Enrichment | Basic (name + photo) | Full + auto-update | Full + company enrichment | Full + bulk enrichment |
| Animated Logo | ❌ | ✅ | ✅ | ✅ |
| Dynamic Blocks | ❌ | QR + Video Thumb | All blocks | All + custom |
| Smart Scheduling | ❌ | ✅ | ✅ + team campaigns | ✅ + API scheduling |
| Automations | ❌ | Basic (stale alert) | Full suite (7 rules) | Full + custom rules |
| Remove Badge | ❌ | ✅ | ✅ | ✅ |
| A/B Testing | ❌ | ✅ | ✅ + auto-winner | ✅ |
| CRM Integration | ❌ | ❌ | HubSpot, Salesforce, Pipedrive | All + custom |
| Slack/Teams | ❌ | ✅ (personal) | ✅ (team channels) | ✅ |
| Webhooks/Zapier | ❌ | ❌ | ✅ | ✅ |
| Org Command Center | ❌ | ❌ | ✅ | ✅ |
| Brand Enforcement | ❌ | ❌ | ✅ | ✅ |
| Google Workspace Deploy | ❌ | ❌ | ✅ | ✅ |
| Compliance Monitoring | ❌ | ❌ | ✅ | ✅ |
| SSO/SAML | ❌ | ❌ | ❌ | ✅ |
| API Access | ❌ | ❌ | ❌ | ✅ |
| Dedicated Support | ❌ | ❌ | ❌ | ✅ |
| Version History | Last 3 | Full | Full + audit trail | Full + audit + retention |

### 7.2 Revenue Model
- **Phase 1:** $1,500 MRR by Day 30 → 150 Pro × $9.99
- **Phase 2:** $10,000 MRR by Day 90 → 600 Pro + 40 Business seats
- **Path:** 5,000 downloads → 10% trial → 30% Pro conversion = 150 Pro. Business via landing page + outbound.
- **Annual:** $89.99/yr Pro (25% off), $239.99/user/yr Business (20% off)
- **Business minimum:** 5 seats

### 7.3 Paywall Strategy
- **Soft paywall:** Free users create 1 signature with basic enrichment — see it work before paying
- **Hard gates:** Nano Banana (after 3), full analytics (after 7 days), animated logo, scheduling, extra signatures, badge removal
- **Trial:** 7-day free Pro trial at first gate
- **Paywall UI:** Before/after comparison + social proof + annual vs monthly toggle

---

## 8. LAUNCH STRATEGY

### 8.1 Pre-Launch (Week -2 to 0)
- [ ] ProductHunt launch page
- [ ] Landing page at emailsiggy.app (with Business plan info + demo video)
- [ ] 30 beta testers via TestFlight
- [ ] Social teasers: before/after signature transformations
- [ ] Collect 500+ email waitlist signups

### 8.2 Launch Day (Day 0)
- [ ] ProductHunt launch (aim for Top 5)
- [ ] Twitter/X thread: "I built an app that turns every email into a billboard 🚬"
- [ ] LinkedIn targeting sales professionals and agency owners
- [ ] Reddit: r/SideProject, r/EntrepreneurRideAlong, r/smallbusiness, r/sales
- [ ] 60-second demo video
- [ ] HackerNews Show HN

### 8.3 Growth (Day 1-30)
- [ ] Content: "Your email signature is losing you money"
- [ ] Sales influencer partnerships for signature makeover content
- [ ] SEO landing pages: "[profession] email signature generator"
- [ ] Referral: Give Pro, Get Pro (1 month each)
- [ ] ASO optimization
- [ ] Cold outreach to agency owners for Business plan (eating our own dog food)

### 8.4 Phase 2 (Day 30-90)
- [ ] Android app
- [ ] Web editor
- [ ] Chrome extension for Gmail
- [ ] Google Workspace Marketplace listing
- [ ] Agency partner program (white-label Business)
- [ ] Enterprise outbound sales
- [ ] API docs + developer portal

---

## 9. FILE STRUCTURE

```
emailsiggy/
├── app/                          # Expo Router screens
│   ├── (auth)/
│   │   ├── sign-in.tsx
│   │   ├── sign-up.tsx
│   │   └── _layout.tsx
│   ├── (tabs)/
│   │   ├── index.tsx             # Home / Signatures
│   │   ├── banners.tsx           # Nano Banana + Campaigns
│   │   ├── analytics.tsx         # Analytics dashboard
│   │   ├── organization.tsx      # Org Command Center (Business)
│   │   ├── settings.tsx
│   │   └── _layout.tsx
│   ├── (modals)/
│   │   ├── editor/
│   │   │   ├── index.tsx
│   │   │   ├── templates.tsx
│   │   │   ├── preview.tsx
│   │   │   ├── install.tsx
│   │   │   └── schedule.tsx
│   │   ├── banner-create.tsx
│   │   ├── banner-preview.tsx
│   │   ├── campaign-create.tsx
│   │   ├── paywall.tsx
│   │   ├── enrichment-review.tsx
│   │   ├── logo-animate.tsx
│   │   └── _layout.tsx
│   ├── _layout.tsx
│   ├── onboarding.tsx
│   └── first-setup.tsx
│
├── components/
│   ├── signature/
│   │   ├── SignatureCanvas.tsx
│   │   ├── SignatureBlock.tsx
│   │   ├── BlockToolbar.tsx
│   │   ├── BlockInspector.tsx
│   │   ├── ColorPicker.tsx
│   │   ├── FontPicker.tsx
│   │   ├── IconPicker.tsx
│   │   ├── ImageUploader.tsx
│   │   ├── PreviewToggle.tsx
│   │   └── SchedulePanel.tsx
│   ├── analytics/
│   │   ├── SummaryCard.tsx
│   │   ├── TimeSeriesChart.tsx
│   │   ├── DeviceBreakdown.tsx
│   │   ├── ClientBreakdown.tsx
│   │   ├── LinkPerformance.tsx
│   │   ├── TeamLeaderboard.tsx
│   │   └── ExportButton.tsx
│   ├── banners/
│   │   ├── BannerCard.tsx
│   │   ├── PromptInput.tsx
│   │   ├── StylePresetPicker.tsx
│   │   ├── BannerComparison.tsx
│   │   └── CampaignCard.tsx
│   ├── organization/
│   │   ├── CommandCenter.tsx
│   │   ├── BrandKitEditor.tsx
│   │   ├── MemberList.tsx
│   │   ├── CompliancePanel.tsx
│   │   ├── DeployModal.tsx
│   │   └── InviteFlow.tsx
│   ├── enrichment/
│   │   ├── EnrichmentCard.tsx
│   │   ├── SocialSourceToggle.tsx
│   │   └── LogoAnimator.tsx
│   └── ui/
│       ├── Button.tsx
│       ├── Card.tsx
│       ├── Input.tsx
│       ├── BottomSheet.tsx
│       ├── Toast.tsx
│       ├── Badge.tsx
│       ├── Skeleton.tsx
│       ├── AnimatedNumber.tsx
│       ├── Confetti.tsx
│       └── LockIcon.tsx
│
├── lib/
│   ├── supabase.ts
│   ├── html-generator.ts         # CRITICAL — Signature → HTML engine
│   ├── html-templates/
│   │   ├── horizontal.ts
│   │   ├── vertical.ts
│   │   ├── hybrid.ts
│   │   ├── two-column.ts
│   │   └── card.ts
│   ├── email-client-compat.ts
│   ├── analytics-parser.ts
│   ├── banner-generator.ts
│   ├── brand-extractor.ts
│   ├── link-tracker.ts
│   ├── enrichment-client.ts
│   ├── logo-animator.ts
│   ├── campaign-resolver.ts
│   ├── dynamic-block-renderer.ts
│   ├── qr-generator.ts
│   ├── crm-pusher.ts
│   ├── notification-sender.ts
│   ├── compliance-checker.ts
│   └── constants.ts
│
├── stores/
│   ├── auth-store.ts
│   ├── signature-store.ts
│   ├── editor-store.ts
│   ├── analytics-store.ts
│   ├── banner-store.ts
│   ├── campaign-store.ts
│   ├── organization-store.ts
│   └── enrichment-store.ts
│
├── hooks/
│   ├── useSignatures.ts
│   ├── useAnalytics.ts
│   ├── useBanners.ts
│   ├── useCampaigns.ts
│   ├── useSubscription.ts
│   ├── useOrganization.ts
│   ├── useEnrichment.ts
│   ├── useClipboard.ts
│   └── useDynamicBlocks.ts
│
├── supabase/functions/
│   ├── agent-daily-brief/
│   ├── agent-orchestrator/
│   ├── analytics-summary/
│   ├── check-calendar-events/
│   ├── compute-daily-agg/
│   ├── create-dynamic-block/
│   ├── enrich/
│   ├── enrich-contact/
│   ├── evaluate-automations/
│   ├── execute-campaigns/
│   ├── generate-analytics-insights/
│   ├── generate-banner/
│   ├── generate-banner-copy/
│   ├── generate-signature/
│   ├── oauth-callback/
│   ├── resolve-ab-winner/
│   ├── send-test-email/
│   ├── sync-crm-events/
│   ├── test-integration/
│   └── weekly-digest/
│
├── workers/
│   ├── tracking/src/index.ts
│   ├── dynamic-blocks/src/index.ts
│   └── logo-serve/src/index.ts
│
├── assets/
│   ├── icons/
│   ├── templates/
│   ├── onboarding/
│   └── fonts/
│
├── app.json
├── eas.json
├── tsconfig.json
├── package.json
└── README.md
```

---

## 10. DEVELOPMENT PHASES (17 Phases, ~56 Days)

### Phase 0: Project Setup (Day 1)
- [ ] Initialize Expo + TypeScript + Expo Router
- [ ] Set up Supabase (auth, database, storage, edge functions)
- [ ] Create full database schema + RLS policies
- [ ] Configure RevenueCat
- [ ] Set up Cloudflare Workers project
- [ ] Install all dependencies + CI/CD

### Phase 1: Core Signature Engine (Days 2-5) — CRITICAL PATH
- [ ] Build HTML generation engine (`lib/html-generator.ts`)
- [ ] Implement all 17 block types
- [ ] Create 5 layout templates
- [ ] Email client compatibility layer
- [ ] Auto-tracking (pixel + link wrapping + UTM)
- [ ] Unit tests for HTML across email clients

### Phase 2: Signature Editor UI (Days 6-10)
- [ ] SignatureCanvas (WebView)
- [ ] BlockToolbar, BlockInspector
- [ ] All pickers: Color, Font, Social Icon, Image
- [ ] Drag-and-drop reordering
- [ ] Preview toggle (Gmail/Outlook/Apple Mail/Dark)
- [ ] Save flow + Style panel

### Phase 3: Social Intelligence Engine (Days 11-13)
- [ ] Email → enrichment pipeline
- [ ] Individual vs company resolution
- [ ] Enrichment review UI
- [ ] Auto-fill from enrichment
- [ ] Brand color extraction

### Phase 4: Animated Logo Engine (Days 14-15)
- [ ] Static → animated GIF pipeline
- [ ] 4 animation styles
- [ ] First-frame fallback optimization
- [ ] Logo animation picker UI
- [ ] CDN serving

### Phase 5: Template System (Days 16-17)
- [ ] Design 40 templates (8 categories × 5)
- [ ] Template picker with filters
- [ ] Seed to Supabase
- [ ] Premium gating

### Phase 6: Signature Management (Days 18-19)
- [ ] Signature list + cards
- [ ] CRUD flows
- [ ] Installation flow
- [ ] Copy HTML + test email
- [ ] Version history + rollback

### Phase 7: Analytics Backend (Days 20-22)
- [ ] Cloudflare Worker: pixel + click + banner serve
- [ ] Event queue + batch insert
- [ ] UA parsing, geo, dedup
- [ ] Materialized view
- [ ] Aggregation edge function

### Phase 8: Analytics Dashboard UI (Days 23-25)
- [ ] Summary cards + sparklines
- [ ] Time series chart
- [ ] Breakdowns (device, client, geo)
- [ ] Link + banner performance
- [ ] Export (CSV/PDF)

### Phase 9: Nano Banana AI Engine (Days 26-29)
- [ ] Banner generation edge function
- [ ] Image generation integration
- [ ] Creation UI + 4-option preview
- [ ] Banner gallery
- [ ] Dynamic serving + A/B
- [ ] Auto-winner logic

### Phase 10: Smart Scheduling + Campaigns (Days 30-32)
- [ ] Campaign CRUD
- [ ] Schedule resolver
- [ ] Campaign manager UI
- [ ] CDN Worker integration
- [ ] All schedule types

### Phase 11: Analytics Automation (Days 33-35)
- [ ] Automation rules engine
- [ ] All 7 auto-actions
- [ ] Weekly digest email (Resend)
- [ ] Notification system (push + in-app)

### Phase 12: Dynamic Content Blocks (Days 36-38)
- [ ] Dynamic block Worker (Satori)
- [ ] Countdown, testimonial rotator, QR, video thumb, meeting scheduler

### Phase 13: Organization Command Center (Days 39-43)
- [ ] Org/Department/Member model
- [ ] Role-based permissions
- [ ] Brand Kit editor
- [ ] Mass deployment
- [ ] New hire onboarding
- [ ] Compliance monitoring

### Phase 14: Integrations (Days 44-47)
- [ ] Slack, HubSpot, Salesforce
- [ ] Zapier webhook
- [ ] Google Calendar, Calendly
- [ ] Google Workspace deploy

### Phase 15: Monetization (Days 48-49)
- [ ] RevenueCat integration
- [ ] Paywall (Free/Pro/Business)
- [ ] Tier limits enforcement
- [ ] Business signup flow

### Phase 16: Onboarding & Auth (Days 50-51)
- [ ] 4-screen onboarding
- [ ] Auth + Apple Sign In
- [ ] First-time setup (enrichment → template → signature → install)

### Phase 17: Polish & Launch (Days 52-56)
- [ ] App Store assets + listing
- [ ] Performance optimization
- [ ] Error handling + edge cases
- [ ] Accessibility pass
- [ ] TestFlight beta
- [ ] Landing page
- [ ] ProductHunt prep
- [ ] App Store submission

---

## 11. CRITICAL IMPLEMENTATION NOTES FOR CLAUDE CODE

### Priority Order
1. **HTML Generator** (`lib/html-generator.ts`) — core IP, must be flawless
2. **Signature Editor UI** — the money screen, must feel magical
3. **Social Intelligence** — the "wow" moment in onboarding
4. **Analytics tracking** — the retention engine
5. **Nano Banana** — the conversion driver
6. Everything else

### Performance Requirements
- App launch to interactive: < 2 seconds
- Signature preview render: < 100ms
- HTML generation: < 50ms
- Social enrichment: < 5 seconds
- Logo animation generation: < 10 seconds
- Banner generation: < 15 seconds
- Analytics dashboard load: < 1 second
- Dynamic block render: < 200ms

### Security
- All Supabase tables have Row-Level Security (RLS)
- Users access own data only (+ org data if member)
- Tracking pixel hashes prevent enumeration
- CRM credentials encrypted at rest
- API rate limiting on all Edge Functions
- Org admin actions logged to audit trail

---

## 12. SUCCESS METRICS

| Metric | Day 7 | Day 30 | Day 90 |
|--------|-------|--------|--------|
| Downloads | 1,000 | 5,000 | 25,000 |
| DAU | 200 | 800 | 4,000 |
| Signatures Created | 500 | 3,500 | 20,000 |
| Social Enrichments | 400 | 2,500 | 15,000 |
| Animated Logos | 50 | 500 | 3,000 |
| Trial Starts | 100 | 750 | 4,000 |
| Pro Subscribers | 30 | 150 | 600 |
| Business Seats | 0 | 20 | 200 |
| MRR | $300 | $2,000 | $10,000 |
| App Store Rating | 4.5+ | 4.5+ | 4.7+ |
| Banner Generations | 200 | 2,500 | 15,000 |
| Campaigns Created | 0 | 100 | 1,000 |
| CRM Integrations Active | 0 | 5 | 50 |
| Weekly Digest Open Rate | — | 45%+ | 50%+ |

---

## 13. RISKS & MITIGATIONS

| Risk | Impact | Mitigation |
|------|--------|------------|
| Email client rendering issues | High | Conservative HTML. Test with Litmus/Email on Acid. Client compat layer. |
| AI banner quality variability | Medium | Template fallback always available. Multiple AI providers. |
| Social enrichment API costs | Medium | Aggressive caching. Basic free, deep enrichment Pro. Rate limits. |
| Animated GIF file size | Medium | Strict <150KB cap. Auto-optimize. Static fallback. |
| Low free-to-Pro conversion | High | Optimize paywall timing. A/B test gates. Ensure free tier delivers value. |
| CRM integration complexity | Medium | Start HubSpot only. Webhook as universal fallback. |
| Google Workspace auth complexity | High | Requires admin consent. Clear onboarding. Clipboard fallback. |
| App Store rejection | Medium | Follow all guidelines. Privacy policy. No external payments. |
| Tracking pixel blocking (Apple MPP) | Medium | Click analytics primary. Banner impressions backup. Dynamic blocks proxy. |
| Org feature scope creep | Medium | Strict MVP. Ship basic brand kit first, compliance later. |
| Analytics scaling | Low→Med | Cloudflare Workers edge. Batch writes. ClickHouse at scale. |

---

**END OF PRD V2**

**This is the most comprehensive email signature platform specification ever written.**

**Build it. Ship it. Own the category. 🚬**
