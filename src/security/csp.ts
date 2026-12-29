/**
 * Content-Security-Policy helpers.
 *
 * Two responsibilities:
 *
 *   1. Generate cryptographic nonces so consumers can opt into a strict
 *      `script-src 'nonce-...'` policy and avoid `'unsafe-inline'`.
 *   2. Build the `frame-ancestors` directive value, restricting which
 *      origins may embed the preview page in an iframe.
 *
 * Both functions are isomorphic — they work in browsers, Node, and
 * edge runtimes that expose Web Crypto via `globalThis.crypto`.
 *
 * @module @security/csp
 */

/**
 * Default byte-length for nonces. 16 bytes → 22 base64url characters,
 * which exceeds the 128-bit entropy threshold recommended by OWASP.
 */
const DEFAULT_NONCE_BYTES = 16;

/** CSP3's exact whitespace set: HTAB, LF, FF, CR, and SPACE. */
const CSP_ASCII_WHITESPACE = /[\t\n\f\r ]+/;

/** Reads one code unit; an index past the end yields NaN, which matches nothing. */
function isCspWhitespace(value: string, index: number): boolean {
  const code = value.charCodeAt(index);
  return code === 9 || code === 10 || code === 12 || code === 13 || code === 32;
}

/**
 * Trim CSP whitespace by scanning from both ends.
 *
 * The obvious `/^\s+|\s+$/` is superlinear by construction: for a long run the
 * trailing alternative is retried at every position. V8 happens to optimise the
 * shape away, but this header can come from a consumer's own response and this
 * module runs in every engine, so the guarantee has to come from the algorithm
 * rather than from one engine's optimiser.
 */
function trimCspWhitespace(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && isCspWhitespace(value, start)) start += 1;
  while (end > start && isCspWhitespace(value, end - 1)) end -= 1;
  return start === 0 && end === value.length ? value : value.slice(start, end);
}

/** CSP names are ASCII strings; Unicode case folding must not create directives. */
function asciiLowercase(value: string): string {
  return value.replace(/[A-Z]/g, (character) => character.toLowerCase());
}

/**
 * Minimal Web-Crypto surface area we actually call. The full `Crypto`
 * type drags in browser-only declarations that don't typecheck cleanly
 * against Node's `webcrypto` shape — this narrower interface accepts
 * both without an unsafe cast.
 */
interface WebCryptoLike {
  getRandomValues: <T extends ArrayBufferView | null>(array: T) => T;
}

let cryptoOverride: WebCryptoLike | undefined;

/**
 * Inject a Web Crypto implementation to use when `globalThis.crypto`
 * is unavailable.
 *
 * Node.js exposed `globalThis.crypto` globally starting with v19. On
 * Node 18 (still LTS at time of writing) consumers can flip the
 * `--experimental-global-webcrypto` flag *or* call this function once
 * at startup:
 *
 *   ```ts
 *   import { webcrypto } from 'node:crypto';
 *   import { setCspCrypto } from 'payload-live-preview';
 *   setCspCrypto(webcrypto as { getRandomValues: typeof webcrypto.getRandomValues });
 *   ```
 *
 * Browser bundles never need to call this — `globalThis.crypto` is
 * always present there, and the override only matters when the global
 * is missing.
 *
 * Pass `null` to clear a previous override (mostly useful for tests).
 */
export function setCspCrypto(crypto: WebCryptoLike | null): void {
  cryptoOverride = crypto ?? undefined;
}

/**
 * Generate a base64url-encoded cryptographic nonce.
 *
 * Uses `crypto.getRandomValues` everywhere — falls back to throwing
 * if no Web Crypto implementation is available, because a predictable
 * nonce would silently defeat the entire CSP.
 *
 * @param bytes Number of random bytes (defaults to 16 → 128-bit entropy).
 */
export function generateCspNonce(bytes: number = DEFAULT_NONCE_BYTES): string {
  if (!Number.isInteger(bytes) || bytes < 8) {
    throw new RangeError(`generateCspNonce: bytes must be an integer >= 8, got ${String(bytes)}`);
  }
  const crypto = resolveCrypto();
  if (!crypto) {
    throw new Error(
      'generateCspNonce: Web Crypto is unavailable. On Node 18 call setCspCrypto(webcrypto) ' +
        "once at startup, or run with --experimental-global-webcrypto. We won't fabricate " +
        'a predictable nonce — that would silently defeat the entire CSP.',
    );
  }
  const buffer = new Uint8Array(bytes);
  crypto.getRandomValues(buffer);
  return base64UrlEncode(buffer);
}

