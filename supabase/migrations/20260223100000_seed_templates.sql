-- ============================================================
-- Seed: 13 starter templates
-- Idempotent — uses ON CONFLICT (id) DO NOTHING
-- ============================================================

INSERT INTO templates (id, name, category, industry, config, is_premium, sort_order)
VALUES

-- ─── Professional Templates ────────────────────────────────────────────────

(
  'professional-classic',
  'Classic Professional',
  'professional',
  NULL,
  '{
    "layout": "vertical",
    "blocks": [
      {
        "id": "professional-classic-identity",
        "type": "identity",
        "enabled": true,
        "order": 0,
        "config": {
          "fullName": "Alex Thompson",
          "title": "Senior Project Manager",
          "company": "Acme Corporation"
        }
      },
      {
        "id": "professional-classic-divider",
        "type": "divider",
        "enabled": true,
        "order": 1,
        "config": {
          "style": "line",
          "color": "#CBD5E1",
          "thickness": 1,
          "width": "100%"
        }
      },
      {
        "id": "professional-classic-contact",
        "type": "contact",
        "enabled": true,
        "order": 2,
        "config": {
          "email": "alex.thompson@acme.com",
          "phone": "+1 (555) 123-4567",
          "website": "https://acme.com",
          "layout": "horizontal",
          "showIcons": true
        }
      },
      {
        "id": "professional-classic-social",
        "type": "social",
        "enabled": true,
        "order": 3,
        "config": {
          "links": [
            { "platform": "linkedin", "url": "https://linkedin.com/in/alexthompson" },
            { "platform": "twitter", "url": "https://twitter.com/alexthompson" }
          ],
          "iconStyle": "filled",
          "iconSize": 20,
          "spacing": 8
        }
      }
    ],
    "styles": {
      "primaryColor": "#0A1628",
      "secondaryColor": "#64748B",
      "fontFamily": "Arial, Helvetica, sans-serif",
      "fontSize": 14,
      "lineHeight": 1.4,
      "linkColor": "#2563EB",
      "maxWidth": 600
    }
  }'::jsonb,
  false,
  1
),

(
  'professional-executive',
  'Executive Suite',
  'professional',
  NULL,
  '{
    "layout": "two_column",
    "blocks": [
      {
        "id": "professional-executive-headshot",
        "type": "headshot",
        "enabled": true,
        "order": 0,
        "config": {
          "imageUrl": "https://via.placeholder.com/120",
          "shape": "rounded-square",
          "size": 100,
          "borderColor": "#1E293B",
          "borderWidth": 2
        }
      },
      {
        "id": "professional-executive-identity",
        "type": "identity",
        "enabled": true,
        "order": 1,
        "config": {
          "fullName": "Morgan Chen",
          "title": "Chief Executive Officer",
          "company": "Apex Ventures",
          "credentials": "MBA, CFA"
        }
      },
      {
        "id": "professional-executive-divider",
        "type": "divider",
        "enabled": true,
        "order": 2,
        "config": {
          "style": "line",
          "color": "#1E293B",
          "thickness": 2,
          "width": "100%"
        }
      },
      {
        "id": "professional-executive-contact",
        "type": "contact",
        "enabled": true,
        "order": 3,
        "config": {
          "email": "morgan@apexventures.com",
          "phone": "+1 (555) 987-6543",
          "address": "100 Financial District, New York, NY",
          "layout": "vertical",
          "showIcons": true
        }
      },
      {
        "id": "professional-executive-social",
        "type": "social",
        "enabled": true,
        "order": 4,
        "config": {
          "links": [
            { "platform": "linkedin", "url": "https://linkedin.com/in/morganchen" },
            { "platform": "twitter", "url": "https://twitter.com/morganchen" }
          ],
          "iconStyle": "monochrome",
          "iconSize": 20,
          "spacing": 8
        }
      },
      {
        "id": "professional-executive-disclaimer",
        "type": "disclaimer",
        "enabled": true,
        "order": 5,
        "config": {
          "text": "This email and any attachments are confidential. If you are not the intended recipient, please notify the sender immediately.",
          "fontSize": 10,
          "color": "#94A3B8"
        }
      }
    ],
    "styles": {
      "primaryColor": "#1E293B",
      "secondaryColor": "#475569",
      "fontFamily": "Georgia, ''Times New Roman'', serif",
      "fontSize": 14,
      "lineHeight": 1.5,
      "linkColor": "#1E40AF",
      "maxWidth": 650
    }
  }'::jsonb,
  true,
  2
),

