/**
 * Applies an `ArrayPatch[]` diff to a container as keyed DOM operations
 * instead of rebuilding the list, so consumer state on surviving children is
 * kept. Items are paired by `data-payload-key` (the item `id`); items without
 * one pair by position. Nested arrays reconcile recursively through
 * `data-payload-nested-key` slots. See ADR 0008.
 */

import { sanitizeHtmlWithPolicy, type SanitizerPolicyMode } from '@security/sanitizer';
import { trustedHtml } from '@security/trusted-types';
import {
  collectTemplateKeys,
  inheritItemAttributes,
  interpolateArrayTemplate,
  sharedItemAttributes,
  type InheritedAttribute,
} from './array-template';
import { safeStringify } from '@field-types/utils';
import { diffArray, type ArrayPatch } from '@schema/diff';
import {
  astroIslandsIn,
  isMorphBoundary,
  releaseDisconnectedIslands,
  retainIslandBoundary,
} from './islands';
import { captureFocus, isSameKind, restoreFocus, morphElement, syncAttributes } from './morph';
import { templateSanitizeOptions } from './template-sanitize';

/** @internal */
export const KEY_ATTRIBUTE = 'data-payload-key';
const NESTED_KEY_ATTRIBUTE = 'data-payload-nested-key';
const NESTED_TEMPLATE_ATTRIBUTE = 'data-payload-nested-template';

/** Last value seen per item key, per container; owned by the caller so instances never share it. @internal */
export type StructuralStore = WeakMap<Element, Map<string, unknown>>;

/** @internal */
export function createStructuralStore(): StructuralStore {
  return new WeakMap<Element, Map<string, unknown>>();
}

/** @internal */
export interface StructuralApplyOptions {
  readonly template: string;
  readonly container: Element;
  readonly patches: readonly ArrayPatch[];
  /** The full new array; inserts and replaces render by index from it. */
  readonly nextItems: readonly unknown[];
  /** Pass the same store across renders so nested arrays diff incrementally. */
  readonly store: StructuralStore;
  /** Re-render existing items even when unchanged. */
  readonly forceRender?: boolean;
  /** The instance's policy for item markup; absent, the process default applies. */
  readonly sanitizerPolicy?: SanitizerPolicyMode | undefined;
  /** Edit a changed item in place instead of replacing it. Default `true`. */
  readonly morph?: boolean;
  /** Reported once per container when two items share a key (`LP0405`). */
  readonly onDuplicateKey?: (container: Element, key: string) => void;
}

/**
 * Returns `true` for a DOM mutation, `false` for an already-current tree, and
 * `null` when an item's markup has no sanitized element root — preflighted
 * before any mutation, so the previous DOM and memory stay intact.
 * @internal
 */
export function applyStructuralPatches(options: StructuralApplyOptions): boolean | null {
  const plan = prepareStructuralPlan(options.container, options.patches, options);
  if (plan === null) return null;
  // An island the update takes out of the page is released, as a fragment morph does (ADR 0021);
  // one already out of it, in a list the page holds detached, is not the update's to release.
  const islands = astroIslandsIn(options.container).filter((island) => island.isConnected);
  const mutated = commitStructuralPlan(plan, options.store, {
    morph: options.morph ?? true,
    onDuplicateKey: options.onDuplicateKey,
  });
  releaseDisconnectedIslands(islands);
  return mutated;
}

// Plan records are tuples: many are created per recursive render, and named
// keys would repeat in the inline bundle.
type StructuralPlan = readonly [
  container: Element,
  entries: readonly ReconciliationEntry[],
  nextItems: readonly unknown[],
];
type ReconciliationEntry = readonly [
  index: number,
  live: Element | null,
  rendered: Element | undefined,
  nestedSlots: readonly NestedSlotPlan[],
  /** A `replace` patch: a different item, never morphed toward. */
  replace: boolean,
];
type NestedSlotPlan = readonly [
  live: Element | null,
  rendered: Element,
  children: StructuralPlan | undefined,
];

