import type { HttpClient, RequestOptions } from "../core";

type Json = Record<string, unknown>;
export type ExperimentKind = "ab" | "multivariate" | "question" | "params";
export type ExperimentStatus = "draft" | "running" | "stopped" | "completed";
export type ExperimentVariant = {
  id: string; name: string; weight: number;
  /** Copy, layout, theme knobs, blocks; `question` for question-level tests, `params: { fieldId, values }` (an app_action's params for this arm) for kind "params". */
  patch?: Json;
  /** kind "params": this arm's params per app_action field, `{ "choose_plan": { trialDays: 14, defaultInterval: "year" } }` (one field per test). Strings are piped; numbers, booleans, lists and objects reach onRequest unchanged. */
  params?: Record<string, Record<string, unknown>>;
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
  /** assignment, primary/secondary metrics (a metric may carry `covariate`, an attribute name, for CUPED variance reduction), guardrails ({ metric, maxDropPct | maxRelativeDrop, minSample }; a conversion metric guards a downstream goal), traffic, layer, sections (areas the test changes; tests on one form run together only when both declare disjoint sections), hypothesis, tags (pattern tags), holdout, holdoutExit, targeting, schedule, ramp (steps with `at` as epoch ms or "+2d", or `whenViews`; held while a guardrail is near breach), funnel (conversion events in order) and funnelWindowHours, bandit ({ contextualAttrs up to 3, reward { event, windowHours } }), autoStop, forward, factors, question. */
  config?: Json;
};
export type Conversion = { uid: string; event: string; value?: number; eventId?: string; /** Count only the first time this uid reports this event. */ firstOnly?: boolean; occurredAt?: number };
export type ConversionResult = { recorded: boolean; attributed: boolean; variantId?: string };

/** Config as code: an identity helper that types an experiment's `PUT /experiments/by-entry` body. */
export const defineExperiment = <T extends ExperimentInput & { entrySlug: string; formId?: string }>(e: T): T => e;

