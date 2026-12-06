import { describe, expect, it, vi } from 'vitest';
import {
  pathChanged,
  SUBFIELD_DEPTH_LIMIT,
  SUBFIELD_VISIT_LIMIT,
  uncoveredChangedPaths,
  type PathCoverage,
} from '@core/update/subfield-coverage';
import { IDENTITY_SIZE_LIMIT } from '@core/update/value-identity';

/**
 * ADR 0022's walk, case by case: each rule the property test holds in
 * general, pinned with the one input that decides it.
 */

function coverage(bound: readonly string[]): PathCoverage {
  const set = new Set(bound);
  return {
    covers: (path) => set.has(path),
    reachesBelow: (path) => bound.some((entry) => entry.startsWith(`${path}.`)),
  };
}

const paths = (found: readonly { path: string }[]): string[] => found.map(({ path }) => path);

describe('uncoveredChangedPaths', () => {
  it('names the changed sibling and not the covered one', () => {
    const before = { eyebrow: 'E', description: 'D' };
    const after = { eyebrow: 'E2', description: 'D2' };
    expect(paths(uncoveredChangedPaths('hero', before, after, coverage(['hero.eyebrow'])))).toEqual(
      ['hero.description'],
    );
  });

  it('reports nothing for an unchanged group or a covered root', () => {
    const value = { eyebrow: 'E', description: 'D' };
    expect(uncoveredChangedPaths('hero', value, { ...value }, coverage(['hero.eyebrow']))).toEqual(
      [],
    );
    expect(uncoveredChangedPaths('hero', value, { a: 1 }, coverage(['hero']))).toEqual([]);
  });

  it('reports a subtree nothing reaches into whole, with its value', () => {
    const after = { cta: { label: 'L', url: 'U' }, eyebrow: 'E' };
    expect(uncoveredChangedPaths('hero', undefined, after, coverage(['hero.eyebrow']))).toEqual([
      { path: 'hero.cta', value: { label: 'L', url: 'U' } },
    ]);
  });

  it('reads a document without a previous message without serialising any of it', () => {
    let serialised = 0;
    const counted = <Value extends object>(value: Value): Value =>
      Object.defineProperty(value, 'toJSON', {
        enumerable: false,
        value: () => {
          serialised += 1;
          return {};
        },
      });
    const after = counted({
      eyebrow: 'E',
      cta: counted({ label: 'L' }),
      rows: counted([counted({ title: 'T', note: 'N' })]),
    });
    const bound = coverage(['hero.eyebrow', 'hero.rows.0.title']);
    expect(paths(uncoveredChangedPaths('hero', undefined, after, bound))).toEqual([
      'hero.cta',
      'hero.rows.0.note',
    ]);
    expect(serialised).toBe(0);
  });

  it('counts a change of shape as a change of the whole path', () => {
    const bound = coverage(['hero.a']);
    expect(paths(uncoveredChangedPaths('hero', [], { a: 1 }, bound))).toEqual(['hero']);
    expect(paths(uncoveredChangedPaths('hero', { a: 1 }, false, bound))).toEqual(['hero']);
    expect(paths(uncoveredChangedPaths('hero', { a: 1 }, undefined, bound))).toEqual(['hero']);
    expect(paths(uncoveredChangedPaths('hero', null, { a: 1 }, bound))).toEqual(['hero']);
  });

  it('reports a new, empty group as the group', () => {
    expect(paths(uncoveredChangedPaths('hero', undefined, {}, coverage(['hero.a'])))).toEqual([
      'hero',
    ]);
  });

  it('counts values too large for an identity as changed', () => {
    const big = (fill: string): string => fill.repeat(IDENTITY_SIZE_LIMIT + 1);
    const found = uncoveredChangedPaths(
      'hero',
      { body: big('a'), eyebrow: 'E' },
      { body: big('a'), eyebrow: 'E' },
      coverage(['hero.eyebrow']),
    );
    expect(paths(found)).toEqual(['hero.body']);
  });

  it(`stops at depth ${String(SUBFIELD_DEPTH_LIMIT)} and reports what lies below as one path`, () => {
    let deep: unknown = 'leaf';
    for (let i = 0; i < SUBFIELD_DEPTH_LIMIT + 4; i += 1) deep = { a: deep };
    const bottom = `f${'.a'.repeat(SUBFIELD_DEPTH_LIMIT + 4)}`;
    const found = uncoveredChangedPaths('f', undefined, deep, coverage([bottom]));
    expect(paths(found)).toEqual([`f${'.a'.repeat(SUBFIELD_DEPTH_LIMIT)}`]);
  });

  it(`stops after ${String(SUBFIELD_VISIT_LIMIT)} nodes and reports the rest as the parent`, () => {
    const wide = Object.fromEntries(
      Array.from({ length: SUBFIELD_VISIT_LIMIT * 2 }, (_, i) => [`k${String(i)}`, i]),
    );
    const found = paths(uncoveredChangedPaths('f', {}, wide, coverage(['f.k0'])));
    // The root and 1 023 children are visited; k0 is covered, the rest stand as `f`.
    expect(found).toHaveLength(SUBFIELD_VISIT_LIMIT - 1);
    expect(found.at(-2)).toBe(`f.k${String(SUBFIELD_VISIT_LIMIT - 2)}`);
    expect(found.at(-1)).toBe('f');
  });
});

