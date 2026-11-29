/**
 * The gzip budgets of the tree-shaking gate, one per consumer fixture, and the log of why each moved. They live
 * apart from the gate so that the log can grow without taking the gate past the line limit: the gate measures and
 * compares, this file decides what a consumer may cost.
 */
// 2026-10-17 (media URLs resolve against `serverURL`): paired builds at the same HEAD epoch1792233083 (Node24.19/npm12.0.2); the five rows that carry the runtime move by their measured gzip delta
// (root client +128, generator +70, core client +118, Next middleware +73, lean +80) and keep their cushions.
// 2026-10-10 (PR 125, `data-payload-morph`, ADR 0008 §10): paired builds at the same HEAD epoch1791096072 (Node24.19/npm12.0.2); the eight rows that carry the runtime or the sanitizer move by their
// measured gzip delta (root client +15, generator +42, core client +16, Next middleware +36, lean +8, `./structural` +11, both `lexicalToHtml` +8) and keep their cushions.
// 2026-10-08 (ADR 0004/0010): response-body cleanup and numeric v2 rows; paired old/current consumer gzip deltas preserve all thirteen reserves.
// 2026-10-05 (ADR 0004): timer ownership, accepted data snapshots and owned merge outcomes; Node24.19/npm12.0.2 epoch1791096072 measurements retain every reserve.
// 2026-10-04 (2.1.0): stop superseded merges after diagnostics and simplify legacy
// relation planning. Paired Node24.19/npm12.0.2 measurements at epoch1791096072 move
// changed rows by their measured deltas and preserve existing raw/gzip/Brotli reserves.

export interface Fixture {
  /** The specifier the consumer imports from. */
  readonly from: string;
  /** The one symbol it imports. */
  readonly symbol: string;
  /** How the consumer uses it, so nothing is dropped as unused. */
  readonly use: string;
  /** Gzip budget in bytes. */
  readonly gzip: number;
  /** What the number stands for. */
  readonly why: string;
}

