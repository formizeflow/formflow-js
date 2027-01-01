import type { HttpClient, ListParams, Page, RequestOptions } from "../core";
import type { components } from "../generated/openapi";
import type { DefinitionIssue, FieldDefinition, FormDefinition, Section, LogicRule, ThemeOverrides, Ending, Welcome, FormSettings } from "./definition";

export type FormStatus = "draft" | "published" | "closed" | "archived" | "deleted";
export type Form = {
  id: string; workspaceId: string; name: string; slug: string; description: string | null; status: FormStatus;
  /** Editable draft. `settings.passwordHash` is never present. */
  draft: FormDefinition; draftRevision: number; publishedVersionId: string | null;
  themeId: string | null; folderId: string | null;
  /** A password is set on the draft (write-only: set it with `forms.update(id, { password })`). */
  passwordRequired: boolean; createdAt: number; updatedAt: number;
  /** The form's editor in the dashboard. */
  dashboardUrl: string;
};
/** `passes` is true only when measured and passing; `resolved: false` rows have null fg, bg and ratio. `advisory` rows are not counted in `failures`. `part`/`themeKey` come with `parts: true`. */
export type ContrastPair = { scheme: "light" | "dark"; pair: string; key: string; passes: boolean; resolved: boolean; advisory: boolean; fg: string | null; bg: string | null; ratio: number | null; required: number; level: "AA" | "AAA"; criterion: "1.4.3" | "1.4.6" | "1.4.11" | "2.4.13"; suggestion: string | null; note?: string; unresolved?: true; part?: string | null; themeKey?: string };
export type ContrastReport = { level: "AA" | "AAA"; pairs: ContrastPair[]; failures: number; unresolved: number };
export type PerfReport = {
  profile: "mid-mobile" | "desktop"; width: number; passes: boolean; warnings: string[];
  checks: { id: string; value: number | null; budget: number; passes: boolean; where?: string }[];
  embedJsGzipBytes: number; frameJsBytes: number; frameCssBytes: number;
  load: { firstPaintMs: number | null; interactiveMs: number | null; cls: number; frameCls: number; reservedHeight: number | null; measuredHeight: number; reservedVsMeasuredPct: number | null };
  steps: { step: string; height: number; cls: number; frameCls: number }[];
  choiceLoads: { fieldId: string; cls: number }[];
};
type FilmstripStage = "choices" | "step" | "validate" | "finalize";
export type FilmstripOptions = { width?: number; scheme?: "light" | "dark"; /** phases to hold for delayMs; an array is sent comma separated */ slow?: FilmstripStage[]; delayMs?: number; intervalMs?: number; frames?: number; state?: "error" | `error:${FilmstripStage | "load"}`; reducedMotion?: boolean; /** "all": every section and the review step; the reply is then { steps: [{ step, frames }] } */ steps?: "first" | "all"; /** declarative walk, at most 50; the reply is then grouped by step */ actions?: ({ click: "choice"; index: number } | { click: "next" | "back" } | { fill: { fieldId: string; value: string | number | boolean | string[] } } | { wait: number })[]; /** your page's embed options (transparent, expectedHeight, loader, theme...); loaderHtml is refused */ options?: Record<string, unknown> };
export type MeasureReport = { widths: number[]; schemes: ("light" | "dark")[]; steps: { id: string; title: string }[]; /** sections behind a condition that an empty form does not show: not measured */ skipped: { id: string; title: string }[]; /** step null = the first screen; height null = the frame never settled */ heights: { width: number; scheme: "light" | "dark"; step: string | null; height: number | null }[] };
export type PathView = { views: number; starts: number; completed: number; steps: { id: string; label: string; reached: number; completed: number; dropOff: number | null; medianMs: number | null; errorRate: number | null }[] };
export type PathFunnel = PathView & { byDevice: Record<string, PathView>; byScheme: Record<string, PathView>; kind: "measured" | "estimated"; caveats: string[] };
export type CallbackStats = { calls: number; failures: number; failureRate: number | null; p50Ms: number | null; p95Ms: number | null };
export type CallbackHealth = { windows: Record<"24h" | "7d", Record<"choices" | "step" | "finalize" | "validateUrl", CallbackStats>>; failures: { requestId: string; callback: string; fieldId?: string; attempt: number; status: number | null; error: string | null; latencyMs: number; at: string }[]; caveats?: string[] };
export type FormVersion = { id: string; formId: string; version: number; definition?: FormDefinition; theme?: Record<string, unknown>; /** updatedAt of the linked saved theme when this version was published; null when none or a preset. */ themeRevision?: number | null; publishedBy: string; createdAt: number };
export type CreateFormInput = { name: string; definition?: FormDefinition; templateId?: string; folderId?: string; slug?: string };
/** A whole definition, or a partial one: top-level keys optional, sections only need their `id`. */
export type PutDefinitionInput = Partial<Omit<FormDefinition, "sections">> & { sections?: (Partial<Section> & { id: string })[] };
export type UpdateFormInput = {
  name?: string; description?: string | null; slug?: string; themeId?: string | null; folderId?: string | null;
  /** Replaces the whole draft. Requires `expectedRevision` (409 conflict if the draft moved on). */
  definition?: FormDefinition; expectedRevision?: number;
  /** Write-only. Hashed server-side; `null` removes the password. Applies at the next publish. */
  password?: string | null;
};
export type ListFormsParams = ListParams & { status?: FormStatus; folderId?: string; q?: string; tag?: string };
/** `unchanged: true`: the draft equals the live version, so that version is returned and nothing was created. */
export type KeyChange = { key: string; from?: unknown; to?: unknown };
export type ListDiff = { added: { id: string; label?: string }[]; removed: { id: string; label?: string }[]; changed: { id: string; label?: string; keys: string[] }[] };
export type PublishDiff = { fields: ListDiff; sections: ListDiff; logic: ListDiff; endings: ListDiff; theme: { changed: KeyChange[] }; settings: { changed: KeyChange[] }; form: { changed: KeyChange[] }; summary: string[] };
export type PublishResult = { form: Form; version: FormVersion; versionNumber: number; warnings: DefinitionIssue[]; unchanged: boolean; /** Against the version that was live. */ diff: PublishDiff };
/** `version` is the live one (null when nothing is live); `versionNumber` is what a publish would give. */
export type PublishDryRun = Omit<PublishResult, "version"> & { dryRun: true; version: FormVersion | null; experiment?: { id: string; name: string } };
export type FormVersionEntry = FormVersion & { publishedAt: number; by: string; live: boolean; summary: string[] };
export type ReleaseOptions = { force?: boolean; /** Also replace the editor draft. */ updateDraft?: boolean };
export type Staging = { definition: FormDefinition; updatedAt: number; updatedBy: string };
export type UpsertFormInput = { name?: string; definition: FormDefinition; folderId?: string; /** Publish only if the definition changed. */ publish?: boolean; /** Needed to publish a change to an arm of a running experiment. */ force?: boolean; /** Report changes, experiment and issues; save nothing. */ dryRun?: boolean };
export type PublishChange = { kind: "added" | "removed" | "modified"; target: "field" | "section" | "rule" | "ending" | "setting"; id: string; label?: string; path: string; /** modified: the keys that differ (`type` = retyped, `fieldIds` = fields moved). */ changedKeys?: string[]; /** Answers or behaviour can be lost. */ destructive: boolean; reason?: string };
/** `form` is null only on a dryRun for a slug that does not exist yet. */
export type UpsertFormResult = { form: Form | null; created: boolean; /** A new version was created. */ published: boolean; /** Nothing changed. */ unchanged: boolean; /** What differs from the published version (the draft when nothing is published). */ changes: PublishChange[]; /** The running experiment this form is an arm of: a publish then needs force. */ experiment?: { id: string; name: string }; dryRun?: true; /** Only with `publish: true`. */ diff?: PublishDiff; /** Definition keys that were dropped (no such option there), e.g. "definition.fields[3].columnsSmall". */ ignored?: string[]; /** dryRun: the publish checks. */ issues?: { severity: "error" | "warning"; code: string; message: string; path?: string }[] };
export type ImportInput = { format: "formflow" | "typeform" | "csv" | "surveymonkey" | "tally" | "paperform" | "wpforms" | "gravity" | "sheet-header" | "question-list" | "xlsx" | "docx"; /** xlsx and docx: base64 string. */ data: unknown; name?: string; create?: boolean };
export type ImportResult = { definition: FormDefinition; report: { imported: number; unsupported: { item: string; reason: string }[] }; form?: Form };
export type ShareLinks = {
  formId: string; slug: string; published: boolean; passwordRequired: boolean;
  hostedUrl: string; embedUrl: string; qrUrl: string; qrSvgUrl: string;
  embed: { script: string; inline: string; popup: string; slider: string; fullscreen: string; iframe: string };
};