/**
 * Population is not an edit: the admin posts an upload or a relationship as
 * its id, a merge answers with the document, and a revision rendered before the
 * answer meets the one after it.
 */
describe('a document and the id it stands for', () => {
  const MEDIA = { id: 2, alt: 'Plates', url: '/media/plates.jpg' };
  const bound = coverage(['hero.kicker']);
  const changed = (before: unknown, after: unknown): string[] =>
    paths(
      uncoveredChangedPaths(
        'hero',
        { kicker: 'K', media: before },
        { kicker: 'K2', media: after },
        bound,
      ),
    );

  it('are one value, in either direction', () => {
    expect(changed(2, MEDIA)).toEqual([]);
    expect(changed(MEDIA, 2)).toEqual([]);
    expect(changed('a1', { ...MEDIA, id: 'a1' })).toEqual([]);
  });

  it('are one value inside a polymorphic relationship and a list of them', () => {
    expect(
      changed({ relationTo: 'media', value: 2 }, { relationTo: 'media', value: MEDIA }),
    ).toEqual([]);
    expect(changed([2, 3], [MEDIA, { ...MEDIA, id: 3 }])).toEqual([]);
  });

  it('differ when the id does, or its type, or the order of a list', () => {
    expect(changed(3, MEDIA)).toEqual(['hero.media']);
    expect(changed('2', MEDIA)).toEqual(['hero.media']);
    expect(changed([3, 2], [MEDIA, { ...MEDIA, id: 3 }])).toEqual(['hero.media']);
    expect(changed(true, { ...MEDIA, id: true })).toEqual(['hero.media']);
  });

  it('differ when anything else about the shape does', () => {
    expect(changed([2], [MEDIA, MEDIA])).toEqual(['hero.media']);
    expect(changed({ value: 2 }, { value: MEDIA, extra: 1 })).toEqual(['hero.media']);
    expect(changed({ value: 2, a: 1 }, { value: MEDIA, b: 1 })).toEqual(['hero.media']);
    expect(changed([2], { 0: MEDIA })).toEqual(['hero.media']);
    expect(changed([MEDIA], [MEDIA, 2])).toEqual(['hero.media']);
    expect(
      changed({ relationTo: 'media', value: 2 }, { relationTo: 'pages', value: MEDIA }),
    ).toEqual(['hero.media']);
  });
});