(
  'professional-corporate',
  'Corporate Clean',
  'professional',
  NULL,
  '{
    "layout": "horizontal",
    "blocks": [
      {
        "id": "professional-corporate-logo",
        "type": "logo",
        "enabled": true,
        "order": 0,
        "config": {
          "imageUrl": "https://via.placeholder.com/140x50",
          "width": 140,
          "altText": "Company Logo"
        }
      },
      {
        "id": "professional-corporate-identity",
        "type": "identity",
        "enabled": true,
        "order": 1,
        "config": {
          "fullName": "Jordan Lee",
          "title": "Marketing Director",
          "company": "Sterling & Associates"
        }
      },
      {
        "id": "professional-corporate-contact",
        "type": "contact",
        "enabled": true,
        "order": 2,
        "config": {
          "email": "jordan@sterling.com",
          "phone": "+1 (555) 456-7890",
          "website": "https://sterling.com",
          "layout": "vertical",
          "showIcons": true
        }
      },
      {
        "id": "professional-corporate-divider",
        "type": "divider",
        "enabled": true,
        "order": 3,
        "config": {
          "style": "line",
          "color": "#E2E8F0",
          "thickness": 1,
          "width": "100%"
        }
      }
    ],
    "styles": {
      "primaryColor": "#0F172A",
      "secondaryColor": "#64748B",
      "fontFamily": "Arial, Helvetica, sans-serif",
      "fontSize": 13,
      "lineHeight": 1.4,
      "linkColor": "#2563EB",
      "maxWidth": 600
    }
  }'::jsonb,
  false,
  3
),

(
  'professional-consultant',
  'Consultant Pro',
  'professional',
  NULL,
  '{
    "layout": "hybrid",
    "blocks": [
      {
        "id": "professional-consultant-headshot",
        "type": "headshot",
        "enabled": true,
        "order": 0,
        "config": {
          "imageUrl": "https://via.placeholder.com/100",
          "shape": "circle",
          "size": 90
        }
      },
      {
        "id": "professional-consultant-identity",
        "type": "identity",
        "enabled": true,
        "order": 1,
        "config": {
          "fullName": "Sam Rivera",
          "title": "Independent Consultant",
          "company": "Rivera Advisory",
          "pronouns": "they/them"
        }
      },
      {
        "id": "professional-consultant-contact",
        "type": "contact",
        "enabled": true,
        "order": 2,
        "config": {
          "email": "sam@riveraadvisory.com",
          "phone": "+1 (555) 321-9876",
          "website": "https://riveraadvisory.com",
          "layout": "horizontal",
          "showIcons": true
        }
      },
      {
        "id": "professional-consultant-cta_button",
        "type": "cta_button",
        "enabled": true,
        "order": 3,
        "config": {
          "text": "Book a Consultation",
          "url": "https://calendly.com/samrivera",
          "backgroundColor": "#2563EB",
          "textColor": "#FFFFFF",
          "borderRadius": 6,
          "paddingX": 24,
          "paddingY": 10
        }
      },
      {
        "id": "professional-consultant-social",
        "type": "social",
        "enabled": true,
        "order": 4,
        "config": {
          "links": [
            { "platform": "linkedin", "url": "https://linkedin.com/in/samrivera" },
            { "platform": "twitter", "url": "https://twitter.com/samrivera" },
            { "platform": "github", "url": "https://github.com/samrivera" }
          ],
          "iconStyle": "filled",
          "iconSize": 22,
          "spacing": 10
        }
      }
    ],
    "styles": {
      "primaryColor": "#1E293B",
      "secondaryColor": "#64748B",
      "fontFamily": "''Trebuchet MS'', Helvetica, sans-serif",
      "fontSize": 14,
      "lineHeight": 1.4,
      "linkColor": "#2563EB",
      "maxWidth": 600
    }
  }'::jsonb,
  true,
  4
),