// One per container, not per item, so — unlike the tuples above — named keys
// cost the inline bundle nothing per render.
type RenderEnv = Pick<
  StructuralApplyOptions,
  'template' | 'nextItems' | 'forceRender' | 'store' | 'sanitizerPolicy'
>;

interface CommitOptions {
  readonly morph: boolean;
  readonly onDuplicateKey: ((container: Element, key: string) => void) | undefined;
}

/**
 * A rendered slot with a nested template keeps its children for its own plan;
 * one whose template is empty shows its rendered static content, as the plan
 * reads it (`prepareNestedSlots`).
 */
function isManagedNestedSlot(_live: Element, rendered: Element): boolean {
  return (
    rendered.hasAttribute(NESTED_KEY_ATTRIBUTE) &&
    Boolean(rendered.getAttribute(NESTED_TEMPLATE_ATTRIBUTE))
  );
}

/**
 * Name each nested slot of an item by its scope (its nested key and the
 * `data-payload-key` of the slot and of the elements around it) and its place
 * among the item's slots of that scope, as the slot plans pair them
 * (`prepareNestedSlots`), and
 * each element around slots, the item included, by its own key and the names
 * of those it holds: the morph pairs a named element only with the rendered one of the
 * same name, so the slot it keeps is the one its plan fills (ADR 0008 §12).
 */
function nameSlots(item: Element, names: Map<Element, string>): void {
  const places = new Map<string, number>();
  for (const [slot, scope] of scopedSlots(item)) {
    const place = places.get(scope) ?? 0;
    places.set(scope, place + 1);
    // JSON keeps a key's own characters apart from what joins the names; the scope
    // keeps slots of one place under other keys apart, as the plans pair them.
    const name = JSON.stringify([scope, place]);
    // The slot is named apart from the elements around it, which may share its tag,
    // and by its own key, as a holder is: a protected slot rekeyed is replaced.
    names.set(slot, `${JSON.stringify(ownKey(slot))}=${name}`);
    // A direct slot lies inside the item, so its ancestors reach it.
    for (let holder = slot.parentElement ?? item; ; holder = holder.parentElement ?? item) {
      // A holder's name starts with its own key, which tells it apart where it
      // holds slots as where it holds none.
      const start = names.get(holder) ?? JSON.stringify(ownKey(holder));
      names.set(holder, `${start}${name}`);
      if (holder === item) break;
    }
  }
}

/** Morph a live item toward its rendered one; whether the live one stays. */
function morphItem(live: Element, rendered: Element, options: CommitOptions): boolean {
  const names = new Map<Element, string>();
  nameSlots(live, names);
  nameSlots(rendered, names);
  // The morph keeps a protected item whole without reading its children.
  if (isMorphBoundary(live) && names.get(live) !== names.get(rendered)) return false;
  return (
    morphElement(live, rendered, {
      keyAttributes: [KEY_ATTRIBUTE, NESTED_KEY_ATTRIBUTE],
      boundary: isMorphBoundary,
      retainBoundary: retainIslandBoundary,
      retainChildrenOf: isManagedNestedSlot,
      anchorOf: (element) => names.get(element),
      ...(options.onDuplicateKey !== undefined ? { onDuplicateKey: options.onDuplicateKey } : {}),
    }) === live
  );
}

/** Materialise the whole recursive replacement tree before touching live DOM. */
function prepareStructuralPlan(
  container: Element,
  patches: readonly ArrayPatch[],
  env: RenderEnv,
): StructuralPlan | null {
  const entries = prepareReconciliation(container, createPatchPlan(patches), env);
  return entries === null ? null : [container, entries, env.nextItems];
}

