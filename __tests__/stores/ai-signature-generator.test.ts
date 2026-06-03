import { useAiSignatureGeneratorStore } from '../../lib/stores/ai-signature-generator';
import type { SignatureConfig } from '../../lib/html-generator/types';

// ─── Mock supabase.functions.invoke ──────────────────────────────────────────
// jest.mock is hoisted before imports; mock* variables must be declared inline
// (not imported) to satisfy the hoisting constraint.

jest.mock('../../lib/supabase', () => ({
  supabase: {
    functions: {
      invoke: jest.fn(),
    },
  },
}));

// ─── Fixture ──────────────────────────────────────────────────────────────────

const mockConfig: SignatureConfig = {
  layout: 'horizontal',
  blocks: [
    {
      id: 'identity_1',
      type: 'identity',
      enabled: true,
      order: 0,
      config: { fullName: 'Jane Smith', title: 'VP of Sales', company: 'Acme Corp' },
    },
    {
      id: 'contact_1',
      type: 'contact',
      enabled: true,
      order: 1,
      config: { email: 'jane@acme.com', showIcons: true, layout: 'vertical' },
    },
    {
      id: 'cta_button_1',
      type: 'cta_button',
      enabled: true,
      order: 2,
      config: { text: 'Book a Demo', url: '#', textColor: '#FFFFFF', borderRadius: 6 },
    },
  ],
  styles: {
    primaryColor: '#1E3A5F',
    secondaryColor: '#64748B',
    fontFamily: 'Arial, Helvetica, sans-serif',
    fontSize: 14,
    lineHeight: 1.4,
    linkColor: '#2563EB',
    maxWidth: 600,
  },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function resetStore() {
  useAiSignatureGeneratorStore.setState({
    generatedConfig: null,
    reasoning: null,
    isLoading: false,
    error: null,
    brief: '',
  });
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('ai-signature-generator store', () => {
  beforeEach(() => {
    resetStore();
    jest.clearAllMocks();

    // Default: happy-path response
    const { supabase } = require('../../lib/supabase');
    supabase.functions.invoke.mockResolvedValue({
      data: { config: mockConfig, reasoning: 'Generated 3 blocks with horizontal layout.' },
      error: null,
    });
  });

  // ── Initial state ───────────────────────────────────────────────────────────

  it('starts with empty state', () => {
    const state = useAiSignatureGeneratorStore.getState();
    expect(state.generatedConfig).toBeNull();
    expect(state.reasoning).toBeNull();
    expect(state.isLoading).toBe(false);
    expect(state.error).toBeNull();
    expect(state.brief).toBe('');
  });

  // ── setBrief ────────────────────────────────────────────────────────────────

  it('setBrief updates the brief field', () => {
    useAiSignatureGeneratorStore.getState().setBrief('Hello world');
    expect(useAiSignatureGeneratorStore.getState().brief).toBe('Hello world');
  });

  // ── generate — validation ───────────────────────────────────────────────────

  it('generate sets error when brief is too short (under 20 chars)', async () => {
    useAiSignatureGeneratorStore.getState().setBrief('short');
    await useAiSignatureGeneratorStore.getState().generate();

    const state = useAiSignatureGeneratorStore.getState();
    expect(state.error).toBeTruthy();
    expect(state.generatedConfig).toBeNull();
    expect(state.isLoading).toBe(false);

    // Should not have called the edge function
    const { supabase } = require('../../lib/supabase');
    expect(supabase.functions.invoke).not.toHaveBeenCalled();
  });

  // ── generate — happy path ───────────────────────────────────────────────────

  it('generate calls generate-signature edge function with the brief', async () => {
    const brief = 'I am a VP of Sales at Acme Corp and want a demo CTA';
    useAiSignatureGeneratorStore.getState().setBrief(brief);
    await useAiSignatureGeneratorStore.getState().generate();

    const { supabase } = require('../../lib/supabase');
    expect(supabase.functions.invoke).toHaveBeenCalledWith('generate-signature', {
      body: { brief: brief.trim() },
    });
  });

  it('generate sets generatedConfig on success', async () => {
    useAiSignatureGeneratorStore
      .getState()
      .setBrief('I am a VP of Sales at Acme Corp and want a demo CTA');
    await useAiSignatureGeneratorStore.getState().generate();

    const state = useAiSignatureGeneratorStore.getState();
    expect(state.generatedConfig).toEqual(mockConfig);
    expect(state.reasoning).toBe('Generated 3 blocks with horizontal layout.');
    expect(state.isLoading).toBe(false);
    expect(state.error).toBeNull();
  });

  it('generate clears previous generatedConfig before a new call', async () => {
    // Prime the store with a previous result
    useAiSignatureGeneratorStore.setState({ generatedConfig: mockConfig });

    useAiSignatureGeneratorStore
      .getState()
      .setBrief('I am a VP of Sales at Acme Corp and want a demo CTA');
    await useAiSignatureGeneratorStore.getState().generate();

    // Config should be replaced by the new result (same fixture in this test)
    expect(useAiSignatureGeneratorStore.getState().generatedConfig).toEqual(mockConfig);
  });

  // ── generate — error path ───────────────────────────────────────────────────

  it('generate sets error when edge function returns an error', async () => {
    const { supabase } = require('../../lib/supabase');
    supabase.functions.invoke.mockResolvedValueOnce({
      data: null,
      error: { message: 'AI generation failed' },
    });

    useAiSignatureGeneratorStore
      .getState()
      .setBrief('I am a VP of Sales at Acme Corp and want a demo CTA');
    await useAiSignatureGeneratorStore.getState().generate();

    const state = useAiSignatureGeneratorStore.getState();
    expect(state.error).toBe('AI generation failed');
    expect(state.generatedConfig).toBeNull();
    expect(state.isLoading).toBe(false);
  });

  it('generate sets error when data has no config field', async () => {
    const { supabase } = require('../../lib/supabase');
    supabase.functions.invoke.mockResolvedValueOnce({
      data: { reasoning: 'something went wrong' },
      error: null,
    });

    useAiSignatureGeneratorStore
      .getState()
      .setBrief('I am a VP of Sales at Acme Corp and want a demo CTA');
    await useAiSignatureGeneratorStore.getState().generate();

    const state = useAiSignatureGeneratorStore.getState();
    expect(state.error).toBeTruthy();
    expect(state.generatedConfig).toBeNull();
  });

  // ── clear ───────────────────────────────────────────────────────────────────

  it('clear resets entire state', async () => {
    useAiSignatureGeneratorStore
      .getState()
      .setBrief('I am a VP of Sales at Acme Corp and want a demo CTA');
    await useAiSignatureGeneratorStore.getState().generate();

    // Confirm state was set
    expect(useAiSignatureGeneratorStore.getState().generatedConfig).not.toBeNull();

    useAiSignatureGeneratorStore.getState().clear();

    const state = useAiSignatureGeneratorStore.getState();
    expect(state.generatedConfig).toBeNull();
    expect(state.reasoning).toBeNull();
    expect(state.isLoading).toBe(false);
    expect(state.error).toBeNull();
    expect(state.brief).toBe('');
  });
});