-- ─── Creative Templates ────────────────────────────────────────────────────

(
  'creative-vibrant',
  'Vibrant Creative',
  'creative',
  NULL,
  '{
    "layout": "vertical",
    "blocks": [
      {
        "id": "creative-vibrant-identity",
        "type": "identity",
        "enabled": true,
        "order": 0,
        "config": {
          "fullName": "Riley Park",
          "title": "Creative Director",
          "company": "Pixel & Grain Studio",
          "nameColor": "#7C3AED"
        }
      },
      {
        "id": "creative-vibrant-contact",
        "type": "contact",
        "enabled": true,
        "order": 1,
        "config": {
          "email": "riley@pixelgrain.co",
          "phone": "+1 (555) 234-5678",
          "website": "https://pixelgrain.co",
          "layout": "horizontal",
          "showIcons": true,
          "iconColor": "#7C3AED"
        }
      },
      {
        "id": "creative-vibrant-social",
        "type": "social",
        "enabled": true,
        "order": 2,
        "config": {
          "links": [
            { "platform": "instagram", "url": "https://instagram.com/pixelgrain" },
            { "platform": "dribbble", "url": "https://dribbble.com/rileypark" },
            { "platform": "behance", "url": "https://behance.net/rileypark" }
          ],
          "iconStyle": "brand-color",
          "iconSize": 24,
          "spacing": 10
        }
      },
      {
        "id": "creative-vibrant-banner",
        "type": "banner",
        "enabled": true,
        "order": 3,
        "config": {
          "imageUrl": "https://via.placeholder.com/600x100",
          "altText": "Latest project showcase",
          "width": 600,
          "height": 100
        }
      },
      {
        "id": "creative-vibrant-green_dot",
        "type": "green_dot",
        "enabled": true,
        "order": 4,
        "config": {
          "color": "green",
          "label": "Available for freelance"
        }
      }
    ],
    "styles": {
      "primaryColor": "#7C3AED",
      "secondaryColor": "#6B7280",
      "fontFamily": "''Trebuchet MS'', Helvetica, sans-serif",
      "fontSize": 14,
      "lineHeight": 1.5,
      "linkColor": "#6D28D9",
      "maxWidth": 600
    }
  }'::jsonb,
  false,
  5
),

