/**
 * Maps field names to their bound elements so an update walks the cache, not
 * the DOM. Everything an update needs about a binding is resolved here, once,
 * at build time.
 */

import {
  dependencyMapFromBinding,
  mergeDependencyMaps,
  parseDependencyList,
  type DependencyMap,
} from '../update/dependencies';
import { isIslandBoundary } from './islands';
import { enclosingFragment, FRAGMENT_ATTRIBUTE, resolveStrategy } from '../strategies/strategies';
import type { CachedElement, ElementPredicate, FieldType, RendererKey } from '../types';

export const FIELD_ATTRIBUTE = 'data-payload-field';
export const TYPE_ATTRIBUTE = 'data-payload-type';
export const TARGET_ATTRIBUTE_ATTRIBUTE = 'data-payload-attribute';
export const HREF_ATTRIBUTE = 'data-payload-href';
export const SRC_ATTRIBUTE = 'data-payload-src';
export const ALT_ATTRIBUTE = 'data-payload-alt';
export const ARRAY_TEMPLATE_ATTRIBUTE = 'data-payload-array-template';
export const ARRAY_SEPARATOR_ATTRIBUTE = 'data-payload-array-separator';
export const LOCALE_ATTRIBUTE = 'data-payload-locale';
export const FORMAT_ATTRIBUTE = 'data-payload-format';
export const RICH_TEXT_ATTRIBUTE = 'data-payload-richtext';
export const HTML_ATTRIBUTE = 'data-payload-html';
export const ARRAY_ATTRIBUTE = 'data-payload-array';
export const STRUCTURAL_ATTRIBUTE = 'data-payload-structural';
export const OWNER_ATTRIBUTE = 'data-payload-owner';
export const DEPENDS_ATTRIBUTE = 'data-payload-depends';
export const STRATEGY_ATTRIBUTE = 'data-payload-strategy';
export const BOUNDARY_ATTRIBUTE = 'data-payload-boundary';
/**
 * Written by the runtime, never by a template: the value an auto-binding
 * matched on (ADR 0014). Its presence is what tells a guessed binding from a
 * declared one, in `inspect()` and in the overlay.
 */
export const GUESSED_ATTRIBUTE = 'data-payload-guessed';
/** Field paths a page accounts for without binding them, and everything below them (ADR 0022). */
export const COVERS_ATTRIBUTE = 'data-payload-covers';
export const INPUT_TYPE_ATTRIBUTE = 'type';

/**
 * Attributes captured in a `CachedElement`. The mutation observer watches
 * exactly this list, so a snapshot can never go stale on a mounted element.
 */
export const BINDING_ATTRIBUTES: readonly string[] = [
  FIELD_ATTRIBUTE,
  TYPE_ATTRIBUTE,
  TARGET_ATTRIBUTE_ATTRIBUTE,
  HREF_ATTRIBUTE,
  SRC_ATTRIBUTE,
  ALT_ATTRIBUTE,
  ARRAY_TEMPLATE_ATTRIBUTE,
  ARRAY_SEPARATOR_ATTRIBUTE,
  LOCALE_ATTRIBUTE,
  FORMAT_ATTRIBUTE,
  RICH_TEXT_ATTRIBUTE,
  HTML_ATTRIBUTE,
  ARRAY_ATTRIBUTE,
  STRUCTURAL_ATTRIBUTE,
  OWNER_ATTRIBUTE,
  DEPENDS_ATTRIBUTE,
  STRATEGY_ATTRIBUTE,
  BOUNDARY_ATTRIBUTE,
  INPUT_TYPE_ATTRIBUTE,
];

const OWNER_SELECTOR = `[${OWNER_ATTRIBUTE}]`;
/** Structural strategy roots whose arrival after navigation needs the retained document. @internal */
export const NAVIGATION_REPLAY_SELECTOR = `[${FRAGMENT_ATTRIBUTE}], [${STRATEGY_ATTRIBUTE}="route"]`;
const ELEMENT_NODE = 1;

interface AncestorContext {
  readonly owner: string | undefined;
  readonly fragment: Element | null;
  readonly inHead: boolean;
}