function commitStructuralPlan(
  plan: StructuralPlan,
  store: StructuralStore,
  options: CommitOptions,
): boolean {
  const [container, entries, nextItems] = plan;
  let mutated = false;
  // What no item pairs with goes before anything is placed, SSR children the
  // first value did not carry included: placing first would move every item
  // after a removed one, and a move reloads a frame inside it.
  const paired = new Set(entries.map((entry) => entry[1]));
  for (const child of Array.from(container.children)) {
    if (paired.has(child)) continue;
    child.remove();
    mutated = true;
  }
  // Placing a retained item is a remove-and-insert, which blurs whatever the
  // visitor had focused inside it; the morph does the same for a move it
  // makes and restores afterwards, so the commit does too.
  const focus = captureFocus(container);
  for (const [index, live, rendered, nestedSlots, replace] of entries) {
    let node = live;
    if (rendered !== undefined) {
      // Morph a compatible live item in place; otherwise transplant its live
      // nested slots into the rendered item and swap.
      const retained =
        options.morph && !replace && live !== null && morphItem(live, rendered, options);
      for (const [liveSlot, renderedSlot, children] of nestedSlots) {
        let slot = liveSlot ?? renderedSlot;
        // The morph keeps a slot, unless it replaced the slot or an element around it;
        // in or as a protected element it kept whole, only the template the slot's
        // rows come from follows. A slot it replaced only around it moves into the
        // rendered element by the same rules: a protected one keeps what it carries,
        // another takes the morph's attribute rule, and one whose own key changed
        // gives its rows to the rendered slot, as the morph replaces such an element.
        if (liveSlot !== null && retained && live.contains(liveSlot)) {
          syncNestedTemplate(liveSlot, renderedSlot);
        } else if (liveSlot !== null) {
          if (isSameKind(liveSlot, renderedSlot) && ownKey(liveSlot) === ownKey(renderedSlot)) {
            if (isMorphBoundary(liveSlot)) syncNestedTemplate(liveSlot, renderedSlot);
            else syncAttributes(liveSlot, renderedSlot);
            renderedSlot.replaceWith(liveSlot);
          } else {
            slot = renderedSlot;
            slot.replaceChildren(...liveSlot.childNodes);
            store.set(slot, getMemory(liveSlot, store));
          }
        }
        if (children !== undefined) {
          commitStructuralPlan([slot, children[1], children[2]], store, options);
        }
      }
      if (retained) {
        mutated = true;
      } else {
        if (live !== null) {
          live.replaceWith(rendered);
          mutated = true;
        }
        node = rendered;
      }
    }
    if (node === null) continue;
    const before = container.children[index] ?? null;
    if (node !== before) {
      container.insertBefore(node, before);
      mutated = true;
    }
  }
  restoreFocus(focus);
  const memory = getMemory(container, store);
  memory.clear();
  for (const value of nextItems) rememberItem(memory, value);
  return mutated;
}

/**
 * Pair every final item with a live child (by key, else by position) and
 * render what needs rendering. Patch indices describe `next`, live indices
 * move during reconciliation, so keyed nodes are resolved from the DOM first.
 */
function prepareReconciliation(
  container: Element,
  plan: PatchPlan,
  env: RenderEnv,
): readonly ReconciliationEntry[] | null {
  const { template, nextItems, forceRender = false, store, sanitizerPolicy } = env;
  const memory = store.get(container);
  // Read before anything is rendered: what the current items share is what the
  // template cannot say, and an inserted item has no predecessor of its own.
  const shared = sharedItemAttributes(container);
  const templateKeys = collectTemplateKeys(nextItems);
  const initialChildren = Array.from(container.children);
  const keyedChildren = indexByAttribute(initialChildren, KEY_ATTRIBUTE);
  const reserved = new Set<Element>();
  const entries: ReconciliationEntry[] = [];
  for (let index = 0; index < nextItems.length; index += 1) {
    const value = nextItems[index];
    const key = readKey(value);
    let live =
      key === undefined
        ? (initialChildren[index] ?? null)
        : (takeIndexedElement(keyedChildren, key) ?? null);
    if (live !== null && reserved.has(live)) live = null;
    if (live !== null) reserved.add(live);
    const replace = plan.replaces.has(index);
    const needsRender = forceRender || plan.renders.has(index) || live === null;
    const rendered = needsRender
      ? renderItem(
          container.ownerDocument,
          template,
          value,
          index,
          sanitizerPolicy,
          shared,
          templateKeys,
        )
      : undefined;
    if (rendered === null) return null;
    const nestedSlots =
      rendered === undefined
        ? []
        : prepareNestedSlots(
            replace ? null : live,
            rendered,
            value,
            key === undefined ? undefined : memory?.get(key),
            env,
          );
    if (nestedSlots === null) return null;
    entries.push([index, live, rendered, nestedSlots, replace]);
  }
  return entries;
}

