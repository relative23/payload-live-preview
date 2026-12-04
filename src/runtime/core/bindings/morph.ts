/**
 * Keyed DOM morph, the engine: edits a live element toward a freshly rendered
 * one while retaining compatible, paired live nodes. Those nodes keep their
 * live properties; an incompatible or unpaired node is replaced and loses
 * them. It pairs children by key or position, synchronises attributes with the
 * state exception and keeps focus across a retained move; which subtrees it
 * never enters is the coordinator's rule, handed in as
 * `MorphOptions.boundary` and defaulting to the package's (`isMorphBoundary`
 * in islands.ts). See ADR 0008, §9 for the line between the two. A custom
 * element is such a boundary unless both of its sides carry
 * `data-payload-morph` (§10).
 */

import { isMorphBoundary } from './islands';

/** Attributes the CMS controls only when the template names them (ADR 0008 §3). */
const STATE_ATTRIBUTES: ReadonlySet<string> = new Set(['open', 'value', 'checked', 'selected']);

/** Maximum element nesting depth reconciled in place; deeper subtrees replace directly. */
const MAX_MORPH_DEPTH = 256;

/** @beta */
export interface MorphOptions {
  /** Attributes that key child elements for pairing, tried in order; unkeyed children pair by position. */
  readonly keyAttributes: readonly string[];
  /** Called once per parent when two children share a key; the later ones pair by position. */
  readonly onDuplicateKey?: (parent: Element, key: string) => void;
  /** Elements whose attributes are synchronised but whose children are left alone (nested structural slots). */
  readonly retainChildrenOf?: (live: Element, rendered: Element) => boolean;
  /**
   * The ownership rule: a structurally compatible live/rendered pair for
   * which this returns `true` on both sides is retained whole and never
   * entered (ADR 0008 §4). The package's rule — custom elements, islands,
   * `contenteditable`, `data-payload-owned` — is the default. A supplied rule
   * replaces that default; compose it with the exported `isMorphBoundary`
   * predicate to add package-compatible boundaries.
   */
  readonly boundary?: (element: Element) => boolean;
  /**
   * Decides a live/rendered pair that are both boundaries: `true` keeps the
   * live one, after any handoff to its owner; `false` replaces it with the
   * rendered one. Without it every such pair is kept whole (ADR 0008 §4). The
   * package's coordinators hand in `retainIslandBoundary`, under which an
   * Astro island that still renders the same component takes the rendered
   * props through Astro's own handoff (ADR 0021).
   */
  readonly retainBoundary?: (live: Element, rendered: Element) => boolean;
}

/** Empty attribute values (boolean markers such as `data-payload-island`) are not keys. */
function keyOf(element: Element, options: MorphOptions): string | undefined {
  for (const attribute of options.keyAttributes) {
    const value = element.getAttribute(attribute);
    if (value !== null && value.length > 0) return `${attribute}=${value}`;
  }
  return undefined;
}

/** Whether `live` can be edited toward `rendered` instead of being replaced by it, under `boundary` (the package's rule by default). @internal */
export function isMorphCompatible(
  live: Element,
  rendered: Element,
  boundary: (element: Element) => boolean = isMorphBoundary,
): boolean {
  return (
    live.tagName === rendered.tagName &&
    live.namespaceURI === rendered.namespaceURI &&
    !boundary(live) &&
    !boundary(rendered)
  );
}

/**
 * Morph `live` toward `rendered`. Returns `live` when it was retained, or
 * `rendered` when the two are incompatible and the caller must replace.
 * `rendered` is consumed: its children may move into `live`.
 *
 * @beta
 */
export function morphElement(live: Element, rendered: Element, options: MorphOptions): Element {
  const focus = captureFocus(live);
  const result = morphElementNode(live, rendered, options, 0);
  restoreFocus(focus);
  return result;
}

function morphElementNode(
  live: Element,
  rendered: Element,
  options: MorphOptions,
  depth: number,
): Element {
  if (!sameKind(live, rendered)) return rendered;
  const boundary = options.boundary ?? isMorphBoundary;
  const liveBoundary = boundary(live);
  const renderedBoundary = boundary(rendered);
  if (liveBoundary || renderedBoundary) {
    if (!liveBoundary || !renderedBoundary) return rendered;
    return (options.retainBoundary?.(live, rendered) ?? true) ? live : rendered;
  }
  const retainChildren = options.retainChildrenOf?.(live, rendered) === true;
  if (!retainChildren && depth > MAX_MORPH_DEPTH) return rendered;
  syncAttributes(live, rendered);
  if (!retainChildren) {
    morphChildren(live, rendered, options, depth + 1);
  }
  return live;
}

/** Match attributes, except that state-bearing ones change only when `rendered` carries them. */
export function syncAttributes(live: Element, rendered: Element): void {
  for (const attribute of Array.from(live.attributes)) {
    if (rendered.hasAttribute(attribute.name)) continue;
    if (STATE_ATTRIBUTES.has(attribute.name.toLowerCase())) continue;
    live.removeAttribute(attribute.name);
  }
  for (const attribute of Array.from(rendered.attributes)) {
    if (live.getAttribute(attribute.name) !== attribute.value) {
      live.setAttribute(attribute.name, attribute.value);
    }
  }
}

