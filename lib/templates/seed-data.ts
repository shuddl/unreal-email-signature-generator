import type { Template } from '../types/template';
import type { SignatureBlock } from '../html-generator/types';

// ─── Helper ─────────────────────────────────────────────────────────────────

function block(
  templateId: string,
  type: SignatureBlock['type'],
  order: number,
  config: Record<string, unknown>
): SignatureBlock {
  return {
    id: `${templateId}-${type}`,
    type,
    enabled: true,
    order,
    config,
  };
}

// ─── Professional Templates ─────────────────────────────────────────────────

const professionalClassic: Template = {
  id: 'professional-classic',
  name: 'Classic Professional',
  category: 'professional',
  industry: null,
  previewUrl: null,
  isPremium: false,
  sortOrder: 1,
  config: {
    layout: 'vertical',
    blocks: [
      block('professional-classic', 'identity', 0, {
        fullName: 'Alex Thompson',
        title: 'Senior Project Manager',
        company: 'Acme Corporation',
      }),
      block('professional-classic', 'divider', 1, {
        style: 'line',
        color: '#CBD5E1',
        thickness: 1,
        width: '100%',
      }),
      block('professional-classic', 'contact', 2, {
        email: 'alex.thompson@acme.com',
        phone: '+1 (555) 123-4567',
        website: 'https://acme.com',
        layout: 'horizontal',
        showIcons: true,
      }),
      block('professional-classic', 'social', 3, {
        links: [
          { platform: 'linkedin', url: 'https://linkedin.com/in/alexthompson' },
          { platform: 'twitter', url: 'https://twitter.com/alexthompson' },
        ],
        iconStyle: 'filled',
        iconSize: 20,
        spacing: 8,
      }),
    ],
    styles: {
      primaryColor: '#0A1628',
      secondaryColor: '#64748B',
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontSize: 14,
      lineHeight: 1.4,
      linkColor: '#2563EB',
      maxWidth: 600,
    },
  },
};

const professionalExecutive: Template = {
  id: 'professional-executive',
  name: 'Executive Suite',
  category: 'professional',
  industry: null,
  previewUrl: null,
  isPremium: true,
  sortOrder: 2,
  config: {
    layout: 'two_column',
    blocks: [
      block('professional-executive', 'headshot', 0, {
        imageUrl: 'https://via.placeholder.com/120',
        shape: 'rounded-square',
        size: 100,
        borderColor: '#1E293B',
        borderWidth: 2,
      }),
      block('professional-executive', 'identity', 1, {
        fullName: 'Morgan Chen',
        title: 'Chief Executive Officer',
        company: 'Apex Ventures',
        credentials: 'MBA, CFA',
      }),
      block('professional-executive', 'divider', 2, {
        style: 'line',
        color: '#1E293B',
        thickness: 2,
        width: '100%',
      }),
      block('professional-executive', 'contact', 3, {
        email: 'morgan@apexventures.com',
        phone: '+1 (555) 987-6543',
        address: '100 Financial District, New York, NY',
        layout: 'vertical',
        showIcons: true,
      }),
      block('professional-executive', 'social', 4, {
        links: [
          { platform: 'linkedin', url: 'https://linkedin.com/in/morganchen' },
          { platform: 'twitter', url: 'https://twitter.com/morganchen' },
        ],
        iconStyle: 'monochrome',
        iconSize: 20,
        spacing: 8,
      }),
      block('professional-executive', 'disclaimer', 5, {
        text: 'This email and any attachments are confidential. If you are not the intended recipient, please notify the sender immediately.',
        fontSize: 10,
        color: '#94A3B8',
      }),
    ],
    styles: {
      primaryColor: '#1E293B',
      secondaryColor: '#475569',
      fontFamily: "Georgia, 'Times New Roman', serif",
      fontSize: 14,
      lineHeight: 1.5,
      linkColor: '#1E40AF',
      maxWidth: 650,
    },
  },
};

const professionalCorporate: Template = {
  id: 'professional-corporate',
  name: 'Corporate Clean',
  category: 'professional',
  industry: null,
  previewUrl: null,
  isPremium: false,
  sortOrder: 3,
  config: {
    layout: 'horizontal',
    blocks: [
      block('professional-corporate', 'logo', 0, {
        imageUrl: 'https://via.placeholder.com/140x50',
        width: 140,
        altText: 'Company Logo',
      }),
      block('professional-corporate', 'identity', 1, {
        fullName: 'Jordan Lee',
        title: 'Marketing Director',
        company: 'Sterling & Associates',
      }),
      block('professional-corporate', 'contact', 2, {
        email: 'jordan@sterling.com',
        phone: '+1 (555) 456-7890',
        website: 'https://sterling.com',
        layout: 'vertical',
        showIcons: true,
      }),
      block('professional-corporate', 'divider', 3, {
        style: 'line',
        color: '#E2E8F0',
        thickness: 1,
        width: '100%',
      }),
    ],
    styles: {
      primaryColor: '#0F172A',
      secondaryColor: '#64748B',
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontSize: 13,
      lineHeight: 1.4,
      linkColor: '#2563EB',
      maxWidth: 600,
    },
  },
};

