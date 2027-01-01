// Config as code: identity helpers. They are not generic on purpose: a literal passed to them is checked for unknown keys, so a typo is a compile error.
import type { EmbedOptions } from "./embed-types";
import type { components } from "./generated/definition";
import type { FormDefinition, ThemeOverrides } from "./resources/definition";
import type { UpsertFormInput } from "./resources/forms";

type Generated = components["schemas"]["FormDefinitionSchema"];
type StrictField = Generated["fields"][number];
/** A definition where an unknown key is a compile error. Generated from the schema the server validates with. */
export type StrictDefinition = Omit<Generated, "fields"> & { fields: (StrictField | (Omit<components["schemas"]["FieldDate"], "type"> & { type: "date_picker" }))[] };
export type FormConfig = Omit<UpsertFormInput, "definition"> & { slug: string; definition: StrictDefinition };
type LooseConfig = UpsertFormInput & { slug: string };
/** A form's `PUT /forms/by-slug` body, with its slug. A literal is checked key by key; a value already typed as the open FormDefinition is taken as it is. */
export function defineForm<D extends FormDefinition>(form: Omit<LooseConfig, "definition"> & { definition: string extends keyof D["fields"][number] ? D : never }): LooseConfig;
export function defineForm(form: FormConfig): FormConfig;
export function defineForm(form: unknown) { return form; }
/** Theme keys, for `definition.theme` or `themes.create`. */
export const defineTheme = (theme: ThemeOverrides): ThemeOverrides => theme;
/** The options of `FormFlow.createWidget(el, slug, options)` (embed.js). */
export const defineEmbedOptions = (options: EmbedOptions): EmbedOptions => options;
