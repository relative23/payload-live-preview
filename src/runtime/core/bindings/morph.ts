/**
 * Keyed DOM morph, the engine: edits a live element toward a freshly rendered
 * one while retaining compatible, paired live nodes. Those nodes keep their
 * live properties; an incompatible or unpaired node is replaced and loses
 * them. Children pair by key, and the rest in order (ADR 0008 §11). The engine
 * synchronises attributes with the state exception and keeps focus across a
 * retained move; which subtrees it never enters is the coordinator's rule,
 * handed in as `MorphOptions.boundary` and defaulting to the package's
 * (`isMorphBoundary` in islands.ts, §9). A custom element is such a boundary
 * unless both of its sides carry `data-payload-morph` (§10).
 */

import { isMorphBoundary, OWNED_ATTRIBUTE } from './islands';

/** Attributes the CMS controls only when the template names them (ADR 0008 §3). */
const STATE_ATTRIBUTES: ReadonlySet<string> = new Set(['open', 'value', 'checked', 'selected']);

/** Maximum element nesting depth reconciled in place; deeper subtrees replace directly. */
const MAX_MORPH_DEPTH = 256;

/**
 * Above this many live × rendered siblings left to compare, the rest pairs by
 * index: 100 on each side with nothing alike take about 10 ms.
 */
const MAX_COMPARED_PAIRS = 10_000;

const UNLIKE = 0;
const SAME_TAG = 1;
const ALIKE = 2;
const SAME = 3;

/** Elements whose text the visitor or the site writes: it does not say which sibling the server means. */
const FOREIGN_TEXT = `[contenteditable]:not([contenteditable="false"]), [${OWNED_ATTRIBUTE}]`;

/** @beta */
export interface MorphOptions {
  /** Attributes that key child elements for pairing, tried in order; unkeyed children pair in their order. */
  readonly keyAttributes: readonly string[];
  /** Called once per parent when two children share a key; the later ones count as unkeyed. */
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
  /**
   * What an unkeyed child holds that the caller keeps track of, such as the
   * key of a nested array's slot. Two children of the same tag that hold the
   * same pair before the others are aligned, so the element around such a
   * slot stays the one that holds it (ADR 0008 §12). The structural applier's.
   *
   * @internal
   */
  readonly anchorOf?: (element: Element) => string | undefined;
}

/** Whether `live` can be edited toward `rendered` instead of being replaced by it, under `boundary` (the package's rule by default). @internal */
export function isMorphCompatible(
  live: Element,
  rendered: Element,
  boundary: (element: Element) => boolean = isMorphBoundary,
): boolean {
  return isSameTag(live, rendered) && !boundary(live) && !boundary(rendered);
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
  if (!isSameTag(live, rendered)) return rendered;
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
  const pairs = pairChildren(live, rendered, options);
  // What has no pair goes first: a retained element then stays where it is. A DOM
  // move is a remove-and-insert, which blurs a focused input.
  const retained = new Set(pairs.values());
  for (const child of Array.from(live.children)) {
    if (!retained.has(child)) child.remove();
  }

  // Everything before the cursor is placed; what is left there at the end is surplus.
  let cursor: ChildNode | null = live.firstChild;
  const drop = (surplus: ChildNode): void => {
    if (surplus === cursor) cursor = surplus.nextSibling;
    surplus.remove();
  };
  for (const next of Array.from(rendered.childNodes)) {
    let node: ChildNode = next;
    if (next instanceof Element) {
      const candidate = pairs.get(next);
      if (candidate !== undefined) {
        // Text and comments in front of it that the template does not have there.
        while (cursor !== null && !(cursor instanceof Element)) drop(cursor);
        if (morphElementNode(candidate, next, options, depth) === candidate) node = candidate;
        else drop(candidate);
      }
    } else if (cursor?.nodeType === next.nodeType) {
      node = cursor;
      if (node.nodeValue !== next.nodeValue) node.nodeValue = next.nodeValue;
    }
    if (node !== cursor) live.insertBefore(node, cursor);
    cursor = node.nextSibling;
  }
  while (cursor !== null) drop(cursor);
}

type Boundary = (element: Element) => boolean;
/** Rendered child → the live child it is edited into. */
type ChildPairs = Map<Element, Element>;

/** The pairs from one place in both lists to their ends, and what they weigh together. */
interface Alignment {
  readonly weight: number;
  readonly pair?: readonly [rendered: Element, live: Element];
  readonly rest?: Alignment;
}