(
  'creative-designer',
  'Designer Showcase',
  'creative',
  NULL,
  '{
    "layout": "card",
    "blocks": [
      {
        "id": "creative-designer-headshot",
        "type": "headshot",
        "enabled": true,
        "order": 0,
        "config": {
          "imageUrl": "https://via.placeholder.com/110",
          "shape": "circle",
          "size": 100,
          "borderColor": "#EC4899",
          "borderWidth": 3
        }
      },
      {
        "id": "creative-designer-identity",
        "type": "identity",
        "enabled": true,
        "order": 1,
        "config": {
          "fullName": "Avery Martinez",
          "title": "UX/UI Designer",
          "company": "Freelance",
          "nameColor": "#EC4899"
        }
      },
      {
        "id": "creative-designer-contact",
        "type": "contact",
        "enabled": true,
        "order": 2,
        "config": {
          "email": "avery@averymartinez.design",
          "website": "https://averymartinez.design",
          "layout": "vertical",
          "showIcons": true,
          "iconColor": "#EC4899"
        }
      },
      {
        "id": "creative-designer-social",
        "type": "social",
        "enabled": true,
        "order": 3,
        "config": {
          "links": [
            { "platform": "dribbble", "url": "https://dribbble.com/averymartinez" },
            { "platform": "behance", "url": "https://behance.net/averymartinez" },
            { "platform": "linkedin", "url": "https://linkedin.com/in/averymartinez" }
          ],
          "iconStyle": "rounded",
          "iconSize": 24,
          "spacing": 10
        }
      },
      {
        "id": "creative-designer-cta_button",
        "type": "cta_button",
        "enabled": true,
        "order": 4,
        "config": {
          "text": "View My Portfolio",
          "url": "https://averymartinez.design/portfolio",
          "backgroundColor": "#EC4899",
          "textColor": "#FFFFFF",
          "borderRadius": 24,
          "paddingX": 28,
          "paddingY": 10
        }
      }
    ],
    "styles": {
      "primaryColor": "#EC4899",
      "secondaryColor": "#6B7280",
      "fontFamily": "Verdana, Geneva, sans-serif",
      "fontSize": 14,
      "lineHeight": 1.5,
      "linkColor": "#DB2777",
      "maxWidth": 500
    }
  }'::jsonb,
  true,
  6
),

(
  'creative-studio',
  'Studio Style',
  'creative',
  NULL,
  '{
    "layout": "two_column",
    "blocks": [
      {
        "id": "creative-studio-logo",
        "type": "logo",
        "enabled": true,
        "order": 0,
        "config": {
          "imageUrl": "https://via.placeholder.com/160x60",
          "width": 160,
          "altText": "Studio Logo"
        }
      },
      {
        "id": "creative-studio-identity",
        "type": "identity",
        "enabled": true,
        "order": 1,
        "config": {
          "fullName": "Casey Brooks",
          "title": "Co-founder & Art Director",
          "company": "Neon Wave Studio"
        }
      },
      {
        "id": "creative-studio-contact",
        "type": "contact",
        "enabled": true,
        "order": 2,
        "config": {
          "email": "casey@neonwave.studio",
          "phone": "+1 (555) 678-1234",
          "website": "https://neonwave.studio",
          "layout": "vertical",
          "showIcons": true
        }
      },
      {
        "id": "creative-studio-social",
        "type": "social",
        "enabled": true,
        "order": 3,
        "config": {
          "links": [
            { "platform": "instagram", "url": "https://instagram.com/neonwavestudio" },
            { "platform": "twitter", "url": "https://twitter.com/neonwavestudio" },
            { "platform": "linkedin", "url": "https://linkedin.com/company/neonwave" }
          ],
          "iconStyle": "brand-color",
          "iconSize": 22,
          "spacing": 8
        }
      },
      {
        "id": "creative-studio-announcement",
        "type": "announcement",
        "enabled": true,
        "order": 4,
        "config": {
          "text": "Now accepting projects for Q2 2026!",
          "backgroundColor": "#FEF3C7",
          "textColor": "#92400E",
          "linkUrl": "https://neonwave.studio/inquire",
          "linkText": "Inquire now"
        }
      }
    ],
    "styles": {
      "primaryColor": "#F59E0B",
      "secondaryColor": "#78716C",
      "fontFamily": "''Trebuchet MS'', Helvetica, sans-serif",
      "fontSize": 14,
      "lineHeight": 1.5,
      "linkColor": "#D97706",
      "maxWidth": 620
    }
  }'::jsonb,
  true,
  7
),

-- ─── Minimal Templates ─────────────────────────────────────────────────────

