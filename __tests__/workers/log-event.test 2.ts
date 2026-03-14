import { buildEventPayload } from '../../workers/src/utils/log-event';

describe('buildEventPayload', () => {
  it('builds a valid open event payload', () => {
    const payload = buildEventPayload({
      eventType: 'open',
      signatureId: 'sig-123',
      userAgent: 'Mozilla/5.0',
      deviceType: 'desktop',
      emailClient: 'Gmail',
      country: 'US',
      city: 'New York',
    });

    expect(payload).toEqual({
      event_type: 'open',
      signature_id: 'sig-123',
      user_agent: 'Mozilla/5.0',
      device_type: 'desktop',
      email_client: 'Gmail',
      country: 'US',
      city: 'New York',
    });
  });

  it('builds a click event with link_id', () => {
    const payload = buildEventPayload({
      eventType: 'click',
      signatureId: 'sig-456',
      linkId: 'link-789',
      userAgent: 'Outlook',
      deviceType: 'desktop',
      emailClient: 'Outlook',
      country: 'GB',
      city: 'London',
    });

    expect(payload.event_type).toBe('click');
    expect(payload.link_id).toBe('link-789');
  });

  it('builds a dynamic_impression event payload', () => {
    const payload = buildEventPayload({
      eventType: 'dynamic_impression',
      signatureId: 'sig-dyn-1',
      userAgent: 'Mozilla/5.0',
      deviceType: 'mobile',
      emailClient: 'Apple Mail',
      country: 'DE',
      city: 'Berlin',
    });

    expect(payload.event_type).toBe('dynamic_impression');
    expect(payload.signature_id).toBe('sig-dyn-1');
  });

  it('omits optional fields when not provided', () => {
    const payload = buildEventPayload({
      eventType: 'open',
      signatureId: 'sig-100',
      userAgent: '',
      deviceType: 'unknown',
      emailClient: 'Unknown',
      country: null,
      city: null,
    });

    expect(payload.link_id).toBeUndefined();
    expect(payload.banner_id).toBeUndefined();
    expect(payload.campaign_id).toBeUndefined();
    expect(payload.ab_variant).toBeUndefined();
    expect(payload.country).toBeNull();
    expect(payload.city).toBeNull();
  });

  it('includes ab_variant in banner_impression event', () => {
    const payload = buildEventPayload({
      eventType: 'banner_impression',
      signatureId: 'sig-ab',
      bannerId: 'banner-1',
      abVariant: 'A',
      userAgent: 'Mozilla/5.0',
      deviceType: 'desktop',
      emailClient: 'Gmail',
      country: 'US',
      city: 'SF',
    });

    expect(payload.event_type).toBe('banner_impression');
    expect(payload.ab_variant).toBe('A');
    expect(payload.banner_id).toBe('banner-1');
  });
});