function morphChildren(
  live: Element,
  rendered: Element,
  options: MorphOptions,
  depth: number,
): void {
  const liveKeyed = indexKeyed(live, options);
  const keyedElements = new Set<Node>(liveKeyed.values());
  const liveUnkeyed = Array.from(live.childNodes).filter((node) => !keyedElements.has(node));
  const claimed = new Set<Node>();
  const usedKeys = new Set<string>();
  const renderedNodes = Array.from(rendered.childNodes);
  let cursor: Node | null = live.firstChild;
  let unkeyedIndex = 0;

  const detachReplaced = (candidate: Node): void => {
    if (candidate === cursor) cursor = candidate.nextSibling;
    live.removeChild(candidate);
  };

  for (let i = 0; i < renderedNodes.length; i += 1) {
    const next = renderedNodes[i] as Node;
    let kept: Node | null = null;
    let key = next instanceof Element ? keyOf(next, options) : undefined;
    // A repeated key on the rendered side pairs positionally like a live duplicate.
    if (key !== undefined && usedKeys.has(key)) key = undefined;
    if (key !== undefined) {
      usedKeys.add(key);
      const candidate = liveKeyed.get(key);
      if (candidate !== undefined && !claimed.has(candidate)) {
        kept = reconcile(candidate, next, options, depth) === candidate ? candidate : null;
        // Detach an incompatible match and let the loop below place `next` at
        // `cursor`: replacing in place leaves a reordered key at its old slot.
        if (kept === null) detachReplaced(candidate);
      }
    } else {
      while (unkeyedIndex < liveUnkeyed.length) {
        const candidate = liveUnkeyed[unkeyedIndex] as Node;
        unkeyedIndex += 1;
        if (claimed.has(candidate)) continue;
        if (sameKind(candidate, next)) {
          kept = reconcile(candidate, next, options, depth) === candidate ? candidate : null;
          if (kept === null) detachReplaced(candidate);
          break;
        }
        if (candidate instanceof Element) {
          // `next` is a text/comment, or an element whose kind the following
          // rendered node matches: an insertion, so the live element stays for it.
          const following = renderedNodes[i + 1];
          if (
            !(next instanceof Element) ||
            (following !== undefined && sameKind(candidate, following))
          ) {
            unkeyedIndex -= 1;
            break;
          }
          detachReplaced(candidate);
          break;
        }
        if (!(next instanceof Element)) {
          // Text vs comment: replace rather than rewrite one node type's value into the other.
          detachReplaced(candidate);
          break;
        }
        // A surplus live text/comment before the element `next` needs; removed below.
      }
    }

    const node: Node = kept ?? next;
    claimed.add(node);
    // Whitespace-only text the template did not render is surplus. Stepping the
    // cursor over it keeps a retained element where it is: `insertBefore` on a
    // node already in the tree is a remove-and-insert, which blurs a focused input.
    while (cursor !== null && cursor !== node && !claimed.has(cursor) && isBlankText(cursor)) {
      cursor = cursor.nextSibling;
    }
    if (node !== cursor) live.insertBefore(node, cursor);
    cursor = node.nextSibling;
  }

  for (const child of Array.from(live.childNodes)) {
    if (!claimed.has(child)) child.remove();
  }
}

/** Retain `candidate` when it can be edited toward `next`; otherwise report `next`. */
function reconcile(candidate: Node, next: Node, options: MorphOptions, depth: number): Node {
  if (candidate instanceof Element && next instanceof Element) {
    return morphElementNode(candidate, next, options, depth);
  }
  if (candidate.nodeValue !== next.nodeValue) candidate.nodeValue = next.nodeValue;
  return candidate;
}

function isBlankText(node: Node): boolean {
  return node.nodeType === Node.TEXT_NODE && (node.nodeValue ?? '').trim().length === 0;
}

function sameKind(a: Node, b: Node): boolean {
  if (a.nodeType !== b.nodeType) return false;
  if (a instanceof Element && b instanceof Element) {
    return a.tagName === b.tagName && a.namespaceURI === b.namespaceURI;
  }
  return true;
}

/** First element per key; later duplicates are left as they are and pair positionally. */
function indexKeyed(parent: Element, options: MorphOptions): Map<string, Element> {
  const keyed = new Map<string, Element>();
  let duplicate: string | undefined;
  for (const child of Array.from(parent.children)) {
    const key = keyOf(child, options);
    if (key === undefined) continue;
    if (keyed.has(key)) {
      duplicate ??= key.slice(key.indexOf('=') + 1);
      continue;
    }
    keyed.set(key, child);
  }
  if (duplicate !== undefined) options.onDuplicateKey?.(parent, duplicate);
  return keyed;
}

/** @internal */
export interface FocusSnapshot {
  readonly element: HTMLElement;
  readonly selection: readonly [number | null, number | null] | null;
}

/**
 * A keyed move is a remove-and-insert, which blurs; remember what had focus.
 * The structural applier moves items itself and uses the same pair around
 * its commit, so a move it makes keeps focus the way a move the morph makes
 * does (ADR 0008 §1). @internal
 */
export function captureFocus(live: Element): FocusSnapshot | null {
  const active = live.ownerDocument.activeElement;
  if (!(active instanceof HTMLElement) || !live.contains(active)) return null;
  const selection =
    active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement
      ? ([active.selectionStart, active.selectionEnd] as const)
      : null;
  return { element: active, selection };
}

/** @internal */
export function restoreFocus(snapshot: FocusSnapshot | null): void {
  if (snapshot === null) return;
  const { element, selection } = snapshot;
  if (element.ownerDocument.activeElement === element || !element.isConnected) return;
  try {
    element.focus({ preventScroll: true });
    const [start, end] = selection ?? [null, null];
    if (start !== null && end !== null) {
      (element as HTMLInputElement).setSelectionRange(start, end);
    }
  } catch {
    // Not focusable any more; nothing to restore.
  }
}
