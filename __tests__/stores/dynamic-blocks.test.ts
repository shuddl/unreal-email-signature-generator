import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import { supabase } from '../../lib/supabase';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
    functions: { invoke: jest.fn() },
  },
}));

const mockFrom = supabase.from as jest.Mock;
const mockInvoke = supabase.functions.invoke as jest.Mock;

beforeEach(() => {
  useDynamicBlockStore.setState({
    blocks: [],
    isLoading: false,
    error: null,
  });
  jest.clearAllMocks();
});

describe('DynamicBlockStore', () => {
  describe('loadBlocks', () => {
    it('fetches blocks and maps to records', async () => {
      const row = {
        id: 'db-1',
        user_id: 'u1',
        signature_id: null,
        block_type: 'qr_code',
        config: {
          data: 'https://example.com',
          qrType: 'url',
          size: 200,
          foregroundColor: '#000',
          backgroundColor: '#FFF',
          errorCorrection: 'M',
        },
        cache_ttl: 300,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      };
      mockFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          order: jest.fn().mockResolvedValue({ data: [row], error: null }),
        }),
      });

      await useDynamicBlockStore.getState().loadBlocks();

      const { blocks, isLoading, error } = useDynamicBlockStore.getState();
      expect(blocks).toHaveLength(1);
      expect(blocks[0].id).toBe('db-1');
      expect(blocks[0].blockType).toBe('qr_code');
      expect(isLoading).toBe(false);
      expect(error).toBeNull();
    });

    it('sets error on failure', async () => {
      mockFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          order: jest.fn().mockResolvedValue({ data: null, error: { message: 'Network error' } }),
        }),
      });

      await useDynamicBlockStore.getState().loadBlocks();

      expect(useDynamicBlockStore.getState().error).toBe('Network error');
    });
  });

  describe('createBlock', () => {
    it('calls edge function and adds block to store', async () => {
      const created = {
        id: 'db-2',
        user_id: 'u1',
        signature_id: null,
        block_type: 'countdown',
        config: { targetDate: '2026-03-15T00:00:00Z', label: 'Launch' },
        cache_ttl: 60,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      };
      mockInvoke.mockResolvedValue({ data: created, error: null });

      const id = await useDynamicBlockStore
        .getState()
        .createBlock('countdown', { targetDate: '2026-03-15T00:00:00Z', label: 'Launch' });

      expect(id).toBe('db-2');
      const { blocks } = useDynamicBlockStore.getState();
      expect(blocks).toHaveLength(1);
      expect(blocks[0].blockType).toBe('countdown');
      expect(mockInvoke).toHaveBeenCalledWith(
        'create-dynamic-block',
        expect.objectContaining({
          body: expect.objectContaining({ blockType: 'countdown' }),
        })
      );
    });

    it('returns null on error', async () => {
      mockInvoke.mockResolvedValue({ data: null, error: { message: 'Validation failed' } });

      const id = await useDynamicBlockStore.getState().createBlock('qr_code', {});

      expect(id).toBeNull();
      expect(useDynamicBlockStore.getState().error).toBe('Validation failed');
    });
  });

  describe('deleteBlock', () => {
    it('removes block from store', async () => {
      useDynamicBlockStore.setState({
        blocks: [
          {
            id: 'db-1',
            userId: 'u1',
            signatureId: null,
            blockType: 'qr_code',
            config: {},
            cacheTtl: 300,
            createdAt: '',
            updatedAt: '',
          },
        ],
      });
      mockFrom.mockReturnValue({
        delete: jest.fn().mockReturnValue({
          eq: jest.fn().mockResolvedValue({ error: null }),
        }),
      });

      await useDynamicBlockStore.getState().deleteBlock('db-1');

      expect(useDynamicBlockStore.getState().blocks).toHaveLength(0);
    });
  });

  describe('updateBlock', () => {
    it('updates block config in store', async () => {
      useDynamicBlockStore.setState({
        blocks: [
          {
            id: 'db-1',
            userId: 'u1',
            signatureId: null,
            blockType: 'qr_code',
            config: { data: 'old' },
            cacheTtl: 300,
            createdAt: '',
            updatedAt: '',
          },
        ],
      });
      mockFrom.mockReturnValue({
        update: jest.fn().mockReturnValue({
          eq: jest.fn().mockResolvedValue({ error: null }),
        }),
      });

      await useDynamicBlockStore.getState().updateBlock('db-1', { data: 'new' });

      const block = useDynamicBlockStore.getState().blocks[0];
      expect(block.config).toEqual({ data: 'new' });
    });
  });

  describe('assignToSignature', () => {
    it('updates signatureId in store', async () => {
      useDynamicBlockStore.setState({
        blocks: [
          {
            id: 'db-1',
            userId: 'u1',
            signatureId: null,
            blockType: 'qr_code',
            config: {},
            cacheTtl: 300,
            createdAt: '',
            updatedAt: '',
          },
        ],
      });
      mockFrom.mockReturnValue({
        update: jest.fn().mockReturnValue({
          eq: jest.fn().mockResolvedValue({ error: null }),
        }),
      });

      await useDynamicBlockStore.getState().assignToSignature('db-1', 'sig-123');

      expect(useDynamicBlockStore.getState().blocks[0].signatureId).toBe('sig-123');
    });
  });
});
