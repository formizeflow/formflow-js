import type { HttpClient, RequestOptions } from "../core";
import type { Theme } from "./definition";

export type ThemeRecord = { id: string; name: string; builtIn: boolean; definition: Theme };

export class ThemesResource {
  constructor(private readonly h: HttpClient) {}
  /** Presets plus the workspace's saved themes. */
  list(o?: RequestOptions) { return this.h.data<ThemeRecord[]>("GET", "/themes", o); }
  /** Built-in presets only. Use the id as a form's `themeId`. */
  presets(o?: RequestOptions) { return this.h.data<ThemeRecord[]>("GET", "/themes/presets", o); }
  /** Proposes a theme from a public page's CSS custom properties, fonts and radius. Saves nothing; `found` lists what was read. */
  fromUrl(url: string, o?: RequestOptions) { return this.h.data<{ theme: Theme; found: string[] }>("POST", "/themes/from-url", { body: { url }, ...o }); }
  /** Creates a theme from shadcn/Tailwind CSS (`:root` and `.dark` blocks of HSL, hex or oklch variables). `dryRun` returns it without saving. */
  fromCss(body: { css: string; name?: string }, o?: RequestOptions & { dryRun?: boolean }) { const { dryRun, ...rest } = o ?? {}; return this.h.data<{ name: string; definition: Theme; found: string[]; /** Which selector (and at-rule path) each mapped token came from, e.g. { light: { primary: ":root (@layer base)" }, dark: {...} }. */ sources: { light: Record<string, string>; dark: Record<string, string> }; id?: string }>("POST", "/themes/from-css", { body, ...(dryRun ? { query: { dryRun: 1 } } : {}), ...rest }); }
  get(id: string, o?: RequestOptions) { return this.h.data<ThemeRecord>("GET", `/themes/${id}`, o); }
  create(body: { name: string; definition: Theme }, o?: RequestOptions) { return this.h.data<ThemeRecord>("POST", "/themes", { body, ...o }); }
  update(id: string, body: { name?: string; definition?: Theme }, o?: RequestOptions) { return this.h.data<ThemeRecord>("PATCH", `/themes/${id}`, { body, ...o }); }
  delete(id: string, o?: RequestOptions) { return this.h.data<null>("DELETE", `/themes/${id}`, o); }
}
