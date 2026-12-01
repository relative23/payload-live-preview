// 2026-10-04 (2.1.0): stop superseded merges after diagnostics and simplify legacy
// relation planning. Paired Node24.19/npm12.0.2 measurements at epoch1791096072 move
// changed rows by their measured deltas and preserve existing raw/gzip/Brotli reserves.
import { describe, expect, it } from 'vitest';
import {
  INLINE_BUDGET,
  INLINE_FRAGMENT_BUDGET,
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
    // 2026-11-25 (3.0, Payload 2 leaves and its admin is refused with LP0504, ADR 0007 row 25):
    // -9897/-3150/-2788 default, -9686/-3104/-2672 lean, -9897/-3463/-2714 route,
    // -9897/-3418/-2708 fragments; reserves unchanged.
    // 2026-11-27 (3.0, ADR 0007 row 47, the route of a hydrated page goes through the router
    // alone): +47/+32/+41 default, +47/+30/+55 route, +47/+30/+41 fragments; reserves unchanged.
    // 2026-11-30 (3.0, the first save after a load renders the route once): +168/+76/+0 default,
    // +168/+74/+78 route, +168/+75/+67 fragments; reserves unchanged.
    // 2026-11-30 (3.0, the document event the panel posts when it becomes ready is not a save):
    // +289/+82/+26 default, +289/+91/+43 route, +289/+92/+80 fragments; reserves unchanged.
    // 2026-12-01 (3.0.0-rc.4 review: morph detach fix, route hardening, sanitizer policy cache,
    // rel preservation & iterative depth ceiling, incremental skipUnchanged field index &
    // single-pass cache walk): +3776/+1317/+982 default, +3622/+1350/+993 route,
    // +3622/+1303/+993 fragments; reserves unchanged.
    expect(INLINE_BUDGET).toEqual({ raw: 147_783, gzip: 47_119, brotli: 41_141 });
    expect(INLINE_ROUTE_BUDGET).toEqual({ raw: 156_256, gzip: 49_676, brotli: 43_165 });
    expect(INLINE_FRAGMENT_BUDGET).toEqual({ raw: 161_841, gzip: 51_548, brotli: 45_036 });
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