(
  'minimal-clean',
  'Clean Minimal',
  'minimal',
  NULL,
  '{
    "layout": "vertical",
    "blocks": [
      {
        "id": "minimal-clean-identity",
        "type": "identity",
        "enabled": true,
        "order": 0,
        "config": {
          "fullName": "Taylor Kim",
          "title": "Software Engineer",
          "company": "Streamline Tech"
        }
      },
      {
        "id": "minimal-clean-divider",
        "type": "divider",
        "enabled": true,
        "order": 1,
        "config": {
          "style": "line",
          "color": "#E2E8F0",
          "thickness": 1,
          "width": "80%"
        }
      },
      {
        "id": "minimal-clean-contact",
        "type": "contact",
        "enabled": true,
        "order": 2,
        "config": {
          "email": "taylor@streamlinetech.io",
          "phone": "+1 (555) 876-5432",
          "layout": "horizontal",
          "showIcons": false,
          "divider": "|"
        }
      }
    ],
    "styles": {
      "primaryColor": "#334155",
      "secondaryColor": "#94A3B8",
      "fontFamily": "Arial, Helvetica, sans-serif",
      "fontSize": 13,
      "lineHeight": 1.4,
      "linkColor": "#475569",
      "maxWidth": 500
    }
  }'::jsonb,
  false,
  8
),

(
  'minimal-modern',
  'Modern Minimal',
  'minimal',
  NULL,
  '{
    "layout": "vertical",
    "blocks": [
      {
        "id": "minimal-modern-identity",
        "type": "identity",
        "enabled": true,
        "order": 0,
        "config": {
          "fullName": "Jamie Nguyen",
          "title": "Product Designer",
          "company": "Clearpath Design"
        }
      },
      {
        "id": "minimal-modern-contact",
        "type": "contact",
        "enabled": true,
        "order": 1,
        "config": {
          "email": "jamie@clearpathdesign.co",
          "website": "https://clearpathdesign.co",
          "layout": "horizontal",
          "showIcons": true,
          "divider": "\u00b7"
        }
      },
      {
        "id": "minimal-modern-social",
        "type": "social",
        "enabled": true,
        "order": 2,
        "config": {
          "links": [
            { "platform": "linkedin", "url": "https://linkedin.com/in/jamienguyen" },
            { "platform": "twitter", "url": "https://twitter.com/jamienguyen" }
          ],
          "iconStyle": "monochrome",
          "iconSize": 18,
          "spacing": 8
        }
      }
    ],
    "styles": {
      "primaryColor": "#0F172A",
      "secondaryColor": "#94A3B8",
      "fontFamily": "Verdana, Geneva, sans-serif",
      "fontSize": 13,
      "lineHeight": 1.4,
      "linkColor": "#334155",
      "maxWidth": 480
    }
  }'::jsonb,
  false,
  9
),

(
  'minimal-elegant',
  'Elegant Minimal',
  'minimal',
  NULL,
  '{
    "layout": "horizontal",
    "blocks": [
      {
        "id": "minimal-elegant-identity",
        "type": "identity",
        "enabled": true,
        "order": 0,
        "config": {
          "fullName": "Ellis Monroe",
          "title": "Principal Architect",
          "company": "Monroe & Partners"
        }
      },
      {
        "id": "minimal-elegant-contact",
        "type": "contact",
        "enabled": true,
        "order": 1,
        "config": {
          "email": "ellis@monroepartners.com",
          "phone": "+1 (555) 543-2100",
          "address": "250 Design Avenue, San Francisco, CA",
          "layout": "vertical",
          "showIcons": false
        }
      },
      {
        "id": "minimal-elegant-disclaimer",
        "type": "disclaimer",
        "enabled": true,
        "order": 2,
        "config": {
          "text": "Please consider the environment before printing this email.",
          "fontSize": 10,
          "color": "#94A3B8"
        }
      }
    ],
    "styles": {
      "primaryColor": "#1E293B",
      "secondaryColor": "#94A3B8",
      "fontFamily": "Georgia, ''Times New Roman'', serif",
      "fontSize": 13,
      "lineHeight": 1.5,
      "linkColor": "#475569",
      "maxWidth": 550
    }
  }'::jsonb,
  true,
  10
),

