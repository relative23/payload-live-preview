/**
 * HTML sanitizer built on the host parser (`<template>`): allow-listed tags
 * and attributes, validated URLs, hardened external links, no `style`.
 * Needs a DOM; string-only sanitizers are historically brittle.
 */

import { warnOnce } from '@/runtime/types/dev-warning';
import { trustedHtml } from './trusted-types';
import { isSafeUrl, isExternalHttpUrl } from './url-validator';
import { reportDroppedAttribute } from './sanitizer-report';

declare const __INLINE_BUILD__: boolean | undefined;

/** Tags kept with their content. Others are unwrapped unless in `REMOVE_COMPLETELY`. */
const ALLOWED_TAGS: ReadonlySet<string> = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'strike',
  'mark',
  'small',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'dl',
  'dt',
  'dd',
  'blockquote',
  'code',
  'pre',
  'kbd',
  'samp',
  'var',
  'a',
  'span',
  'div',
  'section',
  'article',
  'aside',
  'header',
  'footer',
  'nav',
  'figure',
  'figcaption',
  'img',
  'picture',
  'source',
  'audio',
  'video',
  'sub',
  'sup',
  'hr',
  'time',
  'abbr',
  'cite',
  'q',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'caption',
  'colgroup',
  'col',
]);

/** Tags `allowFormControls` re-admits for author templates; `form` is deliberately not one. */
const FORM_CONTROLS: ReadonlySet<string> = new Set([
  'input',
  'button',
  'textarea',
  'select',
  'option',
  'label',
]);

/** Removed with their children: the content itself is the hazard. */
const REMOVE_COMPLETELY: ReadonlySet<string> = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'link',
  'meta',
  'base',
  'form',
  'input',
  'button',
  'select',
  'textarea',
  'svg',
  'math',
  'template',
  'frame',
  'frameset',
  'noframes',
  'noscript',
]);

const ATTR_GLOBAL: ReadonlySet<string> = new Set([
  'id',
  'class',
  'lang',
  'dir',
  'title',
  'role',
  'tabindex',
]);

const ATTR_ARIA_PREFIX = 'aria-';
const ATTR_DATA_PREFIX = 'data-';
const BINDING_DATA_PREFIX = 'data-payload-';

const ATTR_BY_TAG: Readonly<Record<string, ReadonlySet<string>>> = {
  a: new Set(['href', 'target', 'rel', 'download', 'hreflang', 'type']),
  img: new Set(['src', 'srcset', 'sizes', 'alt', 'width', 'height', 'loading', 'decoding']),
  picture: new Set([]),
  source: new Set(['src', 'srcset', 'sizes', 'type', 'media']),
  audio: new Set(['src', 'controls', 'autoplay', 'loop', 'muted', 'preload']),
  video: new Set([
    'src',
    'poster',
    'controls',
    'autoplay',
    'loop',
    'muted',
    'preload',
    'width',
    'height',
    'playsinline',
  ]),
  time: new Set(['datetime']),
  abbr: new Set(['title']),
  q: new Set(['cite']),
  blockquote: new Set(['cite']),
  table: new Set(['summary']),
  th: new Set(['colspan', 'rowspan', 'scope', 'headers', 'abbr']),
  td: new Set(['colspan', 'rowspan', 'headers']),
  col: new Set(['span']),
  colgroup: new Set(['span']),
  ol: new Set(['start', 'reversed', 'type']),
  li: new Set(['value']),
  code: new Set(['class']),
  pre: new Set(['class']),
};

// Checked however the attribute was admitted: `additionalAllowedAttributes` can re-admit the form ones.
const URL_ATTRIBUTES: ReadonlySet<string> = new Set([
  'href',
  'src',
  'cite',
  'poster',
  'action',
  'formaction',
]);

/** Parses `sanitizeHtml` spends before it gives up on an output that will not settle. */
const MAX_PASSES = 6;

// Numeric nodeType constants keep an injected SSR document independent of a
// browser-global `Node` constructor.
const ELEMENT_NODE = 1;
const COMMENT_NODE = 8;

/** Thrown by `sanitizeHtml()` without a `document`, or with one that cannot write what it cleaned. */
export class SanitizerEnvironmentError extends Error {
  override readonly name = 'SanitizerEnvironmentError';
}

/**
 * `'strict'` (default) strips `id`, `name` and `data-payload-*` and passes
 * other `data-*` only via `allowedDataAttributes`; `'compat'` keeps them.
 */
export type SanitizerPolicyMode = 'compat' | 'strict';

