import { describe, expect, it } from 'vitest';
import { applyStructuralPatches } from '@core/bindings/structural-applier';
import { diffArray } from '@schema/diff';
import { store } from './structural-applier-harness';

/**
 * The element around a nested slot (ADR 0008 §12): in an array item each slot
 * is named by its key and its place among the slots of that key, and each
 * element around slots by the names of those it holds; the morph pairs a named
 * element only with the rendered one of the same name. Custom elements are
 * protected; a case either swaps template classes so that pairing by likeness
 * alone would meet the wrong partner, or gives the page markup its template
 * does not have.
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

  it('keeps the nested items in view where the protected wrapper holds their slot a level down', () => {
    const { ul, apply } = listOf(
      `<li><x-panel class="{{first}}"><div>{{title}}</div></x-panel><x-panel class="{{second}}"><div>${CTA_SLOT}</div></x-panel></li>`,
    );
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, title: 'Card', first: 'left', second: 'right', ctas }];
    apply([], prev);
    const card = ul.firstElementChild!;
    const holder = card.children[1]!;
    const slot = holder.querySelector('ul')!;

    apply(prev, [
      {
        ...prev[0],
        first: 'wide',
        second: 'left',
        ctas: [...ctas, { id: 'cta-2', label: 'Demo' }],
      },
    ]);
    expect(card.children[1]).toBe(holder);
    expect(ul.querySelectorAll('[data-payload-nested-key="ctas"]')).toHaveLength(1);
    expect(labels(slot)).toEqual(['Buy', 'Demo']);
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

  it('replaces a protected element that holds other slots than the one it is to hold, the last the same', () => {
    const linkSlot =
      '<ol data-payload-nested-key="links" data-payload-nested-template="&lt;a&gt;{{href}}&lt;/a&gt;"></ol>';
    const tagSlot =
      '<p data-payload-nested-key="tags" data-payload-nested-template="&lt;i&gt;{{name}}&lt;/i&gt;"></p>';
    const { ul, apply } = listOf(
      `<li><x-panel class="{{second}}">${linkSlot}${CTA_SLOT}</x-panel>${tagSlot}</li>`,
    );
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const links = [{ id: 'link-1', href: '/menu' }];
    const tags = [{ id: 'tag-1', name: 'new' }];
    const prev = [{ id: 1, second: 'right', ctas, links, tags }];
    apply([], prev);
    const card = ul.firstElementChild!;
    // On the page the panel holds the tags before its list, and the links stand after it.
    const [linkList, tagList] = [card.querySelector('ol')!, card.querySelector('p')!];
    linkList.replaceWith(tagList);
    card.append(linkList);

    apply(prev, [{ ...prev[0], ctas: [...ctas, { id: 'cta-2', label: 'Demo' }] }]);
    const inPanel = card.querySelectorAll('x-panel > [data-payload-nested-key="links"]');
    expect(inPanel).toHaveLength(1);
    expect(labels(inPanel[0]!)).toEqual(['/menu']);
    expect(labels(card.querySelector('[data-payload-nested-key="tags"]')!)).toEqual(['new']);
    expect(labels(card.querySelector('[data-payload-nested-key="ctas"]')!)).toEqual([
      'Buy',
      'Demo',
    ]);
  });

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

  it('pairs the elements that hold no slot as before, alike first', () => {
    const { ul, apply } = listOf(
      `<li><x-badge>{{title}}</x-badge><x-panel class="{{second}}">${CTA_SLOT}</x-panel></li>`,
    );
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, title: 'Card', second: 'right', ctas }];
    apply([], prev);
    const card = ul.firstElementChild!;
    const badge = card.querySelector('x-badge')!;
    // The page has a badge after the one the template renders.
    const extra = document.createElement('x-badge');
    extra.textContent = 'Old';
    badge.after(extra);

    apply(prev, [{ ...prev[0], ctas: [...ctas, { id: 'cta-2', label: 'Demo' }] }]);
    expect(Array.from(card.querySelectorAll('x-badge'))).toEqual([badge]);
    expect(badge.textContent).toBe('Card');
    expect(labels(card.querySelector('ul')!)).toEqual(['Buy', 'Demo']);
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

  it('replaces a protected item that holds other slots than the rendered one', () => {
    const { ul, apply } = listOf(
      '<x-card><ol data-payload-nested-key="{{which}}" data-payload-nested-template="&lt;a&gt;{{label}}&lt;/a&gt;"></ol></x-card>',
    );
    const links = [{ id: 'link-1', label: '/menu' }];
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, which: 'links', links, ctas }];
    apply([], prev);

    apply(prev, [{ ...prev[0], which: 'ctas' }]);
    const slots = ul.querySelectorAll('[data-payload-nested-key]');
    expect(Array.from(slots, (slot) => slot.getAttribute('data-payload-nested-key'))).toEqual([
      'ctas',
    ]);
    expect(labels(slots[0]!)).toEqual(['Buy']);
  });

  it('keeps a protected item whole where it holds the slots the rendered one holds', () => {
    const { ul, apply } = listOf(`<x-card class="{{tone}}">${CTA_SLOT}</x-card>`);
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, tone: 'calm', ctas }];
    apply([], prev);
    const card = ul.firstElementChild!;

    apply(prev, [{ ...prev[0], ctas: [...ctas, { id: 'cta-2', label: 'Demo' }] }]);
    expect(ul.firstElementChild).toBe(card);
    expect(labels(card.querySelector('[data-payload-nested-key="ctas"]')!)).toEqual([
      'Buy',
      'Demo',
    ]);
  });

  it('pairs a slot with the slot of its name, not with an element of its tag around it', () => {
    const slot =
      '<div data-payload-nested-key="ctas" data-payload-nested-template="&lt;a&gt;{{label}}&lt;/a&gt;"></div>';
    const { ul, apply } = listOf(`<li><div class="wrap">${slot}</div><p>{{title}}</p></li>`);
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, title: 'Card', ctas }];
    apply([], prev);
    // On the page the slot stands in the item itself, where the template wraps it in a div.
    const wrap = ul.querySelector('.wrap')!;
    wrap.replaceWith(wrap.firstElementChild!);

    apply(prev, [{ ...prev[0], title: 'Offer' }]);
    const slots = ul.querySelectorAll('[data-payload-nested-key="ctas"]');
    expect(slots).toHaveLength(1);
    expect(labels(slots[0]!)).toEqual(['Buy']);
    expect(ul.querySelector('p')!.textContent).toBe('Offer');
  });

  it('shows the static content of a slot whose nested template is empty as rendered', () => {
    const { ul, apply } = listOf(
      '<li><div data-payload-nested-key="notes" data-payload-nested-template=""><p>{{note}}</p></div></li>',
    );
    const prev = [{ id: 1, note: 'Old' }];
    apply([], prev);

    apply(prev, [{ id: 1, note: 'New' }]);
    expect(ul.querySelector('[data-payload-nested-key="notes"]')!.textContent).toBe('New');
  });

  it('gives a slot in a protected element it keeps the template its rows now come from', () => {
    const slotOf = (tag: string): string =>
      `<x-panel><ul data-payload-nested-key="ctas" data-payload-nested-template="&lt;${tag}&gt;{{label}}&lt;/${tag}&gt;"></ul></x-panel>`;
    const { ul, apply } = templatedList();
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, ctas }];
    apply(`<li>${slotOf('a')}</li>`, [], prev);
    const panel = ul.querySelector('x-panel')!;

    const next = [{ id: 1, ctas: [...ctas, { id: 'cta-2', label: 'Demo' }] }];
    apply(`<li>${slotOf('b')}</li>`, prev, next);
    expect(ul.querySelector('x-panel')).toBe(panel);
    const slot = panel.querySelector('ul')!;
    expect(slot.getAttribute('data-payload-nested-template')).toBe('<b>{{label}}</b>');
    expect(Array.from(slot.children, (row) => `${row.localName} ${row.textContent}`)).toEqual([
      'b Buy',
      'b Demo',
    ]);
  });

  it("keeps the visitor's state of a slot in a protected element it keeps", () => {
    const { ul, apply } = listOf(
      '<li><x-panel><details data-payload-nested-key="ctas" data-payload-nested-template="&lt;a&gt;{{label}}&lt;/a&gt;"></details></x-panel><p>{{title}}</p></li>',
    );
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, title: 'Card', ctas }];
    apply([], prev);
    const details = ul.querySelector('details')!;
    details.setAttribute('open', '');

    apply(prev, [{ id: 1, title: 'Offer', ctas }]);
    expect(ul.querySelector('p')!.textContent).toBe('Offer');
    expect(ul.querySelector('details')).toBe(details);
    expect(details.hasAttribute('open')).toBe(true);
  });

  it('replaces a protected element whose own key changes around a slot of another tag', () => {
    const panelOf = (tag: string): string =>
      `<li><x-panel data-payload-key="{{panel}}"><${tag} data-payload-nested-key="ctas" data-payload-nested-template="&lt;li&gt;{{label}}&lt;/li&gt;"></${tag}></x-panel></li>`;
    const { ul, apply } = templatedList();
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, panel: 'list', ctas }];
    apply(panelOf('ul'), [], prev);

    apply(panelOf('ol'), prev, [
      { id: 1, panel: 'steps', ctas: [...ctas, { id: 'cta-2', label: 'Demo' }] },
    ]);
    const slots = ul.querySelectorAll('[data-payload-nested-key="ctas"]');
    expect(Array.from(slots, (slot) => slot.localName)).toEqual(['ol']);
    expect(labels(slots[0]!)).toEqual(['Buy', 'Demo']);
  });

  it('gives a slot it moves into a new element around it the rendered attributes', () => {
    const slotOf = (tag: string, extra: string): string =>
      `<li><div data-payload-key="{{panel}}"><ul${extra} data-payload-nested-key="ctas" data-payload-nested-template="&lt;${tag}&gt;{{label}}&lt;/${tag}&gt;"></ul></div></li>`;
    const { ul, apply } = templatedList();
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, panel: 'list', ctas }];
    apply(slotOf('a', ' class="old"'), [], prev);
    const slot = ul.querySelector('[data-payload-nested-key="ctas"]')!;

    apply(slotOf('b', ' title="new"'), prev, [{ id: 1, panel: 'steps', ctas }]);
    expect(ul.querySelector('[data-payload-nested-key="ctas"]')).toBe(slot);
    expect(slot.getAttributeNames().sort()).toEqual([
      'data-payload-nested-key',
      'data-payload-nested-template',
      'title',
    ]);
    expect(slot.getAttribute('data-payload-nested-template')).toBe('<b>{{label}}</b>');
    expect(Array.from(slot.children, (row) => `${row.localName} ${row.textContent}`)).toEqual([
      'b Buy',
    ]);
  });

  it("keeps the visitor's state of a slot it moves into a new element around it", () => {
    const { ul, apply } = templatedList();
    const details =
      '<details data-payload-nested-key="ctas" data-payload-nested-template="&lt;b&gt;{{label}}&lt;/b&gt;"></details>';
    const links =
      '<ol data-payload-nested-key="links" data-payload-nested-template="&lt;i&gt;{{label}}&lt;/i&gt;"></ol>';
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, title: 'Card', ctas, links: [] }];
    apply(`<li><div>${details}${links}</div><p>{{title}}</p></li>`, [], prev);
    const slot = ul.querySelector('details')!;
    slot.setAttribute('open', '');

    apply(`<li><div>${details}</div><p>{{title}}</p></li>`, prev, [{ ...prev[0], title: 'Offer' }]);
    expect(ul.querySelector('p')!.textContent).toBe('Offer');
    expect(ul.querySelector('ol')).toBeNull();
    expect(ul.querySelector('details')).toBe(slot);
    expect(slot.hasAttribute('open')).toBe(true);
    expect(labels(slot)).toEqual(['Buy']);
  });

  it('leaves the attributes a protected list set on itself where the morph keeps it', () => {
    const { ul, apply } = listOf(
      '<li><x-list data-payload-nested-key="ctas" data-payload-nested-template="&lt;b&gt;{{label}}&lt;/b&gt;"></x-list><p>{{title}}</p></li>',
    );
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, title: 'Card', ctas }];
    apply([], prev);
    const list = ul.querySelector('x-list')!;
    // The component marks itself once it has started.
    list.classList.add('ready');
    const writes = new MutationObserver(() => undefined);
    writes.observe(list, { attributes: true });

    apply(prev, [{ id: 1, title: 'Offer', ctas: [...ctas, { id: 'cta-2', label: 'Demo' }] }]);
    expect(ul.querySelector('x-list')).toBe(list);
    expect(writes.takeRecords()).toEqual([]);
    expect(list.className).toBe('ready');
    expect(labels(list)).toEqual(['Buy', 'Demo']);
  });

  it('replaces a protected list whose own key changes where its template turns static', () => {
    const { ul, apply } = templatedList();
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, variant: 'list', ctas }];
    apply(
      '<li><x-list data-payload-key="{{variant}}" data-payload-nested-key="ctas" data-payload-nested-template="&lt;b&gt;{{label}}&lt;/b&gt;"></x-list></li>',
      [],
      prev,
    );
    const list = ul.querySelector('x-list')!;

    apply(
      '<li><x-list data-payload-key="{{variant}}" data-payload-nested-key="ctas"><p>None yet</p></x-list></li>',
      prev,
      [{ id: 1, variant: 'empty', ctas }],
    );
    const now = ul.querySelector('x-list')!;
    expect(now).not.toBe(list);
    expect(now.getAttribute('data-payload-key')).toBe('empty');
    expect(labels(now)).toEqual(['None yet']);
  });

  it('replaces a protected list whose own key changes, its rows going with it', () => {
    const { ul, apply } = listOf(
      '<li><x-list data-payload-key="{{variant}}" data-payload-nested-key="ctas" data-payload-nested-template="&lt;b&gt;{{label}}&lt;/b&gt;"></x-list></li>',
    );
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, variant: 'list', ctas }];
    apply([], prev);
    const list = ul.querySelector('x-list')!;
    const row = list.firstElementChild;

    apply(prev, [{ id: 1, variant: 'grid', ctas: [...ctas, { id: 'cta-2', label: 'Demo' }] }]);
    const now = ul.querySelector('x-list')!;
    expect(now).not.toBe(list);
    expect(now.getAttribute('data-payload-key')).toBe('grid');
    expect(now.firstElementChild).toBe(row);
    expect(labels(now)).toEqual(['Buy', 'Demo']);
  });

  it('leaves the attributes a protected list set on itself where it moves into a new element around it', () => {
    const { ul, apply } = templatedList();
    const list =
      '<x-list data-payload-nested-key="ctas" data-payload-nested-template="&lt;b&gt;{{label}}&lt;/b&gt;"></x-list>';
    const links =
      '<ol data-payload-nested-key="links" data-payload-nested-template="&lt;i&gt;{{label}}&lt;/i&gt;"></ol>';
    const ctas = [{ id: 'cta-1', label: 'Buy' }];
    const prev = [{ id: 1, title: 'Card', ctas, links: [] }];
    apply(`<li><div>${list}${links}</div><p>{{title}}</p></li>`, [], prev);
    const host = ul.querySelector('x-list')!;
    // The component marks itself once it has started.
    host.classList.add('ready');

    apply(`<li><div>${list}</div><p>{{title}}</p></li>`, prev, [{ ...prev[0], title: 'Offer' }]);
    expect(ul.querySelector('ol')).toBeNull();
    expect(ul.querySelector('x-list')).toBe(host);
    expect(host.className).toBe('ready');
    expect(labels(host)).toEqual(['Buy']);
  });

  it('tells a slot whose key holds the separators from two slots', () => {
    const slot = (key: string): string =>
      `<ol data-payload-nested-key="${key}" data-payload-nested-template="&lt;a&gt;{{label}}&lt;/a&gt;"></ol>`;
    const { ul, apply } = listOf(`<li><x-panel>${slot('a;0:b')}</x-panel></li>`);
    const rows = [{ id: 'row-1', label: 'One' }];
    const prev = [{ id: 1, 'a;0:b': rows }];
    apply([], prev);
    // On the page the panel holds two slots, `a` and `b`, in place of the one.
    const panel = ul.querySelector('x-panel')!;
    panel.innerHTML = `${slot('a')}${slot('b')}`;

    apply(prev, [{ ...prev[0], 'a;0:b': [...rows, { id: 'row-2', label: 'Two' }] }]);
    const slots = ul.querySelectorAll('x-panel > [data-payload-nested-key]');
    expect(Array.from(slots, (each) => each.getAttribute('data-payload-nested-key'))).toEqual([
      'a;0:b',
    ]);
    expect(labels(slots[0]!)).toEqual(['One', 'Two']);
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