/** One edit in a batch (see `forms.operations`). Applied atomically, validated by the form engine. */
export type DraftOperation =
  | { op: "set_title"; title: string }
  | { op: "set_description"; description: string | null }
  | { op: "add_field"; field: FieldDefinition; sectionId?: string; index?: number }
  | { op: "update_field"; fieldId: string; patch: Partial<FieldDefinition> }
  | { op: "move_field"; fieldId: string; toIndex?: number; toSectionId?: string; toSectionIndex?: number }
  | { op: "delete_field"; fieldId: string }
  | { op: "add_section"; section: Section; index?: number }
  | { op: "update_section"; sectionId: string; patch: Partial<Section> }
  | { op: "delete_section"; sectionId: string }
  | { op: "set_theme"; theme: ThemeOverrides; replace?: boolean }
  | { op: "set_logic"; rules: LogicRule[] }
  | { op: "add_logic_rule"; rule: LogicRule }
  | { op: "delete_logic_rule"; ruleId: string }
  | { op: "set_settings"; settings: FormSettings }
  | { op: "set_welcome"; welcome: Welcome | null }
  | { op: "set_endings"; endings: Ending[] };
export type OperationsResult = { form: Form; applied: number; issues: DefinitionIssue[] };

export type FormComment = components["schemas"]["FormComment"];
export class FormsResource {
  constructor(private readonly h: HttpClient) {}

