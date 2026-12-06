/**
 * Which paths below a group changed without anything on the page to show
 * them (ADR 0022). The diff names top-level fields; under
 * `subfieldCoverage: 'declared'` a group covered only through its descendants
 * is compared with the previous message path by path, and a changed path
 * needs its own binding or a declared cover. A document a merge populated and
 * the id it replaced are the same value: population is not an edit.
 */

import { IDENTITY_SIZE_LIMIT, valueIdentity } from './value-identity';

export type SubfieldCoverage = 'descendant' | 'declared';

/** Deeper than this, what is left counts as one changed path. */
export const SUBFIELD_DEPTH_LIMIT = 8;
/** Nodes compared per field before the rest counts as one changed path. */
export const SUBFIELD_VISIT_LIMIT = 1024;

/** What the page offers for a path; built once per update from the cache and the owner scope. */
export interface PathCoverage {
  /** A binding on the path, or a cover on it or on an ancestor. */
  readonly covers: (path: string) => boolean;
  /** A binding or a cover somewhere below the path. */
  readonly reachesBelow: (path: string) => boolean;
}

export interface UncoveredPath {
  readonly path: string;
  /** The current value there, `undefined` where the path was removed. */
  readonly value: unknown;
}

function isContainer(value: unknown): value is Record<string, unknown> | readonly unknown[] {
  return typeof value === 'object' && value !== null;
}

function shapeOf(value: unknown): 'array' | 'object' | 'scalar' {
  if (Array.isArray(value)) return 'array';
  return isContainer(value) ? 'object' : 'scalar';
}

/** The keys to compare below a container: the new ones, and any the previous value had. */
function childKeys(
  previous: unknown,
  next: Record<string, unknown> | readonly unknown[],
): string[] {
  const keys = new Set(Object.keys(next));
  if (isContainer(previous)) for (const key of Object.keys(previous)) keys.add(key);
  return [...keys];
}

function child(value: unknown, key: string): unknown {
  return isContainer(value) ? (value as Record<string, unknown>)[key] : undefined;
}

/** Whether `document` is what a merge puts where the message has the bare `id`. */
function populates(document: unknown, id: unknown): boolean {
  return (
    (typeof id === 'string' || typeof id === 'number') &&
    isContainer(document) &&
    !Array.isArray(document) &&
    (document as Record<string, unknown>)['id'] === id
  );
}

/**
 * Whether two values differ only in what the server populated: the same shape
 * all the way down, except that one holds a document where the other holds its
 * id. The admin posts a relationship or an upload as its id in every message
 * and the merge answers with the document, so a revision rendered before the
 * answer and the one after it meet both forms of one value.
 */
function samePopulation(before: unknown, after: unknown): boolean {
  if (!isContainer(before) || !isContainer(after)) {
    return (
      populates(before, after) ||
      populates(after, before) ||
      valueIdentity(before) === valueIdentity(after)
    );
  }
  if (Array.isArray(before) !== Array.isArray(after)) return false;
  const keys = Object.keys(after);
  if (keys.length !== Object.keys(before).length) return false;
  return keys.every(
    (key) => Object.hasOwn(before, key) && samePopulation(child(before, key), child(after, key)),
  );
}

/** A string, a number, a boolean or `null` that JSON writes as itself: not `-0`, not a number it writes as `null`. */
function isJsonLeaf(value: unknown): boolean {
  if (typeof value === 'number') return Number.isFinite(value) && !Object.is(value, -0);
  return typeof value === 'string' || typeof value === 'boolean' || value === null;
}