const professionalConsultant: Template = {
  id: 'professional-consultant',
  name: 'Consultant Pro',
  category: 'professional',
  industry: null,
  previewUrl: null,
  isPremium: true,
  sortOrder: 4,
  config: {
    layout: 'hybrid',
    blocks: [
      block('professional-consultant', 'headshot', 0, {
        imageUrl: 'https://via.placeholder.com/100',
        shape: 'circle',
        size: 90,
      }),
      block('professional-consultant', 'identity', 1, {
        fullName: 'Sam Rivera',
        title: 'Independent Consultant',
        company: 'Rivera Advisory',
        pronouns: 'they/them',
      }),
      block('professional-consultant', 'contact', 2, {
        email: 'sam@riveraadvisory.com',
        phone: '+1 (555) 321-9876',
        website: 'https://riveraadvisory.com',
        layout: 'horizontal',
        showIcons: true,
      }),
      block('professional-consultant', 'cta_button', 3, {
        text: 'Book a Consultation',
        url: 'https://calendly.com/samrivera',
        backgroundColor: '#2563EB',
        textColor: '#FFFFFF',
        borderRadius: 6,
        paddingX: 24,
        paddingY: 10,
      }),
      block('professional-consultant', 'social', 4, {
        links: [
          { platform: 'linkedin', url: 'https://linkedin.com/in/samrivera' },
          { platform: 'twitter', url: 'https://twitter.com/samrivera' },
          { platform: 'github', url: 'https://github.com/samrivera' },
        ],
        iconStyle: 'filled',
        iconSize: 22,
        spacing: 10,
      }),
    ],
    styles: {
      primaryColor: '#1E293B',
      secondaryColor: '#64748B',
      fontFamily: "'Trebuchet MS', Helvetica, sans-serif",
      fontSize: 14,
      lineHeight: 1.4,
      linkColor: '#2563EB',
      maxWidth: 600,
    },
  },
};

// ─── Creative Templates ─────────────────────────────────────────────────────

const creativeVibrant: Template = {
  id: 'creative-vibrant',
  name: 'Vibrant Creative',
  category: 'creative',
  industry: null,
  previewUrl: null,
  isPremium: false,
  sortOrder: 5,
  config: {
    layout: 'vertical',
    blocks: [
      block('creative-vibrant', 'identity', 0, {
        fullName: 'Riley Park',
        title: 'Creative Director',
        company: 'Pixel & Grain Studio',
        nameColor: '#7C3AED',
      }),
      block('creative-vibrant', 'contact', 1, {
        email: 'riley@pixelgrain.co',
        phone: '+1 (555) 234-5678',
        website: 'https://pixelgrain.co',
        layout: 'horizontal',
        showIcons: true,
        iconColor: '#7C3AED',
      }),
      block('creative-vibrant', 'social', 2, {
        links: [
          { platform: 'instagram', url: 'https://instagram.com/pixelgrain' },
          { platform: 'dribbble', url: 'https://dribbble.com/rileypark' },
          { platform: 'behance', url: 'https://behance.net/rileypark' },
        ],
        iconStyle: 'brand-color',
        iconSize: 24,
        spacing: 10,
      }),
      block('creative-vibrant', 'banner', 3, {
        imageUrl: 'https://via.placeholder.com/600x100',
        altText: 'Latest project showcase',
        width: 600,
        height: 100,
      }),
      block('creative-vibrant', 'green_dot', 4, {
        color: 'green',
        label: 'Available for freelance',
      }),
    ],
    styles: {
      primaryColor: '#7C3AED',
      secondaryColor: '#6B7280',
      fontFamily: "'Trebuchet MS', Helvetica, sans-serif",
      fontSize: 14,
      lineHeight: 1.5,
      linkColor: '#6D28D9',
      maxWidth: 600,
    },
  },
};