  list(q?: ListFormsParams, o?: RequestOptions): Promise<Page<Form>> { return this.h.page<Form>("/forms", q, o); }
  /** Async iterator over every form (auto-pagination). */
  listAll(q?: ListFormsParams, o?: RequestOptions) { return this.h.paginate<Form>("/forms", q, o); }
  get(id: string, o?: RequestOptions) { return this.h.data<Form>("GET", `/forms/${id}`, o); }
  create(body: CreateFormInput, o?: RequestOptions) { return this.h.data<Form>("POST", "/forms", { body, ...o }); }
  update(id: string, body: UpdateFormInput, o?: RequestOptions) { return this.h.data<Form>("PATCH", `/forms/${id}`, { body, ...o }); }
  /** Replaces the draft definition (a body with `fields`) or merges a partial one into it by id (settings key by key, sections by id). `expectedRevision` is optional; default: the current draft. */
  putDefinition(id: string, definition: PutDefinitionInput, expectedRevision?: number, o?: RequestOptions) { return this.h.data<Form>("PUT", `/forms/${id}/definition${expectedRevision ? `?expectedRevision=${expectedRevision}` : ""}`, { body: definition, ...o }); }
  delete(id: string, o?: RequestOptions) { return this.h.data<null>("DELETE", `/forms/${id}`, o); }
  /** Copy a form; pass `workspaceId` to copy into another workspace you can write to (user/OAuth credentials). */
  duplicate(id: string, body: { name?: string; workspaceId?: string } = {}, o?: RequestOptions) { return this.h.data<Form>("POST", `/forms/${id}/duplicate`, { body, ...o }); }
  archive(id: string, o?: RequestOptions) { return this.h.data<Form>("POST", `/forms/${id}/archive`, { body: {}, ...o }); }
  restore(id: string, o?: RequestOptions) { return this.h.data<Form>("POST", `/forms/${id}/restore`, { body: {}, ...o }); }
  /** Throws ValidationError whose `details.issues` lists the blocking problems. */
  /** A token that opens the form's draft in an embed (`previewToken`) or at `url`; nothing a draft session submits is stored. */
  previewToken(id: string, body: { ttlSeconds?: number; uid?: string } = {}, o?: RequestOptions) { return this.h.data<{ token: string; expiresAt: number; url: string }>("POST", `/forms/${id}/preview-token`, { body, ...o }); }
  /** The draft loading in an embed: one PNG (base64) and frame height every `intervalMs`. Takes a while; 10 captures a minute, cached 10 minutes. */
  filmstrip(id: string, q: FilmstripOptions = {}, o?: RequestOptions) {
    const s = new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined).map(([k, v]) => [k, typeof v === "boolean" ? (v ? "1" : "0") : k === "options" || k === "actions" ? JSON.stringify(v) : String(v)]));
    return this.h.data<{ width: number; scheme: "light" | "dark"; frames?: { t: number; height: number; png: string }[]; steps?: { step: string | null; frames: { t: number; height: number; png: string }[] }[] }>("GET", `/forms/${id}/filmstrip${s.size ? `?${s}` : ""}`, o);
  }
  /** Sizes, first paint, interactive, layout shift per step and reserved against measured height of the draft, checked against the published budgets. Takes a while; 6 a minute, cached 10 minutes. */
  perf(id: string, q: { profile?: "mid-mobile" | "desktop"; options?: Record<string, unknown> } = {}, o?: RequestOptions) {
    const s = new URLSearchParams({ ...(q.profile ? { profile: q.profile } : {}), ...(q.options ? { options: JSON.stringify(q.options) } : {}) });
    return this.h.data<PerfReport>("GET", `/forms/${id}/perf${s.size ? `?${s}` : ""}`, o);
  }
  /** Settled frame height in px of the first screen and of each step, per frame width and scheme, measured in a headless browser on the draft. Takes a while; 6 a minute, cached 10 minutes. */
  measure(id: string, q: { widths?: number[]; scheme?: "light" | "dark" | "both"; options?: Record<string, unknown> } = {}, o?: RequestOptions) {
    const s = new URLSearchParams({ ...(q.widths ? { widths: q.widths.join(",") } : {}), ...(q.scheme ? { scheme: q.scheme } : {}), ...(q.options ? { options: JSON.stringify(q.options) } : {}) });
    return this.h.data<MeasureReport>("GET", `/forms/${id}/measure${s.size ? `?${s}` : ""}`, o);
  }
  /** Unknown keys your callbacks returned in the last 7 days (stepWebhook, finalizeWebhook, server choices). */
  callbackWarnings(id: string, o?: RequestOptions) { return this.h.data<{ warnings: { source: string; paths: string[]; at: number }[] }>("GET", `/forms/${id}/callback-warnings`, o); }
  /** Views, starts, per step completes, drop-off, median time and error rate, split by device and colour scheme. Default window: 30 days. */
  funnel(id: string, q: { from?: number; to?: number; versionId?: string; device?: string; scheme?: "light" | "dark" | "unknown" } = {}, o?: RequestOptions) {
    const s = new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
    return this.h.data<PathFunnel>("GET", `/forms/${id}/funnel${s.size ? `?${s}` : ""}`, o);
  }
  /** Latency and failure rate of your callbacks over 24 hours and 7 days, plus the last 50 failures with request ids. */
  health(id: string, o?: RequestOptions) { return this.h.data<CallbackHealth>("GET", `/forms/${id}/health`, o); }
  /** WCAG 2.2 contrast of every text, border, focus and selected pair of the draft theme, with the theme key to change and a passing colour. */
  contrast(id: string, q: { scheme?: "light" | "dark" | "both"; level?: "AA" | "AAA"; parts?: boolean } = {}, o?: RequestOptions) { return this.h.data<ContrastReport>("GET", `/forms/${id}/contrast?scheme=${q.scheme ?? "both"}${q.level ? `&level=${q.level}` : ""}${q.parts ? "&parts=1" : ""}`, o); }
  /** axe-core violations (WCAG A and AA) on each step of the draft; the form must have been published once. */
  a11y(id: string, q: { width?: number; scheme?: "light" | "dark" } = {}, o?: RequestOptions) {
    return this.h.data<{ width: number; scheme: "light" | "dark"; violations: number; steps: { step: string | null; title: string; checked: boolean; violations: { id: string; impact: string | null; help: string; helpUrl: string; nodes: { target: string; summary: string }[] }[] }[]; skipped: { id: string; title: string }[] }>("GET", `/forms/${id}/a11y?width=${q.width ?? 390}&scheme=${q.scheme ?? "light"}`, o);
  }
  /** Effective theme after defaults, dark merge and breakpoints. */
  resolvedTheme(id: string, q: { scheme?: "light" | "dark"; width?: number } = {}, o?: RequestOptions) { return this.h.data<Record<string, unknown>>("GET", `/forms/${id}/resolved-theme?scheme=${q.scheme ?? "light"}${q.width ? `&width=${q.width}` : ""}`, o); }
  /** `dryRun` runs the checks and returns the diff without publishing. */
  publish(id: string, o: RequestOptions & { force?: boolean; dryRun: true }): Promise<PublishDryRun>;
  publish(id: string, o?: RequestOptions & { force?: boolean }): Promise<PublishResult>;
  publish(id: string, { force, dryRun, ...o }: RequestOptions & { force?: boolean; dryRun?: boolean } = {}): Promise<PublishResult | PublishDryRun> { return this.h.data<PublishResult | PublishDryRun>("POST", `/forms/${id}/publish`, { body: { ...(force ? { force } : {}), ...(dryRun ? { dryRun } : {}) }, ...o }); }
  /** Publishes an earlier version as a new version. */
  rollback(id: string, body: ReleaseOptions & { versionId: string; dryRun?: boolean }, o?: RequestOptions) { return this.h.data<(PublishResult | PublishDryRun) & { rolledBackTo: { versionId: string; version: number } }>("POST", `/forms/${id}/rollback`, { body, ...o }); }
  readonly channels = {
    staging: {
      get: (id: string, o?: RequestOptions) => this.h.data<{ staging: Staging | null }>("GET", `/forms/${id}/channels/staging`, o),
      put: (id: string, definition: FormDefinition, o?: RequestOptions) => this.h.data<{ staging: Staging; diff: PublishDiff; warnings: DefinitionIssue[]; ignored: string[] }>("PUT", `/forms/${id}/channels/staging`, { body: { definition }, ...o }),
      delete: (id: string, o?: RequestOptions) => this.h.data<{ staging: null }>("DELETE", `/forms/${id}/channels/staging`, o),
      promote: (id: string, body: ReleaseOptions & { dryRun?: boolean } = {}, o?: RequestOptions) => this.h.data<PublishResult | PublishDryRun>("POST", `/forms/${id}/channels/staging/promote`, { body, ...o }),
    },
  };
  /** Dry run of a public submit against the published (default) or draft definition: nothing is stored, sent or charged; `skipped` lists the checks it cannot run. */
  validateSubmission(id: string, body: { answers: Record<string, unknown>; attributes?: Record<string, string | number | boolean>; urlParams?: Record<string, string>; version?: "draft" | "published" }, o?: RequestOptions) { return this.h.data<{ ok: boolean; errors: { path: string; code: string; message: string; max?: number }[]; skipped: string[] }>("POST", `/forms/${id}/validate-submission`, { body, ...o }); }
  /** Idempotent create-or-update of the draft by slug (global slugs); with `publish: true` publishes only when the definition changed. */
  upsertBySlug(slug: string, body: UpsertFormInput, o?: RequestOptions) { return this.h.data<UpsertFormResult>("PUT", `/forms/by-slug/${encodeURIComponent(slug)}`, { body, ...o }); }
  /** The theme the draft would publish with right now (workspace default, saved theme, brand kit and inline overrides merged; CSS sanitized). */
  theme(id: string, o?: RequestOptions) { return this.h.data<ThemeOverrides>("GET", `/forms/${id}/theme`, o); }
  /** Every version, newest first. */
  versions(id: string, o?: RequestOptions) { return this.h.data<FormVersionEntry[]>("GET", `/forms/${id}/versions`, o); }
  versionsPage(id: string, q: ListParams = { limit: 25 }, o?: RequestOptions) { return this.h.page<FormVersionEntry>(`/forms/${id}/versions`, q, o); }
  version(id: string, version: number, o?: RequestOptions) { return this.h.data<FormVersion>("GET", `/forms/${id}/versions/${version}`, o); }
  import(body: ImportInput, o?: RequestOptions) { return this.h.data<ImportResult>("POST", "/forms/import", { body, ...o }); }
  /** Hosted URL, QR code and embed snippets. */
  /** Hosted URL that opens the form with answers (`prefill`: field id to value), hidden fields and respondent attributes filled in. */
  prefillLink(id: string, body: { prefill?: Record<string, string | number | boolean | string[]>; hidden?: Record<string, string>; respondent?: Record<string, string>; params?: Record<string, string> }, o?: RequestOptions) { return this.h.data<{ url: string; published: boolean }>("POST", `/forms/${id}/prefill-link`, { body, ...o }); }
  /** A complete HTML page that embeds the live form, plus the embed snippets. */
  html(id: string, o?: RequestOptions) { return this.h.data<{ html: string; hostedUrl: string; embedUrl: string; embed: Record<string, string> }>("GET", `/forms/${id}/html`, o); }
  share(id: string, o?: RequestOptions) { return this.h.data<ShareLinks>("GET", `/forms/${id}/share`, o); }
  /** Atomic batch edit of the draft. */
  operations(id: string, operations: DraftOperation[], expectedRevision?: number, o?: RequestOptions) {
    return this.h.data<OperationsResult>("POST", `/forms/${id}/operations`, { body: { operations, expectedRevision }, ...o });
  }
  /** Convenience: edit with a callback that returns operations. */
  async edit(id: string, build: (form: Form) => DraftOperation[], o?: RequestOptions): Promise<OperationsResult> {
    const f = await this.get(id, o);
    return this.operations(id, build(f), f.draftRevision, o);
  }

  readonly fields = {
    list: (id: string, o?: RequestOptions) => this.h.data<FieldDefinition[]>("GET", `/forms/${id}/fields`, o),
    add: (id: string, body: { field: FieldDefinition; sectionId?: string; index?: number; expectedRevision?: number }, o?: RequestOptions) => this.h.data<{ field: FieldDefinition; draftRevision: number }>("POST", `/forms/${id}/fields`, { body, ...o }),
    update: (id: string, fieldId: string, patch: Partial<FieldDefinition> & { expectedRevision?: number }, o?: RequestOptions) => this.h.data<{ field: FieldDefinition; draftRevision: number }>("PATCH", `/forms/${id}/fields/${fieldId}`, { body: patch, ...o }),
    reorder: (id: string, fieldIds: string[], expectedRevision?: number, o?: RequestOptions) => this.h.data<{ draftRevision: number }>("POST", `/forms/${id}/fields/reorder`, { body: { fieldIds, expectedRevision }, ...o }),
    delete: (id: string, fieldId: string, o?: RequestOptions) => this.h.data<{ draftRevision: number }>("DELETE", `/forms/${id}/fields/${fieldId}`, o),
  };
  readonly sections = {
    list: (id: string, o?: RequestOptions) => this.h.data<Section[]>("GET", `/forms/${id}/sections`, o),
    add: (id: string, section: Section, o?: RequestOptions) => this.h.data<unknown>("POST", `/forms/${id}/sections`, { body: section, ...o }),
    update: (id: string, sectionId: string, patch: Partial<Section>, o?: RequestOptions) => this.h.data<unknown>("PATCH", `/forms/${id}/sections/${sectionId}`, { body: patch, ...o }),
    delete: (id: string, sectionId: string, o?: RequestOptions) => this.h.data<unknown>("DELETE", `/forms/${id}/sections/${sectionId}`, o),
  };
  /** Internal draft comments, anchored to a question (`fieldId`) or the whole form. Mention teammates with @email. */
  readonly comments = {
    list: (id: string, q: { fieldId?: string; includeResolved?: boolean } = {}, o?: RequestOptions) => this.h.data<FormComment[]>("GET", `/forms/${id}/comments`, { query: { fieldId: q.fieldId, includeResolved: q.includeResolved === undefined ? undefined : String(q.includeResolved) }, ...o }),
    add: (id: string, body: { body: string; fieldId?: string }, o?: RequestOptions) => this.h.data<FormComment>("POST", `/forms/${id}/comments`, { body, ...o }),
    resolve: (id: string, commentId: string, resolved = true, o?: RequestOptions) => this.h.data<FormComment>("PATCH", `/forms/${id}/comments/${commentId}`, { body: { resolved }, ...o }),
    delete: (id: string, commentId: string, o?: RequestOptions) => this.h.data<null>("DELETE", `/forms/${id}/comments/${commentId}`, o),
  };
  readonly logic = {
    list: (id: string, o?: RequestOptions) => this.h.data<LogicRule[]>("GET", `/forms/${id}/logic`, o),
    add: (id: string, rule: LogicRule, o?: RequestOptions) => this.h.data<unknown>("POST", `/forms/${id}/logic`, { body: rule, ...o }),
    update: (id: string, ruleId: string, patch: Partial<LogicRule>, o?: RequestOptions) => this.h.data<unknown>("PATCH", `/forms/${id}/logic/${ruleId}`, { body: patch, ...o }),
    delete: (id: string, ruleId: string, o?: RequestOptions) => this.h.data<unknown>("DELETE", `/forms/${id}/logic/${ruleId}`, o),
  };
}