/**
 * Measured 2026-08-27; headroom ~1.5 %.
 *
 * The three client rows and the generator row rose twice on 2026-09-06: for the
 * lean profile's own code (the LP0104 message, the renderers that report it, the two
 * strategy warnings as shared functions). The lean artifact itself is not in any
 * of them: it lives behind `payload-live-preview/lean`, measured below. Then
 * again for LP0503, the line a page prints when a trusted admin sends a message
 * this runtime does not recognise.
 *
 * 2026-09-07 (Z3): the four rows that carry the runtime and the lean row rise
 * for the fidelity verdict — `initLivePreview` from the barrel 39 236 → 39 650
 * (measured 39 588), from `./core` 39 211 → 39 590 (39 532), the generator
 * 37 151 → 37 440 (37 383), the Next.js middleware 42 011 → 42 280 (42 221) and
 * `LEAN_RUNTIME` 25 890 → 26 240 (26 198). Same ~440 B gzip as every other row
 * that embeds the runtime; the reason is in bundle-budgets.ts.
 *
 * The three rows carrying the inline runtime were raised on 2026-09-06 for the
 * ~660 B gzip `onUnboundChange` costs it (see bundle-budgets.ts). The generator
 * row moved furthest because it also gained the route prelude alongside the
 * fragment one — a second copy of the runtime's own strategy source, which the
 * generator embeds whole and cannot shake. Raised again the same day for
 * `data-payload-format`.
 *
 * 2026-11-27: the numbers are Vite 8's (8.4.0, Rolldown 1.3.4, the minifier Vite
 * picks by default), the bundler Astro 7, SvelteKit 3 and Nuxt 4 install. From
 * 2026-09-06 they were Vite 7's with esbuild as the minifier, because
 * `@codspeed/vitest-plugin` accepted no newer major. Paired on one tree, each
 * row moved by its measured difference and kept its reserve: nine fell
 * (`initLivePreview` from the root by 1 348 B gzip) and three rose (`escapeHtml`
 * from the root +9, the generator +385, the Next.js middleware +333). In the
 * first row Rolldown keeps a top-level `Object.freeze({...})` nobody reads,
 * which Rollup dropped.
 *
 * The runtime source is emitted as chunks joined at load
 * (scripts/serialize-source.ts), and Rolldown does not prove that call pure:
 * importing `escapeHtml` from the barrel came out at 32 512 B gzip, the whole
 * package, until the expression was annotated `\/* @__PURE__ *\/`. The
 * annotation is what keeps the barrel shakeable, and the first row holds it.
 *
 * 2026-09-06 (LP0409): the two Lexical rows rise ~350 B gzip. The renderer
 * writes sanitized HTML, so it pulls the sanitizer, and the sanitizer now
 * carries the message it prints when the strict policy drops an attribute the
 * 1.x default kept.
 *
 * 2026-09-07 (LP0410): the same two rows rise ~25 B gzip (5 118 → 5 145,
 * measured 5 143; 5 251 → 5 275, measured 5 272). A `block` node whose slug has
 * no registered renderer now says so once, naming the slug to register — until
 * now the only sign was an empty `<div class="lp-block ...">` where the block
 * should be, in a preview that keeps the server's markup for it (see
 * bundle-budgets.ts). The line and its warned-once set are all these rows
 * carry; the write path that keeps the markup is in the field renderers, which
 * this entry does not pull.
 *
 * 2026-09-07 (Z4): the same five runtime-carrying rows rise for the merge
 * decision and the window a burst of requests shares — `initLivePreview` from
 * the barrel 39 650 -> 40 570 (measured 40 505), from `./core` 39 590 -> 40 530
 * (40 468), the generator 37 440 -> 38 270 (38 215), the Next.js middleware
 * 42 280 -> 43 120 (43 059) and `LEAN_RUNTIME` 26 240 -> 27 060 (27 018). The
 * same ~830 B gzip every artifact with the runtime pays; what it buys is in
 * bundle-budgets.ts, and it is a request per keystroke rather than a behaviour.
 *
 * 2026-09-07 (Z5): the leading write of a quiet phase costs ~50 B gzip in every
 * runtime-carrying row, and only one of the five had that little left:
 * `LEAN_RUNTIME` 27 060 -> 27 100 (measured 27 062). The other four sit between
 * 5 and 21 B under their ceilings and stay where Z4 left them. What the bytes
 * buy is 50 ms off a keystroke; see bundle-budgets.ts. *
 * 2026-09-07 (Z6): the trailing run of a refused route refresh and the counter
 * that stops calling it a failure cost ~100 B gzip in every runtime-carrying
 * row: `initLivePreview` from the barrel 40 570 -> 40 700 (measured 40 663),
 * from `./core` 40 530 -> 40 670 (40 630), the generator 38 270 -> 38 650
 * (38 598) and the Next.js middleware 43 120 -> 43 460 (43 414). `LEAN_RUNTIME`
 * holds at 27 100 (27 098): the lean profile has no route strategy, and all it pays is the cancelled timer's slot in the runtime state.
 *
 * 2026-09-07 (Z7): LP0201 reaching one level into a group costs ~80 B gzip, and
 * this time all five runtime-carrying rows crossed: `initLivePreview` from the
 * barrel 40 700 -> 40 790 (measured 40 746), from `./core` 40 670 -> 40 760
 * (40 712), the generator 38 650 -> 38 720 (38 681), the Next.js middleware
 * 43 460 -> 43 540 (43 501) and `LEAN_RUNTIME` 27 100 -> 27 220 (27 170). The
 * diagnostic is in the update pipeline, which every one of them carries; what
 * the bytes buy is in bundle-budgets.ts.
 *
 * 2026-09-07 (Z22): an item rebuilt from a template keeping the attributes its
 * predecessors shared costs ~200-440 B gzip in the four rows that carry an array
 * renderer: `initLivePreview` from the barrel 40 790 -> 41 000 (measured
 * 40 955), from `./core` 40 760 -> 40 950 (40 900), the generator 38 720 ->
 * 39 160 (39 112) and the Next.js middleware 43 540 -> 43 990 (43 939).
 * `LEAN_RUNTIME` holds at 27 220 (27 174): the lean profile has no array
 * renderer and no structural applier, so all it pays is the shared attribute
 * rule. What the bytes buy is in bundle-budgets.ts.
 *
 * 2026-09-10 (Z9): auto-binding costs ~1 360 B gzip in the four rows that carry
 * the full runtime — `initLivePreview` from the barrel 41 330 -> 42 920
 * (measured 42 866), from `./core` 41 290 -> 42 860 (42 812), the generator
 * 39 500 -> 40 560 (40 508) and the Next.js middleware 44 330 -> 45 410
 * (45 358) — and ~190 B in `LEAN_RUNTIME` 27 510 -> 27 750 (27 697), which
 * carries the option, the marker and the LP0104 line but not the search. What
 * the bytes buy, and the seam that would take them out of a page that leaves
 * the option off, is in bundle-budgets.ts.
 *
 * 2026-09-10 (Z25): the frozen diagnostic-code table leaves the runtime, and
 * the four rows that carry the full one fall ~520 B gzip — `initLivePreview`
 * from the barrel 42 916 -> 42 402 (measured 42 352), from `./core` 42 862 ->
 * 42 352 (42 302), the generator 40 558 -> 40 034 (39 984) and the Next.js
 * middleware 45 408 -> 44 879 (44 829). `LEAN_RUNTIME` holds at 27 747
 * (27 697): the lean profile never carried the table. See bundle-budgets.ts.
 *
 * 2026-09-10 (Z26): keeping a guess through a route refresh costs ~300 B gzip
 * in the four rows that carry the full runtime — `initLivePreview` from the
 * barrel 42 402 -> 42 775 (measured 42 725), from `./core` 42 352 -> 42 721
 * (42 671), the generator 40 034 -> 40 336 (40 281) and the Next.js middleware
 * 44 879 -> 45 179 (45 124). `LEAN_RUNTIME` holds at 27 747 (27 728): the lean profile has no route strategy. See bundle-budgets.ts.
 *
 * 2026-09-11 (Z28): ten rows fall with the runtime and the helpers it shares,
 * each to its measurement plus the cushion it carried — `escapeHtml` from `payload-live-preview` 224 → 214 (210); `lexicalToHtml` from `payload-live-preview` 5_145 → 5_080 (5_078); `initLivePreview` from `payload-live-preview` 42_775 → 42_577 (42_527); `generateInlineScript` from `payload-live-preview` 40_336 → 40_202 (40_147); `initLivePreview` from `payload-live-preview/core` 42_721 → 42_537 (42_487); `lexicalToHtml` from `payload-live-preview/lexical` 5_275 → 5_203 (5_200); `createLivePreviewMiddleware` from `payload-live-preview/nextjs` 45_179 → 45_046 (44_991); `LEAN_RUNTIME` from `payload-live-preview/lean` 27_747 → 27_587 (27_568); `useLivePreviewDocument` from `payload-live-preview/react` 5_322 → 5_180 (5_100); `useLivePreviewDocument` from `payload-live-preview/vue` 5_311 → 5_176 (5_096).
 * The bytes are lines the trusted core's mutation run showed no test could
 * reach; see bundle-budgets.ts.
 *
 * 2026-09-11 (Z30): the five rows that carry the runtime rise by its +764 B raw
 * (~+180 gzip) — `initLivePreview` from `payload-live-preview` 42_577 → 42_809
 * (42_759), `generateInlineScript` 40_202 → 40_381 (40_326), `initLivePreview`
 * from `payload-live-preview/core` 42_537 → 42_785 (42_735),
 * `createLivePreviewMiddleware` from `payload-live-preview/nextjs` 45_046 →
 * 45_225 (45_170), `LEAN_RUNTIME` from `payload-live-preview/lean` 27_587 →
 * 27_760 (27_741) — and the two Lexical rows fall, because the warn-once for a
 * block with no renderer left the node renderer for the rich-text write:
 * `lexicalToHtml` from `payload-live-preview` 5_080 → 5_032 (5_030), from
 * `payload-live-preview/lexical` 5_203 → 5_165 (5_162). Each to its
 * measurement plus the cushion it carried; see bundle-budgets.ts.
 *
 * 2026-09-11 (Z29): the same five rows rise by the runtime's +293 B raw
 * (~+100 gzip) for the wrapper the block-keeping write now pairs inside of —
 * `initLivePreview` from `payload-live-preview` 42_809 → 42_928 (42_876),
 * `generateInlineScript` 40_381 → 40_477 (40_420), `initLivePreview` from
 * `payload-live-preview/core` 42_785 → 42_901 (42_849),
 * `createLivePreviewMiddleware` from `payload-live-preview/nextjs` 45_225 →
 * 45_319 (45_263), `LEAN_RUNTIME` from `payload-live-preview/lean` 27_760 →
 * 27_865 (27_843). The Lexical rows do not move: the wrapper is the write's
 * business, not the renderer's. Each to its measurement plus the cushion it
 * carried; see bundle-budgets.ts.
 *
 * 2026-09-11 (Z27): the same five rows rise by the runtime's +1 925 B raw
 * (~+710 gzip) for the wait for React's first commit (ADR 0015) —
 * `initLivePreview` from `payload-live-preview` 42_928 → 43_798 (43_746),
 * `generateInlineScript` 40_477 → 41_192 (41_135; the generator also carries
 * the bootstrap built armed for React that it emits for a Next asset page),
 * `initLivePreview` from `payload-live-preview/core` 42_901 → 43_773 (43_721),
 * `createLivePreviewMiddleware` from `payload-live-preview/nextjs` 45_319 →
 * 46_374 (46_318; the armed bootstrap and the page facts the adapter threads
 * through), `LEAN_RUNTIME` from `payload-live-preview/lean` 27_865 → 28_578
 * (28_556). The Lexical, React and Vue rows do not move: the wait is in
 * `start()`, which none of them runs. Each to its measurement plus the
 * cushion it carried; see bundle-budgets.ts.
 *
 * 2026-09-11 (Z31): the same five rows rise by the runtime's +1 085 B raw
 * (~+330 gzip) for the wait for Vue's mount (ADR 0015, addendum) —
 * `initLivePreview` from `payload-live-preview` 43_798 → 44_187 (44_135),
 * `generateInlineScript` 41_192 → 41_520 (41_463), `initLivePreview` from
 * `payload-live-preview/core` 43_773 → 44_160 (44_108),
 * `createLivePreviewMiddleware` from `payload-live-preview/nextjs` 46_374 →
 * 46_707 (46_651), `LEAN_RUNTIME` from `payload-live-preview/lean` 28_578 →
 * 28_909 (28_887). No bootstrap moved this time: Vue's mount is state a late
 * runtime reads, so the generator carries no third bootstrap. The Lexical,
 * React and Vue rows do not move — the composable never runs `start()`. Each
 * to its measurement plus the cushion it carried; see bundle-budgets.ts.
 *
 * 2026-09-11 (merge of main #64/#65): the five gzip rows that carry the runtime
 * rise by the measured difference between the last green build (36fd5ec) and
 * the merged tree (+120…190 B gzip); each keeps the cushion it carried.
 *
 * 2026-09-11 (Z37): the two rows that carry the generator rise for the
 * `defaults` profile it now resolves itself — the 1.x row table and the
 * function that writes it, plus the marker in fixed slot 24 —
 * `generateInlineScript` from `payload-live-preview` 41_698 → 41_788
 * (41_731, +202 raw), `createLivePreviewMiddleware` from
 * `payload-live-preview/nextjs` 46_955 → 47_038 (46_982, +77 raw). The runtime
 * did not move, so the rows that carry only the runtime keep theirs. Each to
 * its measurement plus the cushion it carried.
 *
 * 2026-09-12 (Testlauf B, F1): the same five rows rise again, each by the
 * measured difference with its cushion kept — `initLivePreview` from the
 * barrel 44_366 → 44_520 (measured 44_466), from `./core` 44_334 → 44_491
 * (44_437), the generator 41_788 → 41_873 (41_815), the Next.js middleware
 * 47_038 → 47_118 (47_060) and `LEAN_RUNTIME` 29_064 → 29_159 (29_136). The
 * unbound change reaches the fidelity ledger; the reason is in bundle-budgets.ts.
 * Raised 2026-09-12 (B-01): the barrel 44_520 → 44_621 (measured 44_567), from
 * `./core` 44_491 → 44_599 (44_545), the generator 41_873 → 42_252 (42_194) and
 * the Next.js middleware 47_118 → 47_500 (47_442) — each row by its own measured
 * difference, every cushion kept. An array row that lacks one of the template's
 * fields writes nothing where it used to write the placeholder itself; the keys
 * any row carries are collected once per render and both callers pass them down.
 * `LEAN_RUNTIME`, `morphElement` and the two renderer rows do not move: none of
 * them pulls in the array path.
 *
 * 2026-09-14 (2.0.1, three diagnostics): the two Lexical rows rise by +13 gzip,
 * because `lexicalToHtml` writes through the sanitizer and LP0409 now asks
 * whether `compat` would have kept `name` before it reports —
 * `lexicalToHtml` from `payload-live-preview` 5_032 → 5_045 (5_030 → 5_043),
 * from `payload-live-preview/lexical` 5_165 → 5_178 (5_162 → 5_175). Measured
 * against origin/main on the same host; each keeps the cushion it carried.
 *
 * 2026-09-17 (2.0.2): the shared sanitizer document and the longer server
 * warning reach every consumer that carries the sanitizer, each row rising by
 * its measured difference against 2.0.1 and keeping its cushion — `lexicalToHtml` from `payload-live-preview` 5_045 → 5_090 (5_043 → 5_088); `initLivePreview` from `payload-live-preview` 44_621 → 44_646 (44_601 → 44_626); `initLivePreview` from `payload-live-preview/core` 44_599 → 44_628 (44_579 → 44_608); `lexicalToHtml` from `payload-live-preview/lexical` 5_178 → 5_219 (5_175 → 5_216).
 *
 * 2026-09-17 (2.0.3): the Trusted Types policy on the realm, islands hearing every
 * change and the owed route refresh reach every consumer that carries the runtime or
 * the sanitizer, each row rising by its measured difference against 2.0.2 and keeping
 * its cushion (`LEAN_RUNTIME` had no recorded measurement: 50 B) — `lexicalToHtml` from `payload-live-preview` 5_090 → 5_146 (5088 → 5_144); `initLivePreview` from `payload-live-preview` 44_646 → 44_785 (44626 → 44_765); `generateInlineScript` from `payload-live-preview` 42_252 → 42_400 (42194 → 42_342); `initLivePreview` from `payload-live-preview/core` 44_628 → 44_773 (44608 → 44_753); `lexicalToHtml` from `payload-live-preview/lexical` 5_219 → 5_278 (5216 → 5_275); `createLivePreviewMiddleware` from `payload-live-preview/nextjs` 47_500 → 47_651 (47442 → 47_593); `LEAN_RUNTIME` from `payload-live-preview/lean` 29_203 → 29_366 (— → 29_316).
 * 2026-09-18 (2.0.4): two console lines for a field with no binding (LP0203 beside
 * LP0201), LP0808 once for an escalation with nowhere to go, and `canEscalate`,
 * measured against a build of this tree without the change, cushions kept:
 * `initLivePreview` from `payload-live-preview` 44_785 → 45_069 (measured 44_761 → 45_045);
 * `generateInlineScript` from `payload-live-preview` 42_400 → 42_714 (measured 42_335 → 42_649);
 * `initLivePreview` from `payload-live-preview/core` 44_773 → 45_057 (measured 44_749 → 45_033);
 * `createLivePreviewMiddleware` from `payload-live-preview/nextjs` 47_651 → 47_970 (measured 47_588 → 47_907);
 * `LEAN_RUNTIME` from `payload-live-preview/lean` 29_366 → 29_531 (measured 29_307 → 29_472).
 * 2026-09-19 (focus survives a keyed move in a structural list): the applier's
 * focus capture and restore around its commit, measured against a build of main,
 * cushions kept:
 * `initLivePreview` from `payload-live-preview` 45_069 → 45_073 (measured 45_045 → 45_049);
 * `generateInlineScript` from `payload-live-preview` 42_714 → 42_731 (measured 42_649 → 42_666);
 * `initLivePreview` from `payload-live-preview/core` 45_057 → 45_059 (measured 45_033 → 45_035);
 * `morphElement` from `payload-live-preview/structural` 1_493 → 1_487 (measured 1_469 → 1_463);
 * `createLivePreviewMiddleware` from `payload-live-preview/nextjs` 47_970 → 47_986 (measured 47_903 → 47_919).
 * 2026-09-19 (the sanitizer empties `is`): one branch in the sanitizer, carried
 * by every consumer that carries it, measured against a build of main, cushions
 * kept:
 * `lexicalToHtml` from `payload-live-preview` 5_146 → 5_160 (measured 5_144 → 5_158);
 * `initLivePreview` from `payload-live-preview` 45_073 → 45_087 (measured 45_049 → 45_063);
 * `generateInlineScript` from `payload-live-preview` 42_731 → 42_739 (measured 42_666 → 42_674);
 * `initLivePreview` from `payload-live-preview/core` 45_059 → 45_074 (measured 45_035 → 45_050);
 * `lexicalToHtml` from `payload-live-preview/lexical` 5_278 → 5_291 (measured 5_275 → 5_288);
 * `createLivePreviewMiddleware` from `payload-live-preview/nextjs` 47_986 → 47_998 (measured 47_914 → 47_926);
 * `LEAN_RUNTIME` from `payload-live-preview/lean` 29_531 → 29_539 (measured 29_471 → 29_479).
 * 2026-09-19 (2.1: the sanitizer document named per call): one operand in the
 * sanitizer and one option in the Lexical renderer, measured against a build of
 * main, cushions kept:
 * `lexicalToHtml` from `payload-live-preview` 5_160 → 5_367 (measured 5_158 → 5_365);
 * `initLivePreview` from `payload-live-preview` 45_087 → 45_097 (measured 45_063 → 45_073);
 * `generateInlineScript` from `payload-live-preview` 42_739 → 42_767 (measured 42_674 → 42_702);
 * `initLivePreview` from `payload-live-preview/core` 45_074 → 45_092 (measured 45_050 → 45_068);
 * `lexicalToHtml` from `payload-live-preview/lexical` 5_291 → 5_502 (measured 5_288 → 5_499);
 * `createLivePreviewMiddleware` from `payload-live-preview/nextjs` 47_998 → 48_026 (measured 47_926 → 47_954);
 * `LEAN_RUNTIME` from `payload-live-preview/lean` 29_539 → 29_560 (measured 29_479 → 29_500).
 * 2026-09-19 (2.1: one scope per runtime session): the scope class in the
 * runtime bundle in place of the hand-written cleanup list, measured against a
 * build of main, cushions kept:
 * `initLivePreview` from `payload-live-preview` 45_097 → 45_257 (measured 45_073 → 45_233);
 * `generateInlineScript` from `payload-live-preview` 42_767 → 42_964 (measured 42_702 → 42_899);
 * `initLivePreview` from `payload-live-preview/core` 45_092 → 45_247 (measured 45_068 → 45_223);
 * `createLivePreviewMiddleware` from `payload-live-preview/nextjs` 48_026 → 48_249 (measured 47_954 → 48_177);
 * `LEAN_RUNTIME` from `payload-live-preview/lean` 29_560 → 29_756 (measured 29_500 → 29_696).
 * 2026-09-22 (2.1: the morph takes its ownership rule): five rows move by the
 * measured difference between main and this branch under the same epoch,
 * cushions kept — `initLivePreview` from the root 45_257 → 45_296 (measured
 * 45_233 → 45_272), `generateInlineScript` 42_964 → 42_653 (42_899 → 42_588),
 * `initLivePreview` from `./core` 45_247 → 45_274 (45_223 → 45_250),
 * `morphElement` from `./structural` 1_487 → 1_512 (1_463 → 1_488), and the
 * Next.js middleware 48_249 → 47_909 (48_177 → 47_837). Moving the boundary
 * predicate and making the root and keyed-child decisions agree with ADR 0008
 * are the same bytes recorded in bundle-budgets.ts.
 * 2026-09-23 (H03/H08/H14/H06 hardening batch): the two generator consumers
 * move by the measured difference from the post-morph snapshot, with their
 * existing cushions kept — `generateInlineScript` 42_653 → 43_357 (measured
 * 42_588 → 43_292) and the Next.js middleware 47_909 → 48_653 (47_837 →
 * 48_581). These consumers retain the generated fragment and route sources;
 * the batch adds bounded fragment reads, ordered managed-head reconciliation,
 * abort-aware waiters and signal-generation identity for fragment deduping.
 * The focused entry and inline-profile measurements are recorded beside their
 * budgets in bundle-budgets.ts and bundle-prelude-budgets.ts.
 * 2026-09-23 (`./plugin`): the new Payload config transform is 1 190 gzip;
 * its 1 195 B budget keeps the five-byte cushion used by the small entries.
 * 2026-09-24 (last-value preview intent): the plugin consumer measures 1 204
 * gzip after the URL helper aligns repeated parameters with the adapters; its
 * 1 209 B budget keeps that five-byte cushion.
 * 2026-09-24 (Payload 3's non-localized callback and encoded custom query
 * key): the same consumer measures 1 223 B gzip; its 1 228 B budget retains
 * the five-byte cushion.
 * 2026-09-24 (2.1 source freeze): the eight consumers that carry the changed
 * runtime, morph or hook session were measured again after the owner-scope and
 * currentness closure. Each row below moves to that measurement with its prior
 * cushion; the five unaffected consumers retain their existing ceilings.
 * 2026-09-24 (streamed React hydration): the five runtime consumers move by
 * the paired-build difference from that freeze, with their prior cushions
 * unchanged — root `initLivePreview` 48_025 → 48_218 (+193 B),
 * `generateInlineScript` 46_016 → 46_156 (+140 B), core `initLivePreview`
 * 48_014 → 48_205 (+191 B), Next.js middleware 51_297 → 51_432 (+135 B),
 * and `LEAN_RUNTIME` 31_931 → 32_064 (+133 B). The root-wide dehydrated
 * boundary scan and its measurement are recorded in ADR 0015 and
 * bundle-budgets.ts.
 * 2026-09-24 (H01 route fidelity): the five runtime consumers move by the
 * exact paired-build gzip difference, keeping their prior cushions — root
 * `initLivePreview` +25 B, `generateInlineScript` +22 B, core
 * `initLivePreview` +25 B, Next.js middleware +24 B and `LEAN_RUNTIME` +4 B.
 * The status and inspection counter that cost these bytes are recorded in ADR
 * 0018 and bundle-budgets.ts.
 * 2026-09-25 (H11 explicit response identity, ADR 0004 §4c): paired
 * measurements add 68–100 B gzip to the seven merger-bearing consumers;
 * each limit moves by that measured delta with its existing cushion retained.
 * 2026-09-27 (PHD-05 island handoff/deduplication): paired measurements
 * against the retained source-built archive add 27/101/34/99/108 B gzip to
 * root client/generator, core client, Next middleware and lean respectively.
 * Their 24/65/24/72/60 B cushions stay unchanged; other consumers do not move.
 * 2026-09-28 (H05 fragment islands, ADR 0021): paired measurements against the
 * PHD-05 archive add 682/813/682/827/9 B gzip to root client/generator, core
 * client, Next middleware and lean, and 13 B to the morph alone; the island
 * handoff is handed in by the coordinators, so the bare engine carries only
 * the new option. Cushions 24/65/24/72/60/24 B stay unchanged.
 * 2026-09-28 (PHD-07, strategy work a newer revision supersedes or outlives):
 * paired measurements against the unfixed source-built archive add
 * 171/156/169/151/55 B gzip to root client/generator, core client, Next
 * middleware and lean; cushions 24/65/24/72/60 B stay unchanged, other
 * consumers do not move.
 * 2026-09-28 (PHD-03, styles through the CSSOM under a strict style-src):
 * paired measurements against the PHD-07 archive add 8/6/8/5 B gzip to root
 * client/generator, core client and Next middleware (raw shrinks by 7-8 B);
 * cushions 24/65/24/72 B stay unchanged, lean and the plugin manager do not move.
 * 2026-09-29 (PHD-02, owner-scoped route planning): paired measurements against
 * the PHD-03 archive: root and core client +42 B gzip, generator -29, Next
 * middleware -24, lean -10; each ceiling follows with its cushion
 * (24/65/24/72/60 B) unchanged.
 * 2026-09-29 (H02, sub-field coverage declared, ADR 0022): paired
 * measurements against the PHD-08 archive: root client +1 155, generator
 * +908, core client +1 123, Next middleware +912, lean +886 B gzip, the plugin
 * manager and the root Lexical import +1. The runtime carries the coverage
 * rule, the bounded comparison, `data-payload-covers` and the dependencies of
 * rendered boundaries and route markers; every ceiling keeps its cushion
 * (24/65/24/72/60/56/2 B).
 * 2026-09-29 (H13, revision display state, ADR 0023): paired measurements
 * against the H02 archive: root client +1 121, generator +1 069, core client
 * +1 123, Next middleware +1 050, lean +858 B gzip, the React hook +14 and the
 * Vue composable +21 for `revision`. The runtime carries the per-revision
 * ledger and its seven call sites; every ceiling keeps its cushion
 * (24/65/24/72/60/80/59 B).
 * 2026-09-29 (H10, lexical render can require a document, ADR 0025): paired
 * measurements against the H12 archive: root client +49, generator +48, core
 * client +46, Next middleware +41, lean +44, the root Lexical import +36 and
 * `/lexical` +37 B gzip, for `requireDocument` and the longer warning that
 * names it; every ceiling keeps its cushion.
 * 2026-09-29 (PHD-11, the bus's replay drops two unreachable guards): paired
 * measurements against the H10 archive: root client -23, generator -27, core
 * client -8, Next middleware -17, lean -23, the React hook -33 and the Vue
 * composable -29 B gzip; every ceiling moves down by its difference and keeps
 * its cushion.
 * 2026-09-29 (O-35, deprecations warn before 3.0, ADR 0026): paired
 * measurements against the PHD-11 archive: generator +358, Next middleware
 * +261 and `/lexical` +1 B gzip, for the development warnings the generator
 * and the adapters give for `defaults: 'v1'` and `onUnboundChange`, and the
 * helper that prints them once; the browser runtime does not change. Every
 * ceiling keeps its cushion.
 * 2026-09-29 (H15, a host route refresh settles after the host commits,
 * ADR 0028): paired measurements against the H07 archive: generator +306 and
 * Next middleware +332 B gzip. Both carry the route and fragment prelude
 * sources, which gain the `LP0810` check on a refresh that returns no promise
 * (route prelude +73 B gzip); every ceiling keeps its cushion.
 * 2026-10-01 (PHD-13, the first write waits for SvelteKit's root to mount,
 * ADR 0015): paired measurements against the H17 archive: root client +155,
 * generator +177, core client +155, Next middleware +207 and lean +139 B gzip,
 * for the wait on SvelteKit's announcer and the table that picks a wait by
 * framework; every ceiling keeps its cushion.
 * 2026-10-02 (H06, a fragment render lands in the boundary that replaced its
 * own, ADR 0011): paired measurements against the H08 archive: root client
 * +177, core client +171, generator -5 and Next middleware -3 B gzip, for the
 * lookup of the replacement boundary and the cache rebuild before its
 * fallback patch; every ceiling keeps its cushion.
 * 2026-10-02 (PHD-19, the sanitizer settles on a fixed point and reads a scheme
 * through whitespace, ADR 0016): paired measurements against the H06 archive
 * (34d51bb): root `lexicalToHtml` +289, root client +257, generator +219, core
 * client +251, `/lexical` +292, Next middleware +232 and lean +296 B gzip, for
 * the second parse, its cap and warning, and the reading of a scheme through
 * whitespace; every ceiling keeps its cushion.
 * 2026-10-23 (a write no longer waits for an animation frame the browser does not give: the scheduler's 100 ms fallback): paired measurements
 * of the same HEAD without and with the change: root client +60, generator +66, core client +61, Next middleware +59 (not red, but its cushion
 * had shrunk to 6 B) and lean +71 B gzip; every ceiling keeps its cushion.
 * 2026-11-03 (2.4, the defaults 3.0 changes say so in development): paired, same Node, each row by its
 * gzip delta with its reserve kept — `initLivePreview` +172 (root) / +166 (core), `generateInlineScript` +99, `createLivePreviewMiddleware` +100, `useLivePreviewDocument` +404 (React) / +381 (Vue).
 * 2026-11-04 (2.4, those notices read `process.env.NODE_ENV` in place, and the gate defines it as a consumer's production build does): paired, same
 * Node; the four rows that carry a notice fall by their gzip — `useLivePreviewDocument` −373 (React) / −365 (Vue), `initLivePreview` −188 (root) / −182 (core); nine rows byte-identical; reserves kept.
 */
