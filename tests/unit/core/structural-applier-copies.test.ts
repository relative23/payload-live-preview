import { describe, expect, it } from 'vitest';
import { applyStructuralPatches } from '@core/bindings/structural-applier';
import { diffArray } from '@schema/diff';
import { store } from './structural-applier-harness';

/**
 * Copies of one nested list in an array item, as a page that writes a list for
 * a wide and a narrow screen has (ADR 0008 §12): each copy keeps its rows where
 * the page or the template orders the elements around the copies otherwise, a
 * copy under a keyed element stays with that element, and copies side by side
 * are no duplicate key.
 */
describe('applyStructuralPatches — copies of one nested list', () => {
  const CTA_SLOT =
    '<ul data-payload-nested-key="ctas" data-payload-nested-template="&lt;a&gt;{{label}}&lt;/a&gt;"></ul>';
  /** A copy whose rows have a tag of their own. */
  const copy = (tag: string): string =>
    `<ul data-payload-nested-key="ctas" data-payload-nested-template="&lt;${tag}&gt;{{label}}&lt;/${tag}&gt;"></ul>`;
  const holder = (key: string, tag: string): string =>
    `<div data-payload-key="${key}">${copy(tag)}</div>`;
  const rowOf = (card: Element, key: string): Element =>
    card.querySelector(`[data-payload-key="${key}"] ul`)!.firstElementChild!;

  function listOf(template: string): {
    readonly ul: HTMLUListElement;
    readonly apply: (before: readonly unknown[], nextItems: readonly unknown[]) => void;
  } {
    const ul = document.createElement('ul');
    const apply = (before: readonly unknown[], nextItems: readonly unknown[]): void => {
      const patches = diffArray(before, nextItems);
      applyStructuralPatches({ store, template, container: ul, patches, nextItems });
    };
    return { ul, apply };
  }

  function labels(slot: Element): (string | null)[] {
    return Array.from(slot.children).map((child) => child.textContent);
  }

  function templatedList(): {
    readonly ul: HTMLUListElement;
    readonly apply: (
      template: string,
      before: readonly unknown[],
      nextItems: readonly unknown[],
    ) => void;
  } {
    const ul = document.createElement('ul');
    const apply = (
      template: string,
      before: readonly unknown[],
      nextItems: readonly unknown[],
    ): void => {
      const patches = diffArray(before, nextItems);
      applyStructuralPatches({ store, template, container: ul, patches, nextItems });
    };
    return { ul, apply };
  }

  it('reports no duplicate key for copies of one list side by side', () => {
    const copy = (screen: string): string =>
      `<ul class="${screen}" data-payload-nested-key="ctas" data-payload-nested-template="&lt;a&gt;{{label}}&lt;/a&gt;"></ul>`;
    const ul = document.createElement('ul');
    const template = `<li>${copy('wide')}${copy('narrow')}${copy('print')}</li>`;
    const reported: string[] = [];
    const apply = (before: readonly unknown[], nextItems: readonly unknown[]): void => {
      const patches = diffArray(before, nextItems);
      applyStructuralPatches({
        store,
        template,
        container: ul,
        patches,
        nextItems,
        onDuplicateKey: (_owner, key) => reported.push(key),
      });
    };
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, ctas }];
    apply([], prev);

    apply(prev, [{ ...prev[0], ctas: [...ctas, { id: 'cta-2', label: 'Demo' }] }]);
    expect(reported).toEqual([]);
    expect(Array.from(ul.querySelectorAll('ul'), labels)).toEqual([
      ['Buy', 'Demo'],
      ['Buy', 'Demo'],
      ['Buy', 'Demo'],
    ]);
  });

  it('keeps the rows of each copy of a list in that copy where the page orders their holders otherwise', () => {
    // The slot plans pair the copies of one list in the item's order; the
    // elements around them must pair by the same copies.
    const copy = (tag: string): string =>
      `<ul data-payload-nested-key="ctas" data-payload-nested-template="&lt;${tag}&gt;{{label}}&lt;/${tag}&gt;"></ul>`;
    const linkSlot =
      '<ol data-payload-nested-key="links" data-payload-nested-template="&lt;a&gt;{{href}}&lt;/a&gt;"></ol>';
    const { ul, apply } = listOf(
      `<li><div class="one">${copy('i')}</div><div class="two">${linkSlot}${copy('b')}</div></li>`,
    );
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, ctas, links: [{ id: 'link-1', href: '/menu' }] }];
    apply([], prev);
    const card = ul.firstElementChild!;
    // On the page the first holder has the links before its copy.
    card.children[0]!.prepend(card.querySelector('ol')!);

    apply(prev, [{ ...prev[0], ctas: [...ctas, { id: 'cta-2', label: 'Demo' }] }]);
    const rows = Array.from(card.querySelectorAll('ul'), (copyOf) =>
      Array.from(copyOf.children, (row) => row.tagName),
    );
    expect(rows).toEqual([
      ['I', 'I'],
      ['B', 'B'],
    ]);
  });

  it('keeps the rows of copies of one template with their keyed holders where the template reverses the holders', () => {
    const { ul, apply } = templatedList();
    const prev = [{ id: 1, title: 'Card', ctas: [{ id: 'cta-1', label: 'Buy' }] }];
    apply(`<li>${holder('wide', 'b')}${holder('narrow', 'b')}<p>{{title}}</p></li>`, [], prev);
    const card = ul.firstElementChild!;
    const [wide, narrow] = [rowOf(card, 'wide'), rowOf(card, 'narrow')];

    apply(`<li>${holder('narrow', 'b')}${holder('wide', 'b')}<p>{{title}}</p></li>`, prev, [
      { ...prev[0], title: 'Offer' },
    ]);
    expect(rowOf(card, 'wide')).toBe(wide);
    expect(rowOf(card, 'narrow')).toBe(narrow);
  });

  it('keeps the rows of each copy of a list with its keyed holder a level up where the template reverses the holders', () => {
    const { ul, apply } = templatedList();
    // The keyed holder is the copy's grandparent, not its parent.
    const holder = (key: string, tag: string): string =>
      `<div data-payload-key="${key}"><section>${copy(tag)}</section></div>`;
    const prev = [{ id: 1, title: 'Card', ctas: [{ id: 'cta-1', label: 'Buy' }] }];
    apply(`<li>${holder('wide', 'b')}${holder('narrow', 'i')}<p>{{title}}</p></li>`, [], prev);
    const card = ul.firstElementChild!;
    const [wide, narrow] = [rowOf(card, 'wide'), rowOf(card, 'narrow')];
    const holders = Array.from(card.children).slice(0, 2);

    apply(`<li>${holder('narrow', 'i')}${holder('wide', 'b')}<p>{{title}}</p></li>`, prev, [
      { ...prev[0], title: 'Offer' },
    ]);
    // Each holder moved with its copy and its rows, as it did before the names.
    expect(card.children[0]).toBe(holders[1]);
    expect(card.children[1]).toBe(holders[0]);
    expect(rowOf(card, 'wide')).toBe(wide);
    expect(rowOf(card, 'narrow')).toBe(narrow);
    expect([wide.tagName, narrow.tagName]).toEqual(['B', 'I']);
  });

  it('gives the rows of a copy whose keyed holder changes its key to the copy rendered there', () => {
    const { ul, apply } = templatedList();
    const prev = [{ id: 1, title: 'Card', ctas: [{ id: 'cta-1', label: 'Buy' }] }];
    apply(`<li>${holder('wide', 'b')}${holder('narrow', 'i')}<p>{{title}}</p></li>`, [], prev);
    const card = ul.firstElementChild!;
    const [wide, narrow] = [rowOf(card, 'wide'), rowOf(card, 'narrow')];

    apply(`<li>${holder('wide', 'b')}${holder('print', 'i')}<p>{{title}}</p></li>`, prev, [
      { ...prev[0], title: 'Offer' },
    ]);
    expect(rowOf(card, 'wide')).toBe(wide);
    expect(rowOf(card, 'print')).toBe(narrow);
  });

  it('keeps the rows of each copy of a list where the page wraps one copy in an element the template lacks', () => {
    const { ul, apply } = listOf(`<li>${copy('i')}${copy('b')}<p>{{title}}</p></li>`);
    const prev = [{ id: 1, title: 'Card', ctas: [{ id: 'cta-1', label: 'Buy' }] }];
    apply([], prev);
    const card = ul.firstElementChild!;
    const [first, second] = Array.from(card.querySelectorAll('ul'));
    // A script of the site wrapped the first copy.
    const span = document.createElement('span');
    first!.replaceWith(span);
    span.append(first!);
    const rows = [first!.firstElementChild, second!.firstElementChild];

    apply(prev, [{ ...prev[0], title: 'Offer' }]);
    const copies = Array.from(card.querySelectorAll('ul'));
    expect(copies[0]!.firstElementChild).toBe(rows[0]);
    expect(copies[1]!.firstElementChild).toBe(rows[1]);
    expect(copies.map((slot) => Array.from(slot.children, (row) => row.tagName))).toEqual([
      ['I'],
      ['B'],
    ]);
  });

  it('pairs two elements around slots of the same key in their order', () => {
    // The same list twice, as a page writes it for a wide and a narrow screen.
    const { ul, apply } = listOf(
      '<li><x-panel class="{{first}}">{{title}}</x-panel>' +
        `<x-panel class="{{second}}">${CTA_SLOT}</x-panel><x-panel class="{{third}}">${CTA_SLOT}</x-panel></li>`,
    );
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, title: 'Card', first: 'left', second: 'right', third: 'wide', ctas }];
    apply([], prev);
    const card = ul.firstElementChild!;
    const panels = Array.from(card.children);
    const slots = panels.slice(1).map((panel) => panel.querySelector('ul')!);

    const next = [
      {
        ...prev[0],
        first: 'wide',
        second: 'left',
        third: 'right',
        ctas: [...ctas, { id: 'cta-2', label: 'Demo' }],
      },
    ];
    apply(prev, next);
    expect(Array.from(card.children)).toEqual(panels);
    expect(panels.slice(1).map((panel) => panel.querySelector('ul'))).toEqual(slots);
    expect(slots.map(labels)).toEqual([
      ['Buy', 'Demo'],
      ['Buy', 'Demo'],
    ]);
  });
});
