import { describe, expect, it } from 'vitest';
import { resolveFieldValue } from '@core/session/lifecycle';
import { pathSegments } from '@core/update/field-value';

describe('resolveFieldValue', () => {
  it('reads top-level fields', () => {
    expect(resolveFieldValue({ a: 1 }, 'a', undefined)).toBe(1);
  });

  it('reads nested dotted paths', () => {
    expect(resolveFieldValue({ hero: { title: 'x' } }, 'hero.title', undefined)).toBe('x');
  });

  it('falls back to locale-suffixed key when present', () => {
    expect(resolveFieldValue({ title_de: 'DE' }, 'title', 'de')).toBe('DE');
  });

  it('prefers a locale-suffixed key for an explicit binding override', () => {
    expect(resolveFieldValue({ title: 'EN', title_de: 'DE' }, 'title', 'de', true)).toBe('DE');
  });

  it('falls back to a locale-suffixed top-level key for a dotted path', () => {
    expect(resolveFieldValue({ 'hero.alt_de': 'Deutsch' }, 'hero.alt', 'de')).toBe('Deutsch');
  });

  it('falls back to it where the group is there and the path stops at its last segment', () => {
    expect(
      resolveFieldValue({ hero: { title: 'x' }, 'hero.alt_de': 'Deutsch' }, 'hero.alt', 'de'),
    ).toBe('Deutsch');
  });

  it('blocks prototype pollution keys', () => {
    expect(resolveFieldValue({}, '__proto__', undefined)).toBeUndefined();
    expect(resolveFieldValue({}, 'constructor', undefined)).toBeUndefined();
    expect(resolveFieldValue({}, 'a.__proto__.x', undefined)).toBeUndefined();
  });

  it('returns undefined for missing fields', () => {
    expect(resolveFieldValue({}, 'missing', undefined)).toBeUndefined();
  });

  it('returns undefined when intermediate path segment is not an object', () => {
    expect(resolveFieldValue({ a: 'x' }, 'a.b', undefined)).toBeUndefined();
  });
});

describe('pathSegments', () => {
  it('splits a path once and hands the same segments out again', () => {
    const first = pathSegments('layout.0.rows.3.title');
    expect(first).toEqual(['layout', '0', 'rows', '3', 'title']);
    expect(pathSegments('layout.0.rows.3.title')).toBe(first);
  });

  it('keeps 20,000 paths and lets the oldest go first, read since or not', () => {
    const fill = (prefix: string, count: number): void => {
      for (let index = 0; index < count; index += 1) pathSegments(`${prefix}.${String(index)}`);
    };
    // Whatever the cases above left is gone after as many paths as are kept.
    fill('before', 20_000);
    const oldest = pathSegments('oldest.path');
    const second = pathSegments('second.path');
    fill('after', 19_998);
    expect(pathSegments('oldest.path')).toBe(oldest);

    pathSegments('one.more');

    expect(pathSegments('second.path')).toBe(second);
    const again = pathSegments('oldest.path');
    expect(again).not.toBe(oldest);
    expect(again).toEqual(['oldest', 'path']);
  });
});