describe('a document and its id, past the size an identity has', () => {
  const big = 'x'.repeat(IDENTITY_SIZE_LIMIT + 1);
  const bound = coverage(['hero.kicker']);
  const changed = (before: unknown, after: unknown): string[] =>
    paths(
      uncoveredChangedPaths(
        'hero',
        { kicker: 'K', media: before },
        { kicker: 'K2', media: after },
        bound,
      ),
    );

  it('are one value without a walk, whatever the document holds', () => {
    expect(changed(2, { id: 2, caption: big })).toEqual([]);
    expect(changed({ id: 2, caption: big }, 2)).toEqual([]);
  });

  it('count as changed where only a walk could tell, and a cycle is never walked', () => {
    expect(changed([2], [{ id: 2, caption: big }])).toEqual(['hero.media']);
    expect(changed([{ id: 2, caption: big }], [2])).toEqual(['hero.media']);
    const cyclic = (): Record<string, unknown> => {
      const node: Record<string, unknown> = { id: 'n' };
      node['self'] = node;
      return node;
    };
    expect(changed(cyclic(), cyclic())).toEqual(['hero.media']);
  });
});

/**
 * Most of what the walk compares is the neighbours of an edit, plain JSON on
 * both sides: they are told alike, and the edit apart, without writing either
 * out. What JSON writes as something else is left to the identities, so its
 * answers are the ones the identities give.
 */