function isElementNode(node: ParentNode): node is Element {
  return (node as Node).nodeType === ELEMENT_NODE;
}

/** The document a binding belongs to: its nearest `data-payload-owner`, itself included. */
export function resolveBindingOwner(element: Element): string | undefined {
  const owner = element.closest(OWNER_SELECTOR)?.getAttribute(OWNER_ATTRIBUTE);
  return owner === null || owner === undefined || owner.length === 0 ? undefined : owner;
}

/** `namespace:name` — a project renderer key can never be a typo of a built-in type. */
const CUSTOM_RENDERER_KEY = /^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/i;

const VALID_FIELD_TYPES: ReadonlySet<FieldType> = new Set<FieldType>([
  'text',
  'textarea',
  'richText',
  'email',
  'number',
  'checkbox',
  'date',
  'select',
  'radio',
  'array',
  'blocks',
  'group',
  'tabs',
  'row',
  'collapsible',
  'relationship',
  'upload',
  'point',
  'json',
  'code',
  'ui',
  'html',
  'url',
  'image',
  'structural-array',
]);

function isRendererKey(value: string): value is RendererKey {
  return VALID_FIELD_TYPES.has(value as FieldType) || CUSTOM_RENDERER_KEY.test(value);
}

/** One `data-payload-covers` declaration: the paths it names, for the owner it sits under. */
export interface CoverDeclaration {
  readonly paths: readonly string[];
  readonly owner: string | undefined;
}

/** The fields a fragment boundary or a route marker depends on, which its strategy renders. */
export interface RenderedDeclaration extends CoverDeclaration {
  readonly strategy: 'fragment' | 'route';
}

/**
 * The strategy that renders what an element depends on, by the planners' own
 * rules: the fragment planner takes every named boundary, the route planner a
 * route-bound element — marked `route`, or a binding in `<head>` left unmarked
 * (`src/runtime/fragment/boundary.ts`, `src/runtime/fragment/route.ts`). @internal
 */
export function renderingStrategy(
  element: Element,
  inHead?: boolean,
): RenderedDeclaration['strategy'] | undefined {
  if ((element.getAttribute(FRAGMENT_ATTRIBUTE) ?? '').length > 0) return 'fragment';
  const explicit = element.getAttribute(STRATEGY_ATTRIBUTE);
  if (explicit !== null) return explicit === 'route' ? 'route' : undefined;
  return element.hasAttribute(FIELD_ATTRIBUTE) && (inHead ?? element.closest('head') !== null)
    ? 'route'
    : undefined;
}

export interface CacheBuildStats {
  readonly elementCount: number;
  readonly fieldCount: number;
  readonly durationMs: number;
}

export interface ElementCacheOptions {
  /** Restricts which elements are accepted. Defaults to all. */
  readonly filter?: ElementPredicate;
}

/** Metadata that decides whether buffered work still addresses the same owned strategy target. */
export function hasSameBindingIdentity(a: CachedElement, b: CachedElement): boolean {
  return (
    a.fieldName === b.fieldName &&
    a.locale === b.locale &&
    a.owner === b.owner &&
    a.strategyKind === b.strategyKind &&
    a.fragmentBoundary === b.fragmentBoundary
  );
}

/** Rendering metadata that changes what is written even when identity and field value stay equal. */
export function hasSameBindingPresentation(a: CachedElement, b: CachedElement): boolean {
  return (
    a.fieldType === b.fieldType &&
    a.explicitFieldType === b.explicitFieldType &&
    a.targetAttribute === b.targetAttribute &&
    a.hrefField === b.hrefField &&
    a.srcField === b.srcField &&
    a.altField === b.altField &&
    a.arrayTemplate === b.arrayTemplate &&
    a.arraySeparator === b.arraySeparator &&
    a.format === b.format &&
    a.hidesWhenEmpty === b.hidesWhenEmpty
  );
}

interface FieldIndex {
  readonly byKey: ReadonlyMap<string, ReadonlySet<string>>;
  readonly countByOwner: ReadonlyMap<string | undefined, number>;
}

