import { verifyWebhookSignature } from "./webhooks";
import { FormFlowError } from "./errors";
import type { FormDefinition } from "./resources/definition";

type Envelope<T extends string, D> = { id: string; type: T; created: number; workspace_id: string; data: D };
type ExperimentEventData = { experimentId: string; formId: string; name: string; status?: string };
type Outcome = { scores?: Record<string, number>; leadScore?: number; leadTier?: string; passed?: boolean; outcomeId?: string; endingId?: string; quotaIds?: string[]; [k: string]: unknown };

/** Every webhook event, discriminated by `type`. Narrow with `switch (event.type)`. */
export type WebhookEvent =
  | Envelope<"form.published", { formId: string; versionId: string; version: number; slug: string }>
  | Envelope<"form.updated", { formId: string; fields: string[] }>
  | Envelope<"form.archived", { formId: string }>
  | Envelope<"form.deleted", { formId: string }>
  | Envelope<"submission.created", { submissionId: string; formId: string; version: number; status: "partial" }>
  | Envelope<"submission.completed", {
      submissionId: string; formId: string; version: number;
      /** Field id to answer. Secret fields are omitted. */
      answers: Record<string, unknown>; labels: Record<string, string>; computed: Outcome;
      attribution: Record<string, string> | null; completedAt: number; paymentStatus: "none" | "pending" | "paid" | "failed" | "refunded";
      /** One per consent field shown, ticked or not; `text` is the exact wording. purpose "marketing" only when the box is marked as a marketing opt-in. */
      consents: { fieldId: string; purpose: "marketing" | "other"; channel: "email" | "sms" | null; granted: boolean; text: string; policyUrl: string | null; at: number }[];
      /** From the form's first email, phone, name and contact fields. */
      contact: { email?: string; phone?: string; firstName?: string; lastName?: string };
      /** "uid:<user id>" when the respondent was signed in, else null. */
      respondentId: string | null;
    }>
  | Envelope<"submission.updated", { submissionId: string; formId: string; fields: string[]; status: string; attributes?: Record<string, string | number | boolean>; uid?: string | null }>
  | Envelope<"submission.section_completed", { submissionId: string; formId: string; uid: string | null; sectionId: string; answersSoFar: Record<string, unknown>; attributes: Record<string, string | number | boolean> }>
  | Envelope<"submission.deleted", { submissionId: string; formId: string }>
  | Envelope<"comment.created", { commentId: string; submissionId: string; formId: string; authorId: string; mentions: number }>
  | Envelope<"member.added", { membershipId: string; userId: string; role: string; organizationId: string }>
  | Envelope<"member.removed", { membershipId: string; userId: string; role: string; organizationId: string }>
  | Envelope<"member.role_changed", { membershipId: string; userId: string; from: string; to: string; organizationId: string }>
  | Envelope<"payment.status_changed", { submissionId: string; formId?: string; paymentStatus: string; [k: string]: unknown }>
  | Envelope<"payment.succeeded", { submissionId: string; formId: string; paymentId: string; provider: string; reference?: string; amountMinor: number; currency: string; paidAt: number; testMode: boolean }>
  | Envelope<"callback.failure_spike", { formId: string; callback: "choices" | "step" | "finalize" | "validateUrl"; windowSeconds: number; calls: number; failures: number; failureRate: number; threshold: number; requestIds: string[] }>
  | Envelope<"workflow.completed", { workflowId?: string; runId?: string; [k: string]: unknown }>
  | Envelope<"workflow.failed", { workflowId?: string; runId?: string; error?: string; [k: string]: unknown }>
  | Envelope<"experiment.started", ExperimentEventData>
  | Envelope<"experiment.paused", ExperimentEventData & { reason?: string }>
  | Envelope<"experiment.guardrail_breached", ExperimentEventData & { variantId: string; metric: string; relativeDrop: number; limit: number }>
  | Envelope<"experiment.winner_declared", ExperimentEventData & { winnerVariantId: string; auto: boolean; evidence?: Record<string, unknown> }>
  | Envelope<"experiment.promoted", ExperimentEventData & { winnerVariantId?: string | null; auto?: boolean; policy?: number }>
  /** Every live version has the plan's usersPerArm exposed users. Once per test. */
  | Envelope<"experiment.sample_reached", ExperimentEventData & { usersPerArm: number; dashboardUrl: string }>
  /** The split between versions fails the sample ratio check (p < 0.001). Once per test. */
  | Envelope<"experiment.srm_detected", ExperimentEventData & { p: number; observed: number[]; arms: string[]; dashboardUrl: string }>
  | Envelope<"apikey.expiring", { keyId: string; name: string; prefix: string; expiresAt: number }>
  /** One refused submit: the API status and code, every failing input path, and the partial and step when known. */
  | Envelope<"form.submit_failed", { formId: string; slug: string; status: number | null; code: string; paths: string[]; submissionId: string | null; stepId: string | null }>
  /** Submits of a form keep failing: 3 in a row, or over 20% of at least 5 in the last hour. At most one per form per hour. */
  | Envelope<"form.submit_failing", { formId: string; slug: string; failed: number; completed: number; consecutive: number; lastReason: string }>
  /** A proven uid left an open partial idle (forwarding on). `resumeUrl` is a deep link back, valid 14 days: settings.resumeUrlTemplate, else the hosted form. */
  | Envelope<"response.abandoned", { uid: string; form: string; experiment: string | null; variant: string | null; last_section_id: string | null; resumeUrl: string; abandonedAt: number }>
  /** A proven uid ended the flow on purpose (widget.skip()); same payload as response.abandoned, plus `remindAt` (ms) when they took the "remind me" offer. */
  | Envelope<"response.skipped", { uid: string; form: string; experiment: string | null; variant: string | null; last_section_id: string | null; resumeUrl: string; abandonedAt: number; remindAt?: number }>
  /** A partial response went idle for 24 hours (and under 7 days). Fires once per response. `uid` only when the host signed it; `resumeUrl` is the hosted form (a signed uid resumes the partial there), null without a signed uid. */
  | Envelope<"submission.abandoned", { submissionId: string; formId: string; versionId: string; startedAt: number; lastActivityAt: number; lastFieldId: string | null; answeredCount: number; uid: string | null; resumeKey: string | null; resumeUrl: string | null }>
  /** A new entry of the public change feed (GET /api/v1/changelog) was deployed. Once per entry. */
  | Envelope<"changelog.published", { version: string; apiVersion: string; date: string; keysAdded: string[]; keysDeprecated: string[]; notes: string; docs: string; customerAsk?: { round: string; title: string } }>
  | Envelope<"webhook.test", Record<string, unknown>>;

export type WebhookEventType = WebhookEvent["type"];
export type EventOf<T extends WebhookEventType> = Extract<WebhookEvent, { type: T }>;

/**
 * Verify the signature over the RAW body and return the typed event. Throws FormFlowError(400, "invalid_signature") otherwise.
 *   const event = await constructWebhookEvent(await req.text(), req.headers.get("formflow-signature"), secret);
 *   if (event.type === "submission.completed") event.data.answers
 */
export async function constructWebhookEvent(rawBody: string, signatureHeader: string | null | undefined, secret: string, toleranceSec = 300): Promise<WebhookEvent> {
  if (!(await verifyWebhookSignature(rawBody, signatureHeader, secret, toleranceSec))) throw new FormFlowError(400, "invalid_signature", "Webhook signature verification failed");
  try { return JSON.parse(rawBody) as WebhookEvent; } catch { throw new FormFlowError(400, "invalid_payload", "Webhook body is not JSON"); }
}

export const isEvent = <T extends WebhookEventType>(e: WebhookEvent, type: T): e is EventOf<T> => e.type === type;
export type { FormDefinition };