const creativeDesigner: Template = {
  id: 'creative-designer',
  name: 'Designer Showcase',
  category: 'creative',
  industry: null,
  previewUrl: null,
  isPremium: true,
  sortOrder: 6,
  config: {
    layout: 'card',
    blocks: [
      block('creative-designer', 'headshot', 0, {
        imageUrl: 'https://via.placeholder.com/110',
        shape: 'circle',
        size: 100,
        borderColor: '#EC4899',
        borderWidth: 3,
      }),
      block('creative-designer', 'identity', 1, {
        fullName: 'Avery Martinez',
        title: 'UX/UI Designer',
        company: 'Freelance',
        nameColor: '#EC4899',
      }),
      block('creative-designer', 'contact', 2, {
        email: 'avery@averymartinez.design',
        website: 'https://averymartinez.design',
        layout: 'vertical',
        showIcons: true,
        iconColor: '#EC4899',
      }),
      block('creative-designer', 'social', 3, {
        links: [
          { platform: 'dribbble', url: 'https://dribbble.com/averymartinez' },
          { platform: 'behance', url: 'https://behance.net/averymartinez' },
          { platform: 'linkedin', url: 'https://linkedin.com/in/averymartinez' },
        ],
        iconStyle: 'rounded',
        iconSize: 24,
        spacing: 10,
      }),
      block('creative-designer', 'cta_button', 4, {
        text: 'View My Portfolio',
        url: 'https://averymartinez.design/portfolio',
        backgroundColor: '#EC4899',
        textColor: '#FFFFFF',
        borderRadius: 24,
        paddingX: 28,
        paddingY: 10,
      }),
    ],
    styles: {
      primaryColor: '#EC4899',
      secondaryColor: '#6B7280',
      fontFamily: 'Verdana, Geneva, sans-serif',
      fontSize: 14,
      lineHeight: 1.5,
      linkColor: '#DB2777',
      maxWidth: 500,
    },
  },
};

const creativeStudio: Template = {
  id: 'creative-studio',
  name: 'Studio Style',
  category: 'creative',
  industry: null,
  previewUrl: null,
  isPremium: true,
  sortOrder: 7,
  config: {
    layout: 'two_column',
    blocks: [
      block('creative-studio', 'logo', 0, {
        imageUrl: 'https://via.placeholder.com/160x60',
        width: 160,
        altText: 'Studio Logo',
      }),
      block('creative-studio', 'identity', 1, {
        fullName: 'Casey Brooks',
        title: 'Co-founder & Art Director',
        company: 'Neon Wave Studio',
      }),
      block('creative-studio', 'contact', 2, {
        email: 'casey@neonwave.studio',
        phone: '+1 (555) 678-1234',
        website: 'https://neonwave.studio',
        layout: 'vertical',
        showIcons: true,
      }),
      block('creative-studio', 'social', 3, {
        links: [
          { platform: 'instagram', url: 'https://instagram.com/neonwavestudio' },
          { platform: 'twitter', url: 'https://twitter.com/neonwavestudio' },
          { platform: 'linkedin', url: 'https://linkedin.com/company/neonwave' },
        ],
        iconStyle: 'brand-color',
        iconSize: 22,
        spacing: 8,
      }),
      block('creative-studio', 'announcement', 4, {
        text: 'Now accepting projects for Q2 2026!',
        backgroundColor: '#FEF3C7',
        textColor: '#92400E',
        linkUrl: 'https://neonwave.studio/inquire',
        linkText: 'Inquire now',
      }),
    ],
    styles: {
      primaryColor: '#F59E0B',
      secondaryColor: '#78716C',
      fontFamily: "'Trebuchet MS', Helvetica, sans-serif",
      fontSize: 14,
      lineHeight: 1.5,
      linkColor: '#D97706',
      maxWidth: 620,
    },
  },
};

// ─── Minimal Templates ──────────────────────────────────────────────────────

const minimalClean: Template = {
  id: 'minimal-clean',
  name: 'Clean Minimal',
  category: 'minimal',
  industry: null,
  previewUrl: null,
  isPremium: false,
  sortOrder: 8,
  config: {
    layout: 'vertical',
    blocks: [
      block('minimal-clean', 'identity', 0, {
        fullName: 'Taylor Kim',
        title: 'Software Engineer',
        company: 'Streamline Tech',
      }),
      block('minimal-clean', 'divider', 1, {
        style: 'line',
        color: '#E2E8F0',
        thickness: 1,
        width: '80%',
      }),
      block('minimal-clean', 'contact', 2, {
        email: 'taylor@streamlinetech.io',
        phone: '+1 (555) 876-5432',
        layout: 'horizontal',
        showIcons: false,
        divider: '|',
      }),
    ],
    styles: {
      primaryColor: '#334155',
      secondaryColor: '#94A3B8',
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontSize: 13,
      lineHeight: 1.4,
      linkColor: '#475569',
      maxWidth: 500,
    },
  },
};

