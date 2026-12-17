import { describe, expect, it } from 'vitest';
import { applyStructuralPatches } from '@core/bindings/structural-applier';
import { diffArray } from '@schema/diff';
import { store } from './structural-applier-harness';

/**
 * Astro islands in array items (ADR 0008 §12, ADR 0021): the applier sends
 * `astro:unmount` once to an island an update takes out of the page, and none
 * to one that was out of the document before the update.
 */
describe('applyStructuralPatches — the islands of array items', () => {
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

  it('releases an island the update takes out of the page with the element around it', () => {
    const { ul, apply } = listOf(
      `<li><x-panel class="{{first}}">{{title}}</x-panel><x-panel class="{{second}}">${CTA_SLOT}</x-panel></li>`,
    );
    document.body.append(ul);
    try {
      const ctas = [{ id: 'cta-1', label: 'Buy' }];
      const prev = [{ id: 1, title: 'Card', first: 'left', second: 'right', ctas }];
      apply([], prev);
      // On the page the second panel also holds a hydrated island and a slot
      // the template no longer has; the first panel, kept whole, holds another.
      const [first, panel] = [ul.querySelector('x-panel')!, ul.querySelector('ul')!.parentElement!];
      const unmounts: string[] = [];
      const islandIn = (holder: Element, name: string): Element => {
        const island = document.createElement('astro-island');
        island.addEventListener('astro:unmount', () => unmounts.push(name));
        holder.append(island);
        return island;
      };
      const [kept, island] = [islandIn(first, 'kept'), islandIn(panel, 'removed')];
      const stale = document.createElement('ol');
      stale.setAttribute('data-payload-nested-key', 'links');
      panel.append(stale);
      expect(island.isConnected).toBe(true);

      apply(prev, [{ ...prev[0], ctas: [...ctas, { id: 'cta-2', label: 'Demo' }] }]);
      expect([kept.isConnected, island.isConnected]).toEqual([true, false]);
      expect(unmounts).toEqual(['removed']);
      expect(labels(ul.querySelector('[data-payload-nested-key="ctas"]')!)).toEqual([
        'Buy',
        'Demo',
      ]);
    } finally {
      ul.remove();
    }
  });

  it('releases no island of a list the page holds out of the document', () => {
    const { ul, apply } = listOf(`<li><x-panel></x-panel><p>{{title}}</p>${CTA_SLOT}</li>`);
    const prev = [
      { id: 1, title: 'Card', ctas: [] },
      { id: 2, title: 'Offer', ctas: [] },
    ];
    apply([], prev);
    // Hydrated while the list was in the page, which now holds it detached.
    const island = document.createElement('astro-island');
    const unmounts: number[] = [];
    island.addEventListener('astro:unmount', () => unmounts.push(1));
    ul.querySelector('x-panel')!.append(island);

    apply(prev, [prev[0], { ...prev[1], title: 'Sale' }]);
    expect(ul.querySelector('astro-island')).toBe(island);
    expect(Array.from(ul.querySelectorAll('p'), (title) => title.textContent)).toEqual([
      'Card',
      'Sale',
    ]);
    expect(unmounts).toEqual([]);
  });
});