/**
 * Elements share a field name when the same field is rendered in several
 * places; within a field the order is DOM order.
 */
export class ElementCache {
  private readonly entriesByField = new Map<string, CachedElement[]>();
  private entryByElement = new WeakMap<Element, CachedElement>();
  private readonly filter: ElementPredicate;
  private count = 0;
  private dependencies: DependencyMap | null = null;
  private index: FieldIndex | null = null;
  private mutationRevision = 0;
  private builtFromRoot = false;
  private fragmentPresent = false;
  private islandRoots: readonly Element[] = [];
  private ownersByIsland: ReadonlyMap<Element, string | undefined> = new Map();
  private navigationRoots: readonly Element[] = [];
  private coverDeclarations: readonly CoverDeclaration[] = [];
  private renderedDeclarations: readonly RenderedDeclaration[] = [];

  constructor(options: ElementCacheOptions = {}) {
    this.filter = options.filter ?? alwaysTrue;
  }

  /** Bound field names that can change when any top-level key in `changed` moves. @internal */
  fieldNamesForChanged(changed: ReadonlySet<string>, locale: string | undefined): Set<string> {
    const { byKey } = this.fieldIndex();
    const suffix = locale === undefined ? undefined : `_${locale}`;
    const affected = new Set<string>();
    const collect = (key: string): void => {
      const names = byKey.get(key);
      if (names === undefined) return;
      for (const name of names) affected.add(name);
    };
    for (const key of changed) {
      collect(key);
      if (suffix !== undefined && key.endsWith(suffix)) {
        collect(key.slice(0, -suffix.length));
      }
    }
    return affected;
  }

  /** Cached bindings in `ownerKeys` scope (`false`: all). @internal */
  countInScope(ownerKeys: readonly string[] | false): number {
    if (ownerKeys === false) return this.count;
    const { countByOwner } = this.fieldIndex();
    let total = 0;
    for (const owner of ownerKeys) total += countByOwner.get(owner) ?? 0;
    return total;
  }

  private fieldIndex(): FieldIndex {
    if (this.index !== null) return this.index;
    const byKey = new Map<string, Set<string>>();
    const countByOwner = new Map<string | undefined, number>();
    const link = (key: string, fieldName: string): void => {
      let names = byKey.get(key);
      if (names === undefined) {
        names = new Set();
        byKey.set(key, names);
      }
      names.add(fieldName);
    };
    const indexPath = (path: string, fieldName: string, locale: string | undefined): void => {
      link(path, fieldName);
      const dot = path.indexOf('.');
      if (dot > 0) link(path.slice(0, dot), fieldName);
      if (locale !== undefined) link(`${path}_${locale}`, fieldName);
    };
    for (const entry of this.values()) {
      countByOwner.set(entry.owner, (countByOwner.get(entry.owner) ?? 0) + 1);
      indexPath(entry.fieldName, entry.fieldName, entry.locale);
      if (entry.hrefField !== undefined) indexPath(entry.hrefField, entry.fieldName, entry.locale);
      if (entry.srcField !== undefined) indexPath(entry.srcField, entry.fieldName, entry.locale);
      if (entry.altField !== undefined) indexPath(entry.altField, entry.fieldName, entry.locale);
    }
    this.index = { byKey, countByOwner };
    return this.index;
  }

  /** Source → dependents declared with `data-payload-depends`; memoised until the cache changes. */
  dependencyMap(): DependencyMap {
    if (this.dependencies !== null) return this.dependencies;
    const maps: DependencyMap[] = [];
    for (const binding of this.values()) {
      if (binding.dependsOn !== undefined) {
        maps.push(dependencyMapFromBinding(binding.fieldName, binding.dependsOn));
      }
    }
    this.dependencies = mergeDependencyMaps(...maps);
    return this.dependencies;
  }

  /** Island roots under the last built root, for update events. */
  get islands(): readonly Element[] {
    return this.islandRoots;
  }

  /** Owner identities captured with `islands`; used to detect a live retarget. @internal */
  get islandOwners(): ReadonlyMap<Element, string | undefined> {
    return this.ownersByIsland;
  }

