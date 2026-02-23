import { createDefaultBlock, BLOCK_METADATA, BlockMeta } from '../../lib/editor/block-defaults';
import { BlockType, SignatureBlock } from '../../lib/html-generator/types';

// ─── All 17 block types ─────────────────────────────────────────────────────

const ALL_BLOCK_TYPES: BlockType[] = [
  'identity',
  'contact',
  'social',
  'logo',
  'headshot',
  'cta_button',
  'banner',
  'announcement',
  'divider',
  'disclaimer',
  'meeting_scheduler',
  'qr_code',
  'video_thumbnail',
  'testimonial',
  'countdown',
  'app_download',
  'green_dot',
];

// ─── createDefaultBlock ──────────────────────────────────────────────────────

describe('createDefaultBlock', () => {
  it.each(ALL_BLOCK_TYPES)(
    'creates a valid block for type "%s" with enabled=true, order=0, and matching type',
    (type) => {
      const block = createDefaultBlock(type);

      expect(block.type).toBe(type);
      expect(block.enabled).toBe(true);
      expect(block.order).toBe(0);
      expect(typeof block.id).toBe('string');
      expect(block.id.length).toBeGreaterThan(0);
      expect(block.config).toBeDefined();
      expect(typeof block.config).toBe('object');
    },
  );

  it('generates unique IDs across multiple calls', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 100; i++) {
      ids.add(createDefaultBlock('identity').id);
    }
    expect(ids.size).toBe(100);
  });

  it('generates unique IDs for different block types', () => {
    const ids = ALL_BLOCK_TYPES.map((type) => createDefaultBlock(type).id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ALL_BLOCK_TYPES.length);
  });

  // ─── Specific config defaults ────────────────────────────────────────────

  describe('identity defaults', () => {
    it('has fullName, title, and company as empty strings', () => {
      const block = createDefaultBlock('identity');
      expect(block.config).toEqual(
        expect.objectContaining({
          fullName: '',
          title: '',
          company: '',
        }),
      );
    });
  });

  describe('contact defaults', () => {
    it('has email, phone as empty strings, layout horizontal, showIcons true', () => {
      const block = createDefaultBlock('contact');
      expect(block.config).toEqual(
        expect.objectContaining({
          email: '',
          phone: '',
          layout: 'horizontal',
          showIcons: true,
        }),
      );
    });
  });

  describe('social defaults', () => {
    it('has empty links array, filled iconStyle, iconSize 24, spacing 8', () => {
      const block = createDefaultBlock('social');
      expect(block.config).toEqual(
        expect.objectContaining({
          links: [],
          iconStyle: 'filled',
          iconSize: 24,
          spacing: 8,
        }),
      );
    });
  });

  describe('cta_button defaults', () => {
    it('has correct button defaults', () => {
      const block = createDefaultBlock('cta_button');
      expect(block.config).toEqual(
        expect.objectContaining({
          text: 'Book a Call',
          url: '',
          backgroundColor: '#2563EB',
          textColor: '#FFFFFF',
          borderRadius: 4,
          paddingX: 24,
          paddingY: 10,
        }),
      );
    });
  });

  describe('logo defaults', () => {
    it('has empty imageUrl and a default width', () => {
      const block = createDefaultBlock('logo');
      expect(block.config).toEqual(
        expect.objectContaining({
          imageUrl: '',
          width: 120,
        }),
      );
    });
  });

  describe('headshot defaults', () => {
    it('has empty imageUrl, circle shape, and size 80', () => {
      const block = createDefaultBlock('headshot');
      expect(block.config).toEqual(
        expect.objectContaining({
          imageUrl: '',
          shape: 'circle',
          size: 80,
        }),
      );
    });
  });

  describe('banner defaults', () => {
    it('has empty imageUrl and default width', () => {
      const block = createDefaultBlock('banner');
      expect(block.config).toEqual(
        expect.objectContaining({
          imageUrl: '',
          width: 600,
        }),
      );
    });
  });

  describe('announcement defaults', () => {
    it('has empty text and default colors', () => {
      const block = createDefaultBlock('announcement');
      expect(block.config).toEqual(
        expect.objectContaining({
          text: '',
          backgroundColor: '#F0F9FF',
          textColor: '#1E40AF',
        }),
      );
    });
  });

  describe('divider defaults', () => {
    it('has line style and default color', () => {
      const block = createDefaultBlock('divider');
      expect(block.config).toEqual(
        expect.objectContaining({
          style: 'line',
          color: '#E2E8F0',
          thickness: 1,
          width: '100%',
        }),
      );
    });
  });

  describe('disclaimer defaults', () => {
    it('has empty text and small font size', () => {
      const block = createDefaultBlock('disclaimer');
      expect(block.config).toEqual(
        expect.objectContaining({
          text: '',
          fontSize: 11,
          color: '#94A3B8',
        }),
      );
    });
  });

  describe('meeting_scheduler defaults', () => {
    it('has empty bookingUrl and button text', () => {
      const block = createDefaultBlock('meeting_scheduler');
      expect(block.config).toEqual(
        expect.objectContaining({
          bookingUrl: '',
          buttonText: 'Schedule a Meeting',
          backgroundColor: '#2563EB',
          textColor: '#FFFFFF',
        }),
      );
    });
  });

  describe('qr_code defaults', () => {
    it('has empty dataUrl and default size', () => {
      const block = createDefaultBlock('qr_code');
      expect(block.config).toEqual(
        expect.objectContaining({
          dataUrl: '',
          size: 100,
          foregroundColor: '#000000',
          backgroundColor: '#FFFFFF',
        }),
      );
    });
  });

  describe('video_thumbnail defaults', () => {
    it('has empty videoUrl and thumbnailUrl', () => {
      const block = createDefaultBlock('video_thumbnail');
      expect(block.config).toEqual(
        expect.objectContaining({
          videoUrl: '',
          thumbnailUrl: '',
          width: 320,
        }),
      );
    });
  });

  describe('testimonial defaults', () => {
    it('has empty quote and author', () => {
      const block = createDefaultBlock('testimonial');
      expect(block.config).toEqual(
        expect.objectContaining({
          quote: '',
          author: '',
        }),
      );
    });
  });

  describe('countdown defaults', () => {
    it('has empty imageUrl and targetDate', () => {
      const block = createDefaultBlock('countdown');
      expect(block.config).toEqual(
        expect.objectContaining({
          imageUrl: '',
          targetDate: '',
        }),
      );
    });
  });

  describe('app_download defaults', () => {
    it('has empty store URLs and default badge height', () => {
      const block = createDefaultBlock('app_download');
      expect(block.config).toEqual(
        expect.objectContaining({
          appStoreUrl: '',
          playStoreUrl: '',
          badgeHeight: 40,
        }),
      );
    });
  });

  describe('green_dot defaults', () => {
    it('has green color and a label', () => {
      const block = createDefaultBlock('green_dot');
      expect(block.config).toEqual(
        expect.objectContaining({
          color: 'green',
          label: 'Available',
        }),
      );
    });
  });
});

