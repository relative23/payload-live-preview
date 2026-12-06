/**
 * Field-path resolution for bindings and sibling-field metadata, prototype-safe,
 * and the identity of everything one binding renders — which is the same
 * question one step later, because the siblings are part of the answer.
 */

import { lruSet } from '../lru';
import type { CachedElement } from '../types';
import { valueIdentity } from './value-identity';

const BLOCKED_KEYS: ReadonlySet<string> = new Set(['__proto__', 'prototype', 'constructor']);

/**
 * More paths than a page binds. Past it the oldest leave first, read since or
 * not, and cost one split when they return. A hit is not touched (ADR 0003
 * §3): every binding below a changed field reads the map on every message.
 */
const KEPT_PATHS = 20_000;
const segmentsByPath = new Map<string, readonly string[]>();

/**
 * The segments of a dotted path, split once and kept: a message reads every
 * binding below the field that changed, and a page names the same paths from
 * one message to the next.
 */
export function pathSegments(path: string): readonly string[] {
  return segmentsByPath.get(path) ?? lruSet(segmentsByPath, path, path.split('.'), KEPT_PATHS);
}

/**
 * Resolve a dotted field path, preferring a `_<locale>` suffix when one is
 * active. Prototype-chain properties and pollution-prone segments never resolve.
 */
export function resolveFieldValue(
  fields: Record<string, unknown>,
  path: string,
  locale: string | undefined,
  preferLocale = false,
): unknown {
  if (preferLocale && locale !== undefined) {
    const localized = readOwn(fields, `${path}_${locale}`);
    if (localized !== undefined) return localized;
  }
  const direct = readOwn(fields, path);
  if (direct !== undefined) return direct;

  if (path.includes('.')) {
    let current: unknown = fields;
    let resolved = true;
    for (const segment of pathSegments(path)) {
      if (BLOCKED_KEYS.has(segment) || current === null || typeof current !== 'object') {
        resolved = false;
        break;
      }
      current = readOwn(current as Record<string, unknown>, segment);
      if (current === undefined) {
        resolved = false;
        break;
      }
    }
    if (resolved) return current;
  }

  return locale === undefined ? undefined : readOwn(fields, `${path}_${locale}`);
}

function readOwn(object: Record<string, unknown>, key: string): unknown {
  if (BLOCKED_KEYS.has(key) || !Object.prototype.hasOwnProperty.call(object, key)) {
    return undefined;
  }
  return object[key];
}

/**
 * The value a binding renders. A binding that names its own locale reads that
 * locale and nothing else; one that does not falls back to the message locale.
 */
export function bindingValue(
  fields: Record<string, unknown>,
  target: { readonly locale?: string | undefined },
  fieldName: string,
  fallbackLocale: string | undefined,
): unknown {
  return resolveFieldValue(
    fields,
    fieldName,
    target.locale ?? fallbackLocale,
    target.locale !== undefined,
  );
}

/**
 * Identity of everything a binding renders: its value, any sibling
 * href/src/alt fields, and the format and locale the renderer writes it in.
 */
export function bindingIdentity(
  target: CachedElement,
  value: unknown,
  fields: Record<string, unknown>,
  locale: string | undefined,
): string | undefined {
  const own = valueIdentity(value);
  if (own === undefined) return undefined;
  const siblings = [target.hrefField, target.srcField, target.altField];
  // The same 12.34 is a new write under `number:2` or `de-DE`.
  let combined = writtenAs(target.format, target.locale ?? locale) + own;
  for (const sibling of siblings) {
    if (sibling === undefined || sibling.length === 0) continue;
    const resolved = bindingValue(fields, target, sibling, locale);
    const identity = valueIdentity(resolved);
    if (identity === undefined) return undefined;
    combined += `|${sibling}=${identity}`;
  }
  return combined;
}

let keptFormat: string | undefined;
let keptLocale: string | undefined;
let keptWrittenAs = JSON.stringify([keptFormat, keptLocale]);

/**
 * A format and a locale as one text. JSON keeps the two apart from each other
 * and from the value, whatever they contain; the text of the last pair is
 * kept, because most bindings of a message share both.
 */
function writtenAs(format: string | undefined, locale: string | undefined): string {
  if (format !== keptFormat || locale !== keptLocale) {
    keptFormat = format;
    keptLocale = locale;
    keptWrittenAs = JSON.stringify([format, locale]);
  }
  return keptWrittenAs;
}