export interface SanitizeOptions {
  /** Overrides the module default set by `setSanitizerPolicy()`. */
  readonly policy?: SanitizerPolicyMode;
  /** `data-*` attributes (full names) that pass under `'strict'`; `data-payload-*` never does. */
  readonly allowedDataAttributes?: readonly string[];
  /**
   * Keep `input`, `button`, `textarea`, `select`, `option` and `label` — only
   * for markup the page author wrote, never for CMS content. `form`,
   * handlers, `style` and unsafe URLs stay dropped.
   */
  readonly allowFormControls?: boolean;
  /** Extra tags to allow. Lower-case, untrimmed. */
  readonly additionalAllowedTags?: readonly string[];
  /**
   * Extra per-tag attributes, lower-case. Cannot re-admit handlers, `style`, or —
   * under `'strict'` — `id`, `name` and `data-payload-*`; their URLs are checked.
   */
  readonly additionalAllowedAttributes?: Readonly<Record<string, readonly string[]>>;
  /**
   * The input is a page-author item template, so `'strict'` keeps the
   * applier's reconciliation attributes (`TEMPLATE_ATTRIBUTES`) and nothing
   * else — every other `data-payload-*` is still stripped, so a template can
   * never add a binding.
   */
  readonly templateMode?: boolean;
  /**
   * The DOM to parse with, for this call: an SSR document such as linkedom's
   * or jsdom's. Wins over the global `document`, and two callers with two
   * documents never share one.
   */
  readonly document?: SanitizerDocument;
}

/** What `templateMode` keeps under `'strict'`. */
const TEMPLATE_ATTRIBUTES: ReadonlySet<string> = new Set([
  'id',
  'name',
  'data-payload-key',
  'data-payload-morph',
  'data-payload-nested-key',
  'data-payload-nested-template',
]);

interface ResolvedPolicy {
  readonly allowedTags: ReadonlySet<string>;
  readonly allowFormControls: boolean;
  readonly templateMode: boolean;
  readonly mode: SanitizerPolicyMode;
  readonly allowedData: ReadonlySet<string>;
  readonly attrByTag: ReadonlyMap<string, ReadonlySet<string>>;
}

let defaultMode: SanitizerPolicyMode = 'strict';
const EMPTY_DATA_SET: ReadonlySet<string> = new Set();
// Lazy: a module-scope `Object.entries` call is a side effect bundlers keep.
let defaultAttrByTag: ReadonlyMap<string, ReadonlySet<string>> | undefined;

function baseAttrByTag(): ReadonlyMap<string, ReadonlySet<string>> {
  defaultAttrByTag ??= new Map(Object.entries(ATTR_BY_TAG));
  return defaultAttrByTag;
}

/**
 * The default for calls without an explicit `policy`, per package entry. A
 * runtime carries its own `sanitizerPolicy` and never writes here (ADR 0002).
 */
export function setSanitizerPolicy(mode: SanitizerPolicyMode): void {
  defaultMode = mode;
}

/** `instancePolicy` sits between a per-call `options.policy` and the process default. */
function resolvePolicy(
  options: SanitizeOptions | undefined,
  instancePolicy: SanitizerPolicyMode | undefined,
): ResolvedPolicy {
  const mode = options?.policy ?? instancePolicy ?? defaultMode;
  if (!options) {
    return {
      allowedTags: ALLOWED_TAGS,
      attrByTag: baseAttrByTag(),
      allowFormControls: false,
      templateMode: false,
      mode,
      allowedData: EMPTY_DATA_SET,
    };
  }
  const allowed = new Set(ALLOWED_TAGS);
  options.additionalAllowedTags?.forEach((tag) => allowed.add(tag));
  if (options.allowFormControls === true) for (const tag of FORM_CONTROLS) allowed.add(tag);
  const attrMap = new Map(baseAttrByTag());
  for (const [tag, attrs] of Object.entries(options.additionalAllowedAttributes ?? {})) {
    const merged = new Set(attrMap.get(tag));
    for (const attr of attrs) merged.add(attr);
    attrMap.set(tag, merged);
  }
  return {
    allowedTags: allowed,
    attrByTag: attrMap,
    allowFormControls: options.allowFormControls === true,
    templateMode: options.templateMode === true,
    mode,
    allowedData: new Set(options.allowedDataAttributes?.map((name) => name.toLowerCase())),
  };
}

/** The `Document` surface the sanitizer needs; jsdom, linkedom and happy-dom all provide it. */
export interface SanitizerDocument {
  createElement: (tagName: string) => {
    innerHTML: string;
    readonly content: ParentNode;
  };
}

/**
 * Sanitize `html`; malformed input is recovered by the parser first. The
 * result is a fixed point: sanitising it again changes nothing.
 *
 * @throws {SanitizerEnvironmentError} when no DOM is available.
 */
export function sanitizeHtml(html: string, options?: SanitizeOptions): string {
  return sanitizeHtmlWithPolicy(html, undefined, options);
}

