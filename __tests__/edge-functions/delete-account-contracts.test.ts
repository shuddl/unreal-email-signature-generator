import {
  parseDeleteAccountPayload,
  buildDeletionAuditRecord,
} from '../../supabase/functions/delete-account/contracts';

describe('delete-account contracts', () => {
  describe('parseDeleteAccountPayload', () => {
    it('rejects a non-object body', () => {
      expect(parseDeleteAccountPayload(null)).toMatchObject({ ok: false, code: 'INVALID_BODY' });
      expect(parseDeleteAccountPayload([])).toMatchObject({ ok: false, code: 'INVALID_BODY' });
    });

    it('requires explicit boolean confirmation', () => {
      expect(parseDeleteAccountPayload({})).toMatchObject({
        ok: false,
        code: 'CONFIRMATION_REQUIRED',
      });
      expect(parseDeleteAccountPayload({ confirm: false })).toMatchObject({
        ok: false,
        code: 'CONFIRMATION_REQUIRED',
      });
      expect(parseDeleteAccountPayload({ confirm: 'yes' })).toMatchObject({
        ok: false,
        code: 'CONFIRMATION_REQUIRED',
      });
    });

    it('accepts confirm:true', () => {
      expect(parseDeleteAccountPayload({ confirm: true })).toMatchObject({ ok: true });
    });
  });

  describe('buildDeletionAuditRecord', () => {
    it('builds an audit row with the hashed email and no raw PII', () => {
      const row = buildDeletionAuditRecord({ userId: 'u1', emailHash: 'abc123' });

      expect(row).toMatchObject({
        user_id: 'u1',
        email_hash: 'abc123',
        requested_via: 'in_app',
        status: 'completed',
      });
      // The audit record must never carry a raw email address.
      expect(JSON.stringify(row)).not.toContain('@');
    });

    it('honors a custom requestedVia and a null email hash', () => {
      const row = buildDeletionAuditRecord({ userId: 'u1', emailHash: null, requestedVia: 'web' });
      expect(row).toMatchObject({ requested_via: 'web', email_hash: null });
    });
  });
});