  /** `data-payload-covers` declarations under the last built root. */
  get covers(): readonly CoverDeclaration[] {
    return this.coverDeclarations;
  }

  /** Boundaries and route markers under the last built root that name the fields they depend on. */
  get rendered(): readonly RenderedDeclaration[] {
    return this.renderedDeclarations;
  }

  /** Fieldless strategy roots under the last built root, for navigation replay. */
  get navigationReplayRoots(): readonly Element[] {
    return this.navigationRoots;
  }

  /** Monotonic counter bumped whenever the cache changes, for downstream memoization. @internal */
  get revision(): number {
    return this.mutationRevision;
  }

  /** Whether the last `buildFromRoot` saw any `[data-payload-fragment]` descendant; `undefined` before a root scan. @internal */
  get hasFragment(): boolean | undefined {
    return this.builtFromRoot ? this.fragmentPresent : undefined;
  }

  buildFromRoot(root: ParentNode): CacheBuildStats {
    const t0 = performance.now();
    this.clear();
    let elementCount = 0;
    let fragmentPresent = false;
    const islands: Element[] = [];
    const ownersByIsland = new Map<Element, string | undefined>();
    const navigationRoots: Element[] = [];
    const coverDeclarations: CoverDeclaration[] = [];
    const renderedDeclarations: RenderedDeclaration[] = [];

    const rootElement = isElementNode(root) ? root : null;
    const rootContext: AncestorContext = {
      owner: rootElement === null ? undefined : resolveBindingOwner(rootElement),
      fragment: rootElement === null ? null : enclosingFragment(rootElement),
      inHead: rootElement !== null && rootElement.closest('head') !== null,
    };

    const stack: { element: Element; context: AncestorContext }[] = [];
    const pushChildren = (parent: ParentNode, context: AncestorContext): void => {
      for (
        let child = parent.lastElementChild;
        child !== null;
        child = child.previousElementSibling
      ) {
        stack.push({ element: child, context });
      }
    };
    pushChildren(root, rootContext);

    for (let frame = stack.pop(); frame !== undefined; frame = stack.pop()) {
      const { element, context } = frame;
      const ownAttr = element.getAttribute(OWNER_ATTRIBUTE);
      const owner = ownAttr === null ? context.owner : ownAttr.length === 0 ? undefined : ownAttr;
      const hasFragment = element.hasAttribute(FRAGMENT_ATTRIBUTE);
      if (hasFragment) fragmentPresent = true;
      const fragment = hasFragment ? element : context.fragment;
      const inHead = context.inHead || element.tagName.toLowerCase() === 'head';
      const nextContext: AncestorContext =
        owner === context.owner && fragment === context.fragment && inHead === context.inHead
          ? context
          : { owner, fragment, inHead };

      pushChildren(element, nextContext);

      if (isIslandBoundary(element)) {
        islands.push(element);
        ownersByIsland.set(element, owner);
      }
      const hasField = element.hasAttribute(FIELD_ATTRIBUTE);
      const hasNav = hasFragment || element.getAttribute(STRATEGY_ATTRIBUTE) === 'route';
      const hasCovers = element.hasAttribute(COVERS_ATTRIBUTE);
      const hasDepends = element.hasAttribute(DEPENDS_ATTRIBUTE);
      if (!hasField && !hasNav && !hasCovers && !hasDepends) continue;
      if (!this.filter(element)) continue;

      let entry: CachedElement | undefined;
      if (hasField) {
        entry = this.resolveBinding(element, nextContext);
        if (entry !== undefined) {
          this.append(entry);
          this.entryByElement.set(element, entry);
          elementCount += 1;
        }
      }
      if (hasNav && (hasFragment || entry === undefined)) {
        navigationRoots.push(element);
      }
      if (hasCovers) {
        coverDeclarations.push({
          paths: parseDependencyList(element.getAttribute(COVERS_ATTRIBUTE)),
          owner,
        });
      }
      if (hasDepends) {
        const strategy = renderingStrategy(element, inHead);
        if (strategy !== undefined) {
          renderedDeclarations.push({
            strategy,
            paths: parseDependencyList(element.getAttribute(DEPENDS_ATTRIBUTE)),
            owner,
          });
        }
      }
    }

    this.builtFromRoot = true;
    this.fragmentPresent = fragmentPresent;
    this.islandRoots = islands;
    this.ownersByIsland = ownersByIsland;
    this.navigationRoots = navigationRoots;
    this.coverDeclarations = coverDeclarations;
    this.renderedDeclarations = renderedDeclarations;
    this.mutationRevision += 1;
    return {
      elementCount,
      fieldCount: this.entriesByField.size,
      durationMs: performance.now() - t0,
    };
  }