interface PatchPlan {
  readonly renders: ReadonlySet<number>;
  readonly replaces: ReadonlySet<number>;
}

function createPatchPlan(patches: readonly ArrayPatch[]): PatchPlan {
  const renders = new Set<number>();
  const replaces = new Set<number>();
  for (const patch of patches) {
    if (patch.kind === 'insert' || patch.kind === 'update') renders.add(patch.index);
    else if (patch.kind === 'replace') {
      renders.add(patch.index);
      replaces.add(patch.index);
    }
  }
  return { renders, replaces };
}

/** Plan each direct nested slot; a failure at any depth aborts before commit. */
function prepareNestedSlots(
  oldItem: Element | null,
  newItem: Element,
  nextValue: unknown,
  prevValue: unknown,
  env: RenderEnv,
): readonly NestedSlotPlan[] | null {
  const newSlots = scopedSlots(newItem);
  const oldSlotFor = pairSlots(oldItem === null ? [] : scopedSlots(oldItem), newSlots);
  const plans: NestedSlotPlan[] = [];
  for (const [newSlot] of newSlots) {
    const key = newSlot.getAttribute(NESTED_KEY_ATTRIBUTE);
    if (key === null) continue;
    const oldSlot = oldSlotFor.get(newSlot) ?? null;
    const nextTemplate = newSlot.getAttribute(NESTED_TEMPLATE_ATTRIBUTE);
    // Without a nested template the slot's rendered static content is authoritative.
    const liveSlot = nextTemplate ? oldSlot : null;
    const previousTemplate = liveSlot?.getAttribute(NESTED_TEMPLATE_ATTRIBUTE) ?? null;
    let children: StructuralPlan | undefined;
    if (nextTemplate) {
      const nextNested = readNestedArray(nextValue, key);
      if (nextNested !== undefined || liveSlot !== null) {
        const resolvedNext = nextNested ?? [];
        const prevNested = liveSlot === null ? [] : (readNestedArray(prevValue, key) ?? []);
        const patches = diffArray(prevNested, resolvedNext);
        const templateChanged = liveSlot !== null && previousTemplate !== nextTemplate;
        if (patches.length > 0 || templateChanged) {
          children =
            prepareStructuralPlan(liveSlot ?? newSlot, patches, {
              template: nextTemplate,
              nextItems: resolvedNext,
              forceRender: templateChanged,
              store: env.store,
              sanitizerPolicy: env.sanitizerPolicy,
            }) ?? undefined;
          if (children === undefined) return null;
        }
      }
    }
    plans.push([liveSlot, newSlot, children]);
  }
  return plans;
}

/** An element's own key; an empty value is none, as the morph reads it (ADR 0008 §5). */
function ownKey(element: Element): string | null {
  const key = element.getAttribute(KEY_ATTRIBUTE);
  return key === '' ? null : key;
}

/**
 * A slot with its scope (the `data-payload-key` of the slot and of the elements
 * around it, then its nested key), then with its nested key alone.
 */
type ScopedSlot = readonly [slot: Element, scope: string, key: string];

function scopedSlots(item: Element): readonly ScopedSlot[] {
  return findDirectNestedSlots(item).map((slot) => {
    const key = JSON.stringify(slot.getAttribute(NESTED_KEY_ATTRIBUTE));
    const around: string[] = [];
    // The slot's own key counts: copies that carry keys of their own stay apart.
    // A direct slot lies inside the item, so its ancestors reach it.
    for (let element: Element = slot; element !== item;) {
      const own = ownKey(element);
      if (own !== null) around.push(own);
      element = element.parentElement ?? item;
    }
    return [slot, `${JSON.stringify(around)}${key}`, key];
  });
}

/**
 * Pair each rendered slot with a live one of its key, in order: first one under
 * elements of the same keys, where the names place it alike (`nameSlots`), so a
 * copy of a list stays with the keyed element around it; then any left.
 */