export const TREE_SHAKING_FIXTURES: readonly Fixture[] = [
  {
    from: 'payload-live-preview',
    symbol: 'escapeHtml',
    use: 'export const out = escapeHtml(String(Date.now()));',
    gzip: 223,
    why: 'a pure helper from the root barrel: the barrel itself costs nothing',
  },
  {
    // 2026-10-28 (the renderers write what the element expects): paired, same epoch: +2 B gzip; reserve kept.
    // 2026-11-27 (3.0, one module graph, ADR 0007 row 43): paired Node24.22.3/npm12.0.2; +112 B gzip; reserve kept.
    // 2026-11-27 (3.0, the internal names leave the entries, ADR 0007 row 15): paired Node24.22.3/npm12.0.2: -130 B gzip; reserve kept.
    // 2026-11-27 (3.0, one browser entry and a chunk boundary per public module, ADR 0007 row 46): paired Node24.22.3/npm12.0.2: +65 B gzip; reserve kept.
    from: 'payload-live-preview',
    symbol: 'lexicalToHtml',
    use: 'export const out = lexicalToHtml({ root: { children: [] } });',
    gzip: 6_002,
    why: 'the Lexical renderer from the root barrel, on par with payload-live-preview/lexical',
  },
  {
    // 2026-10-04: paired combined 2.1 population/locale integration adds +3117 B gzip; retain 24 B cushion.
    // 2026-10-04 (2.1.0): paired owner/scheduler and bounded v2/locale integration, +3259 B gzip.
    // Node24.19/npm12.0.2, epoch1791096072; retain the original 24 B gzip reserve.
    // 2026-10-04 (2.1.0, epoch1791096072): merger reentrancy and locale recovery +25 B gzip; retain 24 B.
    // 2026-10-25 (a saved-only route render runs again on Payload's save): Node24.22.1, the same HEAD with and
    // without the change: +170 B gzip; retain the reserve it had.
    // 2026-10-26 (LP0808 names the missing boundary): Node24.22.1, the same HEAD with and
    // without the change: +86 B gzip; retain the reserve it had.
    // 2026-10-26 (the merge decision reads rich text by its shape): Node24.22.1, the same HEAD with and
    // without the change: +230 B gzip; retain the reserve it had.
    // 2026-10-26 (the 2.2 review fixes): Node24.22.1, the same HEAD with and
    // without the change: +28 B gzip; retain the reserve it had.
    // 2026-10-28 (format and locale reach the binding): paired, same epoch: +26 B gzip; reserve kept.
    // 2026-10-28 (the renderers write what the element expects): paired, same epoch: +478 B gzip; reserve kept.
    // 2026-10-28 (fidelity escalates again on a new value): paired, same epoch: +288 B gzip; reserve kept.
    // 2026-10-29 (the route renders only for real changes): Node24.22.1, the same HEAD with and
    // without the change: +318 B gzip; retain the reserve it had.
    // 2026-11-27 (3.0, one module graph, ADR 0007 row 43): paired Node24.22.3/npm12.0.2; -286 B gzip; reserve kept.
    // 2026-11-27 (3.0, the internal names leave the entries, ADR 0007 row 15): paired Node24.22.3/npm12.0.2: -52 B gzip; reserve kept.
    // 2026-11-27 (3.0, one browser entry and a chunk boundary per public module, ADR 0007 row 46): paired Node24.22.3/npm12.0.2: +299 B gzip; reserve kept.
    from: 'payload-live-preview',
    symbol: 'initLivePreview',
    use: 'export const out = initLivePreview({});',
    gzip: 53_380,
    why: 'the client with its built-in renderers from the root barrel, on par with payload-live-preview/client',
  },
  {
    // 2026-10-04: paired combined 2.1 population/locale integration adds +2476 B gzip; retain 65 B cushion.
    // 2026-10-04 (2.1.0): paired owner/scheduler and bounded v2/locale integration, +2610 B gzip.
    // Node24.19/npm12.0.2, epoch1791096072; retain the original 65 B gzip reserve.
    // 2026-10-04 (2.1.0, epoch1791096072): merger reentrancy and locale recovery +37 B gzip; retain 65 B.
    // 2026-10-25 (a saved-only route render runs again on Payload's save): Node24.22.1, the same HEAD with and
    // without the change: +147 B gzip; retain the reserve it had.
    // 2026-10-26 (LP0808 names the missing boundary): Node24.22.1, the same HEAD with and
    // without the change: +73 B gzip; retain the reserve it had.
    // 2026-10-26 (the merge decision reads rich text by its shape): Node24.22.1, the same HEAD with and
    // without the change: +226 B gzip; retain the reserve it had.
    // 2026-10-26 (the 2.2 review fixes): Node24.22.1, the same HEAD with and
    // without the change: +175 B gzip; retain the reserve it had.
    // 2026-10-28 (format and locale reach the binding): paired, same epoch: +20 B gzip; reserve kept.
    // 2026-10-28 (the renderers write what the element expects): paired, same epoch: +412 B gzip; reserve kept.
    // 2026-10-28 (fidelity escalates again on a new value): paired, same epoch: +239 B gzip; reserve kept.
    // 2026-10-29 (the route renders only for real changes): Node24.22.1, the same HEAD with and
    // without the change: +270 B gzip; retain the reserve it had.
    // 2026-11-27 (3.0, one module graph, ADR 0007 row 43): paired Node24.22.3/npm12.0.2; -23 B gzip; reserve kept.
    from: 'payload-live-preview',
    symbol: 'generateInlineScript',
    use: 'export const out = generateInlineScript({});',
    gzip: 53_839,
    why: 'the generator carries the inline runtime source and nothing of the client',
  },
  {
    // 2026-10-04: paired combined 2.1 population/locale integration adds +3144 B gzip; retain 24 B cushion.
    // 2026-10-04 (2.1.0): paired owner/scheduler and bounded v2/locale integration, +3286 B gzip.
    // Node24.19/npm12.0.2, epoch1791096072; retain the original 24 B gzip reserve.
    // 2026-10-04 (2.1.0, epoch1791096072): merger reentrancy and locale recovery +20 B gzip; retain 24 B.
    // 2026-10-25 (a saved-only route render runs again on Payload's save): Node24.22.1, the same HEAD with and
    // without the change: +172 B gzip; retain the reserve it had.
    // 2026-10-26 (LP0808 names the missing boundary): Node24.22.1, the same HEAD with and
    // without the change: +87 B gzip; retain the reserve it had.
    // 2026-10-26 (the merge decision reads rich text by its shape): Node24.22.1, the same HEAD with and
    // without the change: +230 B gzip; retain the reserve it had.
    // 2026-10-26 (the 2.2 review fixes): Node24.22.1, the same HEAD with and
    // without the change: +30 B gzip; retain the reserve it had.
    // 2026-10-28 (format and locale reach the binding): paired, same epoch: +41 B gzip; reserve kept.
    // 2026-10-28 (the renderers write what the element expects): paired, same epoch: +466 B gzip; reserve kept.
    // 2026-10-28 (fidelity escalates again on a new value): paired, same epoch: +293 B gzip; reserve kept.
    // 2026-10-29 (the route renders only for real changes): Node24.22.1, the same HEAD with and
    // without the change: +326 B gzip; retain the reserve it had.
    // 2026-11-27 (3.0, one module graph, ADR 0007 row 43): paired Node24.22.3/npm12.0.2; -235 B gzip; reserve kept.
    // 2026-11-27 (3.0, the internal names leave the entries, ADR 0007 row 15): paired Node24.22.3/npm12.0.2: -26 B gzip; reserve kept.
    // 2026-11-27 (3.0, one browser entry and a chunk boundary per public module, ADR 0007 row 46): the row of the core entry, measured from `/client`: +290 B gzip; reserve kept.
    from: 'payload-live-preview/client',
    symbol: 'initLivePreview',
    use: 'export const out = initLivePreview({});',
    gzip: 53_389,
    why: 'the client from the browser entry: the same code, the same size',
  },
  {
    // 2026-11-27 (3.0, one module graph, ADR 0007 row 43): paired Node24.22.3/npm12.0.2; -30 B gzip; reserve kept.
    // 2026-11-27 (3.0, the internal names leave the entries, ADR 0007 row 15): paired Node24.22.3/npm12.0.2: -130 B gzip; reserve kept.
    // 2026-11-27 (3.0, one browser entry and a chunk boundary per public module, ADR 0007 row 46): paired Node24.22.3/npm12.0.2: +65 B gzip; reserve kept.
    from: 'payload-live-preview/lexical',
    symbol: 'lexicalToHtml',
    use: 'export const out = lexicalToHtml({ root: { children: [] } });',
    gzip: 5_997,
    why: 'the Lexical renderer from its focused entry',
  },
  {
    // 2026-11-27 (3.0, the internal names leave the entries, ADR 0007 row 15): paired Node24.22.3/npm12.0.2: +1 B gzip; reserve kept.
    // 2026-11-27 (3.0, one browser entry and a chunk boundary per public module, ADR 0007 row 46): the row of the structural entry, measured from `/client`: +11 B gzip; reserve kept.
    from: 'payload-live-preview/client',
    symbol: 'morphElement',
    use: 'export const out = morphElement(document.body, document.body, { keyAttributes: [] });',
    gzip: 1_527,
    why: 'the keyed morph alone: the browser entry gives a bundler the morph without the client',
  },
  {
    // 2026-10-04: paired combined 2.1 population/locale integration adds +2467 B gzip; retain 72 B cushion.
    // 2026-10-04 (2.1.0): paired owner/scheduler and bounded v2/locale integration, +2600 B gzip.
    // Node24.19/npm12.0.2, epoch1791096072; retain the original 72 B gzip reserve.
    // 2026-10-04 (2.1.0, epoch1791096072): merger reentrancy and locale recovery +41 B gzip; retain 72 B.
    // 2026-10-24 (2.1.1): `manageCsp: 'full'` keeps `frame-ancestors` when no script carries
    // the nonce, with a development warning. Node24.22.1, same tree with and without it:
    // 58_570 → 58_755, +185 B gzip; retain the 57 B it had.
    // 2026-10-25 (a saved-only route render runs again on Payload's save): Node24.22.1, the same HEAD with and
    // without the change: +139 B gzip; retain the reserve it had.
    // 2026-10-26 (the adapters forward the visibility gate): Node24.22.1, the same HEAD with and without the change: +29 B gzip; retain the reserve it had.
    // 2026-10-26 (LP0808 names the missing boundary): Node24.22.1, the same HEAD with and
    // without the change: +76 B gzip; retain the reserve it had.
    // 2026-10-26 (the merge decision reads rich text by its shape): Node24.22.1, the same HEAD with and
    // without the change: +213 B gzip; retain the reserve it had.
    // 2026-10-26 (the 2.2 review fixes): Node24.22.1, the same HEAD with and
    // without the change: +176 B gzip; retain the reserve it had.
    // 2026-10-28 (format and locale reach the binding): paired, same epoch: +21 B gzip; reserve kept.
    // 2026-10-28 (the renderers write what the element expects): paired, same epoch: +412 B gzip; reserve kept.
    // 2026-10-28 (fidelity escalates again on a new value): paired, same epoch: +244 B gzip; reserve kept.
    // 2026-10-29 (the route renders only for real changes): Node24.22.1, the same HEAD with and without the change: +266 B gzip; retain the reserve it had.
    // 2026-11-05 (2.4.2, a full-mode merge keeps the page's 'unsafe-inline'): paired, same epoch: 62_529 → 62_695, +166 B gzip; reserve kept.
    // 2026-11-05 (2.4.2, the union also reaches the page's own script-src-elem): paired, same epoch: 62_695 → 62_725, +30 B gzip; reserve kept.
    // 2026-11-24 (each strict refusal names its remedy): paired Node22.23.2: 62_734 → 62_849, +115 B gzip; reserve kept.
    // 2026-11-27 (3.0, one module graph, ADR 0007 row 43): paired Node24.22.3/npm12.0.2; -110 B gzip; reserve kept.
    // 2026-11-27 (3.0, one browser entry and a chunk boundary per public module, ADR 0007 row 46): paired Node24.22.3/npm12.0.2: -2 B gzip; reserve kept.
    // 2026-11-29 (3.0, the startup messages name the option at fault and no strict mode): +7 B gzip; reserve kept.
    from: 'payload-live-preview/nextjs',
    symbol: 'createLivePreviewMiddleware',
    use: 'export const out = createLivePreviewMiddleware({});',
    gzip: 59_644,
    why: 'the Next.js middleware without the fragment endpoint: ~2.4 KB gzip less than the whole entry, so a project that registers no fragment ships none of it. It does carry the bootstrap source, because delivery is decided where the script body is built',
  },
  {
    // 2026-10-04: paired combined 2.1 population/locale integration adds +3075 B gzip; retain 80 B cushion.
    // 2026-10-04 (2.1.0, epoch1791096072): merger reentrancy and locale recovery -14 B gzip; retain 80 B.
    // 2026-11-27 (3.0, one module graph, ADR 0007 row 43): paired Node24.22.3/npm12.0.2; +14 B gzip; reserve kept.
    // 2026-11-27 (3.0, one browser entry and a chunk boundary per public module, ADR 0007 row 46): paired Node24.22.3/npm12.0.2: +16 B gzip; reserve kept.
    from: 'payload-live-preview/react',
    symbol: 'useLivePreviewDocument',
    use: 'export const out = useLivePreviewDocument;',
    gzip: 6_383,
    why: 'the hook: the message bus, the origin detector and the merger, and nothing that touches an element (Vite re-bundles unminified, hence above the 4 637 published bytes)',
  },
  {
    // 2026-10-04: paired combined 2.1 population/locale integration adds +3070 B gzip; retain 80 B cushion.
    // 2026-10-04 (2.1.0, epoch1791096072): merger reentrancy and locale recovery -21 B gzip; retain 80 B.
    // 2026-11-27 (3.0, one module graph, ADR 0007 row 43): paired Node24.22.3/npm12.0.2; +17 B gzip; reserve kept.
    // 2026-11-27 (3.0, the internal names leave the entries, ADR 0007 row 15): paired Node24.22.3/npm12.0.2: +2 B gzip; reserve kept.
    // 2026-11-27 (3.0, one browser entry and a chunk boundary per public module, ADR 0007 row 46): paired Node24.22.3/npm12.0.2: +14 B gzip; reserve kept.
    from: 'payload-live-preview/vue',
    symbol: 'useLivePreviewDocument',
    use: 'export const out = useLivePreviewDocument;',
    gzip: 6_270,
    why: 'the composable: the same session as the React hook, with Vue reactivity instead',
  },
  {
    // 2026-11-27 (3.0, one module graph, ADR 0007 row 43): paired Node24.22.3/npm12.0.2; +16 B gzip; reserve kept.
    // 2026-11-27 (3.0, one browser entry and a chunk boundary per public module, ADR 0007 row 46): the row of the plugins entry, measured from `/client`: -34 B gzip; reserve kept.
    from: 'payload-live-preview/client',
    symbol: 'PluginManager',
    use: 'export const out = PluginManager;',
    gzip: 3_299,
    why: 'the plugin manager without the built-in plugins and without the client',
  },
  {
    // 2026-11-24 (the URL builder trims its base in a loop): paired Node22.23.2: 1_263 → 1_277, +14 B gzip; the 5 B stay.
    from: 'payload-live-preview/plugin',
    symbol: 'livePreview',
    use: "export const out = livePreview({ baseUrl: 'https://site.example.com', fallback: '/' });",
    gzip: 1_196,
    why: 'the Payload config transform and URL builder, without Payload itself',
  },
];