/**
 * Which live child is edited into which rendered one: children with a key pair
 * by key and the rest in order, so that an element that came or went costs no
 * other its pair (ADR 0008 §2, §5 and §11).
 */
function pairChildren(live: Element, rendered: Element, options: MorphOptions): ChildPairs {
  const pairs: ChildPairs = new Map();
  const liveChildren = indexChildren(live, options.keyAttributes);
  // Only the live side reports: the page is what the author can look at.
  if (liveChildren.duplicate !== undefined) options.onDuplicateKey?.(live, liveChildren.duplicate);
  const renderedChildren = indexChildren(rendered, options.keyAttributes);
  for (const [key, next] of renderedChildren.keyed) {
    const candidate = liveChildren.keyed.get(key);
    if (candidate !== undefined) pairs.set(next, candidate);
  }
  if (options.anchorOf !== undefined) {
    pairAnchored(liveChildren.unkeyed, renderedChildren.unkeyed, options.anchorOf, pairs);
  }
  alignSiblings(
    liveChildren.unkeyed,
    renderedChildren.unkeyed,
    options.boundary ?? isMorphBoundary,
    pairs,
  );
  return pairs;
}

/**
 * Pair the unkeyed children of the same tag that hold the same anchor, the
 * first live holder with the first rendered one, and take them out of both lists.
 */
function pairAnchored(
  live: Element[],
  rendered: Element[],
  anchorOf: (element: Element) => string | undefined,
  pairs: ChildPairs,
): void {
  const holders = new Map<string | undefined, Element[]>();
  for (const candidate of live) {
    const anchor = anchorOf(candidate);
    if (anchor !== undefined) holders.set(anchor, [...(holders.get(anchor) ?? []), candidate]);
  }
  const taken = new Set<Element>();
  for (const next of rendered) {
    const candidate = holders.get(anchorOf(next))?.shift();
    if (candidate === undefined || !isSameTag(candidate, next)) continue;
    pairs.set(next, candidate);
    taken.add(candidate).add(next);
  }
  for (const list of [live, rendered]) {
    const rest = list.filter((element) => !taken.has(element));
    list.splice(0, list.length, ...rest);
  }
}

interface IndexedChildren {
  readonly keyed: ReadonlyMap<string, Element>;
  readonly unkeyed: Element[];
  /** The first key a later child repeats. */
  readonly duplicate: string | undefined;
}

/** First element per key; a later duplicate keeps its attributes and counts as unkeyed. */
function indexChildren(parent: Element, keyAttributes: readonly string[]): IndexedChildren {
  const keyed = new Map<string, Element>();
  const unkeyed: Element[] = [];
  let duplicate: string | undefined;
  for (const child of Array.from(parent.children)) {
    const key = keyOf(child, keyAttributes);
    if (key !== undefined && !keyed.has(key.name)) {
      keyed.set(key.name, child);
    } else {
      unkeyed.push(child);
      duplicate ??= key?.value;
    }
  }
  return { keyed, unkeyed, duplicate };
}

/** Empty attribute values (boolean markers such as `data-payload-island`) are not keys. */
function keyOf(
  element: Element,
  keyAttributes: readonly string[],
): { readonly name: string; readonly value: string } | undefined {
  for (const attribute of keyAttributes) {
    const value = element.getAttribute(attribute);
    if (value !== null && value.length > 0) return { name: `${attribute}=${value}`, value };
  }
  return undefined;
}

/**
 * Pair two lists of siblings without changing their order: as many as possible
 * with one that is alike, then as many as possible with one of the same tag.
 * Where that leaves a choice, the one with the same attribute values and the
 * same text, then the earlier live one. Consumes both lists.
 */