describe('what is told of two values without writing them out', () => {
  /** How often a value was written out as JSON while `run` ran, and what it answered. */
  function written<Answer>(run: () => Answer): { writes: number; answer: Answer } {
    const stringify = vi.spyOn(JSON, 'stringify');
    try {
      const answer = run();
      return { writes: stringify.mock.calls.length, answer };
    } finally {
      stringify.mockRestore();
    }
  }
  const row = (title: string): Record<string, unknown> => ({
    id: 'r1',
    title,
    count: 3,
    open: true,
    note: null,
  });
  const block = (heading: string, title = 'Soup'): Record<string, unknown> => ({
    id: 'b1',
    blockType: 'list',
    heading,
    items: [row(title)],
  });
  const changedAt = (before: unknown, after: unknown): boolean =>
    pathChanged('f', { f: before }, { f: after });

  it('tells equal content alike, in whatever order its members stand', () => {
    const reordered = {
      items: [{ note: null, open: true, count: 3, title: 'Soup', id: 'r1' }],
      heading: 'Menu',
      blockType: 'list',
      id: 'b1',
    };
    const bare = Object.assign(Object.create(null) as Record<string, unknown>, block('Menu'));
    expect(written(() => changedAt(block('Menu'), reordered))).toEqual({
      writes: 0,
      answer: false,
    });
    expect(written(() => changedAt(block('Menu'), bare))).toEqual({ writes: 0, answer: false });
    expect(written(() => changedAt('Menu', 'Menu'))).toEqual({ writes: 0, answer: false });
    expect(written(() => changedAt([], []))).toEqual({ writes: 0, answer: false });
  });

  it('tells an edit apart at the leaf it changed', () => {
    const apart = { writes: 0, answer: true };
    expect(written(() => changedAt(block('Menu'), block('Menu of the day')))).toEqual(apart);
    expect(written(() => changedAt(block('Menu'), block('Menu', 'Stew')))).toEqual(apart);
    expect(written(() => changedAt({ n: 1 }, { n: 2 }))).toEqual(apart);
    expect(written(() => changedAt({ n: 1 }, { n: '1' }))).toEqual(apart);
    expect(written(() => changedAt({ on: true }, { on: false }))).toEqual(apart);
    expect(written(() => changedAt({ note: null }, { note: 0 }))).toEqual(apart);
    expect(written(() => changedAt([1, 2, 3], [1, 2, 4]))).toEqual(apart);
  });

  it('reads nothing after the first difference', () => {
    let reads = 0;
    const counted = { enumerable: true, get: () => ((reads += 1), 'later') };
    const group = (first: string): unknown => Object.defineProperty({ first }, 'later', counted);
    const list = (first: string): unknown => Object.defineProperty([first, 'x'], 1, counted);
    expect(written(() => changedAt(group('a'), group('b')))).toEqual({ writes: 0, answer: true });
    expect(written(() => changedAt(list('a'), list('b')))).toEqual({ writes: 0, answer: true });
    expect(reads).toBe(0);
    // Equal up to there, both sides are read to the end.
    expect(changedAt(group('a'), group('a'))).toBe(false);
    expect(changedAt(list('a'), list('a'))).toBe(false);
    expect(reads).toBe(4);
  });

  it('tells a list from a group', () => {
    expect(written(() => changedAt([], {}))).toEqual({ writes: 0, answer: true });
    expect(written(() => changedAt({ 0: 'a' }, ['a']))).toEqual({ writes: 0, answer: true });
    // What is no object literal is written out, and is no list either.
    expect(written(() => changedAt(new Map(), []))).toEqual({ writes: 2, answer: true });
  });

  it('walks a group and writes none of the blocks beside the edit', () => {
    const bound = coverage(['layout.0.heading', 'layout.1.heading', 'layout.2.heading']);
    const before = [block('Starters'), block('Mains'), block('Desserts')];
    const after = [block('Starters'), block('Mains of the day'), block('Desserts')];
    expect(written(() => uncoveredChangedPaths('layout', before, after, bound))).toEqual({
      writes: 0,
      answer: [],
    });
  });

  it('counts a member or a row that went away as a change', () => {
    expect(changedAt({ a: 1, b: 2 }, { a: 1 })).toBe(true);
    expect(changedAt({ a: 1 }, { a: 1, b: 2 })).toBe(true);
    expect(changedAt([1, 2], [1])).toBe(true);
    expect(changedAt([1], [1, 2])).toBe(true);
  });

  it('counts another document inside equal content as a change', () => {
    const media = { id: 2, alt: 'Plates' };
    // The member after it is equal, and the last one the walk meets.
    expect(changedAt({ value: 3, kind: 'media' }, { value: media, kind: 'media' })).toBe(true);
    expect(changedAt({ value: 2, kind: 'media' }, { value: media, kind: 'media' })).toBe(false);
    expect(changedAt({ value: media, kind: 'media' }, { value: 3, kind: 'media' })).toBe(true);
    expect(changedAt([3, 'media'], [media, 'media'])).toBe(true);
    expect(changedAt([2, 'media'], [media, 'media'])).toBe(false);
  });

  it('leaves to the identities what JSON writes as something else', () => {
    const fixed = <Value extends object>(value: Value): Value =>
      Object.defineProperty(value, 'toJSON', { enumerable: false, value: () => 'fixed' });
    // JSON leaves these members out, or writes them as `null` or `0`.
    expect(changedAt({ a: 1 }, { a: 1, b: undefined })).toBe(false);
    expect(changedAt({ a: 1, b: undefined }, { a: 1, c: undefined })).toBe(false);
    expect(changedAt([1, undefined], [1, null])).toBe(false);
    expect(changedAt({ a: Number.NaN }, { a: null })).toBe(false);
    expect(changedAt({ a: -0 }, { a: 0 })).toBe(false);
    // It writes what `toJSON` hands it, not the members.
    expect(changedAt(fixed({ a: 1 }), fixed({ a: 2 }))).toBe(false);
    // On its own a number keeps its sign and `NaN` equals itself.
    expect(changedAt(-0, 0)).toBe(true);
    expect(changedAt(Number.NaN, Number.NaN)).toBe(false);
    // What it cannot write has no identity.
    expect(changedAt({ a: 1n }, { a: 1n })).toBe(true);
    expect(changedAt(Object(1n), Object(1n))).toBe(true);
    expect(changedAt(Object(1n), {})).toBe(true);
    expect(changedAt({}, Object(1n))).toBe(true);
  });

  it('tells alike a member that is `undefined` on both sides, and writes neither value', () => {
    // What an admin posts for a block without a name. JSON leaves the member out on both sides.
    const unnamed = (heading: string): Record<string, unknown> => ({
      ...block(heading),
      blockName: undefined,
    });
    expect(written(() => changedAt([unnamed('Soups')], [unnamed('Soups')]))).toEqual({
      writes: 0,
      answer: false,
    });
    expect(written(() => changedAt([unnamed('Soups')], [unnamed('Salads')]))).toEqual({
      writes: 0,
      answer: true,
    });
    // In a list it writes both as `null`.
    expect(written(() => changedAt([1, undefined], [1, undefined]))).toEqual({
      writes: 0,
      answer: false,
    });
    // Beside `null`, or beside a member the other side lacks, only the identities can say.
    expect(written(() => changedAt([1, undefined], [1, null]))).toEqual({
      writes: 2,
      answer: false,
    });
    expect(written(() => changedAt([1, null], [1, undefined]))).toEqual({
      writes: 2,
      answer: false,
    });
    expect(written(() => changedAt({ a: 1, b: undefined }, { a: 1 }))).toEqual({
      writes: 2,
      answer: false,
    });
    expect(written(() => changedAt({ a: 1 }, { a: 1, b: undefined }))).toEqual({
      writes: 2,
      answer: false,
    });
    expect(changedAt({ a: null }, { a: undefined })).toBe(true);
    expect(changedAt({ a: undefined }, { a: null })).toBe(true);
  });

  it('takes a member for one the other side has, not for one it inherits', () => {
    const own = JSON.parse('{"__proto__":{}}') as Record<string, unknown>;
    expect(changedAt({ b: undefined }, own)).toBe(true);
  });

  it('walks 64 levels down and no further', () => {
    const nested = (levels: number, wrap: (value: unknown) => unknown): unknown => {
      let value: unknown = 'leaf';
      for (let level = 0; level < levels; level += 1) value = wrap(value);
      return value;
    };
    const group = (value: unknown): unknown => ({ a: value });
    const list = (value: unknown): unknown => [value];
    for (const wrap of [group, list]) {
      const told = written(() => changedAt(nested(64, wrap), nested(64, wrap)));
      const left = written(() => changedAt(nested(65, wrap), nested(65, wrap)));
      expect(told).toEqual({ writes: 0, answer: false });
      expect(left).toEqual({ writes: 2, answer: false });
    }
  });

  it('meets as many values as an identity has characters and no more', () => {
    // The list is the first value it meets, the edit the last. The members before it are ones
    // only an identity can tell (JSON writes `-0` as `0`), so no text is sure and the count decides.
    const list = (length: number, last: number): unknown =>
      Array.from({ length }, (_, index) => (index === length - 1 ? last : -0));
    const within = IDENTITY_SIZE_LIMIT - 1;
    expect(written(() => changedAt(list(within, 1), list(within, 2)))).toEqual({
      writes: 0,
      answer: true,
    });
    expect(written(() => changedAt(list(within + 1, 1), list(within + 1, 2)))).toEqual({
      writes: 2,
      answer: true,
    });
  });

  it('reads no member past the values it may meet', () => {
    // The list is the first value, so its last three members are the first
    // three a walk may not meet. They count their reads: the identity that
    // answers in the walk's place reads each once, the walk none. Every
    // member is one only an identity can tell, so no text is sure before.
    const length = IDENTITY_SIZE_LIMIT + 2;
    let reads = 0;
    const counted = {
      enumerable: true,
      get: (): number => {
        reads += 1;
        return -0;
      },
    };
    const list = Array.from({ length }, () => -0);
    for (let index = length - 3; index < length; index += 1) {
      Object.defineProperty(list, index, counted);
    }
    expect(
      changedAt(
        Array.from({ length }, () => -0),
        list,
      ),
    ).toBe(true);
    expect(reads).toBe(3);

    reads = 0;
    const keys = Array.from({ length }, (_, index) => `k${String(index)}`);
    const group = Object.fromEntries(keys.map((key) => [key, -0]));
    for (const key of keys.slice(-3)) Object.defineProperty(group, key, counted);
    expect(changedAt(Object.fromEntries(keys.map((key) => [key, -0])), group)).toBe(true);
    expect(reads).toBe(3);
  });

  it('lists the older group only after each member met its partner', () => {
    let listings = 0;
    const listed = (group: Record<string, unknown>): Record<string, unknown> =>
      new Proxy(group, { ownKeys: (target) => ((listings += 1), Reflect.ownKeys(target)) });
    // An edit is told apart at its member: the older side is never listed.
    expect(written(() => changedAt(listed({ a: 1, b: 2 }), { a: 1, b: 3 }))).toEqual({
      writes: 0,
      answer: true,
    });
    expect(listings).toBe(0);
    // Equal members: listed once, for a member it may have beside them.
    expect(changedAt(listed({ a: 1, b: 2 }), { a: 1, b: 2 })).toBe(false);
    expect(listings).toBe(1);

    // A group wider than a walk may meet, of members only an identity can
    // tell: once, by the identity that answers in the walk's place.
    listings = 0;
    const keys = Array.from({ length: IDENTITY_SIZE_LIMIT + 2 }, (_, index) => `k${String(index)}`);
    const wide = (): Record<string, unknown> => Object.fromEntries(keys.map((key) => [key, -0]));
    expect(changedAt(listed(wide()), wide())).toBe(true);
    expect(listings).toBe(1);
  });

  it('gives up on a value that holds itself over and over', () => {
    const tangled = (): Record<string, unknown> => {
      const node: Record<string, unknown> = { id: 'n' };
      node['left'] = node;
      node['right'] = node;
      return node;
    };
    expect(changedAt(tangled(), tangled())).toBe(true);
    // It met more values than an identity has characters; the next walk counts its own.
    expect(written(() => changedAt({ a: 1 }, { a: 1 }))).toEqual({ writes: 0, answer: false });
  });

  it('leaves a value that throws when it is read to the identities', () => {
    // No message carries one, a value handed over in the page can. It has no identity: changed.
    const plain = { id: 'b1', heading: 'Soups' };
    const throwing = (key: string, enumerable: boolean): Record<string, unknown> =>
      Object.defineProperty({ ...plain }, key, {
        enumerable,
        get: () => {
          throw new Error('read');
        },
      });
    const sealed = (): Record<string, unknown> =>
      new Proxy(plain, {
        ownKeys: () => {
          throw new Error('listed');
        },
      });
    expect(changedAt(plain, throwing('toJSON', false))).toBe(true);
    expect(changedAt(throwing('toJSON', false), plain)).toBe(true);
    expect(changedAt(throwing('toJSON', true), throwing('toJSON', true))).toBe(true);
    expect(changedAt(throwing('heading', true), throwing('heading', true))).toBe(true);
    expect(changedAt(plain, sealed())).toBe(true);
    // The walk that ended there leaves nothing to the next.
    expect(written(() => changedAt(plain, { ...plain }))).toEqual({ writes: 0, answer: false });
  });
});

describe('pathChanged', () => {
  const before = { layout: [{ heading: 'Menu' }, { note: 'Saved', media: 2 }] };

  it('compares the value at the path, not its field', () => {
    const after = { layout: [{ heading: 'Menu of the day' }, { note: 'Saved', media: 2 }] };
    expect(pathChanged('layout.1.note', before, after)).toBe(false);
    expect(pathChanged('layout.0.heading', before, after)).toBe(true);
  });

  it('counts a path neither message has as unchanged', () => {
    expect(pathChanged('layout.5.note', before, before)).toBe(false);
    expect(pathChanged('missing.path', {}, {})).toBe(false);
  });

  it('counts a path that appears or goes away as changed, and population as none', () => {
    expect(pathChanged('layout.2.note', before, { layout: [{}, {}, { note: 'New' }] })).toBe(true);
    expect(pathChanged('layout.1.note', before, { layout: [{}, {}] })).toBe(true);
    const populated = { layout: [{ heading: 'Menu' }, { note: 'Saved', media: { id: 2 } }] };
    expect(pathChanged('layout.1.media', before, populated)).toBe(false);
    expect(pathChanged('layout.1.media', populated, before)).toBe(false);
  });
});
