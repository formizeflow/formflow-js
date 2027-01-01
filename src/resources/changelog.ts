import type { HttpClient, RequestOptions } from "../core";

export type ChangelogEntry = {
  /** Embed version, such as "2.7.19". */
  version: string; apiVersion: string; date: string; keysAdded: string[]; keysDeprecated: string[]; notes: string; docs: string;
  customerAsk?: { round: string; title: string };
};
/** Subresource Integrity of that version's embed.js (absent for builds older than 2.7.9): <script src=origin+path integrity=... crossorigin="anonymous">. */
export type EmbedSri = { sri?: { path: string; integrity: string } };
export type Changelog = { embedVersion: string; apiVersion: string; entries: (ChangelogEntry & EmbedSri)[] };

export class ChangelogResource {
  constructor(private readonly h: HttpClient) {}
  /** Releases newest first; `since` (an embed version) keeps only newer ones. */
  list(q?: { since?: string }, o?: RequestOptions) { return this.h.data<Changelog>("GET", "/changelog", { query: { since: q?.since }, ...o }); }
  subscription(o?: RequestOptions) { return this.h.data<{ email: boolean }>("GET", "/changelog/subscription", o); }
  /** Email owners, admins and developers when a changelog entry is published. */
  setSubscription(body: { email: boolean }, o?: RequestOptions) { return this.h.data<{ email: boolean }>("PUT", "/changelog/subscription", { body, ...o }); }
}
