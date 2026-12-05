import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ElementCache } from '@core/bindings/cache';
import {
  createNameAddressability,
  createPathCoverage,
  declaredSubfields,
  hasBindingBelow,
  routeTouched,
  SYSTEM_FIELD_NAMES,
  unboundChangedFields,
  uncoveredDocumentPaths,
  uncoveredNamePaths,
} from '@core/update/unbound-fields';

/**
 * The addressability rule the unbound-change escalation, LP0203 and the
 * overlay share, asked directly: owner scope, locale suffixes, declared covers
 * and the declared mode's paths below a group (ADR 0022).
 */

function cacheOf(html: string): ElementCache {
  document.body.innerHTML = html;
  const cache = new ElementCache();
  cache.buildFromRoot(document.body);
  return cache;
}

const OWNED = (owner: string, inner: string): string =>
  `<section data-payload-owner="${owner}">${inner}</section>`;

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('the system fields every Payload document carries', () => {
  it('are exactly these, and none of them is ever unbound', () => {
    expect([...SYSTEM_FIELD_NAMES].sort()).toEqual([
      '_id',
      '_status',
      'collection',
      'createdAt',
      'createdBy',
      'globalType',
      'id',
      'locale',
      'localized',
      'updatedAt',
      'updatedBy',
    ]);
    const touched = new Set([...SYSTEM_FIELD_NAMES, 'title']);
    expect(unboundChangedFields(cacheOf(''), touched, undefined, false)).toEqual(['title']);
  });
});

describe('a binding below a field', () => {
  it('counts when one of several bindings is in scope', () => {
    const cache = cacheOf(
      OWNED('global:b', '<p data-payload-field="hero.eyebrow">b</p>') +
        OWNED('global:a', '<p data-payload-field="hero.eyebrow">a</p>'),
    );
    expect(hasBindingBelow(cache, 'hero', ['global:a'])).toBe(true);
    expect(createPathCoverage(cache, ['global:a']).covers('hero.eyebrow')).toBe(true);
    expect(createPathCoverage(cache, ['global:c']).covers('hero.eyebrow')).toBe(false);
  });

  it('counts only inside the update scope', () => {
    const cache = cacheOf(OWNED('global:a', '<p data-payload-field="hero.eyebrow">e</p>'));
    expect(hasBindingBelow(cache, 'hero', false)).toBe(true);
    expect(hasBindingBelow(cache, 'hero', ['global:a'])).toBe(true);
    expect(hasBindingBelow(cache, 'hero', ['global:b'])).toBe(false);
    expect(hasBindingBelow(cache, 'her', false)).toBe(false);
  });
});

describe('locale-suffixed names', () => {
  it('reach the base binding, and a binding that carries its own locale', () => {
    const cache = cacheOf(
      '<h1 data-payload-field="title">t</h1>' +
        '<p data-payload-field="hero.eyebrow">e</p>' +
        '<p data-payload-field="teaser" data-payload-locale="fr">f</p>',
    );
    const touched = new Set(['title_de', 'hero_de', 'teaser_fr', 'summary_de']);
    expect(unboundChangedFields(cache, touched, 'de', false)).toEqual(['summary_de']);
  });

  it('keep a localised binding of another document out of scope', () => {
    const cache = cacheOf(
      OWNED('global:b', '<p data-payload-field="teaser" data-payload-locale="fr">f</p>') +
        OWNED('global:a', '<h1 data-payload-field="title">t</h1>'),
    );
    expect(unboundChangedFields(cache, new Set(['teaser_fr']), 'de', ['global:a'])).toEqual([
      'teaser_fr',
    ]);
  });

  it('are compared below the top level under their base name', () => {
    const cache = cacheOf('<p data-payload-field="hero.eyebrow">e</p>');
    const subfields = {
      previous: { hero_de: { eyebrow: 'E', description: 'D' } },
      next: { hero_de: { eyebrow: 'E', description: 'D2' } },
    };
    expect(unboundChangedFields(cache, new Set(['hero_de']), 'de', false, subfields)).toEqual([
      'hero.description',
    ]);
  });
});

