import { describe, expect, it, vi } from 'vitest';
import { pathChanged } from '@core/update/subfield-coverage';
import { IDENTITY_SIZE_LIMIT } from '@core/update/value-identity';

/**
 * ADR 0022's walk and the length of the text it stands for: when a value it
 * told alike is written out after all, and when a value is told changed with
 * nothing written. Each count is pinned at the value where the answer turns.
 */

describe('what the walk knows of the text it does not write', () => {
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
  const block = (heading: string, title: string): Record<string, unknown> => ({
    id: 'b1',
    blockType: 'list',
    heading,
    items: [{ id: 'r1', title, count: 3, open: true, note: null }],
  });
  const changedAt = (before: unknown, after: unknown): boolean =>
    pathChanged('f', { f: before }, { f: after });

  it('writes a value out where its text may be longer than an identity', () => {
    // Six characters of JSON each, so 10 923 of them are past the limit: no identity, a change.
    const escaped = '\u0001'.repeat(Math.ceil(IDENTITY_SIZE_LIMIT / 6));
    expect(changedAt({ text: escaped }, { text: escaped })).toBe(true);
    expect(changedAt({ [escaped]: 1 }, { [escaped]: 1 })).toBe(true);
    // Five characters each with the comma, and 25 for a number at its longest.
    const numbers = Array.from({ length: Math.ceil(IDENTITY_SIZE_LIMIT / 5) + 1 }, () => 1000);
    const long = Array.from(
      { length: Math.ceil(IDENTITY_SIZE_LIMIT / 25) },
      () => -1.2345678901234567e300,
    );
    expect(changedAt(numbers, [...numbers])).toBe(true);
    expect(changedAt(long, [...long])).toBe(true);
    // Well inside the limit the same shapes are one value.
    expect(changedAt({ text: 'a'.repeat(1000) }, { text: 'a'.repeat(1000) })).toBe(false);
    expect(changedAt(numbers.slice(0, 1000), numbers.slice(0, 1000))).toBe(false);
    expect(changedAt(long.slice(0, 1000), long.slice(0, 1000))).toBe(false);
  });

  it('counts 32 characters for a value and six for each of a string or a key', () => {
    // The group, its member `k` and the string: 32 + 6 + 32 + 6 × 10 911 is the limit.
    const atLimit = (): unknown => ({ k: 'a'.repeat(10_911) });
    const pastLimit = (): unknown => ({ k: 'a'.repeat(10_912) });
    expect(written(() => changedAt(atLimit(), atLimit()))).toEqual({ writes: 0, answer: false });
    expect(written(() => changedAt(pastLimit(), pastLimit()))).toEqual({
      writes: 1,
      answer: false,
    });
    // The key counts as the string does: 32 + 6 × 10 911 + 32 is two characters short of it.
    const keyed = (length: number): unknown => ({ ['a'.repeat(length)]: 1 });
    expect(written(() => changedAt(keyed(10_911), keyed(10_911)))).toEqual({
      writes: 0,
      answer: false,
    });
    expect(written(() => changedAt(keyed(10_913), keyed(10_913)))).toEqual({
      writes: 1,
      answer: false,
    });
    // A list of 2 047 numbers: 2 048 values of 32 characters.
    const list = (length: number): unknown => Array.from({ length }, () => 1);
    expect(written(() => changedAt(list(2047), list(2047)))).toEqual({ writes: 0, answer: false });
    expect(written(() => changedAt(list(2048), list(2048)))).toEqual({ writes: 1, answer: false });
  });

  it('writes one of two values it told alike, to learn whether an identity can be', () => {
    // 32 767 numbers are 65 535 characters, one more is past an identity: a change.
    const list = (length: number): unknown => Array.from({ length }, () => 1);
    expect(written(() => changedAt(list(32_767), list(32_767)))).toEqual({
      writes: 1,
      answer: false,
    });
    expect(written(() => changedAt(list(32_768), list(32_768)))).toEqual({
      writes: 1,
      answer: true,
    });
    // An edit is told apart before either is written, however long they are.
    const ending = (last: number): unknown => [...Array.from({ length: 30_000 }, () => 1), last];
    expect(written(() => changedAt(ending(2), ending(3)))).toEqual({ writes: 0, answer: true });
    // A string is its own identity up to the limit, and never written.
    const long = (length: number): string => 'a'.repeat(length);
    const most = IDENTITY_SIZE_LIMIT;
    expect(written(() => changedAt(long(most), long(most)))).toEqual({ writes: 0, answer: false });
    expect(written(() => changedAt(long(most + 1), long(most + 1)))).toEqual({
      writes: 0,
      answer: true,
    });
  });

  it('tells a value changed, and writes none of it, once its members are longer than an identity', () => {
    let listings = 0;
    const listed = <Value extends object>(value: Value): Value =>
      new Proxy(value, { ownKeys: (target) => ((listings += 1), Reflect.ownKeys(target)) });
    const page = (): Record<string, unknown>[] =>
      Array.from({ length: 400 }, (_, index) => block(`Heading ${String(index)}`, 'x'.repeat(200)));
    // Equal, and too long to be one value: a change, as the identities say, with neither side written.
    expect(written(() => changedAt(listed(page()), page()))).toEqual({ writes: 0, answer: true });
    expect(listings).toBe(0);
    expect(JSON.stringify(page()).length).toBeGreaterThan(IDENTITY_SIZE_LIMIT);
    const numbers = (): number[] => Array.from({ length: 40_000 }, () => 7);
    expect(written(() => changedAt(numbers(), numbers()))).toEqual({ writes: 0, answer: true });
  });

  it('counts two characters for a member, a string with its second quote, a key with its quotes and colon', () => {
    // 32 768 numbers make 65 536 characters for sure, which an identity may have: the next member is read,
    // and after it the list is at its end. A 32 770th is not read.
    const list = (length: number): unknown => Array.from({ length }, () => 1);
    expect(written(() => changedAt(list(32_769), list(32_769)))).toEqual({
      writes: 1,
      answer: true,
    });
    expect(written(() => changedAt(list(32_770), list(32_770)))).toEqual({
      writes: 0,
      answer: true,
    });
    // A string of 65 533 characters and its three: at the limit, and one more is past it.
    const text = (length: number): unknown => ['a'.repeat(length), 1];
    expect(written(() => changedAt(text(65_533), text(65_533)))).toEqual({
      writes: 1,
      answer: true,
    });
    expect(written(() => changedAt(text(65_534), text(65_534)))).toEqual({
      writes: 0,
      answer: true,
    });
    // A key of 65 531 characters, its three and its member's two: the same.
    const keyed = (length: number): unknown => ({ ['k'.repeat(length)]: 1, z: 1 });
    expect(written(() => changedAt(keyed(65_531), keyed(65_531)))).toEqual({
      writes: 1,
      answer: true,
    });
    expect(written(() => changedAt(keyed(65_532), keyed(65_532)))).toEqual({
      writes: 0,
      answer: true,
    });
  });

  it('counts nothing for a member JSON may leave out, nor for its key', () => {
    // JSON writes `{"a":1,"b":2}` for both: one value, whatever the key of the member it leaves out.
    // The member told alike has one text written, to learn its length; the other is left to the identities.
    const sparse = (left: unknown): unknown => ({ ['k'.repeat(70_000)]: left, a: 1, b: 2 });
    expect(written(() => changedAt(sparse(undefined), sparse(undefined)))).toEqual({
      writes: 1,
      answer: false,
    });
    const none = (): number => 1;
    expect(written(() => changedAt(sparse(none), sparse(none)))).toEqual({
      writes: 2,
      answer: false,
    });
    // A list of them is written as `null` each: 13 107 make an identity's text, one more does not.
    const nothing = (length: number): unknown => Array.from({ length }, () => undefined);
    expect(written(() => changedAt(nothing(13_107), nothing(13_107)))).toEqual({
      writes: 1,
      answer: false,
    });
    expect(written(() => changedAt(nothing(13_108), nothing(13_108)))).toEqual({
      writes: 1,
      answer: true,
    });
    // 40 000 members only an identity can tell, written as `0`: no text is sure before it is written.
    const zeros = (): unknown => Array.from({ length: 20_000 }, () => -0);
    expect(written(() => changedAt(zeros(), zeros()))).toEqual({ writes: 2, answer: false });
  });

  it('starts every walk at nothing', () => {
    const large = (): unknown => ({ k: 'a'.repeat(20_000) });
    expect(written(() => changedAt(large(), large()))).toEqual({ writes: 1, answer: false });
    expect(written(() => changedAt({ a: 1 }, { a: 1 }))).toEqual({ writes: 0, answer: false });
    // Nor does a walk that met more text than an identity has leave any of it to the next.
    const long = (): unknown => Array.from({ length: 40_000 }, () => 7);
    expect(changedAt(long(), long())).toBe(true);
    expect(written(() => changedAt({ a: [1, 2] }, { a: [1, 2] }))).toEqual({
      writes: 0,
      answer: false,
    });
  });

  it('keeps its count when a member read compares in turn', () => {
    // No message carries such a member; a value handed over in the page can read one through code.
    const around = (first: unknown, last: Record<string, unknown>): Record<string, unknown> =>
      Object.assign(
        Object.defineProperty({ first }, 'between', {
          enumerable: true,
          get: () => changedAt({ a: 1 }, { a: 1 }),
        }),
        last,
      );
    // 66 KiB of text on either side of the member: no identity, and one text written to learn it.
    const text = (): unknown => around('x'.repeat(60_000), { last: 'x'.repeat(6_000) });
    expect(written(() => changedAt(text(), text()))).toEqual({ writes: 1, answer: true });
    // 80 KiB of members: sure to be too long before the last is read, with nothing written.
    const sure = (): unknown => around('x'.repeat(40_000), { last: 'x'.repeat(40_000), end: 1 });
    expect(written(() => changedAt(sure(), sure()))).toEqual({ writes: 0, answer: true });
    // More values than a walk may meet: left to the identities, which write both sides.
    const blank = (): unknown[] => Array.from({ length: 40_000 }, () => undefined);
    const many = (): unknown => [...blank(), around(1, {}), ...blank()];
    expect(written(() => changedAt(many(), many()))).toEqual({ writes: 2, answer: true });
  });
});
