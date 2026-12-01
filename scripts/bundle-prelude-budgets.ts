/**
 * The byte budgets of the two inline profiles that carry a prelude ahead of the
 * runtime — fragments (ADR 0011) and the route refresh — and the log of why
 * each number is what it is. Split out of `bundle-budgets.ts` on 2026-09-11,
 * when that log reached the 500-line limit for the second time; the runtime
 * profiles and their reasons stay there, and every "the prelude did not move"
 * below refers to the runtime's own change recorded in `INLINE_BUDGET`.
 */
// 2026-10-05 (ADR 0004): accepted data snapshots and owned merge outcomes; paired 2.1.0 measurements at epoch1791096072 (Node24.19/npm12.0.2) retain each row's reserves.
// 2026-10-05 (ADR 0004): trailing merge timers own their requests and handles.
// Measured against the prior 2.1.0 archive with Node24.19/npm12.0.2, epoch1791096072;
// changed rows move by their exact measured deltas and retain their previous reserves.
// 2026-10-04 (2.1.0): stop superseded merges after diagnostics and simplify legacy
// relation planning. Paired Node24.19/npm12.0.2 measurements at epoch1791096072 move
// changed rows by their measured deltas and preserve existing raw/gzip/Brotli reserves.

// The inline script with the fragment prelude ahead of the runtime (ADR 0011);
// only a page configured with `fragments` receives it. The prelude itself grew
// by the bounded streaming reader that replaced an unbounded `response.text()`.
// Raised 2026-09-07 (LP-1, brotli only): 30 581 → 30 690 (measured 30 566). Raw
// and gzip still hold — this profile had the most room — so only the metric that
// does not reproduce gets its cushion back.
// Raised 2026-09-07 (LP-2): raw 110 147 → 110 930 (measured 110 812), gzip
// 34 697 → 34 975 (measured 34 927), brotli 30 690 → 30 910 (measured 30 748).
// Lowered 2026-09-07 (Z19): brotli 30 910 → 30 870, measured 30 748 on a build
// that now reproduces. Of the four inline profiles this one had kept the widest
// cushion — 162 B where the file documents ~120 — because it had the most room
// when the noise was paid for. The other three sit between 115 and 121 B over
// their measurement and stay where LP-2 left them.
// Raised 2026-09-07 (Z3): raw 110 930 → 112 210 (measured 112 094), gzip 34 975
// → 35 390 (measured 35 339), brotli 30 870 → 31 240 (measured 31 111). This is
// the profile the escalation is actually for: with both preludes present a
// finding inside a boundary goes to the fragment endpoint and only one outside
// every boundary reaches the route.
// Raised 2026-09-07 (Z4): raw 112 210 → 114 930 (measured 114 806), gzip 35 390 →
// 36 220 (measured 36 163), brotli 31 240 → 31 900 (measured 31 775). A boundary
// is rendered by a server that is handed exactly these fields, so this profile
// is also the one where a page with no binding at all still has a consumer — and
// the decision asks the DOM for a boundary before it decides that it has none.
// Raised 2026-09-07 (Z5): raw 114 930 → 115 100 (measured 114 978). Both prelude
// profiles move by the same 172 B as the runtime they wrap; gzip and brotli hold.
// Raised 2026-09-07 (Z6): raw 115 100 → 115 790 (measured 115 668), gzip 36 220 →
// 36 460 (measured 36 420), brotli 31 900 → 32 150 (measured 32 022). Both
// prelude profiles move by the runtime's 331 B plus the 237 B the route strategy
// itself grew: the trailing hand-back, and the branch that prefers a host's own
// router refresh to fetching the route and morphing it.
// Raised 2026-09-07 (Z7): raw 115_790 → 116_030 (measured 115_912), gzip
// 36_460 → 36_560 (measured 36_511). Brotli holds. Both prelude profiles move
// by the runtime's 244 B and nothing of their own.
// Raised 2026-09-07 (Z22): raw 116_030 → 116_480 (measured 116_360), gzip
// 36_560 → 36_620 (measured 36_574), brotli 32_150 → 32_230 (measured 32_108).
// The brotli row did not cross; the growth left it 42 B under, and this file
// keeps ~120 for the one difference it cannot measure here.
// Raised 2026-09-10 (Z9): the runtime's own +3 913 B raw; the prelude did not move.
// Lowered 2026-09-10 (Z25): raw 121_260 → 119_973 (measured 119_863), gzip
// 38_386 → 37_868 (37_818), brotli 33_758 → 33_275 (33_145) — the runtime's
// own −1 287 B, the diagnostic table; the prelude did not move.
// Raised 2026-09-10 (Z26): raw 119_973 → 120_894 (measured 120_773), gzip
// 37_868 → 38_164 (38_109), brotli 33_275 → 33_526 (33_399) — the runtime's
// own +910 B; the prelude did not move.
// Lowered 2026-09-11 (Z28): raw 120_894 → 120_077 (measured 119_956), gzip 38_164 → 38_026
// (37_971), brotli 33_526 → 33_416 (33_286) — the runtime's own −817 B (see
// INLINE_BUDGET); the prelude did not move.
// Raised 2026-09-11 (Z30): raw 120_077 → 120_841 (measured 120_720), gzip 38_026 → 38_207
// (38_152), brotli 33_416 → 33_575 (33_445) — the runtime's own +764 B (see
// INLINE_BUDGET); the prelude did not move.
// Raised 2026-09-11 (Z29): raw 120_841 → 121_143 (measured 121_013), gzip 38_207 → 38_302
// (38_246), brotli 33_575 → 33_647 (33_517) — the runtime's own +293 B (see
// INLINE_BUDGET); the prelude did not move.
// Raised 2026-09-11 (Z27): raw 121_143 → 123_068 (measured 122_938), gzip 38_302 → 39_010
// (38_954), brotli 33_647 → 34_239 (34_109) — the runtime's own +1 925 B (see
// INLINE_BUDGET); the prelude did not move.
// Raised 2026-09-11 (merge of main #64/#65): by the measured difference to the
// merged tree, cushions kept (route 119_071 → 119_506 raw measured).
// Raised 2026-09-11 (Z31): raw 123_068 → 124_153 (measured 124_023), gzip 39_010 → 39_338
// (39_282), brotli 34_239 → 34_589 (34_427) — the runtime's own +1 085 B (see
// INLINE_BUDGET); the prelude did not move.
// Raised 2026-09-12 (Testlauf B, F1): raw 124_588 → 124_875 (measured 124_754),
// gzip 39_505 → 39_588 (39_537), brotli 34_740 → 34_803 (34_631) — the runtime's
// own +287 B (see INLINE_BUDGET); the prelude did not move.
// Raised 2026-09-12 (B-01): raw 124_875 → 125_051 (measured 125_038) — the
// runtime's own +176 B (see INLINE_BUDGET); the prelude did not move.
// Raised 2026-09-14 (2.0.1, guesses in a fragment boundary): raw 125_051 → 125_095
// (measured 125_077) — the runtime's own +44 B, which the default inline script
// took inside its cushion; the prelude did not move.
// Raised 2026-09-14 (2.0.1, three diagnostics that said what did not happen): raw 125 095 → 125 125 (+30 B, measured 125 077 → 125 107).
// Raised 2026-09-15 (2.0.1: merge-race fix, doctor --header, migrate notice): raw 125 125 → 125 174 (+49 B, measured 125 107 → 125 156).
// Raised 2026-09-17 (2.0.2: the shared sanitizer document, annotate's loop-item refusal, the doctor's token rule and help texts): raw 125 174 → 125 191 (+17 B, measured 125 156 → 125 173).
// 2026-09-17 (2.0.3: the Trusted Types policy on the realm, islands hearing every change, the owed route refresh, the doctor's --token-param): raw 125 191 → 125 632 (+441 B, measured 125 173 → 125 614); gzip 39 588 → 39 703 (+115 B, measured 39 567 → 39 682).
// 2026-09-18 (2.0.4, diagnostics that say what the page does): raw 125_632 → 126_544 (+912 B), gzip 39_703 → 40_004 (+301 B), brotli 34_803 → 35_065 (+262 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
// 2026-09-19 (focus survives a keyed move in a structural list): raw 126_544 → 126_568 (+24 B), gzip 40_004 → 40_022 (+18 B), brotli 35_065 → 35_100 (+35 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
// 2026-09-19 (the sanitizer empties `is`): raw 126_568 → 126_609 (+41 B), gzip 40_022 → 40_032 (+10 B), brotli 35_100 → 35_117 (+17 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
// 2026-09-19 (2.1: the sanitizer document named per call): raw 126_609 → 126_672 (+63 B), gzip 40_032 → 40_060 (+28 B), brotli 35_117 → 35_132 (+15 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
// 2026-09-19 (2.1: one scope per runtime session): raw 126_672 → 127_186 (+514 B), gzip 40_060 → 40_258 (+198 B), brotli 35_132 → 35_312 (+180 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
// 2026-09-22 (2.1: the morph takes its ownership rule): raw 127_186 → 127_101 (−85 B), gzip 40_258 → 40_350 (+92 B), brotli 35_312 → 35_447 (measured +97 B, then restored to 120 B over this host); cushions kept. The reason and common measurement are in bundle-budgets.ts.
// 2026-09-22 (2.1: exact fragment response identity): raw 127_101 → 127_120 (measured 127_065 → 127_084, +19 B), gzip unchanged at 40_350 (measured 40_321), brotli 35_447 → 35_511 (measured 35_327 → 35_391, +64 B). The comparison used the same dirty morph tree and SOURCE_DATE_EPOCH with only the two handler changes removed; existing cushions stay intact.
// 2026-09-23 (H08): raw 127_120 → 127_374 (+254 B), gzip 40_350 → 40_331 (−19 B), brotli 35_511 → 35_399 (−112 B); measured with only the managed-head reconciliation added, cushions kept. H14 then moves raw 127_374 → 127_899 (+525 B), gzip 40_331 → 40_520 (+189 B), brotli 35_399 → 35_583 (+184 B) for abort-aware fragment waiters. The reasons and entry measurements are in bundle-budgets.ts.
// 2026-09-23 (H06: fragment request generation identity): raw 127_899 → 127_995
// (+96 B), gzip 40_520 → 40_566 (+46 B), brotli 35_583 → 35_679 (+96 B).
// The signal generation now belongs to the dedupe key, so equal revision
// numbers in later runtime or owner generations cannot inherit an earlier
// promise. Measured against the H08/H14 snapshot, existing cushions kept.
// 2026-09-24 (2.1, router-commit replay): +904 raw / +210 gzip / +142 brotli in a paired build; the prior cushion stays unchanged. The common measurement and reason are in bundle-budgets.ts.
// 2026-09-24 (2.1 source freeze): 137_457 raw / 43_196 gzip / 37_714 brotli; the prior 36 B raw, 29 B gzip and 120 B brotli cushions stay unchanged.
// 2026-09-24 (streamed React hydration): 137_953 raw / 43_336 gzip / 37_838
// brotli (+496 / +140 / +124); only the common root-wide dehydrated-boundary
// scan moves, and the prior 36 B / 29 B / 120 B cushions stay unchanged.
// 2026-09-24 (H01 route fidelity): 137_953 / 43_336 / 37_838 →
// 138_004 / 43_359 / 37_850; the prior cushions stay unchanged.
// 2026-09-25 (H11): +282 raw / +84 gzip / +146 brotli; the response guards
// and paired measurement are in bundle-budgets.ts. Prior cushions retained.
// 2026-09-27 (PHD-05): guarded island handoff and deduplication in the runtime,
// measured +167/+82/+5 B; retain 36/29/120 B cushions. Prelude unchanged.
// 2026-09-28 (H05 fragment islands, ADR 0021): measured +3295/+903/+686 B; same 36/29/120 B cushions.
// 2026-09-28 (PHD-07, strategy work a newer revision supersedes or outlives): measured +569/+151/+213 B; same 36/29/120 B cushions.
// 2026-09-28 (PHD-03, styles through the CSSOM under a strict style-src): measured -8/+6/-64 B; same 36/29/120 B cushions.
// 2026-09-29 (PHD-02, owner-scoped route planning): measured +97/+52/+44 B; same 36/29/120 B cushions.
// 2026-09-29 (H02, sub-field coverage declared, ADR 0022): measured +2924/+883/+766 B; same 36/29/120 B cushions.
// 2026-09-29 (H13, revision display state, ADR 0023): measured +3168/+1034/+880 B; same 36/29/120 B cushions.
// 2026-09-29 (H10, lexical render can require a document, ADR 0025): measured +71/+44/+48 B; same 36/29/120 B cushions.
// 2026-09-29 (PHD-11, the bus's replay drops two unreachable guards): measured -149/-43/-36 B; same 36/29/120 B cushions.
// 2026-09-29 (H15, a host route refresh settles after the host commits, ADR 0028): measured +178/+98/+100 B; same 36/29/120 B cushions.
// 2026-10-01 (PHD-13, the first write waits for SvelteKit's root to mount, ADR 0015): measured +426/+188/+118 B; same 36/29/120 B cushions.
// 2026-10-02 (H06, a fragment render lands in the boundary that replaced its own): measured +360/+106/+102 B; same 36/29/120 B cushions.
// 2026-10-02 (PHD-19, the sanitizer settles on a fixed point and reads a scheme through whitespace, ADR 0016): measured +616/+262/+218 B; same 36/29/120 B cushions.
// 2026-10-04 (combined 2.1: bounded v2 population, locale cache and depth/React integration): paired Node24.19/npm12.0.2, epoch1790957103; measured +7525/+2732/+2094 B; cushions 36/29/120 B.
// 2026-10-04 (2.1.0: bounded v2/locale/depth/React integration and owner/scheduler fixes):
// Paired Node24.19/npm12.0.2, epoch1791096072; +7999/+2867/+2317 B raw/gzip/Brotli; reserves 36/29/120 B.
// 2026-10-04 (2.1.0): merger reentrancy and accepted-locale/consumer recovery.
// Node24.19/npm12.0.2, epoch1791096072; previous sample +314/+68/-57 B raw/gzip/Brotli; reserves 36/29/120 B.
// 2026-10-08: measured 2.1.0 after fixes for empty v2 fields and fragment response ownership.
// Node24.19/npm12.0.2, epoch1791096072: +153/+63/+14 B raw/gzip/Brotli;
// retain the prior 36/29/120 B reserves.
// 2026-10-10 (PR 125, `data-payload-morph` opts a custom element into the morph, ADR 0008 §10): paired Node24.19/npm12.0.2, epoch1791096072;
// +111/+27/+74 B raw/gzip/Brotli; retain the prior reserves.
// 2026-10-16 (the json-only population body refuses an interruption, as its stream branch does): paired Node24.19/npm12.0.2, epoch1791096072,
// the build of this source against the build before the one statement; +12/+11/+15 B raw/gzip/Brotli; retain the prior reserves (Brotli rises only where it rose).
// 2026-10-23 (the scheduler's frame fallback, recorded with INLINE_BUDGET): paired, +297/+68/+117 B raw/gzip/Brotli; prior reserves kept.
// 2026-10-25 (a saved-only route render runs again on Payload's save): paired Node24.22.1/npm12.0.2, epoch1792958286, this source against the same HEAD without the change; +368/+137/+93 B raw/gzip/Brotli; prior reserves kept.
// 2026-10-26 (LP0808 names the missing boundary): paired Node24.22.1/npm12.0.2; +209/+76/+54 B; prior reserves kept.
// 2026-10-26 (the merge decision reads rich text by its shape): paired Node24.22.1/npm12.0.2; +612/+199/+199 B; prior reserves kept.
// 2026-10-26 (the 2.2 review fixes): paired Node24.22.1/npm12.0.2; +60/+21/+22 B; prior reserves kept.
// 2026-10-28 (format and locale reach the binding): paired Node24.22.1/npm12.0.2, epoch1793120979; +34/+22/+35 B; prior reserves kept.
// 2026-10-28 (the renderers write what the element expects): paired Node24.22.1/npm12.0.2, epoch1793120979; +1192/+419/+333 B; prior reserves kept.
// 2026-10-28 (fidelity escalates again on a new value): paired Node24.22.1/npm12.0.2, epoch1793120979; +704/+218/+202 B; prior reserves kept.
// 2026-10-29 (the route renders only for real changes): paired Node24.22.1/npm12.0.2; +901/+294/+301 B; prior reserves kept.
// 2026-10-29 (the handshake and the gate respect the page): paired Node24.22.1/npm12.0.2; +408/+142/+235 B; prior reserves kept.
// 2026-10-29 (2.2.1, the sanitizer writes the nodes it cleaned): paired Node24.22.1/npm12.0.2; +193/+49/-26 B; prior reserves kept, the brotli figure that fell left where it was.
// 2026-10-30 (the sanitizer checks every URL it admits): paired Node24.22.1/npm12.0.2; +73/+25/+13 B; prior reserves kept.
// 2026-10-30 (a ping keeps its safe targets around any whitespace): paired Node24.22.1/npm12.0.2; +1/+1/+99 B; prior reserves kept.
// 2026-10-31 (an opt-in deadline for the merge): paired Node24.22.1/npm12.0.2; +385/+143/+89 B; prior reserves kept.
// 2026-10-31 (a page can say when it has hydrated): paired Node24.22.1/npm12.0.2; +226/+89/+16 B; prior reserves kept.
// a project on Payload 2 hears that 3.0 ends its support: paired Node24.22.1/npm12.0.2; +226/+97/+61 B; prior reserves kept.
// 2026-10-31: moved rows, kept blocks, select labels, the details reveal, variants, picture sources and internalLinkPattern: paired Node24.22.1/npm12.0.2; +2132/+722/+539 B; prior reserves kept.
// 2026-10-31: gated Astro components, route after save, LP0204, LP0711, field factories, the public session factory: paired Node24.22.1/npm12.0.2; +673/+227/+260 B; prior reserves kept.
// 2.3.1: an image string with a space, a picture's sources, a Payload 4 upload's srcset, the deadline's report: paired Node24.22.1/npm12.0.2; +144/+88/+169 B; prior reserves kept.
// The ledger of bundle-budgets.ts continues here: that file is at its line limit.
// 2.3.1: an image string with a space, a picture's sources, a Payload 4 upload's srcset, the deadline's report: the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2; a component that fell is left where it was): `core.cjs` +141 / +87 / +66, `core.js` +141 / +84 / +41, `index.cjs` +288 / +181 / +97, `index.js` +288 / +183 / +80.
// 2.3.1: an image string with a space, a picture's sources, a Payload 4 upload's srcset, the deadline's report: paired Node24.22.1/npm12.0.2; +144/+111/+124 B; prior reserves kept.
// 2026-11-02 (2.3.1: an image string with a space, a picture's sources, a Payload 4 upload's srcset, the deadline's report): the tree-shaking ceilings in tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired, same epoch): initLivePreview from root +92, generateInlineScript from root +89, initLivePreview from core +91, createLivePreviewMiddleware from nextjs +89, LEAN_RUNTIME from lean +96, useLivePreviewDocument from vue +8.
// 2026-11-25 (3.0, Payload 2 leaves and its admin is refused with LP0504, ADR 0007 row 25): paired Node24.22.3/npm12.0.2; -9897/-3418/-2708 B; prior reserves kept.
// 2026-11-26 (3.0, the 2.x aliases leave, ADR 0007 rows 1, 13, 16, 19, 20, 24 and 32): paired Node24.22.3/npm12.0.2; -90/-49/-36 B; prior reserves kept.
// 2026-11-27 (3.0, a render without a document is refused, ADR 0007 row 18): paired Node24.22.3/npm12.0.2; -31/-16/-5 B; prior reserves kept.
// 2026-11-27 (3.0, the detector trusts no referrer unasked and Astro delivers through the loader, ADR 0007 rows 22 and 33): paired Node24.22.3/npm12.0.2; +1/+1/+83 B; prior reserves kept.
// 2026-11-27 (3.0, a partly bound group is covered path by path, ADR 0007 row 17): paired Node24.22.3/npm12.0.2; -496/-214/-242 B; prior reserves kept.
// 2026-11-27 (3.0, a route refresh returns a promise, ADR 0007 row 23): paired Node24.22.3/npm12.0.2; +32/+8/-2 B; prior reserves kept.
// 2026-11-27 (3.0, one runtime: the lean profile leaves, ADR 0007 row 37): paired Node24.22.3/npm12.0.2; -20/-4/-1 B; prior reserves kept.
// 2026-11-27 (3.0, the switches say what they turn on, ADR 0007 row 38): paired Node24.22.3/npm12.0.2; -4/0/+13 B; prior reserves kept.
// 2026-11-27 (3.0, a rebound binding is written again): paired Node24.22.3/npm12.0.2; +40/+11/+92 B; prior reserves kept.
// 2026-11-27 (3.0, the defaults are written once): paired Node24.22.3/npm12.0.2; -227/-90/-161 B; prior reserves kept.
// 2026-11-27 (3.0, a merge has a deadline, ADR 0007 row 27): paired Node24.22.3/npm12.0.2; +32/+15/+32 B; prior reserves kept.
// 2026-11-27 (3.0, a row id is not a field in the reports): paired Node24.22.3/npm12.0.2; +74/+20/+1 B; prior reserves kept.
// 2026-11-27 (3.0, ADR 0007 row 40: the route belongs to the router): paired Node24.22.3/npm12.0.2; +555/+205/+156 B; prior reserves kept.
// 2026-11-27 (3.0, ADR 0007 row 47: the route of a hydrated page goes through the router alone): paired Node24.22.3/npm12.0.2; +47/+30/+41 B; prior reserves kept.
// 2026-11-28 (3.0, the three runtime files at the 600-line cap are cut: the route's run, the scan of the page, the report of a refused message and the end of a flush are modules of their own): paired Node24.22.3/npm12.0.2; -278/+156/+45 B; prior reserves kept. The bytes fell and the compressed size rose: a method's name and `this` repeat across the file and compress to almost nothing, a function's short name and its extra parameter do not.
// 2026-11-28 (3.0, a route held until the save no longer holds the patches of the same edit): paired Node24.22.3/npm12.0.2; +29/+9/+27 B; prior reserves kept.
// 2026-11-30 (3.0, the first save after a load renders the route once): paired Node24.22.3/npm12.0.2; +168/+75/+67 B; prior reserves kept.
// 2026-11-30 (3.0, the document event the panel posts when it becomes ready is not a save): paired Node24.22.3/npm12.0.2; +289/+92/+80 B; prior reserves kept.
// 2026-12-01 (3.0.0-rc.4 review: morph detach fix, route hardening, sanitizer policy cache, rel preservation & iterative depth ceiling, incremental skipUnchanged field index & single-pass cache walk): paired Node24.22.3/npm12.0.2; +3622/+1303/+993 B (prelude shrank -154 raw from morph.ts); prior reserves kept.
export const INLINE_FRAGMENT_BUDGET = { raw: 161_841, gzip: 51_548, brotli: 45_036 } as const;

