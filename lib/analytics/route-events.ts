export type RouteEventName =
  | 'template_list_view'
  | 'template_detail_view'
  | 'template_use_submit'
  | 'template_use_success'
  | 'template_use_failure'
  | 'campaign_list_view'
  | 'campaign_create_view'
  | 'campaign_create_submit'
  | 'campaign_create_success'
  | 'campaign_create_failure'
  | 'campaign_detail_view'
  | 'campaign_status_submit'
  | 'campaign_status_success'
  | 'campaign_status_failure'
  | 'dynamic_list_view'
  | 'dynamic_detail_view'
  | 'dynamic_edit_view'
  | 'dynamic_qr_create_view'
  | 'dynamic_countdown_create_view'
  | 'org_overview_view'
  | 'org_brand_kit_view'
  | 'org_invite_view'
  | 'integrations_view'
  | 'paywall_view'
  | 'automations_view'
  | 'deliverability_view'
  | 'deliverability_check';

export interface RouteEvent {
  name: RouteEventName;
  timestamp: string;
  route: string;
  entityId?: string;
  errorCode?: string;
}

type RouteEventSink = (event: RouteEvent) => void;

const defaultSink: RouteEventSink = (event) => {
  // Local non-PII analytics sink; backend forwarding can be layered in later.
  console.info('[route-event]', event.name, event);
};

let sink: RouteEventSink = defaultSink;

export function emitRouteEvent(event: Omit<RouteEvent, 'timestamp'>): void {
  sink({
    ...event,
    timestamp: new Date().toISOString(),
  });
}

export function setRouteEventSinkForTests(nextSink: RouteEventSink): () => void {
  sink = nextSink;
  return () => {
    sink = defaultSink;
  };
}

export function classifyRouteError(message?: string): string {
  if (!message) return 'unknown';
  const normalized = message.toLowerCase();

  if (normalized.includes('network')) return 'network';
  if (normalized.includes('timeout')) return 'timeout';
  if (normalized.includes('not found')) return 'not_found';
  if (normalized.includes('validation')) return 'validation';

  return 'unknown';
}