const minimalModern: Template = {
  id: 'minimal-modern',
  name: 'Modern Minimal',
  category: 'minimal',
  industry: null,
  previewUrl: null,
  isPremium: false,
  sortOrder: 9,
  config: {
    layout: 'vertical',
    blocks: [
      block('minimal-modern', 'identity', 0, {
        fullName: 'Jamie Nguyen',
        title: 'Product Designer',
        company: 'Clearpath Design',
      }),
      block('minimal-modern', 'contact', 1, {
        email: 'jamie@clearpathdesign.co',
        website: 'https://clearpathdesign.co',
        layout: 'horizontal',
        showIcons: true,
        divider: '\u00B7',
      }),
      block('minimal-modern', 'social', 2, {
        links: [
          { platform: 'linkedin', url: 'https://linkedin.com/in/jamienguyen' },
          { platform: 'twitter', url: 'https://twitter.com/jamienguyen' },
        ],
        iconStyle: 'monochrome',
        iconSize: 18,
        spacing: 8,
      }),
    ],
    styles: {
      primaryColor: '#0F172A',
      secondaryColor: '#94A3B8',
      fontFamily: 'Verdana, Geneva, sans-serif',
      fontSize: 13,
      lineHeight: 1.4,
      linkColor: '#334155',
      maxWidth: 480,
    },
  },
};

const minimalElegant: Template = {
  id: 'minimal-elegant',
  name: 'Elegant Minimal',
  category: 'minimal',
  industry: null,
  previewUrl: null,
  isPremium: true,
  sortOrder: 10,
  config: {
    layout: 'horizontal',
    blocks: [
      block('minimal-elegant', 'identity', 0, {
        fullName: 'Ellis Monroe',
        title: 'Principal Architect',
        company: 'Monroe & Partners',
      }),
      block('minimal-elegant', 'contact', 1, {
        email: 'ellis@monroepartners.com',
        phone: '+1 (555) 543-2100',
        address: '250 Design Avenue, San Francisco, CA',
        layout: 'vertical',
        showIcons: false,
      }),
      block('minimal-elegant', 'disclaimer', 2, {
        text: 'Please consider the environment before printing this email.',
        fontSize: 10,
        color: '#94A3B8',
      }),
    ],
    styles: {
      primaryColor: '#1E293B',
      secondaryColor: '#94A3B8',
      fontFamily: "Georgia, 'Times New Roman', serif",
      fontSize: 13,
      lineHeight: 1.5,
      linkColor: '#475569',
      maxWidth: 550,
    },
  },
};

// ─── Bold Templates ─────────────────────────────────────────────────────────

const boldImpact: Template = {
  id: 'bold-impact',
  name: 'Bold Impact',
  category: 'bold',
  industry: null,
  previewUrl: null,
  isPremium: false,
  sortOrder: 11,
  config: {
    layout: 'vertical',
    blocks: [
      block('bold-impact', 'identity', 0, {
        fullName: 'Dakota West',
        title: 'Growth Lead',
        company: 'RocketFuel Marketing',
        nameColor: '#DC2626',
      }),
      block('bold-impact', 'divider', 1, {
        style: 'gradient',
        color: '#DC2626',
        thickness: 3,
        width: '100%',
      }),
      block('bold-impact', 'contact', 2, {
        email: 'dakota@rocketfuelmarketing.com',
        phone: '+1 (555) 999-0001',
        website: 'https://rocketfuelmarketing.com',
        layout: 'horizontal',
        showIcons: true,
        iconColor: '#DC2626',
      }),
      block('bold-impact', 'social', 3, {
        links: [
          { platform: 'linkedin', url: 'https://linkedin.com/in/dakotawest' },
          { platform: 'twitter', url: 'https://twitter.com/dakotawest' },
          { platform: 'youtube', url: 'https://youtube.com/@dakotawest' },
        ],
        iconStyle: 'filled',
        iconSize: 26,
        spacing: 10,
      }),
      block('bold-impact', 'cta_button', 4, {
        text: 'Get a Free Audit',
        url: 'https://rocketfuelmarketing.com/audit',
        backgroundColor: '#DC2626',
        textColor: '#FFFFFF',
        borderRadius: 4,
        paddingX: 28,
        paddingY: 12,
      }),
    ],
    styles: {
      primaryColor: '#DC2626',
      secondaryColor: '#6B7280',
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontSize: 15,
      lineHeight: 1.4,
      linkColor: '#B91C1C',
      maxWidth: 620,
    },
  },
};