-- ─── Bold Templates ────────────────────────────────────────────────────────

(
  'bold-impact',
  'Bold Impact',
  'bold',
  NULL,
  '{
    "layout": "vertical",
    "blocks": [
      {
        "id": "bold-impact-identity",
        "type": "identity",
        "enabled": true,
        "order": 0,
        "config": {
          "fullName": "Dakota West",
          "title": "Growth Lead",
          "company": "RocketFuel Marketing",
          "nameColor": "#DC2626"
        }
      },
      {
        "id": "bold-impact-divider",
        "type": "divider",
        "enabled": true,
        "order": 1,
        "config": {
          "style": "gradient",
          "color": "#DC2626",
          "thickness": 3,
          "width": "100%"
        }
      },
      {
        "id": "bold-impact-contact",
        "type": "contact",
        "enabled": true,
        "order": 2,
        "config": {
          "email": "dakota@rocketfuelmarketing.com",
          "phone": "+1 (555) 999-0001",
          "website": "https://rocketfuelmarketing.com",
          "layout": "horizontal",
          "showIcons": true,
          "iconColor": "#DC2626"
        }
      },
      {
        "id": "bold-impact-social",
        "type": "social",
        "enabled": true,
        "order": 3,
        "config": {
          "links": [
            { "platform": "linkedin", "url": "https://linkedin.com/in/dakotawest" },
            { "platform": "twitter", "url": "https://twitter.com/dakotawest" },
            { "platform": "youtube", "url": "https://youtube.com/@dakotawest" }
          ],
          "iconStyle": "filled",
          "iconSize": 26,
          "spacing": 10
        }
      },
      {
        "id": "bold-impact-cta_button",
        "type": "cta_button",
        "enabled": true,
        "order": 4,
        "config": {
          "text": "Get a Free Audit",
          "url": "https://rocketfuelmarketing.com/audit",
          "backgroundColor": "#DC2626",
          "textColor": "#FFFFFF",
          "borderRadius": 4,
          "paddingX": 28,
          "paddingY": 12
        }
      }
    ],
    "styles": {
      "primaryColor": "#DC2626",
      "secondaryColor": "#6B7280",
      "fontFamily": "Arial, Helvetica, sans-serif",
      "fontSize": 15,
      "lineHeight": 1.4,
      "linkColor": "#B91C1C",
      "maxWidth": 620
    }
  }'::jsonb,
  false,
  11
),

(
  'bold-enterprise',
  'Enterprise Bold',
  'bold',
  NULL,
  '{
    "layout": "hybrid",
    "blocks": [
      {
        "id": "bold-enterprise-logo",
        "type": "logo",
        "enabled": true,
        "order": 0,
        "config": {
          "imageUrl": "https://via.placeholder.com/180x60",
          "width": 180,
          "altText": "Enterprise Logo"
        }
      },
      {
        "id": "bold-enterprise-identity",
        "type": "identity",
        "enabled": true,
        "order": 1,
        "config": {
          "fullName": "Cameron Blake",
          "title": "VP of Sales",
          "company": "Titan Solutions"
        }
      },
      {
        "id": "bold-enterprise-contact",
        "type": "contact",
        "enabled": true,
        "order": 2,
        "config": {
          "email": "cameron@titansolutions.com",
          "phone": "+1 (555) 800-1234",
          "website": "https://titansolutions.com",
          "layout": "horizontal",
          "showIcons": true
        }
      },
      {
        "id": "bold-enterprise-social",
        "type": "social",
        "enabled": true,
        "order": 3,
        "config": {
          "links": [
            { "platform": "linkedin", "url": "https://linkedin.com/company/titansolutions" },
            { "platform": "twitter", "url": "https://twitter.com/titansolutions" }
          ],
          "iconStyle": "filled",
          "iconSize": 24,
          "spacing": 10
        }
      },
      {
        "id": "bold-enterprise-cta_button",
        "type": "cta_button",
        "enabled": true,
        "order": 4,
        "config": {
          "text": "Request a Demo",
          "url": "https://titansolutions.com/demo",
          "backgroundColor": "#0EA5E9",
          "textColor": "#FFFFFF",
          "borderRadius": 6,
          "paddingX": 32,
          "paddingY": 12
        }
      },
      {
        "id": "bold-enterprise-banner",
        "type": "banner",
        "enabled": true,
        "order": 5,
        "config": {
          "imageUrl": "https://via.placeholder.com/600x120",
          "linkUrl": "https://titansolutions.com/summit",
          "altText": "Titan Summit 2026",
          "width": 600,
          "height": 120
        }
      }
    ],
    "styles": {
      "primaryColor": "#0369A1",
      "secondaryColor": "#64748B",
      "fontFamily": "Arial, Helvetica, sans-serif",
      "fontSize": 15,
      "lineHeight": 1.4,
      "linkColor": "#0284C7",
      "maxWidth": 650
    }
  }'::jsonb,
  true,
  12
),