  /**
   * Insert or replace a single element's binding. Re-adding refreshes the
   * snapshot in place; an element that is now filtered or unbound is removed.
   */
  add(element: Element): CachedElement | undefined {
    // Resolve before mutating so a throwing filter leaves the old entry intact.
    const entry = this.filter(element) ? this.resolveBinding(element) : undefined;
    const previous = this.entryByElement.get(element);
    this.dependencies = null;
    this.index = null;
    this.mutationRevision += 1;
    if (entry === undefined) {
      if (previous !== undefined) this.removeEntry(element, previous);
      return undefined;
    }
    if (previous !== undefined && this.replaceEntry(previous, entry)) {
      this.entryByElement.set(element, entry);
      return entry;
    }
    if (previous !== undefined) this.removeEntry(element, previous);
    this.append(entry);
    this.entryByElement.set(element, entry);
    return entry;
  }

  /** Returns whether a binding was removed. */
  remove(element: Element): boolean {
    const entry = this.entryByElement.get(element);
    if (!entry) return false;
    this.dependencies = null;
    this.index = null;
    this.mutationRevision += 1;
    return this.removeEntry(element, entry);
  }

  get(fieldName: string): readonly CachedElement[] | undefined {
    return this.entriesByField.get(fieldName);
  }

  getByElement(element: Element): CachedElement | undefined {
    return this.entryByElement.get(element);
  }

  get fieldCount(): number {
    return this.entriesByField.size;
  }

  get elementCount(): number {
    return this.count;
  }

  entries(): IterableIterator<[string, readonly CachedElement[]]> {
    return this.entriesByField.entries() as IterableIterator<[string, readonly CachedElement[]]>;
  }

  *values(): IterableIterator<CachedElement> {
    for (const bucket of this.entriesByField.values()) yield* bucket;
  }

  has(element: Element): boolean {
    return this.entryByElement.has(element);
  }

  clear(): void {
    this.entriesByField.clear();
    // WeakMap cannot be cleared; a detached element must not observe stale membership.
    this.entryByElement = new WeakMap();
    this.count = 0;
    this.dependencies = null;
    this.index = null;
    this.mutationRevision += 1;
    this.builtFromRoot = false;
    this.fragmentPresent = false;
    this.islandRoots = [];
    this.ownersByIsland = new Map();
    this.navigationRoots = [];
    this.coverDeclarations = [];
    this.renderedDeclarations = [];
  }

  /** Replace in place when the field bucket is unchanged, preserving order. */
  private replaceEntry(previous: CachedElement, next: CachedElement): boolean {
    if (previous.fieldName !== next.fieldName) return false;
    const bucket = this.entriesByField.get(previous.fieldName);
    const index = bucket === undefined ? -1 : bucket.indexOf(previous);
    if (bucket === undefined || index < 0) return false;
    bucket[index] = next;
    return true;
  }

  private removeEntry(element: Element, entry: CachedElement): boolean {
    this.entryByElement.delete(element);
    const bucket = this.entriesByField.get(entry.fieldName);
    const index = bucket === undefined ? -1 : bucket.indexOf(entry);
    if (bucket === undefined || index < 0) return false;
    bucket.splice(index, 1);
    if (bucket.length === 0) this.entriesByField.delete(entry.fieldName);
    this.count -= 1;
    return true;
  }

