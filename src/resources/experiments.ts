import type { HttpClient, RequestOptions } from "../core";

type Json = Record<string, unknown>;
export type ExperimentKind = "ab" | "multivariate" | "question";
export type ExperimentStatus = "draft" | "running" | "stopped" | "completed";
export type ExperimentVariant = {
  id: string; name: string; weight: number;
  /** Copy, layout, theme knobs, blocks; `question` for question-level tests. */
  patch?: Json;
  /** A different published form of the workspace: a whole-flow variant. */
  formId?: string;
  /**
   * Changes anything on the original form's current published definition, resolved per request (a base publish updates the arm).
   * An object is a JSON Merge Patch (RFC 7396). An array is a JSON Patch (RFC 6902) whose paths may address array elements by id: `/fields/[id=connect]/required`.
   * A/B tests only; not with `formId`. Validated at create and update (422 with the path).
   */
  definitionPatch?: Json | DefinitionPatchOp[];
};
export type DefinitionPatchOp = { op: "add" | "remove" | "replace" | "move" | "copy" | "test"; path: string; from?: string; value?: unknown };
export type Experiment = {
  id: string; formId: string; name: string; status: ExperimentStatus; kind: ExperimentKind; entrySlug: string | null;
  variants: (ExperimentVariant & { paused?: boolean; /** Set when a later publish of the form made definitionPatch invalid; the version serves the original. */ patchError?: { path?: string; message: string } })[]; winnerVariantId: string | null; config: Json; startedAt: number | null; endedAt: number | null;
  /** Where the owner sees this test in the dashboard. */
  dashboardUrl: string;
};
export type ExperimentInput = {
  name: string; kind?: ExperimentKind; entrySlug?: string | null; variants?: ExperimentVariant[];
  /** assignment, primary/secondary metrics, guardrails, traffic, layer, holdout, holdoutExit, targeting, schedule, ramp, bandit, autoStop, forward, factors, question. */
  config?: Json;
};
export type Conversion = { uid: string; event: string; value?: number; eventId?: string; /** Count only the first time this uid reports this event. */ firstOnly?: boolean; occurredAt?: number };
export type ConversionResult = { recorded: boolean; attributed: boolean; variantId?: string };

/** A/B, multivariate and question-level experiments, downstream conversions and AI help. */
export class ExperimentsResource {
  constructor(private readonly h: HttpClient) {}
  list(q: { formId?: string; status?: ExperimentStatus } = {}, o?: RequestOptions) { return this.h.data<Experiment[]>("GET", "/experiments", { query: q, ...o }); }
  get(id: string, o?: RequestOptions) { return this.h.data<Experiment>("GET", `/experiments/${id}`, o); }
  create(body: ExperimentInput & { formId: string }, o?: RequestOptions) { return this.h.data<Experiment>("POST", "/experiments", { body, ...o }); }
  update(id: string, test: ExperimentInput, o?: RequestOptions) { return this.h.data<Experiment>("PATCH", `/experiments/${id}`, { body: { action: "update", test }, ...o }); }
  /** Create the test at this entry address, or update it while it is a draft (`formId` is needed to create). Idempotent: the infrastructure-as-code call. */
  upsertByEntry(entrySlug: string, body: ExperimentInput & { formId?: string }, o?: RequestOptions) { return this.h.data<{ experiment: Experiment; created: boolean }>("PUT", `/experiments/by-entry/${encodeURIComponent(entrySlug)}`, { body, ...o }); }
  /** Forget one uid in a test (assignment, exposures, conversions). Needs form:write; audit logged. */
  removeParticipant(id: string, uid: string, o?: RequestOptions) { return this.h.data<{ removed: { assignments: number; exposures: number; conversions: number } }>("DELETE", `/experiments/${id}/participants/${encodeURIComponent(uid)}`, o); }
  delete(id: string, o?: RequestOptions) { return this.h.data<null>("DELETE", `/experiments/${id}`, o); }
  start(id: string, o?: RequestOptions) { return this.h.data<Experiment>("PATCH", `/experiments/${id}`, { body: { action: "start" }, ...o }); }
  stop(id: string, o?: RequestOptions) { return this.h.data<Experiment>("PATCH", `/experiments/${id}`, { body: { action: "stop" }, ...o }); }
  /** `promote: false` only marks the winner and stops the test. */
  declareWinner(id: string, variantId: string, promote?: boolean, o?: RequestOptions) { return this.h.data<{ experiment: Experiment }>("PATCH", `/experiments/${id}`, { body: { action: "winner", variantId, promote }, ...o }); }
  /** Keeps the winning version per segment as permanent targeting rules and ends the test. */
  personalize(id: string, body: { attrs?: string[]; minProbability?: number } = {}, o?: RequestOptions) { return this.h.data<Json>("PATCH", `/experiments/${id}`, { body: { action: "personalize", ...body }, ...o }); }
  /** The definition a version shows: the form's current published definition with the version's definitionPatch applied. */
  variantDefinition(id: string, variantId: string, o?: RequestOptions) { return this.h.data<{ variantId: string; baseVersionId: string | null; definition: Json; patchError?: { path?: string; message: string } }>("GET", `/experiments/${id}/variants/${variantId}/definition`, o); }
  results(id: string, o?: RequestOptions) { return this.h.data<Json>("GET", `/experiments/${id}/results`, o); }
  /** Report a downstream goal for a user from your backend (key needs form:write). `uid` is the id your app passes to the form. */
  reportConversion(id: string, body: Conversion, o?: RequestOptions) { return this.h.data<ConversionResult>("POST", `/experiments/${id}/conversions`, { body, ...o }); }
  /** Up to 100 conversions in one call; `results` has one entry per item, in order. */
  reportConversions(id: string, conversions: Conversion[], o?: RequestOptions) { return this.h.data<{ results: (ConversionResult & { index: number })[] }>("POST", `/experiments/${id}/conversions`, { body: { conversions }, ...o }); }
  /** Records each conversion for every running or completed test at an entry address that the uid is assigned to; no experiment ids needed. Up to 100. Needs form:write or experiment:report. */
  reportConversionsByEntry(entrySlug: string, conversions: Conversion[], o?: RequestOptions) { return this.h.data<{ entrySlug: string; experiments: number; results: { index: number; event: string; experiments: (ConversionResult & { experimentId: string })[] }[] }>("POST", "/conversions", { body: { entrySlug, conversions }, ...o }); }
  /** Erase one uid across the workspace: its responses (including partials), and its assignments, exposures and conversions in every test. Needs submission:delete; audit logged. */
  eraseRespondent(uid: string, o?: RequestOptions) { return this.h.data<{ erased: { submissions: number; assignments: number; exposures: number; conversions: number; sessions: number; journeyEvents: number } }>("DELETE", `/respondents/${encodeURIComponent(uid)}`, o); }
  explain(id: string, o?: RequestOptions) { return this.h.data<Json>("POST", `/experiments/${id}/ai/explain`, { body: {}, ...o }); }
  suggest(id: string, o?: RequestOptions) { return this.h.data<Json>("POST", `/experiments/${id}/ai/suggest`, { body: {}, ...o }); }
}