/** An array or an object literal, which JSON writes member by member. */
function isJsonContainer(value: unknown): value is Record<string, unknown> | readonly unknown[] {
  if (!isContainer(value) || typeof (value as { toJSON?: unknown }).toJSON === 'function') {
    return false;
  }
  if (Array.isArray(value)) return true;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** No less than a value's JSON text takes beside its characters: 24 for a number, a comma, a key's quotes and colon. */
const VALUE_TEXT = 32;
/** No less than one character of a string or a key takes: `\u0000` is the longest escape. */
const CHARACTER_TEXT = 6;
/** No more than a member's text takes: a character of its own, and the comma or bracket before it. */
const MEMBER_LEAST = 2;
/** What a key takes beside its characters: its quotes and the colon. */
const KEY_LEAST = 3;
/** Deeper than a document nests; a value that holds itself gets no further. */
const WALK_DEPTH_LIMIT = 64;

/**
 * How far the walk in hand has come: the values it met, a length their JSON
 * text does not pass, and one the newer side's text is sure to reach. A walk
 * begun while another is in hand hands these back as it found them.
 */
let walkedValues = 0;
let walkedText = 0;
let walkedLeast = 0;

/**
 * What a walk over two values tells of the JSON a document is made of, without
 * writing either out: `false` where two leaves differ, `true` where every leaf
 * meets its equal, `undefined` where only the identities can say — a document
 * beside its id, a member on one side alone, anything JSON writes as something
 * else, more values than an identity has characters. A member that is
 * `undefined` on both sides is alike: JSON leaves both out of a group and
 * writes both as `null` in a list, and an admin posts one with every block
 * that has no name. A group or a list whose text is longer than an identity
 * has none and counts as changed: `false` as soon as the members met make it
 * that long.
 */
function toldAlike(before: unknown, after: unknown, depth: number): boolean | undefined {
  walkedValues += 1;
  walkedText += VALUE_TEXT;
  if (depth > WALK_DEPTH_LIMIT) return undefined;
  if (isJsonLeaf(after)) {
    walkedLeast += MEMBER_LEAST;
    if (typeof after === 'string') {
      walkedText += after.length * CHARACTER_TEXT;
      // Its characters and the second quote.
      walkedLeast += after.length + 1;
    }
    return isJsonLeaf(before) ? before === after : undefined;
  }
  if (after === undefined) return before === undefined ? true : undefined;
  if (!isJsonContainer(after) || !isJsonContainer(before)) return undefined;
  // A list beside a group: JSON writes neither as the other.
  if (Array.isArray(after) !== Array.isArray(before)) return false;
  let alike: boolean | undefined = true;
  if (Array.isArray(after)) {
    const was = before as readonly unknown[];
    if (was.length !== after.length) return undefined;
    for (let index = 0; index < after.length; index += 1) {
      if (walkedLeast > IDENTITY_SIZE_LIMIT) return false;
      // It met the values a walk may meet: no further member is read.
      if (walkedValues >= IDENTITY_SIZE_LIMIT) return undefined;
      const told = toldAlike(was[index], after[index], depth + 1);
      if (told === false) return false;
      alike &&= told;
    }
    return alike;
  }
  const was = before as Record<string, unknown>;
  const is = after as Record<string, unknown>;
  const keys = Object.keys(is);
  for (const key of keys) {
    if (walkedLeast > IDENTITY_SIZE_LIMIT) return false;
    if (walkedValues >= IDENTITY_SIZE_LIMIT || !Object.hasOwn(was, key)) return undefined;
    walkedText += key.length * CHARACTER_TEXT;
    const member = is[key];
    const told = toldAlike(was[key], member, depth + 1);
    if (told === false) return false;
    // A member told alike is written with its key, but for one that is `undefined`.
    if (told === true && member !== undefined) walkedLeast += key.length + KEY_LEAST;
    alike &&= told;
  }
  // The older group is listed last, for a member it has beside these: an edit,
  // and a group wider than a walk may meet, are answered with one list made.
  return keys.length === Object.keys(was).length ? alike : undefined;
}

/**
 * Whether the two values are one: equal, or equal but for population. An id
 * and its document are told apart without a walk, whatever the document's
 * size. The walk itself needs an identity on both sides, which bounds it by
 * the identity's size limit and keeps it out of a cycle; a value without one
 * counts as changed, as it does for the top-level diff.
 */
function sameValue(before: unknown, after: unknown): boolean {
  // Nothing stood there, and only nothing equals it. Said before the
  // identities: a document read without a previous message has nothing at
  // every path, and each node would be serialised whole to learn that.
  if (before === undefined) return after === undefined;
  // The neighbours of an edit are most of what is compared, and plain JSON:
  // a walk tells them alike, and the edit apart, without writing them out.
  // A member read may run code that compares in turn: the walk in hand gets
  // its count back.
  const values = walkedValues;
  const text = walkedText;
  const least = walkedLeast;
  walkedValues = 0;
  walkedText = 0;
  walkedLeast = 0;
  let told: boolean | undefined;
  try {
    told = toldAlike(before, after, 0);
  } catch {
    // A member that throws when it is read: the identities say, as they did.
  }
  const long = walkedText > IDENTITY_SIZE_LIMIT;
  walkedValues = values;
  walkedText = text;
  walkedLeast = least;
  if (told === false) return false;
  // Alike, member for member: the two texts are as long as each other, and
  // where that may be too long for an identity, one of them says.
  if (told === true) return !long || valueIdentity(after) !== undefined;
  const identity = valueIdentity(after);
  const previous = valueIdentity(before);
  if (identity !== undefined && identity === previous) return true;
  if (populates(before, after) || populates(after, before)) return true;
  return identity !== undefined && previous !== undefined && samePopulation(before, after);
}

/**
 * Whether the value at a dotted path changed between two messages, by the
 * rule the walk below applies. A route-bound element names such a path
 * (`layout.1.note`) while the diff names only its field.
 */
export function pathChanged(
  path: string,
  previous: Readonly<Record<string, unknown>>,
  next: Readonly<Record<string, unknown>>,
): boolean {
  let before: unknown = previous;
  let after: unknown = next;
  for (const key of path.split('.')) {
    before = child(before, key);
    after = child(after, key);
  }
  return !sameValue(before, after);
}

/**
 * The changed paths below `field` that nothing covers, as the largest
 * uncovered subtrees: a path with nothing bound or covered beneath it is
 * reported whole rather than leaf by leaf. `previous` is `undefined` for a
 * document read without a diff, which makes every path "changed".
 */
export function uncoveredChangedPaths(
  field: string,
  previous: unknown,
  next: unknown,
  coverage: PathCoverage,
): UncoveredPath[] {
  const uncovered: UncoveredPath[] = [];
  let visits = 0;
  const visit = (path: string, before: unknown, after: unknown, depth: number): void => {
    visits += 1;
    if (coverage.covers(path) || sameValue(before, after)) return;
    // A path that changed shape — a group that became a scalar, went away or
    // replaced one — changed as a whole, whatever is covered inside it. Without
    // a previous message (`undefined`) there is no shape to compare.
    const reshaped = before !== undefined && shapeOf(before) !== shapeOf(after);
    const descend =
      !reshaped &&
      isContainer(after) &&
      coverage.reachesBelow(path) &&
      depth < SUBFIELD_DEPTH_LIMIT;
    if (!descend) {
      uncovered.push({ path, value: after });
      return;
    }
    const keys = childKeys(before, after);
    // A new, empty group: nothing inside to compare, so the node itself changed.
    if (keys.length === 0) uncovered.push({ path, value: after });
    for (const key of keys) {
      // Out of budget: this node stands for whatever of it is left unvisited.
      if (visits >= SUBFIELD_VISIT_LIMIT) {
        uncovered.push({ path, value: after });
        return;
      }
      visit(`${path}.${key}`, child(before, key), child(after, key), depth + 1);
    }
  };
  visit(field, previous, next, 0);
  return uncovered;
}
