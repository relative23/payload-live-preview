import { describe, expect } from 'vitest';
import { fc, it } from '@fast-check/vitest';
import { morphElement } from '@core/bindings/morph';
import { propertyParameters } from './fast-check';

/**
 * ADR 0008 §2 as a property: for any keyed list and any rendered list of the
 * same kind of items, the morph leaves the live container equal to the
 * rendered markup, keeps the element of every key that survives, and
 * changes nothing when asked again with the same markup. Unkeyed items that
 * look alike get the first and the last promise, not identity; siblings that
 * differ by class keep theirs while the order stays, and look-alikes that
 * differ by text while nothing but a coming or a going happens (§11).
 */

// `toEqual` takes two nodes with the same markup for equal; here a node equals only itself.
expect.addEqualityTesters([
  (a, b) => (a instanceof Node && b instanceof Node ? a === b : undefined),
]);

const KEY = 'data-payload-key';
const options = { keyAttributes: [KEY] };

const key = fc.stringMatching(/^[a-z][a-z0-9]{0,5}$/);
const text = fc.stringMatching(/^[A-Za-z0-9 ]{0,12}$/);
const tag = fc.constantFrom('li', 'div', 'span');
const item = fc.record({ key, text, flag: fc.boolean() });
const mixedItem = fc.record({ key, tag, text, flag: fc.boolean(), owned: fc.boolean() });
const keyedList = fc.uniqueArray(item, { selector: (entry) => entry.key, maxLength: 12 });
const mixedKeyedList = fc.uniqueArray(mixedItem, { selector: (entry) => entry.key, maxLength: 10 });
const unkeyedList = fc.array(fc.record({ text, flag: fc.boolean() }), { maxLength: 12 });

interface Keyed {
  readonly key: string;
  readonly text: string;
  readonly flag: boolean;
}
interface MixedKeyed extends Keyed {
  readonly tag: string;
  readonly owned: boolean;
}
interface Plain {
  readonly text: string;
  readonly flag: boolean;
}

function keyedHtml(items: readonly Keyed[]): string {
  return items
    .map(
      (entry) => `<li ${KEY}="${entry.key}"${entry.flag ? ' class="on"' : ''}>${entry.text}</li>`,
    )
    .join('');
}

function mixedKeyedHtml(items: readonly MixedKeyed[]): string {
  return items
    .map(
      (entry) =>
        `<${entry.tag} ${KEY}="${entry.key}"${entry.flag ? ' class="on"' : ''}${entry.owned ? ' data-payload-owned=""' : ''}>${entry.text}</${entry.tag}>`,
    )
    .join('');
}

function plainHtml(items: readonly Plain[]): string {
  return items.map((entry) => `<li${entry.flag ? ' class="on"' : ''}>${entry.text}</li>`).join('');
}

function list(inner: string): Element {
  const ul = document.createElement('ul');
  ul.innerHTML = inner;
  return ul;
}

