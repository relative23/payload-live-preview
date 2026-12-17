// 2026-10-04 (2.1.0): stop superseded merges after diagnostics and simplify legacy
// relation planning. Paired Node24.19/npm12.0.2 measurements at epoch1791096072 move
// changed rows by their measured deltas and preserve existing raw/gzip/Brotli reserves.
import { describe, expect, it } from 'vitest';
import {
  INLINE_BUDGET,
  INLINE_FRAGMENT_BUDGET,
  INLINE_LEAN_BUDGET,
  INLINE_ROUTE_BUDGET,
} from '../../scripts/bundle-budgets';
import { findBudgetViolations, measureBundle } from '../../scripts/bundle-measure';

describe('release bundle budgets', () => {
  it('pins the exact inline patch-delta and transfer-size ceilings', () => {
    // 2026-10-16 (the json-only population body refuses an interruption): +12/+2/+75 default,
    // +12/+2/0 lean, +12/+10/+26 route, +12/+11/+15 fragments (Brotli rises only where it rose);
    // reserves unchanged.
    // 2026-10-10 (PR 125, ADR 0008 §10): +66/+14/+16 default, +21/+8/+14 lean, +111/+26/+62 route,
    // +111/+27/+74 fragments; reserves unchanged.
    // 2026-10-08: paired Node24.19/npm12.0.2, epoch1791096072; after empty Payload2
    // fields and fragment response fixes. Exact measured deltas retain each
    // profile's previous raw/gzip reserves and its 120-byte Brotli reserve.
    // 2026-10-23 (the scheduler's frame fallback): +297/+68/+130 default, +297/+71/+75 lean,
    // +297/+68/+136 route, +297/+68/+117 fragments; reserves unchanged.
    // 2026-10-23 (the Version PR's own build): gzip + 5 B over its measurement; raw and Brotli unchanged.
    // 2026-10-25 (a saved-only route render runs again on Payload's save): +368/+145/+113 default,
    // +159/+32/+3 lean, +368/+163/+130 route, +368/+137/+93 fragments; reserves unchanged.
    // 2026-10-26 (LP0808 names the missing boundary): +209/+75/+78 default, lean unchanged,
    // +209/+88/+43 route, +209/+76/+54 fragments; reserves unchanged.
    // 2026-10-26 (the merge decision reads rich text by its shape): +612/+206/+173 default,
    // +615/+199/+137 lean, +612/+242/+166 route, +612/+199/+199 fragments; reserves unchanged.
    // 2026-10-26 (the 2.2 review fixes): +60/+23/+17 default, +31/+21/+31 lean,
    // +60/+22/+25 route, +60/+21/+22 fragments; reserves unchanged.
    // 2026-10-28 (format and locale reach the binding): +34/+21/+23 default, +34/+33/+27 lean,
    // +34/+20/+34 route, +34/+22/+35 fragments; reserves unchanged.
    // 2026-10-28 (the renderers write what the element expects): +1192/+403/+343 default,
    // +1192/+389/+374 lean, +1192/+406/+362 route, +1192/+419/+333 fragments; reserves unchanged.
    // 2026-10-28 (fidelity escalates again on a new value): +704/+241/+301 default,
    // +704/+265/+213 lean, +704/+222/+185 route, +704/+218/+202 fragments; reserves unchanged.
    // 2026-10-29 (2.2.1, the sanitizer writes the nodes it cleaned): +193/+49/+139 default,
    // +193/+61/+82 lean, +193/+49/+107 route, +193/+49/-26 fragments (Brotli left); reserves unchanged.
    // 2026-10-30 (the sanitizer checks every URL it admits): +73/+26/0 default (Brotli fell, left),
    // +73/+28/+36 lean, +73/+26/+37 route, +73/+25/+13 fragments; reserves unchanged.
    // 2026-10-30 (a ping keeps its safe targets around any whitespace): +1/+2/+21 default,
    // +1/+1/-2 lean (Brotli left), +1/+1/+63 route, +1/+1/+99 fragments; reserves unchanged.
    // 2026-10-31 (a project on Payload 2 hears that 3.0 ends its support): +226/+106/-33 default,
    // +11/+5/+1 lean, +226/+110/-13 route, +226/+97/+61 fragments; reserves unchanged.
    // 2026-10-31 (moved rows, kept blocks, select labels, the details reveal, variants, picture
    // sources and internalLinkPattern): the pins follow the paired measurement in the budget files.
    // 2026-11-28 (2.5.1, a route held until the save no longer holds the patches of the same
    // edit): +40/+7/-10 default, +40/+6/+8 lean, +40/+7/+15 route, +40/+6/+13 fragments;
    // reserves unchanged.
    // 2026-12-16 (2.5.2, siblings without a key pair in order): +1595/+722/+629 default,
    // +2856/+1269/+982 route, +2858/+1235/+937 fragments; reserves unchanged.
    // 2026-12-16 (2.5.2, a save holds what came while Payload saved): +391/+95/+96 default,
    // +239/+46/+50 lean, +391/+97/+69 route, +391/+96/+151 fragments; reserves unchanged.
    // 2026-12-16 (2.5.2, each copy of a nested list keeps its own rows): −211/−54/−60 default,
    // −505/−181/−52 route, −504/−153/−151 fragments; reserves unchanged.
    // 2026-12-16 (2.5.2, a protected array item is kept whole only around the lists the rendered one
    // holds): +55/+19/+14 default, +55/+19/−36 route, +55/+18/+33 fragments; reserves unchanged.
    // 2026-12-16 (2.5.2, a nested list pairs only with the list of its name): +34/+11/+11 default,
    // +34/+13/+10 route, +34/+11/+39 fragments; reserves unchanged.
    // 2026-12-16 (2.5.2, an empty nested template and a nested list a kept element holds): +16/+2/+72
    // default, +16/+3/+9 route, +16/+2/+29 fragments; reserves unchanged.
    // 2026-12-16 (2.5.2, a kept list keeps the visitor's state, and an element whose key changes is
    // replaced around its list): +55/+16/−44 default, +55/+21/+27 route, +55/+17/−73 fragments;
    // reserves unchanged.
    // 2026-12-16 (2.5.2, a protected list keeps its own attributes, a rekeyed one is replaced, a moved
    // list keeps the visitor's state): −59/+12/+8 default, −59/+13/+7 route, −59/+12/+30 fragments;
    // reserves unchanged.
    // 2026-12-16 (2.5.2, a protected list moved into a new element keeps what it carries, a list whose
    // own key changed gives its rows to the rendered one): +55/+12/+21 default, +55/−1/−27 route,
    // +55/+12/−2 fragments; reserves unchanged.
    // 2026-12-17 (an empty data-payload-key counts as none in the names around a nested slot, and
    // Astro's swap ends the work of the route being left): +511/+166/+126 default, +144/+43/+20 lean,
    // +511/+173/+143 route, +511/+178/+145 fragments; reserves unchanged.
    expect(INLINE_BUDGET).toEqual({ raw: 156_297, gzip: 49_663, brotli: 43_665 });
    expect(INLINE_LEAN_BUDGET).toEqual({ raw: 125_025, gzip: 39_506, brotli: 34_676 });
    expect(INLINE_ROUTE_BUDGET).toEqual({ raw: 165_859, gzip: 52_952, brotli: 45_899 });
    expect(INLINE_FRAGMENT_BUDGET).toEqual({ raw: 171_447, gzip: 54_848, brotli: 47_712 });
  });

  it('keeps the lean profile a saving, and names how much of one', () => {
    // The number is the point of the profile: a page pays 32 KB or 26 KB, and
    // the docs quote this difference. If it shrinks below a fifth, the profile
    // stops being worth the second artifact and its second behaviour.
    const saved = INLINE_BUDGET.gzip - INLINE_LEAN_BUDGET.gzip;
    expect(saved).toBeGreaterThan(INLINE_BUDGET.gzip * 0.15);
  });

  it('keeps the route prelude the cheaper of the two strategy preludes', () => {
    // The reason `routeStrategy` exists as its own option: a page that only
    // refreshes its route must not carry the fragment client.
    expect(INLINE_ROUTE_BUDGET.gzip).toBeGreaterThan(INLINE_BUDGET.gzip);
    expect(INLINE_ROUTE_BUDGET.gzip).toBeLessThan(INLINE_FRAGMENT_BUDGET.gzip);
  });

  it('measures raw, gzip, and Brotli bytes deterministically', () => {
    const input = 'payload-live-preview '.repeat(100);

    const measurement = measureBundle(input);

    expect(measurement).toEqual(measureBundle(Buffer.from(input)));
    expect(measurement.raw).toBe(Buffer.byteLength(input));
    expect(measurement.gzip).toBeGreaterThan(0);
    expect(measurement.gzip).toBeLessThan(measurement.raw);
    expect(measurement.brotli).toBeGreaterThan(0);
    expect(measurement.brotli).toBeLessThan(measurement.raw);
  });

  it('reports every exceeded dimension with its exact limit', () => {
    expect(
      findBudgetViolations({ raw: 101, gzip: 51, brotli: 40 }, { raw: 100, gzip: 50, brotli: 40 }),
    ).toEqual([
      { metric: 'raw', actual: 101, limit: 100 },
      { metric: 'gzip', actual: 51, limit: 50 },
    ]);
  });

  it('accepts measurements exactly on every boundary', () => {
    const boundary = { raw: 100, gzip: 50, brotli: 40 };
    expect(findBudgetViolations(boundary, boundary)).toEqual([]);
  });
});