/**
 * The inline script with the route prelude and no fragment endpoint: the
 * delivery shape for a page that wants a route refresh and nothing more.
 *
 * The distance to `INLINE_FRAGMENT_BUDGET` is the point of the split: the route
 * prelude costs 2 058 gzip on top of the runtime, the fragment prelude 3 773.
 * The 1 723 in between are the endpoint request, the fragment protocol and its
 * abort scaffolding — none of which a route refresh calls.
 */
// Raised 2026-09-07 (LP-1): raw 105 202 → 105 380 (measured 105 214), gzip
// 33 014 → 33 070 (measured 33 016), brotli 29 114 → 29 180 (measured 29 049).
// Both prelude profiles move by the same 431 B as the runtime they wrap; the
// distance between the two, which is the point of this pair, is unchanged.
// Raised 2026-09-07 (LP-2): raw 105 380 → 106 000 (measured 105 886), gzip
// 33 070 → 33 300 (measured 33 258), brotli 29 180 → 29 390 (measured 29 271).
// Both prelude profiles move by the same 672 B as the runtime they wrap.
// Raised 2026-09-07 (Z3): raw 106 000 → 107 280 (measured 107 168), gzip 33 300
// → 33 730 (measured 33 675), brotli 29 390 → 29 780 (measured 29 658). Both
// prelude profiles move by the same 1 303 B as the runtime they wrap.
// Raised 2026-09-07 (Z4): raw 107 280 → 109 990 (measured 109 880), gzip 33 730 →
// 34 540 (measured 34 490), brotli 29 780 → 30 470 (measured 30 342). Both
// prelude profiles move by the same 2 712 B as the runtime they wrap. The route
// prelude is the one this decision deliberately does not count as a reason to
// ask: a refresh re-renders the page from the server and never reads the merged
// values, so a page whose only answer to an edit is a route refresh now makes no
// REST request at all.
// Raised 2026-09-07 (Z5): raw 109 990 → 110 170 (measured 110 052), gzip 34 540 →
// 34 590 (measured 34 541). Brotli holds. This is the profile where the leading
// write matters least and is still worth its bytes: a route refresh is a
// server round trip either way, and the patch that lands before it is what the
// editor sees in the meantime.
// Raised 2026-09-07 (Z6): raw 110 170 → 110 860 (measured 110 744), gzip 34 590 →
// 34 800 (measured 34 756), brotli 30 470 → 30 710 (measured 30 584). This is the
// profile the change is for. Of the 574 B, 237 are the strategy's own: a refusal
// hands the request back instead of dropping it, and a page that has registered
// a router refresh gets a re-render the framework performs rather than HTML this
// package morphs over a reconciler's nodes — which also removes the second HTML
// request from every refresh such a page makes.
// Raised 2026-09-07 (Z7): raw 110_860 → 111_100 (measured 110_988), gzip
// 34_800 → 34_890 (measured 34_841). Brotli holds. The route profile is the one
// that acts on an unbound change; now the console names the field inside the
// group it refreshed the page for.
// Raised 2026-09-07 (Z22): raw 111_100 → 111_550 (measured 111_436), gzip
// 34_890 → 35_040 (measured 34_995), brotli 30_710 → 30_890 (measured 30_767).
// Both prelude profiles move by the runtime's 448 B and nothing of their own.
// Raised 2026-09-10 (Z9): the runtime's own +3 913 B raw; the prelude did not move.
// Lowered 2026-09-10 (Z25): raw 116_308 → 115_021 (measured 114_911), gzip
// 36_730 → 36_205 (36_155), brotli 32_306 → 31_885 (31_755) — the runtime's
// own −1 287 B, the diagnostic table; the prelude did not move.
// Raised 2026-09-10 (Z26): raw 115_021 → 115_942 (measured 115_821), gzip
// 36_205 → 36_492 (36_437), brotli 31_885 → 32_081 (31_934) — the runtime's
// own +910 B, in the profile whose refresh strips the stamps they restore.
// Lowered 2026-09-11 (Z28): raw 115_942 → 115_125 (measured 115_004), gzip 36_492 → 36_355
// (36_300), brotli 32_081 → 31_972 (31_825) — the runtime's own −817 B (see
// INLINE_BUDGET); the prelude did not move.
// Raised 2026-09-11 (Z30): raw 115_125 → 115_889 (measured 115_768), gzip 36_355 → 36_539
// (36_484), brotli 31_972 → 32_143 (31_996) — the runtime's own +764 B (see
// INLINE_BUDGET); the prelude did not move. This is the profile in which the
// LP0413 verdict has somewhere to go: the route redraws the region.
// Raised 2026-09-11 (Z29): raw 115_889 → 116_191 (measured 116_061), gzip 36_539 → 36_631
// (36_575), brotli 32_143 → 32_212 (32_065) — the runtime's own +293 B (see
// INLINE_BUDGET); the prelude did not move.
// Raised 2026-09-11 (Z27): raw 116_191 → 118_116 (measured 117_986), gzip 36_631 → 37_344
// (37_288), brotli 32_212 → 32_848 (32_701) — the runtime's own +1 925 B (see
// INLINE_BUDGET); the prelude did not move.
// Raised 2026-09-11 (Z31): raw 118_116 → 119_201 (measured 119_071), gzip 37_344 → 37_673
// (37_617), brotli 32_848 → 33_153 (32_991) — the runtime's own +1 085 B (see
// INLINE_BUDGET); the prelude did not move.
// Raised 2026-09-12 (Testlauf B, F1): raw 119_636 → 119_923 (measured 119_800),
// gzip 37_840 → 37_925 (37_873), brotli 33_288 → 33_352 (33_187) — the runtime's
// own +287 B (see INLINE_BUDGET). This is the profile that acts on the finding:
// the refresh was always taken, only the ledger behind it was empty.
// Raised 2026-09-12 (B-01): raw 119_923 → 120_099 (measured 120_084), gzip
// 37_925 → 37_970 (37_954) — the runtime's own +176 B (see INLINE_BUDGET); the
// prelude did not move.
// Raised 2026-09-14 (2.0.1, guesses in a fragment boundary): raw 120_099 → 120_143
// (measured 120_123) — the runtime's own +44 B; the prelude did not move.
// Raised 2026-09-14 (2.0.1, three diagnostics that said what did not happen): raw 120 143 → 120 173 (+30 B, measured 120 123 → 120 153); gzip 37 970 → 37 983 (+13 B, measured 37 960 → 37 973); brotli 33 352 → 33 445 (measured 33 325, 27 B left, inside brotli's run-to-run swing; ~120 B as the other brotli rows).
// Raised 2026-09-15 (2.0.1: merge-race fix, doctor --header, migrate notice): raw 120 173 → 120 222 (+49 B, measured 120 153 → 120 202); gzip 37 983 → 37 995 (+12 B, measured 37 973 → 37 985).
// Raised 2026-09-17 (2.0.2: the shared sanitizer document, annotate's loop-item refusal, the doctor's token rule and help texts): raw 120 222 → 120 239 (+17 B, measured 120 202 → 120 219); gzip 37 995 → 37 998 (+3 B, measured 37 985 → 37 988).
// 2026-09-17 (2.0.3: the Trusted Types policy on the realm, islands hearing every change, the owed route refresh, the doctor's --token-param): raw 120 239 → 120 680 (+441 B, measured 120 219 → 120 660); gzip 37 998 → 38 112 (+114 B, measured 37 988 → 38 102).
// 2026-09-18 (2.0.3, the release build): brotli is not byte-stable — CI compressed index.js 2 B over a budget that kept 46 B over the local figure; every brotli row now keeps ~120 B (or under the 2 % notice on a small file) and every gzip row at least 12 B over this host's 2.0.3 measurement: brotli 33 445 → 33 534 (measured 33 414).
// 2026-09-18 (2.0.4, diagnostics that say what the page does): raw 120_680 → 121_592 (+912 B), gzip 38_112 → 38_421 (+309 B), brotli 33_534 → 33_786 (+252 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
// 2026-09-19 (focus survives a keyed move in a structural list): raw 121_592 → 121_616 (+24 B), gzip 38_421 → 38_444 (+23 B), brotli 33_786 → 33_814 (+28 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
// 2026-09-19 (the sanitizer empties `is`): raw 121_616 → 121_657 (+41 B), gzip 38_444 → 38_453 (+9 B), brotli 33_814 → 33_819 (+5 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
// 2026-09-19 (2.1: the sanitizer document named per call): raw 121_657 → 121_720 (+63 B), gzip 38_453 → 38_481 (+28 B), brotli 33_819 → 33_851 (+32 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
// 2026-09-19 (2.1: one scope per runtime session): raw 121_720 → 122_234 (+514 B), gzip 38_481 → 38_675 (+194 B), brotli 33_851 → 34_027 (+176 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
// 2026-09-22 (2.1: the morph takes its ownership rule): raw 122_234 → 122_149 (−85 B), gzip 38_675 → 38_684 (+9 B), brotli 34_027 → 34_043 (+16 B); cushions kept. The reason and common measurement are in bundle-budgets.ts.
// 2026-09-23 (H08): raw 122_149 → 122_403 (+254 B), gzip 38_684 → 38_738 (+54 B), brotli 34_043 → 34_079 (+36 B); the ordered managed-head projection replaces the duplicate-collapsing map and removes stale attributes while keeping owned and foreign tags. Measured against the same H03/H06/morph snapshot, cushions kept. H14 does not enter the route prelude.
// 2026-09-24 (2.1, router-commit replay): +904 raw / +209 gzip / +192 brotli in a paired build; the prior cushion stays unchanged. The common measurement and reason are in bundle-budgets.ts.
// 2026-09-24 (2.1 source freeze): 132_025 raw / 41_427 gzip / 36_152 brotli; the prior 20 B raw, 10 B gzip and 120 B brotli cushions stay unchanged.
// 2026-09-24 (streamed React hydration): 132_521 raw / 41_563 gzip / 36_365
// brotli (+496 / +136 / +213); only the common root-wide dehydrated-boundary
// scan moves, and the prior 20 B / 10 B / 120 B cushions stay unchanged.
// 2026-09-24 (H01 route fidelity): 132_521 / 41_563 / 36_365 →
// 132_572 / 41_585 / 36_346; the prior cushions stay unchanged.
// 2026-09-25 (H11): +282 raw / +75 gzip / +24 brotli; response guards,
// same HEAD epoch and prior cushions (bundle-budgets.ts).
// 2026-09-27 (PHD-05): shared guarded island handoff and deduplication,
// measured +167/+93/+97 B; retain 20/10/120 B cushions. Prelude unchanged.
// 2026-09-28 (H05 fragment islands, ADR 0021): measured +3291/+793/+605 B; same 20/10/120 B cushions.
// 2026-09-28 (PHD-07, strategy work a newer revision supersedes or outlives): measured +569/+148/+154 B; same 20/10/120 B cushions.
// 2026-09-28 (PHD-03, styles through the CSSOM under a strict style-src): measured -8/+6/-15 B; same 20/10/120 B cushions.
// 2026-09-29 (PHD-02, owner-scoped route planning): measured +97/+62/+52 B; same 20/10/120 B cushions.
// 2026-09-29 (H02, sub-field coverage declared, ADR 0022): measured +2924/+880/+793 B; same 20/10/120 B cushions.
// 2026-09-29 (H13, revision display state, ADR 0023): measured +3164/+1042/+845 B; same 20/10/120 B cushions.
// 2026-09-29 (H10, lexical render can require a document, ADR 0025): measured +71/+41/+43 B; same 20/10/120 B cushions.
// 2026-09-29 (PHD-11, the bus's replay drops two unreachable guards): measured -149/-22/-4 B; same 20/10/120 B cushions.
// 2026-09-29 (H15, a host route refresh settles after the host commits, ADR 0028): measured +180/+73/+69 B; same 20/10/120 B cushions.
// 2026-10-01 (PHD-13, the first write waits for SvelteKit's root to mount, ADR 0015): measured +426/+194/+156 B; same 20/10/120 B cushions.
// 2026-10-02 (H06, a fragment render lands in the boundary that replaced its own): measured +360/+122/+92 B; same 20/10/120 B cushions.
// 2026-10-02 (PHD-19, the sanitizer settles on a fixed point and reads a scheme through whitespace, ADR 0016): measured +616/+253/+230 B; same 20/10/120 B cushions.
// 2026-10-04 (combined 2.1: bounded v2 population, locale cache and depth/React integration): paired Node24.19/npm12.0.2, epoch1790957103; measured +7525/+2679/+2114 B; cushions 20/10/120 B.
// 2026-10-04 (2.1.0: bounded v2/locale/depth/React integration and owner/scheduler fixes):
// Paired Node24.19/npm12.0.2, epoch1791096072; +7999/+2813/+2245 B raw/gzip/Brotli; reserves 20/10/120 B.
// 2026-10-04 (2.1.0): merger reentrancy and accepted-locale/consumer recovery.
// Node24.19/npm12.0.2, epoch1791096072; previous sample +314/+52/+25 B raw/gzip/Brotli; reserves 20/10/120 B.
// 2026-10-08: measured 2.1.0 after fixes for empty v2 fields and fragment response ownership.
// Node24.19/npm12.0.2, epoch1791096072: +22/+10/+29 B raw/gzip/Brotli;
// retain the prior 20/10/120 B reserves.
// 2026-10-10 (PR 125, `data-payload-morph` opts a custom element into the morph, ADR 0008 §10): paired Node24.19/npm12.0.2, epoch1791096072;
// +111/+26/+62 B raw/gzip/Brotli; retain the prior reserves.
// 2026-10-16 (the json-only population body refuses an interruption, as its stream branch does): paired Node24.19/npm12.0.2, epoch1791096072,
// the build of this source against the build before the one statement; +12/+10/+26 B raw/gzip/Brotli; retain the prior reserves (Brotli rises only where it rose).
// 2026-10-23 (the scheduler's frame fallback, recorded with INLINE_BUDGET): paired, +297/+68/+136 B raw/gzip/Brotli; prior reserves kept.
// 2026-10-25 (a saved-only route render runs again on Payload's save): paired Node24.22.1/npm12.0.2, epoch1792958286, this source against the same HEAD without the change; +368/+163/+130 B raw/gzip/Brotli; prior reserves kept.
// 2026-10-26 (LP0808 names the missing boundary): paired Node24.22.1/npm12.0.2; +209/+88/+43 B; prior reserves kept.
// 2026-10-26 (the merge decision reads rich text by its shape): paired Node24.22.1/npm12.0.2; +612/+242/+166 B; prior reserves kept.
// 2026-10-26 (the 2.2 review fixes): paired Node24.22.1/npm12.0.2; +60/+22/+25 B; prior reserves kept.
// 2026-10-28 (format and locale reach the binding): paired Node24.22.1/npm12.0.2, epoch1793120979; +34/+20/+34 B; prior reserves kept.
// 2026-10-28 (the renderers write what the element expects): paired Node24.22.1/npm12.0.2, epoch1793120979; +1192/+406/+362 B; prior reserves kept.
// 2026-10-28 (fidelity escalates again on a new value): paired Node24.22.1/npm12.0.2, epoch1793120979; +704/+222/+185 B; prior reserves kept.
// 2026-10-29 (the route renders only for real changes): paired Node24.22.1/npm12.0.2; +901/+288/+334 B; prior reserves kept.
// 2026-10-29 (the handshake and the gate respect the page): paired Node24.22.1/npm12.0.2; +408/+148/+76 B; prior reserves kept.
// 2026-10-29 (2.2.1, the sanitizer writes the nodes it cleaned): paired Node24.22.1/npm12.0.2; +193/+49/+107 B; prior reserves kept.
// 2026-10-30 (the sanitizer checks every URL it admits): paired Node24.22.1/npm12.0.2; +73/+26/+37 B; prior reserves kept.
// 2026-10-30 (a ping keeps its safe targets around any whitespace): paired Node24.22.1/npm12.0.2; +1/+1/+63 B; prior reserves kept.
// 2026-10-31 (an opt-in deadline for the merge): paired Node24.22.1/npm12.0.2; +385/+146/+187 B; prior reserves kept.
// 2026-10-31 (a page can say when it has hydrated): paired Node24.22.1/npm12.0.2; +226/+90/+19 B; prior reserves kept.
// a project on Payload 2 hears that 3.0 ends its support: paired Node24.22.1/npm12.0.2; +226/+110/-13 B; the Brotli ceiling stays, it fell; prior reserves kept.
// 2026-10-31: moved rows, kept blocks, select labels, the details reveal, variants, picture sources and internalLinkPattern: paired Node24.22.1/npm12.0.2; +2132/+726/+627 B; prior reserves kept.
// 2026-10-31: gated Astro components, route after save, LP0204, LP0711, field factories, the public session factory: paired Node24.22.1/npm12.0.2; +673/+224/+148 B; prior reserves kept.
// 2.3.1: an image string with a space, a picture's sources, a Payload 4 upload's srcset, the deadline's report: paired Node24.22.1/npm12.0.2; +144/+87/+10 B; prior reserves kept.
// 2026-11-25 (3.0, Payload 2 leaves and its admin is refused with LP0504, ADR 0007 row 25): paired Node24.22.3/npm12.0.2; -9897/-3463/-2714 B; prior reserves kept.
// 2026-11-26 (3.0, the 2.x aliases leave, ADR 0007 rows 1, 13, 16, 19, 20, 24 and 32): paired Node24.22.3/npm12.0.2; -90/-43/-49 B; prior reserves kept.
// 2026-11-27 (3.0, a render without a document is refused, ADR 0007 row 18): paired Node24.22.3/npm12.0.2; -31/-17/-17 B; prior reserves kept.
// 2026-11-27 (3.0, the detector trusts no referrer unasked and Astro delivers through the loader, ADR 0007 rows 22 and 33): paired Node24.22.3/npm12.0.2; +1/+1/-21 B; prior reserves kept.
// 2026-11-27 (3.0, a partly bound group is covered path by path, ADR 0007 row 17): paired Node24.22.3/npm12.0.2; -496/-215/-144 B; prior reserves kept.
// 2026-11-27 (3.0, a route refresh returns a promise, ADR 0007 row 23): paired Node24.22.3/npm12.0.2; +32/+13/+8 B; prior reserves kept.
// The notes of the three budget files at their line limit (bundle-budgets.ts, entry-budgets.ts,
// tree-shaking-budgets.ts) since 2026-11-25. Until 2026-11-27 they stood in bundle-lean-budgets.ts,
// which left with the lean profile (ADR 0007, row 37); its own log left with its budget.
// 2026-11-25 (3.0, Payload 2 leaves and its admin is refused with LP0504, ADR 0007 row 25): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` -9897/-3150/-2788.
// 2026-11-25 (3.0, Payload 2 leaves and its admin is refused with LP0504, ADR 0007 row 25): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` -10325/-3221/-2797; `core.js` -10318/-3233/-2798; `index.cjs` -20171/-6299/-3969; `index.js` -20170/-6281/-4284.
// 2026-11-25 (3.0, Payload 2 leaves and its admin is refused with LP0504, ADR 0007 row 25): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `lexicalToHtml` from `payload-live-preview` -1; `initLivePreview` from `payload-live-preview` -3935; `generateInlineScript` from `payload-live-preview` -3176; `initLivePreview` from `payload-live-preview/core` -3964; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` -3184; `LEAN_RUNTIME` from `payload-live-preview/lean` -3083; `useLivePreviewDocument` from `payload-live-preview/react` -3092; `useLivePreviewDocument` from `payload-live-preview/vue` -3092; `livePreview` from `payload-live-preview/plugin` -46.
// 2026-11-26 (3.0, the 2.x aliases leave, ADR 0007 rows 1, 13, 16, 19, 20, 24 and 32): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` -90/-41/-66.
// 2026-11-26 (3.0, the 2.x aliases leave, ADR 0007 rows 1, 13, 16, 19, 20, 24 and 32): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` -524/-141/-96; `core.js` -521/-154/-123; `index.cjs` -1024/-289/-374; `index.js` -1012/-319/-200; `server.cjs` -478/-204/-160; `server.js` -478/-202/-189.
// 2026-11-26 (3.0, the 2.x aliases leave, ADR 0007 rows 1, 13, 16, 19, 20, 24 and 32): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `escapeHtml` from `payload-live-preview` +1; `lexicalToHtml` from `payload-live-preview` -39; `initLivePreview` from `payload-live-preview` -67; `generateInlineScript` from `payload-live-preview` -37; `initLivePreview` from `payload-live-preview/core` -53; `lexicalToHtml` from `payload-live-preview/lexical` -22; `morphElement` from `payload-live-preview/structural` -2; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` -133; `LEAN_RUNTIME` from `payload-live-preview/lean` -45.
// 2026-11-27 (3.0, no response on intent alone: the 1.x profile and strict: false leave, ADR 0007 rows 21 and 36): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` +9/+20/-41; `core.js` +9/+29/+23; `index.cjs` +71/+44/-48; `index.js` +71/+35/+35.
// 2026-11-27 (3.0, no response on intent alone: the 1.x profile and strict: false leave, ADR 0007 rows 21 and 36): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `initLivePreview` from `payload-live-preview` +55; `generateInlineScript` from `payload-live-preview` +29; `initLivePreview` from `payload-live-preview/core` +34; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` -383.
// 2026-11-27 (3.0, a hook names its document, ADR 0007 rows 26 and 31): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` +13/+8/+83; `core.js` +13/+12/-6; `index.cjs` 0/+1/+42; `index.js` 0/0/-8.
// 2026-11-27 (3.0, a hook names its document, ADR 0007 rows 26 and 31): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `useLivePreviewDocument` from `payload-live-preview/react` +164; `useLivePreviewDocument` from `payload-live-preview/vue` +159.
// 2026-11-27 (3.0, a render without a document is refused, ADR 0007 row 18): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` -31/-16/+2.
// 2026-11-27 (3.0, a render without a document is refused, ADR 0007 row 18): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` -31/-18/-41; `core.js` -31/-19/+16; `index.cjs` -62/-40/-140; `index.js` -62/-36/-21.
// 2026-11-27 (3.0, a render without a document is refused, ADR 0007 row 18): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `lexicalToHtml` from `payload-live-preview` -20; `initLivePreview` from `payload-live-preview` -17; `generateInlineScript` from `payload-live-preview` -18; `initLivePreview` from `payload-live-preview/core` -16; `lexicalToHtml` from `payload-live-preview/lexical` -19; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` -19; `LEAN_RUNTIME` from `payload-live-preview/lean` -19.
// 2026-11-27 (3.0, the detector trusts no referrer unasked and Astro delivers through the loader, ADR 0007 rows 22 and 33): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` +1/+1/-8.
// 2026-11-27 (3.0, the detector trusts no referrer unasked and Astro delivers through the loader, ADR 0007 rows 22 and 33): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` -267/-103/-84; `core.js` -267/-105/-58; `index.cjs` -407/-137/-146; `index.js` -407/-135/-129.
// 2026-11-27 (3.0, the detector trusts no referrer unasked and Astro delivers through the loader, ADR 0007 rows 22 and 33): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `initLivePreview` from `payload-live-preview` 0; `generateInlineScript` from `payload-live-preview` +1; `initLivePreview` from `payload-live-preview/core` 0; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +1; `LEAN_RUNTIME` from `payload-live-preview/lean` -3; `useLivePreviewDocument` from `payload-live-preview/react` +2; `useLivePreviewDocument` from `payload-live-preview/vue` +2.
// 2026-11-27 (3.0, a partly bound group is covered path by path, ADR 0007 row 17): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` -496/-223/-169.
// 2026-11-27 (3.0, a partly bound group is covered path by path, ADR 0007 row 17): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` -593/-215/-165; `core.js` -593/-203/-181; `index.cjs` -1091/-430/-169; `index.js` -1091/-428/+124.
// 2026-11-27 (3.0, a partly bound group is covered path by path, ADR 0007 row 17): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `escapeHtml` from `payload-live-preview` -1; `initLivePreview` from `payload-live-preview` -205; `generateInlineScript` from `payload-live-preview` -223; `initLivePreview` from `payload-live-preview/core` -203; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` -220; `LEAN_RUNTIME` from `payload-live-preview/lean` -21.
// 2026-11-27 (3.0, a route refresh returns a promise, ADR 0007 row 23): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `index.cjs` +64/+15/-23; `index.js` +64/+10/-83.
// 2026-11-27 (3.0, a route refresh returns a promise, ADR 0007 row 23): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `generateInlineScript` from `payload-live-preview` +10; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +5.
// 2026-11-27 (3.0, one runtime: the lean profile leaves, ADR 0007 row 37): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` -20/-2/+22.
// 2026-11-27 (3.0, one runtime: the lean profile leaves, ADR 0007 row 37): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` -1944/-641/-463; `core.js` -1940/-658/-565; `index.cjs` -2387/-770/-806; `index.js` -2387/-786/-672.
// 2026-11-27 (3.0, one runtime: the lean profile leaves, ADR 0007 row 37): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `lexicalToHtml` from `payload-live-preview` -2; `initLivePreview` from `payload-live-preview` -632; `generateInlineScript` from `payload-live-preview` -181; `initLivePreview` from `payload-live-preview/core` -617; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` -205.
// 2026-11-27 (3.0, one runtime: the lean profile leaves, ADR 0007 row 37): paired Node24.22.3/npm12.0.2; -20/-5/+90 B; prior reserves kept.
// 2026-11-27 (3.0, the switches say what they turn on, ADR 0007 row 38): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` -4/+2/-2.
// 2026-11-27 (3.0, the switches say what they turn on, ADR 0007 row 38): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` +333/+83/+52; `core.js` +333/+86/+147; `index.cjs` +419/+104/+132; `index.js` +419/+130/+72.
// 2026-11-27 (3.0, the switches say what they turn on, ADR 0007 row 38): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `initLivePreview` from `payload-live-preview` +106; `generateInlineScript` from `payload-live-preview` +172; `initLivePreview` from `payload-live-preview/core` +102; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +168.
// 2026-11-27 (3.0, the switches say what they turn on, ADR 0007 row 38): paired Node24.22.3/npm12.0.2; -4/+2/-101 B; prior reserves kept.
// 2026-11-27 (3.0, a rebound binding is written again): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` +40/+10/+19.
// 2026-11-27 (3.0, a rebound binding is written again): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` +40/+17/-37; `core.js` +40/+16/-23; `index.cjs` +80/+27/-49; `index.js` +80/+26/-21.
// 2026-11-27 (3.0, a rebound binding is written again): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `initLivePreview` from `payload-live-preview` +5; `generateInlineScript` from `payload-live-preview` +12; `initLivePreview` from `payload-live-preview/core` +5; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +13.
// 2026-11-27 (3.0, a rebound binding is written again): paired Node24.22.3/npm12.0.2; +40/+11/+23 B; prior reserves kept.
// 2026-11-27 (3.0, the defaults are written once): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` -227/-74/-4.
// 2026-11-27 (3.0, the defaults are written once): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` -394/-71/-48; `core.js` -396/-72/-39; `index.cjs` -629/-135/-71; `index.js` -629/-165/-420; `server.cjs` +30/+4/+5; `server.js` +30/+6/+4.
// 2026-11-27 (3.0, the defaults are written once): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `initLivePreview` from `payload-live-preview` -79; `generateInlineScript` from `payload-live-preview` -75; `initLivePreview` from `payload-live-preview/core` -84; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` -76; `useLivePreviewDocument` from `payload-live-preview/react` -4; `useLivePreviewDocument` from `payload-live-preview/vue` -2.
// 2026-11-27 (3.0, the defaults are written once): paired Node24.22.3/npm12.0.2; -227/-82/-51 B; prior reserves kept.
// 2026-11-27 (3.0, a merge has a deadline, ADR 0007 row 27): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` +32/+13/-56.
// 2026-11-27 (3.0, a merge has a deadline, ADR 0007 row 27): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` -371/-128/-96; `core.js` -371/-123/-69; `index.cjs` -165/-89/-93; `index.js` -165/-73/-41.
// 2026-11-27 (3.0, a merge has a deadline, ADR 0007 row 27): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `lexicalToHtml` from `payload-live-preview` +11; `initLivePreview` from `payload-live-preview` +21; `generateInlineScript` from `payload-live-preview` -213; `initLivePreview` from `payload-live-preview/core` +24; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` -94; `useLivePreviewDocument` from `payload-live-preview/react` -15; `useLivePreviewDocument` from `payload-live-preview/vue` -11.
// 2026-11-27 (3.0, a merge has a deadline, ADR 0007 row 27): paired Node24.22.3/npm12.0.2; +32/+14/-5 B; prior reserves kept.
// 2026-11-27 (3.0, a hook hands its referrer switch on in one line): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` -36/-1/+40; `core.js` -36/0/-42; `index.cjs` 0/0/-75; `index.js` 0/0/-24.
// 2026-11-27 (3.0, a hook hands its referrer switch on in one line): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `useLivePreviewDocument` from `payload-live-preview/react` +2; `useLivePreviewDocument` from `payload-live-preview/vue` +1.
// 2026-11-27 (3.0, a row id is not a field in the reports): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` +74/+19/+96.
// 2026-11-27 (3.0, a row id is not a field in the reports): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` +76/+30/+32; `core.js` +76/+30/0; `index.cjs` +150/+40/+103; `index.js` +150/+42/-95.
// 2026-11-27 (3.0, a row id is not a field in the reports): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `initLivePreview` from `payload-live-preview` +36; `generateInlineScript` from `payload-live-preview` +22; `initLivePreview` from `payload-live-preview/core` +36; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +24.
// 2026-11-27 (3.0, a row id is not a field in the reports): paired Node24.22.3/npm12.0.2; +74/+20/+44 B; prior reserves kept.
// 2026-11-27 (3.0, ADR 0007 row 39: a hook session locks onto one origin): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` +53/+10/-14; `core.js` +53/+10/+46; `index.cjs` 0/0/+40; `index.js` 0/-1/+158.
// 2026-11-27 (3.0, ADR 0007 row 39: a hook session locks onto one origin): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `useLivePreviewDocument` from `payload-live-preview/react` +11; `useLivePreviewDocument` from `payload-live-preview/vue` +7.
// 2026-11-27 (3.0, ADR 0007 row 40: the route belongs to the router): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` +555/+220/+101.
// 2026-11-27 (3.0, ADR 0007 row 40: the route belongs to the router): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` +480/+173/+138; `core.js` +476/+179/+160; `index.cjs` +1033/+387/-137; `index.js` +1029/+390/-1592.
// 2026-11-27 (3.0, ADR 0007 row 40: the route belongs to the router): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `lexicalToHtml` from `payload-live-preview` -1; `initLivePreview` from `payload-live-preview` +230; `generateInlineScript` from `payload-live-preview` +219; `initLivePreview` from `payload-live-preview/core` +212; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +236.
// 2026-11-27 (3.0, ADR 0007 row 40: the route belongs to the router): paired Node24.22.3/npm12.0.2; +555/+206/+146 B; prior reserves kept.
// 2026-11-27 (3.0, ADR 0007 rows 41 and 42: the payload entry merges into plugin): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `index.cjs` 0/0/+44; `index.js` 0/0/-14.
// 2026-11-27 (3.0, ADR 0007 rows 41 and 42: the payload entry merges into plugin): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `livePreview` from `payload-live-preview/plugin` -14.
// 2026-11-27 (3.0, ADR 0007 row 47: the route of a hydrated page goes through the router alone): the row of bundle-budgets.ts moves with the same change and is recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2): the default inline script +47 / +32 / +41, prior reserves kept.
// 2026-11-27 (3.0, ADR 0007 row 47: the route of a hydrated page goes through the router alone): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): the four adapters +47 raw each for the rule; `adapters/nextjs/client.js`, `adapters/nuxt/client.js`, `adapters/sveltekit/client.js`, `adapters/react/index.js` and `fragment.js` -219 raw each, since the code that keeps a route to a lent refresh left the module they load for its slot (`core/strategies/lent-route.ts`); `client.js` +36, `index.js` +83, `doctor-cli.js` +660 for the doctor's rule, all JavaScript +743.
// 2026-11-27 (3.0, ADR 0007 row 47: the route of a hydrated page goes through the router alone): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `initLivePreview` from the root and from `/client` +19 each, `generateInlineScript` +25, `createLivePreviewMiddleware` from `/nextjs` +29.
// 2026-11-27 (3.0, ADR 0007 row 47: the route of a hydrated page goes through the router alone): paired Node24.22.3/npm12.0.2; +47/+30/+55 B; prior reserves kept.
// 2026-11-28 (3.0, the three runtime files at the 600-line cap are cut: the route's run, the scan of the page, the report of a refused message and the end of a flush are modules of their own): the row of bundle-budgets.ts moves with the same change and is recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2): the default inline script -278 / +188 / +51, prior reserves kept.
// 2026-11-28 (3.0, the three runtime files at the 600-line cap are cut: the route's run, the scan of the page, the report of a refused message and the end of a flush are modules of their own): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `adapters/astro/index.js` -278 / +169 / +123, `adapters/astro/middleware-entry.js` -278 / +179 / +37, `adapters/nextjs/index.js` -278 / +179 / +59, `adapters/nuxt/index.js` -278 / +175 / +30, `adapters/sveltekit/index.js` -278 / +171 / +106, `client.js` -284 / +82 / +31, `index.js` -562 / +270 / +81, all JavaScript -562 / +293 / +107.
// 2026-11-28 (3.0, the three runtime files at the 600-line cap are cut: the route's run, the scan of the page, the report of a refused message and the end of a flush are modules of their own): the rows of tree-shaking-budgets.ts and whole-file-budgets.ts move with the same change and are recorded here, the first file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `initLivePreview` from the root +52 and from `/client` +56, `generateInlineScript` +217, `createLivePreviewMiddleware` from `/nextjs` +212; the whole-file row of `initLivePreview` in `client.js` -284 raw.
// 2026-11-28 (3.0, the three runtime files at the 600-line cap are cut: the route's run, the scan of the page, the report of a refused message and the end of a flush are modules of their own): paired Node24.22.3/npm12.0.2; -278/+161/+34 B; prior reserves kept.
// 2026-11-28 (3.0, ADR 0007 row 49: the session check sends its origin at once): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `server.js` -456 / -164 / -151; `index.js` -456 / -155 / -154; `client.js` -456 / -154 / -144; `adapters/astro/index.js` -456 / -158 / -175; `adapters/nextjs/index.js` -456 / -163 / -139; `adapters/nuxt/index.js` -456 / -161 / -165; `adapters/sveltekit/index.js` -456 / -162 / -174; all JavaScript -456 / -205 / -197. preview-session.ts is server code: no inline script and no tree-shaking row moves. `client.js` moves because the row counts the files the entry loads, and the chunk with the authorization strategies is among them.
// 2026-11-28 (3.0, the browser entry takes its names from the modules that define them, so no entry loads a file it uses no binding of): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `client.js` -16356 / -5418 / -4477, the five chunks it no longer loads; `index.js` -3080 / -873 / -651, the default blocks' chunk; `lexical.js` -154 / -59 / -55; `adapters/astro/index.js` 0 / -12 / +52; `adapters/astro/middleware-entry.js` 0 / -18 / -24; `adapters/nextjs/index.js` 0 / +8 / +48; `adapters/nuxt/index.js` 0 / +1 / -34; `adapters/sveltekit/index.js` 0 / +5 / +46; `server.js` 0 / -4 / -3; all JavaScript -322 / -206 / -186. The rows without a raw byte moved because the chunks are drawn anew and their order is what a compressor reads.
// 2026-11-28 (3.0, the browser entry takes its names from the modules that define them): the row of tree-shaking-budgets.ts moves with the same change and is recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, its reserve kept): `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +119 at the same 190973 raw bytes, from the order of the chunks alone. No inline script and no whole-file row moves.
// 2026-11-28 (3.0, a route held until the save no longer holds the patches of the same edit): paired Node24.22.3/npm12.0.2; +29/+9/+1 B; prior reserves kept. The default inline script in bundle-budgets.ts moves with the same change and is recorded here, that file being at its line limit: +29/+10/+92 B.
// 2026-11-28 (3.0, a route held until the save no longer holds the patches of the same edit): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `adapters/astro/index.js` +29 / +5 / +12; `adapters/astro/middleware-entry.js` +29 / +6 / +47; `adapters/nextjs/index.js` +29 / +4 / -32; `adapters/nuxt/index.js` +29 / +7 / +57; `adapters/sveltekit/index.js` +29 / +5 / -6; `client.js` +20 / +5 / +29; `index.js` +49 / +13 / -50; all JavaScript +49 / +17 / +8.
// 2026-11-28 (3.0, a route held until the save no longer holds the patches of the same edit): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each reserve kept): `initLivePreview` from the root +6, `generateInlineScript` from the root +9, `initLivePreview` from `payload-live-preview/client` +10, `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +7. The whole-file row of `initLivePreview` from `dist/client.js` in whole-file-budgets.ts moves by +20 raw.
// 2026-11-29 (3.0, `pll doctor --v3` names the files the codemods rewrite and the refused names left in the source): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `doctor-cli.js` +2522 / +769 / +659, the new lists and the codemods' dry run inside the doctor; all JavaScript +2522 / +779 / +695. At the same raw size, from the order of the chunks alone: `adapters/astro/index.js` 0 / +1 / -18; `adapters/astro/middleware-entry.js` 0 / -1 / +44; `adapters/nextjs/index.js` 0 / -2 / +54; `adapters/nuxt/index.js` 0 / -4 / -36; `adapters/sveltekit/index.js` 0 / 0 / +42; `client.js` 0 / +3 / +28; `index.js` 0 / +4 / -41. No inline script, no tree-shaking row and no whole-file row moves.
// 2026-11-29 (3.0, the help of `pll doctor` says what `--v2` reports on a 3.0 page, and the finding for a preview without the runtime drops "the strict 2.0 default"): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `doctor-cli.js` +46 / +12 / +6, the two texts; all JavaScript +46 / +9 / -28. At the same raw size, from the order of the chunks alone: `adapters/astro/index.js` 0 / -4 / -33; `adapters/astro/middleware-entry.js` 0 / -4 / -81; `adapters/nextjs/index.js` 0 / -3 / +12; `adapters/nuxt/index.js` 0 / +1 / +20; `adapters/sveltekit/index.js` 0 / -5 / -16; `index.js` 0 / 0 / -29. No inline script, no tree-shaking row and no whole-file row moves.
// 2026-11-29 (3.0, the adapters' startup messages name the option at fault and no "strict mode", and Astro's middleware mode names `authorizePreviewModule`): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `adapters/astro/index.js` +106 / +27 / -3, the two Astro texts; `adapters/astro/middleware-entry.js` +4 / +21 / -22; `adapters/nextjs/index.js` +4 / +13 / -7; `adapters/nuxt/index.js` +4 / +9 / -63; `adapters/sveltekit/index.js` +4 / +6 / -19; `index.js` 0 / +2 / -31; all JavaScript +106 / +35 / +39. Tree-shaking: `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +7 gzip. No inline script and no whole-file row moves.
// 2026-11-29 (3.0, `pll doctor --updates` asks the registry for the dist-tags and compares them with the installed version): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `doctor-cli.js` +4508 / +1562 / +1265, the comparison, the report and the help; all JavaScript +4425 / +1467 / +1342. At the same raw size, from the order of the chunks alone: `adapters/astro/index.js` 0 / -5 / +50; `adapters/astro/middleware-entry.js` 0 / -5 / +3; `adapters/nextjs/index.js` 0 / 0 / +6; `adapters/nuxt/index.js` 0 / -4 / +45; `adapters/sveltekit/index.js` 0 / -3 / +48; `client.js` 0 / +4 / -5; `index.js` 0 / +6 / +70. No inline script, no tree-shaking row and no whole-file row moves.
// 2026-11-30 (3.0, `pll doctor --v3` reads the package's `<RichText>` in an Astro template and names an element without a `document`): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `doctor-cli.js` +1938 / +725 / +580, the reader of the elements and the rule; all JavaScript +1938 / +721 / +626. At the same raw size, from the order of the chunks alone: `adapters/astro/index.js` 0 / +1 / -104; `adapters/astro/middleware-entry.js` 0 / +3 / +2; `adapters/nextjs/index.js` 0 / +6 / +14; `adapters/nuxt/index.js` 0 / 0 / -22; `adapters/sveltekit/index.js` 0 / +1 / +28; `index.js` 0 / -2 / +16. No inline script, no tree-shaking row and no whole-file row moves.
// 2026-11-30 (3.0, the first save after a load renders the route once): paired Node24.22.3/npm12.0.2; +168/+74/+78 B; prior reserves kept. The default inline script in bundle-budgets.ts moves with the same change and is recorded here, that file being at its line limit: +168/+76/+0 B.
// 2026-11-30 (3.0, the first save after a load renders the route once): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `adapters/astro/index.js` +168 / +81 / +124; `adapters/astro/middleware-entry.js` +168 / +80 / +98; `adapters/nextjs/index.js` +168 / +75 / +48; `adapters/nuxt/index.js` +168 / +81 / +33; `adapters/sveltekit/index.js` +168 / +82 / +115; `client.js` +149 / +59 / +104; `index.js` +317 / +128 / +23; all JavaScript +317 / +139 / +41.
// 2026-11-30 (3.0, the first save after a load renders the route once): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each reserve kept): `initLivePreview` from the root +59, `generateInlineScript` from the root +86, `initLivePreview` from `payload-live-preview/client` +65, `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +83. The whole-file row of `initLivePreview` from `dist/client.js` in whole-file-budgets.ts moves by +149 raw.
// 2026-11-30 (3.0, the document event the panel posts when it becomes ready is not a save): paired Node24.22.3/npm12.0.2; +289/+91/+43 B; prior reserves kept. The default inline script in bundle-budgets.ts moves with the same change and is recorded here, that file being at its line limit: +289/+82/+26 B.
// 2026-11-30 (3.0, the document event the panel posts when it becomes ready is not a save): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `adapters/astro/index.js` +289 / +86 / +152; `adapters/astro/middleware-entry.js` +289 / +86 / +112; `adapters/nextjs/index.js` +289 / +87 / +9; `adapters/nuxt/index.js` +289 / +89 / +62; `adapters/sveltekit/index.js` +289 / +86 / -23; `client.js` +280 / +105 / +56; `index.js` +569 / +196 / +102; all JavaScript +569 / +174 / +164.
// 2026-11-30 (3.0, the document event the panel posts when it becomes ready is not a save): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each reserve kept): `initLivePreview` from the root +68, `generateInlineScript` from the root +114, `initLivePreview` from `payload-live-preview/client` +58, `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +114. The whole-file row of `initLivePreview` from `dist/client.js` in whole-file-budgets.ts moves by +280 raw.
// 2026-12-01 (3.0.0-rc.4 review: morph detach fix, route hardening, sanitizer policy cache, rel preservation & iterative depth ceiling, incremental skipUnchanged field index & single-pass cache walk): paired Node24.22.3/npm12.0.2; +3622/+1350/+993 B (prelude shrank -154 raw from morph.ts); prior reserves kept. The default inline script in bundle-budgets.ts moves by +3776/+1317/+982 B.
// 2026-12-01 (3.0.0-rc.4 review): entry-budgets.ts rows move by paired deltas (Node24.22.3/npm12.0.2, prior reserves kept): `adapters/astro/index.js` +3735/+1531/+1095; `adapters/astro/middleware-entry.js` +3489/+1443/+1162; `adapters/nextjs/index.js` +3735/+1552/+1186; `adapters/nuxt/index.js` +3735/+1555/+1207; `adapters/sveltekit/index.js` +3735/+1544/+1196; `client.js` +3860/+1166/+1032; `fragment.js` +274/+165/+182; `index.js` +7340/+2721/0 (brotli stays 79409, measured 78157); `lexical.js` +277/+145/+135; all JavaScript +7654/+2829/+2353.
// 2026-12-01 (3.0.0-rc.4 review): tree-shaking-budgets.ts and whole-file-budgets.ts move by paired deltas (Node24.22.3/npm12.0.2, reserves kept): `lexicalToHtml` from root and `/lexical` +130 gzip each; `initLivePreview` from root +1326 and `/client` +1343; `generateInlineScript` +1425; `createLivePreviewMiddleware` +1435; `morphElement` from `/client` tightened -44 gzip (1527 -> 1483); whole-file `morphElement` tightened -279 raw (5900 -> 5621) and `initLivePreview` +3860 raw.
export const INLINE_ROUTE_BUDGET = { raw: 156_256, gzip: 49_676, brotli: 43_165 } as const;
