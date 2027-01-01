import type { HttpClient, ListParams, Page, RequestOptions } from "../core";
import type { components } from "../generated/openapi";

export const EVENT_TYPES = [
  "form.published", "form.updated", "form.archived", "form.deleted", "submission.created", "submission.completed", "submission.updated", "submission.section_completed", "submission.deleted",
  "comment.created", "member.added", "member.removed", "member.role_changed",
  "payment.status_changed", "payment.succeeded", "callback.failure_spike", "workflow.completed", "workflow.failed",
  "experiment.started", "experiment.paused", "experiment.guardrail_breached", "experiment.winner_declared", "experiment.promoted", "experiment.sample_reached", "experiment.srm_detected",
  "apikey.expiring",
  "form.submit_failed",
  "form.submit_failing",
  "response.abandoned",
  "response.skipped",
  "submission.abandoned",
  "changelog.published",
] as const;
/** Generated from openapi.json; the check below fails to compile when EVENT_TYPES and the spec disagree. */
export type EventType = components["schemas"]["EventType"];
const _inSpec: readonly EventType[] = EVENT_TYPES;
const _complete: EventType extends (typeof EVENT_TYPES)[number] ? true : never = true;
void _inSpec; void _complete;

export type WebhookEndpoint = components["schemas"]["WebhookEndpoint"];
export type WebhookDelivery = components["schemas"]["WebhookDelivery"];

export class WebhooksResource {
  constructor(private readonly h: HttpClient) {}
  list(o?: RequestOptions) { return this.h.data<WebhookEndpoint[]>("GET", "/webhooks", o); }
  /** The signing `secret` is returned once, here. Store it. */
  create(body: { url: string; events: (EventType | "*")[]; formId?: string }, o?: RequestOptions) { return this.h.data<{ endpoint: WebhookEndpoint; secret: string }>("POST", "/webhooks", { body, ...o }); }
  update(id: string, body: { url?: string; events?: (EventType | "*")[]; enabled?: boolean }, o?: RequestOptions) { return this.h.data<WebhookEndpoint>("PATCH", `/webhooks/${id}`, { body, ...o }); }
  delete(id: string, o?: RequestOptions) { return this.h.data<null>("DELETE", `/webhooks/${id}`, o); }
  deliveries(id: string, q?: ListParams, o?: RequestOptions): Promise<Page<WebhookDelivery>> { return this.h.page<WebhookDelivery>(`/webhooks/${id}/deliveries`, q, o); }
  deliveriesAll(id: string, q?: ListParams, o?: RequestOptions) { return this.h.paginate<WebhookDelivery>(`/webhooks/${id}/deliveries`, q, o); }
  redeliver(id: string, deliveryId: string, o?: RequestOptions) { return this.h.data<{ id: string }>("POST", `/webhooks/${id}/deliveries/${deliveryId}/redeliver`, { body: {}, ...o }); }
}