function alignSiblings(
  live: Element[],
  rendered: Element[],
  boundary: Boundary,
  pairs: ChildPairs,
): void {
  // In most updates nothing came or went: each sibling is alike at its index, or
  // an update changed its classes and not its text.
  const inStep =
    live.length === rendered.length &&
    live.every((candidate, index) => {
      const next = rendered[index];
      if (next === undefined) return false;
      const found = likeness(candidate, next, boundary);
      if (found !== SAME_TAG) return found !== UNLIKE;
      const text = serverText(next);
      return text.trim() !== '' && text === serverText(candidate);
    });
  const tooMany = (): boolean => live.length * rendered.length > MAX_COMPARED_PAIRS;
  if (!inStep) {
    // Otherwise the first ones that did not change pair at once. The last ones do
    // only in a list too long to compare: from the end, the later of two that
    // nothing tells apart would stay.
    while (takeEnd(live, rendered, 0, SAME, boundary, pairs)) {
      live.shift();
      rendered.shift();
    }
    while (tooMany() && takeEnd(live, rendered, -1, ALIKE, boundary, pairs)) {
      live.pop();
      rendered.pop();
    }
  }
  if (inStep || tooMany()) {
    for (const [index, next] of rendered.entries()) {
      const candidate = live[index];
      if (candidate !== undefined) pairs.set(next, candidate);
    }
    return;
  }

  // Both lists are walked from their ends; a column holds the best alignment of
  // the live siblings seen so far with its rendered sibling and those after it.
  const none: Alignment = { weight: 0 };
  const columns = rendered.reverse().map((next) => ({ next, text: serverText(next), best: none }));
  // One alike pair outweighs every pair of the same tag together, and one of
  // those outweighs the same values and the same text in every pair.
  const unit = 2 * columns.length + 1;
  for (const candidate of live.reverse()) {
    const text = serverText(candidate);
    let right = none;
    let diagonal = none;
    for (const column of columns) {
      const below = column.best;
      const found = likeness(candidate, column.next, boundary);
      const weight =
        diagonal.weight +
        (found >= ALIKE ? unit * unit : unit) +
        (found === SAME ? 1 : 0) +
        (text === column.text ? 1 : 0);
      let best = below.weight > right.weight ? below : right;
      if (found !== UNLIKE && weight >= best.weight) {
        best = { weight, pair: [column.next, candidate], rest: diagonal };
      }
      column.best = best;
      right = best;
      diagonal = below;
    }
  }
  let place = columns.at(-1)?.best;
  while (place?.pair !== undefined) {
    pairs.set(...place.pair);
    place = place.rest;
  }
}

/** Pair the first (`0`) or last (`-1`) siblings of both lists when they are `least` alike and have the same text. */
function takeEnd(
  live: readonly Element[],
  rendered: readonly Element[],
  end: 0 | -1,
  least: typeof ALIKE | typeof SAME,
  boundary: Boundary,
  pairs: ChildPairs,
): boolean {
  const candidate = live.at(end);
  const next = rendered.at(end);
  if (candidate === undefined || next === undefined) return false;
  if (likeness(candidate, next, boundary) < least) return false;
  if (serverText(candidate) !== serverText(next)) return false;
  pairs.set(next, candidate);
  return true;
}

/**
 * How well a live sibling fits a rendered one. Alike is one that still has the
 * rendered one's id, classes and attribute names: a script may have added to
 * them, and the values are what an update changes. The same is one whose values
 * did not change either.
 */
function likeness(live: Element, rendered: Element, boundary: Boundary): 0 | 1 | 2 | 3 {
  if (!isSameKind(live, rendered, boundary)) return UNLIKE;
  const names = rendered.getAttributeNames();
  const hasValue = (name: string): boolean =>
    live.getAttribute(name) === rendered.getAttribute(name);
  const alike =
    names.every((name) => (name === 'id' ? hasValue(name) : live.hasAttribute(name))) &&
    Array.from(rendered.classList).every((token) => live.classList.contains(token));
  if (!alike) return SAME_TAG;
  return names.every((name) => name === 'class' || hasValue(name)) ? SAME : ALIKE;
}

/** The text of an element without what others than the server wrote in it. */
function serverText(element: Element): string {
  if (element.matches(FOREIGN_TEXT)) return '';
  if (element.querySelector(FOREIGN_TEXT) === null) return element.textContent;
  let text = '';
  for (const child of element.childNodes) {
    if (child instanceof Element) text += serverText(child);
    else if (child instanceof Text) text += child.data;
  }
  return text;
}

/** Whether the engine keeps `live` for `rendered` at all: one tag, and both or neither a boundary. @internal */
export function isSameKind(
  live: Element,
  rendered: Element,
  boundary: Boundary = isMorphBoundary,
): boolean {
  return isSameTag(live, rendered) && boundary(live) === boundary(rendered);
}

function isSameTag(a: Element, b: Element): boolean {
  return a.tagName === b.tagName && a.namespaceURI === b.namespaceURI;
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