/** A/B, multivariate and question-level experiments, downstream conversions and AI help. */
export class ExperimentsResource {
  constructor(private readonly h: HttpClient) {}
  list(q: { formId?: string; status?: ExperimentStatus; /** Learning library: only tests tagged with this pattern tag, e.g. "B1". With status "completed", each result carries config.hypothesis and config.state.summary (arms, lift, interval). */ tag?: string } = {}, o?: RequestOptions) { return this.h.data<Experiment[]>("GET", "/experiments", { query: q, ...o }); }
  get(id: string, o?: RequestOptions) { return this.h.data<Experiment>("GET", `/experiments/${id}`, o); }
  create(body: ExperimentInput & { formId: string }, o?: RequestOptions) { return this.h.data<Experiment>("POST", "/experiments", { body, ...o }); }
  update(id: string, test: ExperimentInput, o?: RequestOptions) { return this.h.data<Experiment>("PATCH", `/experiments/${id}`, { body: { action: "update", test }, ...o }); }
  /** Create the test at this entry address, or update it while it is a draft (`formId` is needed to create). Idempotent: the infrastructure-as-code call. */
  upsertByEntry(entrySlug: string, body: ExperimentInput & { formId?: string }, o?: RequestOptions) { return this.h.data<{ experiment: Experiment; created: boolean }>("PUT", `/experiments/by-entry/${encodeURIComponent(entrySlug)}`, { body, ...o }); }
  /** Forget one uid in a test (assignment, exposures, conversions). Needs form:write; audit logged. */
  removeParticipant(id: string, uid: string, o?: RequestOptions) { return this.h.data<{ removed: { assignments: number; exposures: number; conversions: number } }>("DELETE", `/experiments/${id}/participants/${encodeURIComponent(uid)}`, o); }
  delete(id: string, o?: RequestOptions) { return this.h.data<null>("DELETE", `/experiments/${id}`, o); }
  /** Changes traffic, ramp or pauses versions on a running test without touching what the versions show. A new ramp starts from its first step. */
  runtime(id: string, body: { traffic?: number; ramp?: Json[]; pauseVariants?: string[] }, o?: RequestOptions) { return this.h.data<Experiment>("PATCH", `/experiments/${id}`, { body: { action: "runtime", ...body }, ...o }); }
  start(id: string, o?: RequestOptions) { return this.h.data<Experiment>("PATCH", `/experiments/${id}`, { body: { action: "start" }, ...o }); }
  stop(id: string, o?: RequestOptions) { return this.h.data<Experiment>("PATCH", `/experiments/${id}`, { body: { action: "stop" }, ...o }); }
  /** `promote: false` only marks the winner and stops the test. */
  declareWinner(id: string, variantId: string, promote?: boolean, o?: RequestOptions) { return this.h.data<{ experiment: Experiment }>("PATCH", `/experiments/${id}`, { body: { action: "winner", variantId, promote }, ...o }); }
  /** Keeps the winning version per segment as permanent targeting rules and ends the test. */
  personalize(id: string, body: { attrs?: string[]; minProbability?: number } = {}, o?: RequestOptions) { return this.h.data<Json>("PATCH", `/experiments/${id}`, { body: { action: "personalize", ...body }, ...o }); }
  /** Freezes what a contextual bandit learned (bandit.contextualAttrs) as permanent targeting rules, one per context that favours a version other than the original, and ends the test. */
  graduate(id: string, o?: RequestOptions) { return this.h.data<Json>("PATCH", `/experiments/${id}`, { body: { action: "graduate" }, ...o }); }
  /** The definition a version shows: the form's current published definition with the version's definitionPatch applied. */
  variantDefinition(id: string, variantId: string, o?: RequestOptions) { return this.h.data<{ variantId: string; baseVersionId: string | null; definition: Json; patchError?: { path?: string; message: string } }>("GET", `/experiments/${id}/variants/${variantId}/definition`, o); }
  results(id: string, o?: RequestOptions) { return this.h.data<Json>("GET", `/experiments/${id}/results`, o); }
  /** Sample size and duration: users per arm and projected days at the current daily rate reaching exposeAt (baselineRate, or formId to read the last 30 days). */
  plan(body: { baselineRate?: number; formId?: string; mde: number; arms?: number; trafficPct?: number; exposeAt?: { sectionId?: string; fieldId?: string }; alpha?: number; power?: number }, o?: RequestOptions) { return this.h.data<{ usersPerArm: number | null; projectedDays: number | null; dailyRate: number; note?: string }>("POST", "/experiments/plan", { body, ...o }); }
  /** Report a downstream goal for a user from your backend (key needs form:write). `uid` is the id your app passes to the form. */
  reportConversion(id: string, body: Conversion, o?: RequestOptions) { return this.h.data<ConversionResult>("POST", `/experiments/${id}/conversions`, { body, ...o }); }
  /** Up to 100 conversions in one call; `results` has one entry per item, in order. */
  reportConversions(id: string, conversions: Conversion[], o?: RequestOptions) { return this.h.data<{ results: (ConversionResult & { index: number })[] }>("POST", `/experiments/${id}/conversions`, { body: { conversions }, ...o }); }
  /** Records each conversion for every running or completed test at an entry address that the uid is assigned to; no experiment ids needed. Up to 100. Needs form:write or experiment:report. */
  reportConversionsByEntry(entrySlug: string, conversions: Conversion[], o?: RequestOptions) { return this.h.data<{ entrySlug: string; experiments: number; results: { index: number; event: string; experiments: (ConversionResult & { experimentId: string })[] }[] }>("POST", "/conversions", { body: { entrySlug, conversions }, ...o }); }
  /** Erase one uid across the workspace: its responses (including partials), and its assignments, exposures and conversions in every test. Needs submission:delete; audit logged. */
  eraseRespondent(uid: string, o?: RequestOptions) { return this.h.data<{ erased: { submissions: number; assignments: number; exposures: number; conversions: number; sessions: number; journeyEvents: number } }>("DELETE", `/respondents/${encodeURIComponent(uid)}`, o); }
  explain(id: string, o?: RequestOptions) { return this.h.data<Json>("POST", `/experiments/${id}/ai/explain`, { body: {}, ...o }); }
  /** Ideas grounded in section drop-off and exit reasons: ready patches or definitionPatches, each with `previews` [{viewport, url}] (preview.webp; fetch with your API key). Nothing is saved. */
  suggest(id: string, o?: RequestOptions) { return this.h.data<Json>("POST", `/experiments/${id}/ai/suggest`, { body: {}, ...o }); }
  /** Adds a suggestion from `suggest` to a draft test as a version with no traffic. Never starts the test. */
  approveSuggestion(id: string, suggestion: Json, o?: RequestOptions) { return this.h.data<{ variantId: string; formId?: string }>("POST", `/experiments/${id}/ai/approve`, { body: { suggestion }, ...o }); }
  /** Every version x every section as preview.webp URLs, mobile and desktop. `skipped` lists versions whose patch no longer applies. */
  previews(id: string, o?: RequestOptions) { return this.h.data<{ previews: { variantId: string; sectionId: string | null; viewport: "mobile" | "desktop"; url: string }[]; skipped: { variantId: string; reason: string }[] }>("GET", `/experiments/${id}/previews`, o); }
  /** Dry run: each version's definitionPatch resolved against the form's current published definition. Saves nothing; `patchError` when a patch no longer applies. */
  resolve(body: { formId: string; variants: { id: string; definitionPatch?: Json | DefinitionPatchOp[] }[] }, o?: RequestOptions) { return this.h.data<{ baseVersionId: string | null; base: Json; variants: { variantId: string; definition: Json; patchError?: { path?: string; message: string } }[] }>("POST", "/experiments/resolve", { body, ...o }); }
}