describe('declared covers', () => {
  it('cover the path, everything below it, and a base-named field', () => {
    const cache = cacheOf('<i data-payload-covers="seo, hero.note"></i>');
    const coverage = createPathCoverage(cache, false);
    expect(coverage.covers('seo')).toBe(true);
    expect(coverage.covers('seo.title')).toBe(true);
    expect(coverage.covers('seology')).toBe(false);
    expect(coverage.reachesBelow('hero')).toBe(true);
    expect(coverage.reachesBelow('hero.note')).toBe(false);
    expect(unboundChangedFields(cache, new Set(['seo_de', 'hero']), 'de', false)).toEqual([]);
  });

  it('finds nothing below a path with no name', () => {
    const cache = cacheOf(
      '<p data-payload-field="hero.title"></p><i data-payload-covers="seo.note"></i>',
    );
    expect(createPathCoverage(cache, false).reachesBelow('')).toBe(false);
  });

  it('cover only for the document their owner names', () => {
    const cache = cacheOf(OWNED('global:b', '<i data-payload-covers="seo"></i>'));
    expect(createPathCoverage(cache, ['global:b']).covers('seo')).toBe(true);
    expect(createPathCoverage(cache, ['global:a']).covers('seo')).toBe(false);
  });
});

describe('the coverage kept for a page', () => {
  const TOUCHED = new Set(['title', 'note']);
  const SCOPED =
    OWNED('collection:posts:7', '<h1 data-payload-field="title">t</h1>') +
    OWNED('global:a', '<p data-payload-field="note">n</p>');

  it('is read from the cache once while the page, the scope and the strategies stay', () => {
    const cache = cacheOf(
      '<h1 data-payload-field="title">t</h1><p data-payload-field="hero.eyebrow">e</p>',
    );
    const read = vi.spyOn(cache, 'entries');
    const fields = { title: 't', hero: { eyebrow: 'E', note: 'N' } };
    const uncovered = [{ path: 'hero.note', value: 'N' }];
    expect(uncoveredDocumentPaths(cache, fields, undefined, false)).toEqual(uncovered);
    expect(unboundChangedFields(cache, new Set(['title', 'footer']), undefined, false)).toEqual([
      'footer',
    ]);
    expect(uncoveredDocumentPaths(cache, fields, undefined, false)).toEqual(uncovered);
    // Once for the names, and once for the bindings that carry a locale of
    // their own, which `hero` and `footer` ask for: no name covers them whole.
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('is read again when the page changed', () => {
    const cache = cacheOf('<main><h1 data-payload-field="title">t</h1></main>');
    const touched = new Set(['title', 'slug']);
    expect(unboundChangedFields(cache, touched, undefined, false)).toEqual(['slug']);
    const added = document.createElement('p');
    added.setAttribute('data-payload-field', 'slug');
    document.querySelector('main')?.append(added);
    cache.add(added);
    expect(unboundChangedFields(cache, touched, undefined, false)).toEqual([]);
    cache.remove(added);
    expect(unboundChangedFields(cache, touched, undefined, false)).toEqual(['slug']);
  });

  it('is read again for another scope: a longer one, another of the same length, none, and all', () => {
    const cache = cacheOf(SCOPED);
    const unbound = (scope: readonly string[] | null | false): string[] =>
      unboundChangedFields(cache, TOUCHED, undefined, scope);
    expect(unbound(['collection:posts'])).toEqual(['title', 'note']);
    expect(unbound(['collection:posts', 'collection:posts:7'])).toEqual(['note']);
    expect(unbound(['collection:posts', 'global:a'])).toEqual(['title']);
    expect(unbound(false)).toEqual([]);
    expect(unbound(null)).toEqual(['title', 'note']);
    expect(unbound(['global:a'])).toEqual(['title']);
    expect(unbound(null)).toEqual(['title', 'note']);
    expect(unbound(false)).toEqual([]);
  });

  it('keeps the scope it was asked with, whatever the caller does to its list afterwards', () => {
    const cache = cacheOf(SCOPED);
    const scope = ['global:a'];
    expect(unboundChangedFields(cache, TOUCHED, undefined, scope)).toEqual(['title']);
    scope[0] = 'collection:posts:7';
    expect(unboundChangedFields(cache, TOUCHED, undefined, scope)).toEqual(['note']);
  });

  it('is read again when a strategy is configured that was not, each on its own', () => {
    const cache = cacheOf(
      '<section data-payload-fragment="x" data-payload-depends="hero.note"></section>' +
        '<aside data-payload-strategy="route" data-payload-depends="meta.title"></aside>',
    );
    const touched = new Set(['hero', 'meta']);
    const unbound = (rendering: { fragment?: unknown; route?: unknown }): string[] =>
      unboundChangedFields(cache, touched, undefined, false, undefined, rendering);
    expect(unbound({})).toEqual(['hero', 'meta']);
    expect(unbound({ fragment: {} })).toEqual(['meta']);
    expect(unbound({ fragment: {}, route: {} })).toEqual([]);
    expect(unbound({ route: {} })).toEqual(['hero']);
    expect(unbound({})).toEqual(['hero', 'meta']);
  });
});

describe('the declared mode', () => {
  it('applies only when asked and both messages are there', () => {
    const previous = { a: 1 };
    const next = { a: 2 };
    expect(declaredSubfields('descendant', previous, next)).toBeUndefined();
    expect(declaredSubfields('declared', undefined, next)).toBeUndefined();
    expect(declaredSubfields('declared', previous, undefined)).toBeUndefined();
    expect(declaredSubfields('declared', previous, next)).toEqual({ previous, next });
  });

  it('leaves a field alone that is bound whole or reached by nothing', () => {
    const cache = cacheOf(
      '<h1 data-payload-field="title">t</h1><p data-payload-field="hero.eyebrow">e</p>',
    );
    const subfields = {
      previous: { title: 'a', footer: { x: 1 }, hero: { eyebrow: 'E', note: 'N' } },
      next: { title: 'b', footer: { x: 2 }, hero: { eyebrow: 'E', note: 'N2' } },
    };
    const touched = new Set(['title', 'footer', 'hero']);
    expect(unboundChangedFields(cache, touched, undefined, false, subfields)).toEqual([
      'footer',
      'hero.note',
    ]);
    expect(unboundChangedFields(cache, touched, undefined, false)).toEqual(['footer']);
  });

  it('asks the same of a document for LP0203, skipping system fields', () => {
    const cache = cacheOf('<p data-payload-field="hero.eyebrow">e</p>');
    const fields = { id: { a: 1 }, title: 't', hero: { eyebrow: 'E', note: 'N' } };
    expect(uncoveredDocumentPaths(cache, fields, undefined, false)).toEqual([
      { path: 'hero.note', value: 'N' },
    ]);
  });
});

describe('the same rule from names alone', () => {
  it('honours covers, base names and paths below a group', () => {
    const addressable = createNameAddressability(['hero.eyebrow'], 'de', ['seo']);
    expect(addressable('hero')).toBe(true);
    expect(addressable('seo_de')).toBe(true);
    expect(addressable('seo.title')).toBe(true);
    expect(addressable('footer')).toBe(false);
    expect(addressable('footer_de')).toBe(false);
  });

  it('lists the uncovered paths inside partly reached groups only', () => {
    const fields = {
      _id: { a: 1 },
      seo: { title: 's' },
      footer: { x: 1 },
      hero: { eyebrow: 'E', note: 'N', cta: 'C' },
      // A system field stays out even where a page binds inside it.
      createdBy: { email: 'e', name: 'n' },
    };
    const bound = ['hero.eyebrow', 'createdBy.email'];
    expect(uncoveredNamePaths(fields, bound, undefined, ['seo', 'hero.cta'])).toEqual([
      'hero.note',
    ]);
  });
});

describe('the paths a route-bound element names', () => {
  const PAGE =
    '<h2 data-payload-field="layout.0.heading">h</h2>' +
    '<p data-payload-field="layout.1.note" data-payload-strategy="route">n</p>' +
    '<aside data-payload-strategy="route" data-payload-depends="meta.title gallery">a</aside>' +
    '<section data-payload-fragment="x" data-payload-depends="layout.0.heading"></section>';
  const previous = { layout: [{ heading: 'H' }, { note: 'N' }], meta: { title: 'T' } };

  it('join the touched fields when their field changed', () => {
    const cache = cacheOf(PAGE);
    const touched = routeTouched(cache, new Set(['layout', 'meta']));
    expect([...touched].sort()).toEqual(['layout', 'layout.1.note', 'meta', 'meta.title']);
    expect([...routeTouched(cache, new Set(['title']))]).toEqual(['title']);
  });

  it('count a field with one route binding among others', () => {
    const cache = cacheOf(
      '<p data-payload-field="layout.1.note">n</p>' +
        '<p data-payload-field="layout.1.note" data-payload-strategy="route">n</p>',
    );
    expect([...routeTouched(cache, new Set(['layout']))]).toEqual(['layout', 'layout.1.note']);
  });

  it('join only when the value at the path changed, where the previous message is kept', () => {
    const cache = cacheOf(PAGE);
    const next = { layout: [{ heading: 'H2' }, { note: 'N' }], meta: { title: 'T2' } };
    const touched = routeTouched(cache, new Set(['layout', 'meta']), { previous, next });
    expect([...touched].sort()).toEqual(['layout', 'meta', 'meta.title']);
  });
});