/**
 * The runtime's entry: `policy` is one instance's, applied unless `options`
 * carry their own, so two clients on a page never share a policy through
 * this module. Not public — a direct caller has `options.policy`.
 */
export function sanitizeHtmlWithPolicy(
  html: string,
  policy: SanitizerPolicyMode | undefined,
  options?: SanitizeOptions,
): string {
  const doc = options?.document ?? resolveDocument();
  if (!doc) throw environmentError();
  if (html === '') return '';

  const resolved = resolvePolicy(options, policy);
  // Unwrapping an unknown tag can leave a tree no parser produces (an `a` in an
  // `a`), and the consumer's `innerHTML` rebuilds it as the parser would. So
  // what is written is parsed and sanitised again until a pass changes nothing
  // (ADR 0016, 2026-10-02): the string returned is the one the consumer gets.
  let markup = html;
  for (let pass = 0; pass < MAX_PASSES; pass += 1) {
    const template = doc.createElement('template');
    // The sanitizer's own parse is a sink too: under Trusted Types it needs the policy.
    template.innerHTML = trustedHtml(markup);
    // Read once, and never write the template back: linkedom's `content` is a
    // copy of the template's children, so the template still held the parse
    // and the input came back unsanitised (2.2.1).
    const fragment = template.content;
    sanitizeFragment(fragment, resolved);
    const written = serialize(fragment);
    if (written === markup) return written;
    markup = written;
  }
  warnOnce(
    'sanitizer-unsettled',
    `sanitizeHtml: the output did not settle after ${String(MAX_PASSES)} passes, so it returned an empty string (ADR 0016).`,
  );
  return '';
}

// Read the define at each branch rather than through a helper: a bundler
// folds the substituted literal in place, but will not inline a call, and the
// SSR-only class and override must not reach the browser runtime.
function environmentError(): Error {
  if (typeof __INLINE_BUILD__ !== 'undefined' && __INLINE_BUILD__) {
    return new Error('sanitizeHtml needs a DOM');
  }
  return new SanitizerEnvironmentError(
    'sanitizeHtml needs a DOM; pass one per call during SSR: { document } (linkedom, jsdom).',
  );
}

/**
 * Writes the cleaned nodes themselves, through an element of their own
 * document, where a browser keeps them inert. No such element, or one that does
 * not end up holding them, would write something else: refused, not returned.
 */
function serialize(fragment: ParentNode): string {
  const writer = fragment.ownerDocument?.createElement('div');
  if (writer === undefined) throw environmentError();
  const first = fragment.firstChild;
  writer.append(fragment);
  if (writer.firstChild !== first) throw environmentError();
  return writer.innerHTML;
}

function resolveDocument(): SanitizerDocument | undefined {
  if (typeof document === 'undefined') return undefined;
  return document;
}

/** Whether a call that names no document has one, the global: for callers that treat sanitizing as optional. */
export function hasSanitizerDocument(): boolean {
  return resolveDocument() !== undefined;
}

const MAX_DOM_DEPTH = 256;

function sanitizeFragment(root: ParentNode, policy: ResolvedPolicy): void {
  // Iterative walk with a fail-closed depth ceiling: deep SSR markup
  // (`jsdom`/`linkedom`) cannot overflow the call stack or serializer, and
  // subtrees past `MAX_DOM_DEPTH` are removed rather than left unsanitized.
  const stack: { node: ChildNode; depth: number }[] = [];
  const pushChildren = (parent: ParentNode, depth: number): void => {
    for (const child of Array.from(parent.childNodes)) {
      stack.push({ node: child, depth });
    }
  };
  pushChildren(root, 1);

  for (let frame = stack.pop(); frame !== undefined; frame = stack.pop()) {
    const { node, depth } = frame;
    if (node.nodeType !== ELEMENT_NODE) {
      if (node.nodeType === COMMENT_NODE) node.remove();
      continue;
    }
    const element = node as Element;
    const tag = element.tagName.toLowerCase();

    if (
      depth > MAX_DOM_DEPTH ||
      (REMOVE_COMPLETELY.has(tag) && !(policy.allowFormControls && FORM_CONTROLS.has(tag)))
    ) {
      element.remove();
      continue;
    }

    if (!policy.allowedTags.has(tag)) {
      pushChildren(element, depth + 1);
      element.replaceWith(...element.childNodes);
      continue;
    }

    sanitizeAttributes(element, tag, policy);
    if (tag === 'a') hardenAnchor(element);
    pushChildren(element, depth + 1);
  }
}