  private append(entry: CachedElement): void {
    const bucket = this.entriesByField.get(entry.fieldName);
    if (bucket) bucket.push(entry);
    else this.entriesByField.set(entry.fieldName, [entry]);
    this.count += 1;
  }

  private resolveBinding(element: Element, context?: AncestorContext): CachedElement | undefined {
    const fieldName = element.getAttribute(FIELD_ATTRIBUTE);
    if (fieldName === null || fieldName.length === 0) return undefined;
    const explicit = element.getAttribute(TYPE_ATTRIBUTE);
    const targetAttribute = element.getAttribute(TARGET_ATTRIBUTE_ATTRIBUTE);
    const hrefField = element.getAttribute(HREF_ATTRIBUTE);
    const srcField = element.getAttribute(SRC_ATTRIBUTE);
    const altField = element.getAttribute(ALT_ATTRIBUTE);
    const arrayTemplate = element.getAttribute(ARRAY_TEMPLATE_ATTRIBUTE);
    const arraySeparator = element.getAttribute(ARRAY_SEPARATOR_ATTRIBUTE);
    const locale = element.getAttribute(LOCALE_ATTRIBUTE);
    const format = element.getAttribute(FORMAT_ATTRIBUTE);
    const owner = context === undefined ? resolveBindingOwner(element) : context.owner;
    const dependsOn = parseDependencyList(element.getAttribute(DEPENDS_ATTRIBUTE));
    const strategy = element.getAttribute(STRATEGY_ATTRIBUTE);
    const guessed = element.getAttribute(GUESSED_ATTRIBUTE);
    const fragmentBoundary = context === undefined ? enclosingFragment(element) : context.fragment;
    return {
      element,
      fieldName,
      fieldType: resolveFieldType(element),
      explicitFieldType: explicit !== null && isRendererKey(explicit),
      strategyKind: resolveStrategy(element, context) ?? 'unknown',
      ...(fragmentBoundary !== null ? { fragmentBoundary } : {}),
      ...(targetAttribute !== null && targetAttribute.length > 0 ? { targetAttribute } : {}),
      ...(hrefField !== null && hrefField.length > 0 ? { hrefField } : {}),
      ...(srcField !== null && srcField.length > 0 ? { srcField } : {}),
      ...(altField !== null && altField.length > 0 ? { altField } : {}),
      ...(arrayTemplate !== null ? { arrayTemplate } : {}),
      ...(arraySeparator !== null ? { arraySeparator } : {}),
      ...(locale !== null && locale.length > 0 ? { locale } : {}),
      ...(format !== null && format.length > 0 ? { format } : {}),
      ...(owner !== undefined ? { owner } : {}),
      ...(dependsOn.length > 0 ? { dependsOn } : {}),
      ...(strategy !== null && strategy.length > 0 ? { strategy } : {}),
      ...(element.hasAttribute(BOUNDARY_ATTRIBUTE) ? { hidesWhenEmpty: true } : {}),
      ...(guessed !== null ? { guessed } : {}),
    };
  }
}

/** Explicit `data-payload-type`, then element heuristics, then `text`. */
export function resolveFieldType(element: Element): RendererKey {
  const explicit = element.getAttribute(TYPE_ATTRIBUTE);
  if (explicit !== null && isRendererKey(explicit)) return explicit;
  if (element.hasAttribute(RICH_TEXT_ATTRIBUTE)) return 'richText';
  if (element.hasAttribute(HTML_ATTRIBUTE)) return 'html';
  if (element.hasAttribute(STRUCTURAL_ATTRIBUTE)) return 'structural-array';
  if (element.hasAttribute(ARRAY_ATTRIBUTE)) return 'array';
  if (element.tagName === 'IMG') return 'image';
  if (element.tagName === 'A') return 'url';
  if (element.tagName === 'TIME') return 'date';
  if (element.tagName === 'INPUT') {
    const inputType = (element as HTMLInputElement).type;
    if (inputType === 'checkbox') return 'checkbox';
    if (inputType === 'number') return 'number';
    if (inputType === 'date' || inputType === 'datetime-local') return 'date';
  }
  return 'text';
}

function alwaysTrue(): boolean {
  return true;
}