describe('the keyed morph, for any list', () => {
  it.prop([keyedList, keyedList], propertyParameters(20260919))(
    'lands on the rendered markup and keeps the element of every surviving key',
    (before, after) => {
      const live = list(keyedHtml(before));
      const identities = new Map(
        Array.from(live.children, (child) => [child.getAttribute(KEY) ?? '', child]),
      );
      const rendered = list(keyedHtml(after));
      const wanted = rendered.innerHTML;
      expect(morphElement(live, rendered, options)).toBe(live);
      expect(live.innerHTML).toBe(wanted);
      for (const child of Array.from(live.children)) {
        const kept = identities.get(child.getAttribute(KEY) ?? '');
        if (kept !== undefined) expect(child).toBe(kept);
      }
      // Idempotent: the same markup again moves nothing.
      const snapshot = Array.from(live.children);
      morphElement(live, list(keyedHtml(after)), options);
      expect(Array.from(live.children)).toEqual(snapshot);
      expect(live.innerHTML).toBe(wanted);
    },
  );

  it.prop([unkeyedList, unkeyedList], propertyParameters(20260919))(
    'lands on the rendered markup for unkeyed items and is idempotent',
    (before, after) => {
      const live = list(plainHtml(before));
      const wanted = plainHtml(after);
      morphElement(live, list(wanted), options);
      expect(live.innerHTML).toBe(wanted);
      const snapshot = Array.from(live.childNodes);
      morphElement(live, list(wanted), options);
      expect(Array.from(live.childNodes)).toEqual(snapshot);
    },
  );

  it.prop([keyedList, keyedList], propertyParameters(20260919))(
    'keeps the focused input of a surviving key, with its caret',
    (before, after) => {
      const live = list(keyedHtml(before).replaceAll('</li>', '<input></li>'));
      document.body.replaceChildren(live);
      const first = live.querySelector('input');
      if (first === null) return;
      first.focus();
      first.value = 'typed';
      first.setSelectionRange(1, 3);
      const focusedKey = first.parentElement?.getAttribute(KEY) ?? '';
      morphElement(live, list(keyedHtml(after).replaceAll('</li>', '<input></li>')), options);
      if (after.some((entry) => entry.key === focusedKey)) {
        expect(document.activeElement).toBe(first);
        expect([first.selectionStart, first.selectionEnd]).toEqual([1, 3]);
        expect(first.value).toBe('typed');
      } else {
        expect(first.isConnected).toBe(false);
      }
    },
  );

  it.prop([mixedKeyedList, mixedKeyedList], propertyParameters(20261201))(
    'reorders mixed-tag and boundary keyed items into the exact rendered order and replaces only incompatible keys',
    (before, after) => {
      const live = list(mixedKeyedHtml(before));
      const beforeByKey = new Map(before.map((entry) => [entry.key, entry]));
      const identities = new Map(
        Array.from(live.children, (child) => [child.getAttribute(KEY) ?? '', child]),
      );
      const rendered = list(mixedKeyedHtml(after));
      const wanted = rendered.innerHTML;
      expect(morphElement(live, rendered, options)).toBe(live);
      expect(live.children.length).toBe(after.length);
      for (let i = 0; i < after.length; i += 1) {
        const expected = after[i]!;
        const child = live.children[i]!;
        expect(child.getAttribute(KEY)).toBe(expected.key);
        expect(child.tagName.toLowerCase()).toBe(expected.tag);
        const prior = beforeByKey.get(expected.key);
        const kept = identities.get(expected.key);
        if (prior?.tag === expected.tag && prior.owned === expected.owned) {
          expect(child).toBe(kept);
          // Boundaries are left untouched by ADR 0008; non-boundaries match rendered content.
          if (!expected.owned) expect(child.textContent).toBe(expected.text);
        } else {
          expect(child).not.toBe(kept);
          expect(child.textContent).toBe(expected.text);
        }
      }
      // For lists with no surviving owned boundaries, the full HTML matches identically.
      const hasSurvivingOwned = after.some((entry) => {
        const prior = beforeByKey.get(entry.key);
        return prior?.tag === entry.tag && prior.owned && entry.owned;
      });
      if (!hasSurvivingOwned) expect(live.innerHTML).toBe(wanted);
    },
  );

  // One order for both lists: each sibling is in the live one, the rendered one, both or none.
  const sibling = fc.record({
    tag: fc.constantFrom('p', 'div', 'section'),
    id: key,
    more: fc.subarray(['a', 'b', 'c']),
    before: fc.boolean(),
    after: fc.boolean(),
  });
  const siblings = fc.uniqueArray(sibling, { selector: (entry) => entry.id, maxLength: 12 });

  /** Morph one list into the other: the elements of `both` stay, in order, and none of them moves. */
  function expectKept(before: string, after: string, both: readonly boolean[]): void {
    const live = list(before);
    const kept = Array.from(live.children).filter((_child, index) => both[index]);
    const observer = new MutationObserver(() => undefined);
    observer.observe(live, { childList: true });
    morphElement(live, list(after), options);
    const removed = observer.takeRecords().flatMap((record) => Array.from(record.removedNodes));
    observer.disconnect();
    expect(live.innerHTML).toBe(after);
    expect(Array.from(live.children).filter((child) => kept.includes(child))).toEqual(kept);
    expect(removed.filter((node) => kept.includes(node as Element))).toEqual([]);
  }

  it.prop([siblings], propertyParameters(20261214))(
    'keeps every sibling without a key that both lists hold, and moves none of them',
    (drawn) => {
      const html = (side: 'before' | 'after'): string =>
        drawn
          .filter((entry) => entry[side])
          .map((entry) => `<${entry.tag} class="${entry.id}">${side}</${entry.tag}>`)
          .join('');
      const both = drawn.filter((entry) => entry.before).map((entry) => entry.after);
      expectKept(html('before'), html('after'), both);
    },
  );

  it.prop([siblings], propertyParameters(20261214))(
    'keeps the siblings whose text stayed where others that look like them only went, or only came',
    (drawn) => {
      const html = (entries: typeof drawn): string =>
        entries
          .map((entry) => `<p class="${['x', ...entry.more].join(' ')}">${entry.id}</p>`)
          .join('');
      const fewer = drawn.filter((entry) => entry.after);
      expectKept(
        html(drawn),
        html(fewer),
        drawn.map((entry) => entry.after),
      );
      expectKept(
        html(fewer),
        html(drawn),
        fewer.map(() => true),
      );
    },
  );
});
