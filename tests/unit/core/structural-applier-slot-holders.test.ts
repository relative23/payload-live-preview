import { describe, expect, it } from 'vitest';
import { applyStructuralPatches } from '@core/bindings/structural-applier';
import { diffArray } from '@schema/diff';
import { store } from './structural-applier-harness';

/**
 * The element around a nested slot (ADR 0008 §12): in an array item the morph
 * pairs the element that holds a slot with the rendered one that holds the same
 * slot, and keeps a protected element whole only around the slots the rendered
 * one has. Custom elements are protected; a case either swaps template classes
 * so that pairing by likeness alone would meet the wrong partner, or gives the
 * page markup its template does not have.
 */
describe('applyStructuralPatches — the element around a nested slot', () => {
  const CTA_SLOT =
    '<ul data-payload-nested-key="ctas" data-payload-nested-template="&lt;a&gt;{{label}}&lt;/a&gt;"></ul>';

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

  it('keeps the nested items in view where a protected wrapper around their slot takes the class of the other', () => {
    const { ul, apply } = listOf(
      `<li><x-panel class="{{first}}">{{title}}</x-panel><x-panel class="{{second}}">${CTA_SLOT}</x-panel></li>`,
    );
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, title: 'Card', first: 'left', second: 'right', ctas }];
    apply([], prev);
    const card = ul.firstElementChild!;
    const [first, holder] = [card.children[0]!, card.children[1]!];
    const slot = holder.querySelector('ul')!;
    const buy = slot.firstElementChild!;

    const next = [
      {
        ...prev[0],
        first: 'wide',
        second: 'left',
        ctas: [...ctas, { id: 'cta-2', label: 'Demo' }],
      },
    ];
    apply(prev, next);
    expect(ul.firstElementChild).toBe(card);
    expect(ul.querySelectorAll('[data-payload-nested-key="ctas"]')).toHaveLength(1);
    expect(labels(slot)).toEqual(['Buy', 'Demo']);
    // Each panel is the one it was, the second still around the slot, kept whole.
    expect(Array.from(card.children)).toEqual([first, holder]);
    expect(holder.querySelector('ul')).toBe(slot);
    expect(slot.firstElementChild).toBe(buy);
  });

  it('replaces a protected element that would keep the slot it is to hold out of view', () => {
    const { ul, apply } = listOf(
      `<li><x-panel class="{{first}}">{{title}}</x-panel><x-panel class="{{second}}">${CTA_SLOT}</x-panel></li>`,
    );
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, title: 'Card', first: 'left', second: 'right', ctas }];
    apply([], prev);
    const card = ul.firstElementChild!;
    // On the page the slot sits in a span, where the template has it in the second panel.
    const [first, second] = [card.children[0]!, card.children[1]!];
    const span = document.createElement('span');
    span.append(second.querySelector('ul')!);
    first.className = 'right';
    second.replaceWith(span);

    apply(prev, [{ ...prev[0], ctas: [...ctas, { id: 'cta-2', label: 'Demo' }] }]);
    const slots = ul.querySelectorAll('[data-payload-nested-key="ctas"]');
    expect(slots).toHaveLength(1);
    expect(labels(slots[0]!)).toEqual(['Buy', 'Demo']);
  });

  it('replaces a protected element that holds another slot than the one it is to hold', () => {
    const { ul, apply } = listOf(
      `<li><x-panel class="{{first}}">{{title}}</x-panel><x-panel class="{{second}}">${CTA_SLOT}</x-panel></li>`,
    );
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, title: 'Card', first: 'left', second: 'right', ctas }];
    apply([], prev);
    // On the page the second panel holds a slot the template no longer has.
    const stale = document.createElement('ol');
    stale.setAttribute('data-payload-nested-key', 'links');
    ul.querySelector('ul')!.replaceWith(stale);

    apply(prev, [{ ...prev[0], ctas: [...ctas, { id: 'cta-2', label: 'Demo' }] }]);
    const slots = ul.querySelectorAll('[data-payload-nested-key="ctas"]');
    expect(slots).toHaveLength(1);
    expect(labels(slots[0]!)).toEqual(['Buy', 'Demo']);
  });

  it('pairs the elements that hold no slot as before, alike first', () => {
    const { ul, apply } = listOf(
      `<li><x-badge>{{title}}</x-badge><x-panel class="{{second}}">${CTA_SLOT}</x-panel></li>`,
    );
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, title: 'Card', second: 'right', ctas }];
    apply([], prev);
    const card = ul.firstElementChild!;
    const badge = card.querySelector('x-badge')!;
    // The page has a badge before the one the template renders.
    const extra = document.createElement('x-badge');
    extra.textContent = 'Old';
    badge.before(extra);

    apply(prev, [{ ...prev[0], ctas: [...ctas, { id: 'cta-2', label: 'Demo' }] }]);
    expect(Array.from(card.querySelectorAll('x-badge'))).toEqual([badge]);
    expect(badge.textContent).toBe('Card');
    expect(labels(card.querySelector('ul')!)).toEqual(['Buy', 'Demo']);
  });

  it('keeps a protected list in the page whose items hold lists of their own', () => {
    // The list is a slot and a custom element: its key pairs it, and the slots
    // inside its items do not count against keeping it whole.
    const tagSlot =
      '&lt;b data-payload-nested-key=&quot;tags&quot; data-payload-nested-template=&quot;&amp;lt;i&amp;gt;{{name}}&amp;lt;/i&amp;gt;&quot;&gt;&lt;/b&gt;';
    const { ul, apply } = listOf(
      `<li>{{title}}<x-list data-payload-nested-key="ctas" data-payload-nested-template="&lt;a&gt;{{label}}${tagSlot}&lt;/a&gt;"></x-list></li>`,
    );
    const buyCta = { id: 'cta-1', label: 'Buy', tags: [{ id: 't-1', name: 'new' }] };
    const prev = [{ id: 1, title: 'Card', ctas: [buyCta] }];
    apply([], prev);
    const card = ul.firstElementChild!;
    const list = card.querySelector('x-list')!;
    const buy = list.firstElementChild!;

    // A list taken out of the page and put back reloads the frames inside its items.
    const observer = new MutationObserver(() => undefined);
    observer.observe(card, { childList: true });
    const demoCta = { id: 'cta-2', label: 'Demo', tags: [{ id: 't-2', name: 'beta' }] };
    apply(prev, [{ ...prev[0], title: 'Offer', ctas: [buyCta, demoCta] }]);
    const removed = observer.takeRecords().flatMap((record) => Array.from(record.removedNodes));
    observer.disconnect();
    expect(removed).not.toContain(list);
    expect(card.querySelector('x-list')).toBe(list);
    expect(list.firstElementChild).toBe(buy);
    expect(labels(list)).toEqual(['Buynew', 'Demobeta']);
  });

  it('keeps a protected wrapper whole around a list whose items hold lists of their own', () => {
    // The slots inside the list's items do not count for the panel around it.
    const tagSlot =
      '&lt;b data-payload-nested-key=&quot;tags&quot; data-payload-nested-template=&quot;&amp;lt;i&amp;gt;{{name}}&amp;lt;/i&amp;gt;&quot;&gt;&lt;/b&gt;';
    const { ul, apply } = listOf(
      '<li><x-panel class="{{first}}">{{title}}</x-panel><x-panel class="{{second}}">' +
        `<x-list data-payload-nested-key="ctas" data-payload-nested-template="&lt;a&gt;{{label}}${tagSlot}&lt;/a&gt;"></x-list>` +
        '</x-panel></li>',
    );
    const buyCta = { id: 'cta-1', label: 'Buy', tags: [{ id: 't-1', name: 'new' }] };
    const prev = [{ id: 1, title: 'Card', first: 'left', second: 'right', ctas: [buyCta] }];
    apply([], prev);
    const card = ul.firstElementChild!;
    const holder = card.children[1]!;
    const list = holder.querySelector('x-list')!;
    const buy = list.firstElementChild!;
    expect(buy.textContent).toBe('Buynew');

    const demoCta = { id: 'cta-2', label: 'Demo', tags: [{ id: 't-2', name: 'beta' }] };
    apply(prev, [{ ...prev[0], first: 'wide', second: 'left', ctas: [buyCta, demoCta] }]);
    expect(card.children[1]).toBe(holder);
    expect(holder.querySelector('x-list')).toBe(list);
    expect(list.firstElementChild).toBe(buy);
    expect(labels(list)).toEqual(['Buynew', 'Demobeta']);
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