function pairSlots(
  live: readonly ScopedSlot[],
  rendered: readonly ScopedSlot[],
): ReadonlyMap<Element, Element> {
  const pairs = new Map<Element, Element>();
  const left = new Set(live);
  for (const by of [1, 2] as const) {
    for (const slot of rendered) {
      if (pairs.has(slot[0])) continue;
      const match = live.find((candidate) => left.has(candidate) && candidate[by] === slot[by]);
      if (match === undefined) continue;
      pairs.set(slot[0], match[0]);
      left.delete(match);
    }
  }
  return pairs;
}

/** Only the outermost nested slots: a transplanted slot owns the recursion below it. */
function findDirectNestedSlots(item: Element): readonly Element[] {
  return Array.from(item.querySelectorAll(`[${NESTED_KEY_ATTRIBUTE}]`)).filter((slot) => {
    let ancestor = slot.parentElement;
    while (ancestor !== null && ancestor !== item) {
      if (ancestor.hasAttribute(NESTED_KEY_ATTRIBUTE)) return false;
      ancestor = ancestor.parentElement;
    }
    return ancestor === item;
  });
}

/** A kept slot's rows come from the rendered template, which the plan gives every live slot (`prepareNestedSlots`). */
function syncNestedTemplate(live: Element, rendered: Element): void {
  // eslint-disable-next-line @typescript-eslint/non-nullable-type-assertion-style
  const template = rendered.getAttribute(NESTED_TEMPLATE_ATTRIBUTE) as string;
  if (live.getAttribute(NESTED_TEMPLATE_ATTRIBUTE) !== template) {
    live.setAttribute(NESTED_TEMPLATE_ATTRIBUTE, template);
  }
}

function readNestedArray(value: unknown, key: string): readonly unknown[] | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const nested = (value as Record<string, unknown>)[key];
  return Array.isArray(nested) ? (nested as readonly unknown[]) : undefined;
}

function getMemory(container: Element, store: StructuralStore): Map<string, unknown> {
  let map = store.get(container);
  if (!map) {
    map = new Map();
    store.set(container, map);
  }
  return map;
}

function rememberItem(memory: Map<string, unknown>, value: unknown): void {
  const key = readKey(value);
  if (key !== undefined) memory.set(key, value);
}

function readKey(value: unknown): string | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const id = (value as Record<string, unknown>)['id'];
  return typeof id === 'string' || typeof id === 'number' ? String(id) : undefined;
}

function indexByAttribute(elements: readonly Element[], attribute: string): Map<string, Element[]> {
  const indexed = new Map<string, Element[]>();
  // Reverse order so pop() yields duplicates in DOM order.
  for (let index = elements.length - 1; index >= 0; index -= 1) {
    const element = elements[index];
    if (element === undefined) continue;
    const key = element.getAttribute(attribute);
    if (key === null) continue;
    const bucket = indexed.get(key);
    if (bucket === undefined) indexed.set(key, [element]);
    else bucket.push(element);
  }
  return indexed;
}

function takeIndexedElement(indexed: Map<string, Element[]>, key: string): Element | undefined {
  return indexed.get(key)?.pop();
}

/** Render one item; its `id` is stamped as `data-payload-key` so later diffs find it. */
function renderItem(
  ownerDocument: Document,
  template: string,
  value: unknown,
  index: number,
  policy: SanitizerPolicyMode | undefined,
  shared: readonly InheritedAttribute[],
  knownKeys: ReadonlySet<string>,
): Element | null {
  const filled = interpolateArrayTemplate(template, value, index, safeStringify, knownKeys);
  const safe = sanitizeHtmlWithPolicy(filled, policy, templateSanitizeOptions(template));
  const host = ownerDocument.createElement('template');
  host.innerHTML = trustedHtml(safe);
  const first = host.content.firstElementChild;
  if (!first) return null;
  // Before the morph, which strips from the live item every attribute the
  // rendered one lacks: the marker has to be on this side to survive.
  inheritItemAttributes(first, shared);
  const key = readKey(value);
  if (key !== undefined) first.setAttribute(KEY_ATTRIBUTE, key);
  return first;
}
