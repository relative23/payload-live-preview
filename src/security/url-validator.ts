/**
 * URL safety validation.
 *
 * Single source of truth for URL-protocol decisions used by both the
 * inline runtime and the high-level client. The previous version of
 * this library had two implementations that subtly disagreed; this
 * module replaces both.
 *
 * Policy:
 *   - Allow only the protocols in `SAFE_PROTOCOLS`.
 *   - Reject every other protocol explicitly, including `javascript:`,
 *     `data:`, `vbscript:`, `file:`, `blob:`, and any custom scheme.
 *   - Empty strings are NOT considered safe (this is a tightening from
 *     the legacy behaviour and avoids producing `<a href="">` markup).
 *   - A value is read the way the URL parser reads it: tabs and newlines
 *     are dropped, and a backslash counts as a slash.
 *
 * @module @security/url-validator
 */

const SAFE_PROTOCOLS: ReadonlySet<string> = new Set(['http:', 'https:', 'mailto:', 'tel:']);

const RELATIVE_PATH = /^(?:\.{1,2}\/|[a-zA-Z0-9_-]+\/?)/;

// The URL parser treats `\` as `/` for special schemes, so `/\evil.com`
// resolves to another origin rather than to a same-origin path.
const PROTOCOL_RELATIVE = /^[\\/]{2}/;

/** The URL parser drops these anywhere in the input before it looks at anything. */
const PARSER_IGNORED = /[\t\n\r]/g;

/**
 * What is dropped from a value before it is read for a scheme: JavaScript's
 * whitespace, ASCII controls and the Unicode space and format ranges. The URL
 * parser keeps most of these, so `java script:` is a relative path to it; an
 * older parser reads a scheme through the gaps, and this stays at least as
 * strict as each of the two.
 */
/* eslint-disable no-control-regex -- ASCII controls are part of the class */
const SCHEME_GAPS = /[\s\u0000-\u001f\u180e\u2000-\u2029]/g;
/* eslint-enable no-control-regex */
const SCHEME = /^([a-z][a-z0-9+.-]*):/i;

/** Whether `value`, with the gaps closed, starts with a scheme the allow-list does not hold. */
function spellsUnsafeScheme(value: string): boolean {
  const scheme = SCHEME.exec(value.replace(SCHEME_GAPS, ''))?.[1];
  return scheme !== undefined && !SAFE_PROTOCOLS.has(`${scheme.toLowerCase()}:`);
}

/**
 * Returns `true` only when `url` is one of the explicitly allowed forms:
 *
 *   - Absolute URL with `http:`, `https:`, `mailto:`, or `tel:` protocol
 *   - Protocol-relative URL (`//example.com/...`)
 *   - Same-origin absolute path (`/foo`)
 *   - Hash or query fragment (`#section`, `?q=1`)
 *   - Plain relative path (`foo/bar`, `./foo`, `../foo`)
 */
export function isSafeUrl(url: unknown): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim().replace(PARSER_IGNORED, '');
  if (trimmed.length === 0) return false;

  // Same-document fragments and query-only URLs are always safe.
  if (trimmed.startsWith('#') || trimmed.startsWith('?')) return true;

  // Protocol-relative URLs inherit the page scheme; treat as safe.
  if (PROTOCOL_RELATIVE.test(trimmed)) return true;

  // Same-origin absolute paths are safe.
  if (trimmed.startsWith('/')) return true;

  // Try to parse as a fully qualified URL; fall back to a relative-path
  // heuristic if the input has no scheme at all.
  try {
    const parsed = new URL(trimmed);
    return SAFE_PROTOCOLS.has(parsed.protocol);
  } catch {
    return RELATIVE_PATH.test(trimmed) && !spellsUnsafeScheme(trimmed);
  }
}

/**
 * Returns `true` when the URL points to an external HTTP(S) origin.
 * Protocol-relative URLs (`//example.com/...`) count as external —
 * they resolve to another origin and need the same `noopener`
 * hardening as absolute ones.
 *
 * Used by renderers to decide whether to add `target="_blank"` and the
 * `noopener noreferrer` rel attributes to anchors. Inputs that fail
 * `isSafeUrl()` always return `false`.
 */
export function isExternalHttpUrl(url: string): boolean {
  if (!isSafeUrl(url)) return false;
  const trimmed = url.trim().replace(PARSER_IGNORED, '');
  return /^https?:\/\//i.test(trimmed) || PROTOCOL_RELATIVE.test(trimmed);
}

/**
 * The set of protocols this library considers safe. Exposed for tests
 * and consumer introspection; do not mutate.
 */
export const SAFE_URL_PROTOCOLS: ReadonlySet<string> = SAFE_PROTOCOLS;