const boldEnterprise: Template = {
  id: 'bold-enterprise',
  name: 'Enterprise Bold',
  category: 'bold',
  industry: null,
  previewUrl: null,
  isPremium: true,
  sortOrder: 12,
  config: {
    layout: 'hybrid',
    blocks: [
      block('bold-enterprise', 'logo', 0, {
        imageUrl: 'https://via.placeholder.com/180x60',
        width: 180,
        altText: 'Enterprise Logo',
      }),
      block('bold-enterprise', 'identity', 1, {
        fullName: 'Cameron Blake',
        title: 'VP of Sales',
        company: 'Titan Solutions',
      }),
      block('bold-enterprise', 'contact', 2, {
        email: 'cameron@titansolutions.com',
        phone: '+1 (555) 800-1234',
        website: 'https://titansolutions.com',
        layout: 'horizontal',
        showIcons: true,
      }),
      block('bold-enterprise', 'social', 3, {
        links: [
          { platform: 'linkedin', url: 'https://linkedin.com/company/titansolutions' },
          { platform: 'twitter', url: 'https://twitter.com/titansolutions' },
        ],
        iconStyle: 'filled',
        iconSize: 24,
        spacing: 10,
      }),
      block('bold-enterprise', 'cta_button', 4, {
        text: 'Request a Demo',
        url: 'https://titansolutions.com/demo',
        backgroundColor: '#0EA5E9',
        textColor: '#FFFFFF',
        borderRadius: 6,
        paddingX: 32,
        paddingY: 12,
      }),
      block('bold-enterprise', 'banner', 5, {
        imageUrl: 'https://via.placeholder.com/600x120',
        linkUrl: 'https://titansolutions.com/summit',
        altText: 'Titan Summit 2026',
        width: 600,
        height: 120,
      }),
    ],
    styles: {
      primaryColor: '#0369A1',
      secondaryColor: '#64748B',
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontSize: 15,
      lineHeight: 1.4,
      linkColor: '#0284C7',
      maxWidth: 650,
    },
  },
};

const boldStartup: Template = {
  id: 'bold-startup',
  name: 'Startup Bold',
  category: 'bold',
  industry: null,
  previewUrl: null,
  isPremium: true,
  sortOrder: 13,
  config: {
    layout: 'card',
    blocks: [
      block('bold-startup', 'headshot', 0, {
        imageUrl: 'https://via.placeholder.com/100',
        shape: 'rounded-square',
        size: 90,
        borderColor: '#10B981',
        borderWidth: 2,
      }),
      block('bold-startup', 'identity', 1, {
        fullName: 'Finley Reeves',
        title: 'Co-founder & CTO',
        company: 'LaunchPad Labs',
        nameColor: '#10B981',
      }),
      block('bold-startup', 'contact', 2, {
        email: 'finley@launchpadlabs.io',
        phone: '+1 (555) 444-7777',
        website: 'https://launchpadlabs.io',
        layout: 'horizontal',
        showIcons: true,
        iconColor: '#10B981',
      }),
      block('bold-startup', 'social', 3, {
        links: [
          { platform: 'linkedin', url: 'https://linkedin.com/in/finleyreeves' },
          { platform: 'twitter', url: 'https://twitter.com/finleyreeves' },
          { platform: 'github', url: 'https://github.com/finleyreeves' },
          { platform: 'producthunt', url: 'https://producthunt.com/@finleyreeves' },
        ],
        iconStyle: 'filled',
        iconSize: 24,
        spacing: 8,
      }),
      block('bold-startup', 'cta_button', 4, {
        text: 'Try It Free',
        url: 'https://launchpadlabs.io/signup',
        backgroundColor: '#10B981',
        textColor: '#FFFFFF',
        borderRadius: 8,
        paddingX: 28,
        paddingY: 12,
      }),
      block('bold-startup', 'green_dot', 5, {
        color: 'green',
        label: 'We are hiring!',
        linkUrl: 'https://launchpadlabs.io/careers',
      }),
    ],
    styles: {
      primaryColor: '#10B981',
      secondaryColor: '#6B7280',
      fontFamily: "'Trebuchet MS', Helvetica, sans-serif",
      fontSize: 14,
      lineHeight: 1.5,
      linkColor: '#059669',
      maxWidth: 550,
    },
  },
};

// ─── Export ──────────────────────────────────────────────────────────────────

export const SEED_TEMPLATES: Template[] = [
  professionalClassic,
  professionalExecutive,
  professionalCorporate,
  professionalConsultant,
  creativeVibrant,
  creativeDesigner,
  creativeStudio,
  minimalClean,
  minimalModern,
  minimalElegant,
  boldImpact,
  boldEnterprise,
  boldStartup,
];