// ─── BLOCK_METADATA ──────────────────────────────────────────────────────────

describe('BLOCK_METADATA', () => {
  it('has entries for all 17 block types', () => {
    for (const type of ALL_BLOCK_TYPES) {
      expect(BLOCK_METADATA[type]).toBeDefined();
    }
  });

  it.each(ALL_BLOCK_TYPES)(
    'metadata for "%s" has label, icon, and category',
    (type) => {
      const meta = BLOCK_METADATA[type];
      expect(typeof meta.label).toBe('string');
      expect(meta.label.length).toBeGreaterThan(0);
      expect(typeof meta.icon).toBe('string');
      expect(meta.icon.length).toBeGreaterThan(0);
      expect(['essential', 'actions', 'content', 'utility']).toContain(meta.category);
    },
  );

  // ─── Category assignments ──────────────────────────────────────────────

  const essentialTypes: BlockType[] = ['identity', 'contact', 'social', 'logo', 'headshot'];
  const actionTypes: BlockType[] = ['cta_button', 'meeting_scheduler', 'app_download'];
  const contentTypes: BlockType[] = ['banner', 'announcement', 'testimonial', 'video_thumbnail'];
  const utilityTypes: BlockType[] = ['divider', 'disclaimer', 'green_dot', 'qr_code', 'countdown'];

  it.each(essentialTypes)('"%s" is in the essential category', (type) => {
    expect(BLOCK_METADATA[type].category).toBe('essential');
  });

  it.each(actionTypes)('"%s" is in the actions category', (type) => {
    expect(BLOCK_METADATA[type].category).toBe('actions');
  });

  it.each(contentTypes)('"%s" is in the content category', (type) => {
    expect(BLOCK_METADATA[type].category).toBe('content');
  });

  it.each(utilityTypes)('"%s" is in the utility category', (type) => {
    expect(BLOCK_METADATA[type].category).toBe('utility');
  });
});