function resolveCrypto(): WebCryptoLike | undefined {
  if (cryptoOverride?.getRandomValues) return cryptoOverride;
  const fromGlobal = (globalThis as { crypto?: WebCryptoLike }).crypto;
  if (fromGlobal?.getRandomValues) return fromGlobal;
  return undefined;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const base64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return base64.replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

/**
 * Sources allowed in the `frame-ancestors` directive.
 *
 * Conceptually a union of `'self'`, `'none'`, or an explicit origin
 * string. TypeScript collapses literal-vs-string unions, so we expose
 * a `string` alias and document the special values.
 */
export type FrameAncestorSource = string;

export interface FrameAncestorsOptions {
  readonly self?: boolean;
  readonly origins?: readonly string[];
  readonly allowNone?: boolean;
}

/**
 * Build the value for `frame-ancestors` in a `Content-Security-Policy`
 * header.
 *
 * Returns `'none'` if `allowNone: true` and no other sources are
 * provided. Otherwise concatenates `'self'` (if requested) with the
 * given origins, deduplicating and trimming entries.
 *
 * @example
 *   `frame-ancestors ${buildFrameAncestors({ self: true, origins: [adminUrl] })}`
 */
export function buildFrameAncestors(options: FrameAncestorsOptions = {}): string {
  const { self = true, origins = [], allowNone = false } = options;
  const seen = new Set<string>();
  const out: FrameAncestorSource[] = [];
  if (allowNone && !self && origins.length === 0) return "'none'";
  if (self) {
    out.push("'self'");
    seen.add("'self'");
  }
  for (const origin of origins) {
    const trimmed = origin.trim();
    if (trimmed.length === 0 || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out.length > 0 ? out.join(' ') : "'none'";
}

/**
 * Build a `script-src` value that permits a single nonce plus optional
 * extra sources.
 *
 * `'strict-dynamic'` is **opt-in**: under CSP 3 it makes browsers
 * ignore `'self'` and every host source in the directive, so any
 * parser-inserted script without a nonce (framework hydration scripts,
 * consumer `<script>` tags) would be blocked. Only enable it when every
 * script on the page carries the nonce.
 */
export function buildScriptSrcWithNonce(
  nonce: string,
  options: {
    readonly self?: boolean;
    readonly extra?: readonly string[];
    readonly strictDynamic?: boolean;
  } = {},
): string {
  if (nonce.length === 0) throw new RangeError('buildScriptSrcWithNonce: nonce is empty');
  const { self = true, extra = [], strictDynamic = false } = options;
  const parts: string[] = [];
  if (self) parts.push("'self'");
  parts.push(`'nonce-${nonce}'`);
  if (strictDynamic) parts.push("'strict-dynamic'");
  for (const e of extra) {
    const trimmed = e.trim();
    if (trimmed.length > 0) parts.push(trimmed);
  }
  return parts.join(' ');
}

/**
 * How a directive is merged into an existing CSP header value.
 *
 *   - `union` (default) — the new sources are added to what applies
 *     today (deduplicated): the directive's own sources, or those of its
 *     fallback when the policy does not have it. An existing `'none'` is
 *     dropped when real sources are added, since `'none'` may not be
 *     combined with other sources. A nonce or hash is left out where
 *     `'unsafe-inline'` lets every inline script run, unless the addition
 *     carries `'strict-dynamic'`: beside a nonce browsers ignore it.
 *   - `replace` — the new value overwrites the existing directive.
 */
export interface CspDirectiveMerge {
  readonly value: string;
  readonly mode?: 'union' | 'replace';
}

/**
 * Where a browser looks, in order, for a fetch directive the policy does not have (CSP3 §6.8.3).
 * A merge that adds the directive must start from that value: otherwise it drops what the page
 * allowed and allows what the page did not. A `Map`, so a name such as `__proto__` finds nothing.
 */
const FETCH_FALLBACKS: ReadonlyMap<string, readonly string[]> = new Map([
  ['child-src', ['default-src']],
  ['connect-src', ['default-src']],
  ['font-src', ['default-src']],
  ['frame-src', ['child-src', 'default-src']],
  ['img-src', ['default-src']],
  ['manifest-src', ['default-src']],
  ['media-src', ['default-src']],
  ['object-src', ['default-src']],
  ['script-src', ['default-src']],
  ['script-src-elem', ['script-src', 'default-src']],
  ['script-src-attr', ['script-src', 'default-src']],
  ['style-src', ['default-src']],
  ['style-src-elem', ['style-src', 'default-src']],
  ['style-src-attr', ['style-src', 'default-src']],
  ['worker-src', ['child-src', 'script-src', 'default-src']],
]);

/**
 * The nonce-source and hash-source grammar (CSP3 §2.3.1), matched after ASCII lowercasing.
 * A browser drops a malformed source, so only the well-formed shape counts.
 */
const NONCE_OR_HASH_SOURCE = /^'(?:nonce|sha256|sha384|sha512)-[a-z0-9+/_-]+={0,2}'$/;

function isNonceOrHash(token: string): boolean {
  return NONCE_OR_HASH_SOURCE.test(asciiLowercase(token));
}

function isStrictDynamic(token: string): boolean {
  return asciiLowercase(token) === "'strict-dynamic'";
}

/**
 * Whether a source list lets every inline script or style run (CSP3, "Does a source list
 * allow all inline behavior for type?"): it holds `'unsafe-inline'` and no nonce or hash,
 * nor the `'strict-dynamic'` that switches it off for scripts. In a style list that keyword
 * means nothing, so counting it there only keeps a nonce the policy then needs anyway.
 */
function allowsAllInline(tokens: readonly string[]): boolean {
  if (tokens.some((token) => isNonceOrHash(token) || isStrictDynamic(token))) return false;
  return tokens.some((token) => asciiLowercase(token) === "'unsafe-inline'");
}

function fallbackValue(name: string, directives: ReadonlyMap<string, string>): string | undefined {
  const chain = FETCH_FALLBACKS.get(name);
  if (chain === undefined) return undefined;
  for (const fallback of chain) {
    const value = directives.get(fallback);
    if (value !== undefined) return value;
  }
  return undefined;
}

/**
 * Merge directives into an existing `Content-Security-Policy` header
 * value without clobbering what a consumer (or another middleware)
 * already configured. Directives not mentioned in `additions` pass
 * through untouched; new directives are appended. Existing policy parsing
 * follows CSP3's ASCII-whitespace and first-duplicate-wins rules.
 *
 * A header may hold several policies, separated by commas. A browser
 * enforces each, so each is merged. A union into `script-src` also reaches
 * a `script-src-elem` the policy has.
 *
 * This is the single CSP-merge implementation shared by every adapter.
 */
export function mergeCspHeader(
  existing: string,
  additions: Readonly<Record<string, string | CspDirectiveMerge>>,
): string {
  const policies = existing.split(',').filter((policy) => policy.trim().length > 0);
  if (policies.length === 0) return mergeCspPolicy('', additions);
  return policies.map((policy) => mergeCspPolicy(policy, additions)).join(', ');
}

/** One addition into one directive, in place: a union with what applies there today, or a replace. */
function mergeDirective(
  directives: Map<string, string>,
  name: string,
  addition: CspDirectiveMerge,
): void {
  const current = directives.get(name) ?? fallbackValue(name, directives);
  if (addition.mode === 'replace' || current === undefined || current.length === 0) {
    directives.set(name, addition.value);
    return;
  }
  const existingTokens = current.split(CSP_ASCII_WHITESPACE);
  let addedTokens = addition.value.split(CSP_ASCII_WHITESPACE);
  // A nonce or hash here would block the page's inline code, and the inline code it was
  // meant for runs under 'unsafe-inline' anyway. An addition carrying 'strict-dynamic'
  // asks to trust the nonce alone, so it keeps both.
  if (allowsAllInline(existingTokens) && !addedTokens.some(isStrictDynamic)) {
    addedTokens = addedTokens.filter((token) => !isNonceOrHash(token));
  }
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const token of [...existingTokens, ...addedTokens]) {
    if (token.length === 0 || seen.has(token)) continue;
    seen.add(token);
    merged.push(token);
  }
  // `'none'` cannot coexist with other sources.
  const withoutNone = merged.filter((token) => token !== "'none'");
  directives.set(name, (withoutNone.length > 0 ? withoutNone : merged).join(' '));
}

function mergeCspPolicy(
  existing: string,
  additions: Readonly<Record<string, string | CspDirectiveMerge>>,
): string {
  const directives = new Map<string, string>();
  for (const part of existing.split(';')) {
    const trimmed = trimCspWhitespace(part);
    if (trimmed.length === 0) continue;
    const whitespaceIndex = trimmed.search(CSP_ASCII_WHITESPACE);
    const name = asciiLowercase(whitespaceIndex < 0 ? trimmed : trimmed.slice(0, whitespaceIndex));
    // CSP3 §2.2.1: a user agent ignores later duplicates, so a looser
    // duplicate must not become the policy that is serialized.
    if (directives.has(name)) continue;
    const value = whitespaceIndex < 0 ? '' : trimCspWhitespace(trimmed.slice(whitespaceIndex));
    directives.set(name, value);
  }

  for (const [rawName, rawAddition] of Object.entries(additions)) {
    const name = asciiLowercase(rawName);
    const addition: CspDirectiveMerge =
      typeof rawAddition === 'string' ? { value: rawAddition } : rawAddition;
    mergeDirective(directives, name, addition);
    // A browser asks the policy's own script-src-elem, not script-src, for every script
    // element, so a union into script-src alone would never reach them. A replace stays put.
    if (name === 'script-src' && addition.mode !== 'replace' && directives.has('script-src-elem')) {
      mergeDirective(directives, 'script-src-elem', addition);
    }
  }

  const out: string[] = [];
  for (const [name, value] of directives) {
    out.push(value.length === 0 ? name : `${name} ${value}`);
  }
  return out.join('; ');
}