(
  'bold-startup',
  'Startup Bold',
  'bold',
  NULL,
  '{
    "layout": "card",
    "blocks": [
      {
        "id": "bold-startup-headshot",
        "type": "headshot",
        "enabled": true,
        "order": 0,
        "config": {
          "imageUrl": "https://via.placeholder.com/100",
          "shape": "rounded-square",
          "size": 90,
          "borderColor": "#10B981",
          "borderWidth": 2
        }
      },
      {
        "id": "bold-startup-identity",
        "type": "identity",
        "enabled": true,
        "order": 1,
        "config": {
          "fullName": "Finley Reeves",
          "title": "Co-founder & CTO",
          "company": "LaunchPad Labs",
          "nameColor": "#10B981"
        }
      },
      {
        "id": "bold-startup-contact",
        "type": "contact",
        "enabled": true,
        "order": 2,
        "config": {
          "email": "finley@launchpadlabs.io",
          "phone": "+1 (555) 444-7777",
          "website": "https://launchpadlabs.io",
          "layout": "horizontal",
          "showIcons": true,
          "iconColor": "#10B981"
        }
      },
      {
        "id": "bold-startup-social",
        "type": "social",
        "enabled": true,
        "order": 3,
        "config": {
          "links": [
            { "platform": "linkedin", "url": "https://linkedin.com/in/finleyreeves" },
            { "platform": "twitter", "url": "https://twitter.com/finleyreeves" },
            { "platform": "github", "url": "https://github.com/finleyreeves" },
            { "platform": "producthunt", "url": "https://producthunt.com/@finleyreeves" }
          ],
          "iconStyle": "filled",
          "iconSize": 24,
          "spacing": 8
        }
      },
      {
        "id": "bold-startup-cta_button",
        "type": "cta_button",
        "enabled": true,
        "order": 4,
        "config": {
          "text": "Try It Free",
          "url": "https://launchpadlabs.io/signup",
          "backgroundColor": "#10B981",
          "textColor": "#FFFFFF",
          "borderRadius": 8,
          "paddingX": 28,
          "paddingY": 12
        }
      },
      {
        "id": "bold-startup-green_dot",
        "type": "green_dot",
        "enabled": true,
        "order": 5,
        "config": {
          "color": "green",
          "label": "We are hiring!",
          "linkUrl": "https://launchpadlabs.io/careers"
        }
      }
    ],
    "styles": {
      "primaryColor": "#10B981",
      "secondaryColor": "#6B7280",
      "fontFamily": "''Trebuchet MS'', Helvetica, sans-serif",
      "fontSize": 14,
      "lineHeight": 1.5,
      "linkColor": "#059669",
      "maxWidth": 550
    }
  }'::jsonb,
  true,
  13
)

ON CONFLICT (id) DO NOTHING;