function sanitizeAttributes(element: Element, tag: string, policy: ResolvedPolicy): void {
  const tagAttrs = policy.attrByTag.get(tag);

  for (const attr of Array.from(element.attributes)) {
    const name = attr.name.toLowerCase();
    if (name.startsWith('on') || name === 'style') {
      element.removeAttribute(attr.name);
      continue;
    }
    // A parsed element's `is` value is immutable and the serialiser writes it
    // back even after the attribute is gone, so removing it would hand the
    // re-parse the page's customised built-in by name. Emptied instead: an
    // empty `is` names nothing (docs/security.md §5c).
    if (name === 'is') {
      element.setAttribute('is', '');
      continue;
    }
    if (policy.mode === 'strict') {
      if (policy.templateMode && TEMPLATE_ATTRIBUTES.has(name)) continue;
      // DOM clobbering and binding injection (docs/security.md §5c). Checked
      // before the allow-list so an extension cannot re-admit them.
      if (name === 'id' || name === 'name' || name.startsWith(BINDING_DATA_PREFIX)) {
        element.removeAttribute(attr.name);
        // `compat` kept `name` only where a per-tag list allowed it, so only
        // there did the upgrade change anything to report.
        if (name !== 'name' || tagAttrs?.has(name) === true) reportDroppedAttribute(name);
        continue;
      }
      if (name.startsWith(ATTR_DATA_PREFIX)) {
        if (!policy.allowedData.has(name)) {
          element.removeAttribute(attr.name);
          reportDroppedAttribute(name);
        }
        continue;
      }
      if (ATTR_GLOBAL.has(name) || name.startsWith(ATTR_ARIA_PREFIX)) continue;
    } else if (
      ATTR_GLOBAL.has(name) ||
      name.startsWith(ATTR_ARIA_PREFIX) ||
      name.startsWith(ATTR_DATA_PREFIX)
    ) {
      continue;
    }
    if (tagAttrs?.has(name)) {
      if (URL_ATTRIBUTES.has(name) && !isSafeUrl(attr.value)) {
        element.removeAttribute(attr.name);
      } else if (name === 'srcset' && !isSafeSrcset(attr.value)) {
        element.removeAttribute(attr.name);
      } else if (name === 'ping' && !attr.value.trim().split(/\s+/u).every(isSafeUrl)) {
        // `ping` is a list of URLs; one unsafe target refuses the attribute.
        element.removeAttribute(attr.name);
      }
      continue;
    }
    element.removeAttribute(attr.name);
  }
}

/**
 * Every `srcset` candidate must pass per the WHATWG candidate grammar: commas
 * inside a URL (e.g. CDN transforms like `c_fill,ar:16/a.jpg 800w`) stay part
 * of that URL, while a comma ending a URL or following a descriptor starts the
 * next candidate. Each URL and whole candidate slice is checked against
 * `isSafeUrl` so schemes spelled across whitespace are refused too.
 */
function isSafeSrcset(value: string): boolean {
  const srcsetUrl = /[^\s,][^\s]*/gu;
  for (let pos = 0; ;) {
    srcsetUrl.lastIndex = pos;
    const match = srcsetUrl.exec(value);
    if (match === null) return true;
    const [token] = match;
    const afterUrl = srcsetUrl.lastIndex;
    if (token.endsWith(',')) {
      if (!isSafeUrl(token)) return false;
      pos = afterUrl;
    } else {
      const comma = value.indexOf(',', afterUrl);
      if (comma === -1) return isSafeUrl(token) && isSafeUrl(value.slice(match.index));
      if (!isSafeUrl(token) || !isSafeUrl(value.slice(match.index, comma))) return false;
      pos = comma + 1;
    }
  }
}

function hardenAnchor(anchor: Element): void {
  const href = anchor.getAttribute('href');
  if (href === null || !isExternalHttpUrl(href)) return;
  // Keep benign link relations (`nofollow`, `sponsored`, …), drop `opener`, and enforce hardening.
  const tokens: string[] = [];
  const seen = new Set<string>(['opener']);
  for (const token of (anchor.getAttribute('rel') ?? '').split(/\s/u)) {
    const lower = token.toLowerCase();
    if (lower.length === 0 || seen.has(lower)) continue;
    seen.add(lower);
    tokens.push(lower);
  }
  for (const required of ['noopener', 'noreferrer']) {
    if (!seen.has(required)) tokens.push(required);
  }
  anchor.setAttribute('rel', tokens.join(' '));
  if (!anchor.hasAttribute('target')) anchor.setAttribute('target', '_blank');
}

/** The built-in allow-lists, for documentation and tests. */
export const SANITIZER_POLICY = Object.freeze({
  allowedTags: ALLOWED_TAGS,
  removeCompletely: REMOVE_COMPLETELY,
  globalAttributes: ATTR_GLOBAL,
  attributesByTag: ATTR_BY_TAG,
  urlAttributes: URL_ATTRIBUTES,
});
