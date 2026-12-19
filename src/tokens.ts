/**
 * Signed values for embeds. WebCrypto only; the server and your backend use the same code.
 *  - Submission token: JWT (HS256) that onSubmit hands your page, verified offline with your workspace identity secret.
 *  - Hidden values: HMAC over the hidden values your page passes, so a visitor cannot change them in the browser.
 * Both keys are derived from the identity secret with a purpose label, so the uid signature (a bare HMAC of the uid) can never double as either.
 */
const enc = new TextEncoder();
const dec = new TextDecoder();

const b64u = (b: ArrayBuffer | Uint8Array): string => {
  const u = b instanceof Uint8Array ? b : new Uint8Array(b);
  let s = ""; for (const x of u) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64u = (s: string): Uint8Array => {
  const p = s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4);
  const bin = atob(p); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};
const hex = (b: ArrayBuffer): string => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
const same = (a: string, b: string): boolean => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

async function hmac(key: string | ArrayBuffer, msg: string): Promise<ArrayBuffer> {
  const k = await crypto.subtle.importKey("raw", typeof key === "string" ? enc.encode(key) : key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", k, enc.encode(msg));
}
const purposeKey = async (secret: string, purpose: string): Promise<string> => hex(await hmac(secret, `formize:${purpose}:v1`));

/** An answer to a choice question when the token was made with labels (expand=choices). */
export type TokenChoice = { id: string; label: string };
export type SubmissionTokenClaims = {
  answers: Record<string, unknown>;
  formId: string; versionId: string; submissionId: string;
  /** Hidden values the form carried, and which of them the host signed (hiddenSignature verified). */
  hidden?: Record<string, string>; hiddenVerified?: boolean;
  iat: number; exp: number;
};

/** Default lifetime of a submission token: 10 minutes. */
export const SUBMISSION_TOKEN_TTL_SEC = 600;

export async function signSubmissionToken(secret: string, claims: Omit<SubmissionTokenClaims, "iat" | "exp"> & { iat?: number; exp?: number }, nowSec = Math.floor(Date.now() / 1000)): Promise<string> {
  const iat = claims.iat ?? nowSec;
  const body = { ...claims, iat, exp: claims.exp ?? iat + SUBMISSION_TOKEN_TTL_SEC };
  const head = b64u(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" }))), payload = b64u(enc.encode(JSON.stringify(body)));
  return `${head}.${payload}.${b64u(await hmac(await purposeKey(secret, "submission-token"), `${head}.${payload}`))}`;
}

/**
 * Verify a token from `onSubmit` offline. Resolves the claims, or null when the signature, algorithm or expiry is wrong.
 * `secret` is your workspace identity secret. Pass `expect` to also pin the form or submission.
 */
export async function verifySubmissionToken(token: string | null | undefined, secret: string, expect: { formId?: string; submissionId?: string } = {}, nowSec = Math.floor(Date.now() / 1000)): Promise<SubmissionTokenClaims | null> {
  const parts = typeof token === "string" ? token.split(".") : [];
  if (parts.length !== 3) return null;
  try {
    const head = JSON.parse(dec.decode(unb64u(parts[0]))) as { alg?: string };
    if (head.alg !== "HS256") return null; // never trust the token's own choice of algorithm
    const expected = b64u(await hmac(await purposeKey(secret, "submission-token"), `${parts[0]}.${parts[1]}`));
    if (!same(expected, parts[2])) return null;
    const c = JSON.parse(dec.decode(unb64u(parts[1]))) as SubmissionTokenClaims;
    if (typeof c.exp !== "number" || typeof c.iat !== "number" || c.exp <= nowSec) return null;
    if (expect.formId && c.formId !== expect.formId) return null;
    if (expect.submissionId && c.submissionId !== expect.submissionId) return null;
    return c;
  } catch { return null; }
}

/** The exact text that is signed: keys sorted, values as strings. */
const hiddenMessage = (hidden: Record<string, string | number | boolean>): string =>
  JSON.stringify(Object.keys(hidden).sort().map((k) => [k, String(hidden[k])]));

/** Sign the hidden values your page passes to the embed: `hidden: values, hiddenSignature: await signHiddenValues(secret, values)`. Run on your server. */
export async function signHiddenValues(secret: string, hidden: Record<string, string | number | boolean>): Promise<string> {
  return hex(await hmac(await purposeKey(secret, "hidden"), hiddenMessage(hidden)));
}

export async function verifyHiddenValues(secret: string, hidden: Record<string, string | number | boolean>, signature: string | undefined): Promise<boolean> {
  if (!signature || !/^[0-9a-f]{64}$/i.test(signature) || !Object.keys(hidden).length) return false;
  return same(await signHiddenValues(secret, hidden), signature.toLowerCase());
}
