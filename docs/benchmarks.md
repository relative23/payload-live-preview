# Benchmarks

Hot-path timings from `npm run test:bench -- --run` (Vitest bench, jsdom,
Node 24.22.3, 2026-12-05 for 3.0.0-rc.8, on a machine shared with other jobs):
three runs, and each row states the middle one. jsdom is not a
browser — read these as **relative regression signals**, not absolute browser
timings. Refresh this table when touching the cache, scheduler, message bus,
sanitizer, or Lexical renderer.

| Hot path                                          |   ops/sec |     mean |
| ------------------------------------------------- | --------: | -------: |
| `resolveFieldValue` — 4-level nested path         | 8,154,997 |  0.12 µs |
| `diffArray` — 100 items (insert + remove + moves) |   259,732 |   3.9 µs |
| `escapeHtml` — ~2 KB string                       |   138,069 |   7.2 µs |
| No-listener `elementUpdate` path — 300 bindings   |   781,177 |   1.3 µs |
| `lexicalToHtml` — 30 paragraphs with links        |       860 | 1.164 ms |
| `sanitizeHtml` — ~2 KB mixed document             |       594 | 1.684 ms |
| Ordered async token pipeline — 1,000 messages     |       464 | 2.157 ms |
| `ElementCache.buildFromRoot` — 300 bound elements |       826 | 1.210 ms |

A single row moves between runs on this machine. Over the three runs
`sanitizeHtml` measured 577 to 657 ops/sec and `lexicalToHtml` 814 to 921, and
on earlier days the no-listener row has measured anything from 385,367 to
784,553. Re-measure a row that moved before reading it as a regression.

2.5.1 was measured in turn with 3.0.0-rc.8, run by run. Three things differ by
more than the runs do: the cache row (1.2 ms against 2.8 ms), the token pipeline
(2.2 ms against 3.0 ms), and the structural apply further down (0.6 to 0.8 ms
against 1.0 to 1.2 ms). Every other row is within the other line's runs.

Since 2026-12-05 the cache row's sample is the build alone. Until then it built
its page as well, and jsdom's parse of the markup was most of it: about 3.0 ms
of the 5.1 ms the old sample read that day, so the row's earlier figures
(7.8 ms on 2026-11-02) are not this row's. The same file holds two larger
cases this page does not list, 1,000 and 5,000 flat bindings: 3.5 ms and
19.9 ms (2.5.1: 7.9 ms and 40.6 ms). With the page built inside the sample the
larger one read 338 ms, and that was the parser: since the lockfile took
parse5 8.1.1 on 2026-11-25, jsdom 29.1.1 sets `innerHTML` in quadratic time
over the siblings (5,000 `<span>`s: about 350 ms, against about 48 ms with
parse5 8.0.1, the package's code not involved).

`sanitizeHtml` parses markup it rewrote a second time, to confirm that its
output settled (ADR 0016, addendum of 2026-10-02). This document is one the
sanitizer rewrites, so the time doubled: about 0.95 ms before and 2 ms after,
measured back to back on this machine. Clean, canonical markup takes one parse.

Interpretation for a live-editing session: a keystroke triggers field
resolution (~µs), possibly a Lexical render + sanitize (~2.8 ms for a
sizeable rich-text field), and a scheduler flush. Cache building happens
once at startup and after DOM mutations, not per keystroke; 300 bindings
build in ~1.2 ms. Dotted-path lookup validates every
segment as an own, pollution-safe property and still completes in about 0.12 µs.
Each measured representative operation on the per-keystroke path stays comfortably
below a 60 fps frame budget (16.7 ms), even in jsdom, which is substantially slower
than real browser DOM implementations. These isolated measurements do not promise a
whole-update bound for pages that render many expensive bindings in one revision.

## Update-to-paint in a real browser

`npm run test:browser-bench` (Playwright, Chromium, `playwright.bench.config.ts`)
measures the whole chain on the 300 / 1,000 / 5,000-binding scenario pages:
from the host's `postMessage` to the first animation frame after the bound
element changed, one changed field per message. The frame's MutationObserver
supplies the mutation time and the following `requestAnimationFrame` the paint
proxy — the earliest instant the new text can be on screen, not the
compositor's own timestamp. 200 samples per scenario after 20 warm-up
messages; the fixture's debounce is 25 ms.

Whether a sample pays that 25 ms depends on when it arrives. Since 2026-09-07
the first write of a quiet phase skips the window and the rest of the burst
waits for it. Since 2026-09-10 the spec waits out the window between samples,
so every measured message is the first of a quiet phase — a keystroke after a
pause, which is what an editor actually does. It asserts that cadence rather
than assuming it: the smallest gap between two messages must exceed the
fixture's debounce, read from the fixture's own config.

Before that pause the spec sent the next message the instant the previous one
had painted, so the gap was the driver's own round trip — 5 to 30 ms against a
25 ms window. Every sample but the first was therefore a burst message, and on
which side of the window it fell depended on how loaded the machine was. That
is why the 2026-08-27 and 2026-09-07 tables below disagree with each other and
with the one after them: they measured the driver as much as the runtime.

Measured 2026-08-27 on the maintainer host. The fixture sets no
`skipUnchanged`, so it runs under the runtime's default, `true`:

| Bindings |     p50 |     p95 |     max | mutation p95 | budget (p95) |
| -------: | ------: | ------: | ------: | -----------: | -----------: |
|      300 | 18.6 ms | 39.6 ms | 41.2 ms |      22.8 ms |       100 ms |
|    1,000 | 30.3 ms | 44.9 ms | 87.6 ms |      28.1 ms |       100 ms |
|    5,000 | 43.0 ms | 64.3 ms | 83.9 ms |      40.6 ms |       100 ms |

Re-measured 2026-09-07, four runs, on the same host: 27.1–27.4 ms p50 and
34.3–34.7 ms p95 at 300 bindings, 28.8–29.8 / 52.3–52.7 at 1,000, and
42.8–44.1 / 49.0–52.8 at 5,000. One further run, on a cold machine whose driver
round trip ran longer than the 25 ms window, measured 15.3 / 22.5 at 300
bindings — that is the same page with the leading write actually exercised, and
the reason the paragraph above says what the cadence decides.

Re-measured 2026-09-10 on a faster host, with the pause, three runs. The
"before" column is the same host and the same three runs without it, and it is
the spread rather than the median that the pause fixes:

| Bindings | before (3 runs, p50/p95)          | after (3 runs, p50/p95)           |
| -------: | --------------------------------- | --------------------------------- |
|      300 | 13.8/31.0 · 21.2/38.8 · 20.8/38.0 | 9.2/19.2 · 10.0/19.5 · 9.8/19.4   |
|    1,000 | 23.5/36.7 · 24.1/35.5 · 23.5/36.5 | 6.5/12.3 · 5.6/11.6 · 6.4/11.8    |
|    5,000 | 16.4/31.0 · 16.4/30.3 · 16.3/30.2 | 16.0/20.1 · 15.7/19.9 · 16.2/20.3 |

Re-measured 2026-11-02 for 2.3.1, three runs, with the pause (p50/p95 in ms):
300 bindings 6.9/17.3 · 4.7/15.0 · 4.4/13.9, 1,000 bindings 4.4/11.4 ·
5.7/11.8 · 3.5/10.9, and 5,000 bindings 18.7/30.0 · 19.5/33.2 · 21.5/32.3, every
scenario within its 100 ms p95 budget.

Re-measured 2026-12-05 for 3.0.0-rc.8, three runs, with the pause (p50/p95 in
ms): 300 bindings 8.4/18.7 · 9.8/19.2 · 10.6/19.6, 1,000 bindings 5.8/11.4 ·
5.5/12.3 · 5.8/12.9, and 5,000 bindings 19.0/25.1 · 19.8/27.1 · 18.8/25.1, every
scenario within its 100 ms p95 budget. 2.5.1, in turn with it on the same host:
9.0/18.7 · 10.5/19.9 · 9.0/18.6, then 4.0/9.7 · 6.0/11.4 · 6.0/11.2, then
18.2/24.6 · 16.1/21.5 · 18.1/23.8. At 300 bindings the two lines are within
each other's runs. At 1,000 and at 5,000 bindings the middle run of 3.0 read
about 1 ms higher at p95 (12.3 against 11.2, and 25.1 against 23.8), where two
runs of 2.5.1 are up to 3 ms apart: three runs do not say whether that is the
line or the day.

The 5,000-binding row barely moves because its driver round trip was already
longer than the window — those samples were quiet-phase messages by accident,
which is also why that page used to measure _faster_ than the 1,000-binding one.

One caveat on the absolute figures, which the pause did not introduce and does
not fix: the post time is read in the host document and the paint time in the
preview frame, and the two do not share a time origin. The frame's is later by
however long its navigation took — 6.4 ms on this host, and different per
scenario page — so every number here is low by that much. It was inside the
noise while the samples were bursts; at these latencies it is not, and a
mutation p95 can come out negative.

Part of what a message costs grows with the page. Through 2.x every binding was
resolved and compared on every message, even when one field changed
(`skipUnchanged` skipped rendering unchanged bindings, not resolving them). Since
3.0 (`v3.0.0-rc.5` and `rc.6`), `ElementCache` indexes bindings by top-level
field segment, so a steady-state `skipUnchanged` update and the `MergeNeed`
check inspect only the bindings of the changed fields, and populated-binding
and fragment presence are cached per DOM revision. Measured in jsdom on
2026-12-05 for 3.0.0-rc.8 with the frame delivered at once (one changed field
per message, from the post to `afterUpdate`, the median of 60 messages): 0.2 ms
at 300 bindings (2.5.1: 0.4 ms) and 0.3 ms at 1,000 (0.7 ms).

Those pages are flat: one top-level field per binding. A page of blocks is not.
Its document has a few top-level fields and a `layout` whose blocks hold rows,
its bindings name paths inside that group, and a row holds a value the page
does not show. The diff names `layout` for every edit inside it, and under
`subfieldCoverage: 'declared'`, the default since 3.0, the runtime then looks
into the group on every message, to tell an edit the page shows from one it
does not. 2.x did not look: one bound path covered its group.
`tests/benchmarks/one-message.bench.ts` measures both shapes in jsdom with the
frame delivered at once: one changed field per message, from the post to
`afterUpdate`, the mean of at least 200 messages. Three runs each, 2.5.1 with
the same file and `skipUnchanged: true`, in ms. The first three columns were
measured on 2026-12-05, the last three on 2026-12-06 in turn within one minute,
all three on one document: every block there also carries the `blockName` an
admin posts for a block without a name, a member that is `undefined`. The
first three were measured without that member, and so was rc.10 in four runs
on 2026-12-06, which read 0.41 to 0.42 ms and 5.6 to 6.1 ms on the nested
pages:

| Page                               | 2.5.1        | 3.0.0-rc.8   | 3.0.0-rc.9   | 3.0.0-rc.10 | after rc.10  | after rc.10, `'descendant'` |
| ---------------------------------- | ------------ | ------------ | ------------ | ----------- | ------------ | --------------------------- |
| flat: 5,000 fields, each bound     | 5.1 to 5.3   | 4.7 to 4.9   | 3.9 to 4.0   | 3.8 to 3.9  | 3.8 to 3.9   | 3.0 to 3.1                  |
| nested: 6 blocks, 312 bindings     | 0.37 to 0.38 | 1.3          | 0.54 to 0.55 | 0.41        | 0.37 to 0.39 | 0.25 to 0.26                |
| nested: 100 blocks, 5,012 bindings | 6.7 to 6.8   | 10.3 to 10.6 | 7.6 to 8.1   | 5.6 to 5.7  | 4.9 to 5.1   | 4.3 to 4.5                  |

On the nested pages rc.8 was slower than 2.5.1, and by more than the look
needs. It serialised every value it passed to learn that no earlier value stood
there, asked for each group whether anything is bound below it by a pass over
all bound names, and read what the page covers from the binding cache two or
three times per message. Since rc.9 it does none of the three: what it read
from the cache is kept until the page's bindings, the owner scope or the
configured strategies change.

A nested page also has work per binding of the changed field: every binding
below `layout` is read along its path, and the rows on that path are looked up,
whether or not its value changed. Up to rc.9 both steps split the path into its
segments on every message, and each binding's format and locale were serialised
to tell one write from another. Since rc.10 a path's segments are kept from one
message to the next, and that text is kept for the last format and locale,
which most bindings of a message share. The flat page does not show it: there
a message reads the bindings of the one changed field.

The look itself asked at each step whether a value is the one of the message
before, and up to rc.10 it answered by writing both out as JSON: the changed
group once whole, then every block beside the edit. After rc.10 two values that
are plain JSON on both sides are compared member by member, which tells the
blocks beside an edit alike, and the edit apart, without writing either out.
A member that is `undefined` on both sides is alike as well, because JSON
leaves both out: an admin posts one, `blockName`, with every block that has no
name. What JSON writes as something else is still compared by its text.

A group longer than the 64 KiB an identity holds counts as changed on every
message, wherever the edit is, and up to rc.10 both sides were written out
whole to learn that. After rc.10 the walk says so once the members it met are
that long, and writes neither. The `layout` of the large page is such a group,
and the bench measures that page a second time with the edit in a top-level
field beside the blocks: 5.5 to 5.7 ms on rc.10, 5.0 to 5.1 ms after and
4.3 to 4.4 ms with `'descendant'`. One case costs more than it did. A long
value that is short enough for an identity and did not change, compared beside
an edit, is walked and then written once to learn its length, where it was
written twice; the same value with the edit in it is told apart by the walk
alone.

What the default still costs beside `'descendant'` is what it does more on
every message: the look into a changed group, and the pass that names the
fields the page does not bind, which under the default asks of every field of
the message whether the page reaches it only below the top level. Together
0.11 to 0.14 ms per message at 312 bindings, 0.6 to 0.9 ms on the flat page
and 0.4 to 0.7 ms at 5,012 bindings. With the 2.x rule 3.0 is the faster line on
every page of the table; under the default it is at 312 bindings within a few
hundredths of a millisecond of 2.5.1, and faster on the two large pages.

What is left on every page, on both lines, is work over the message's whole
document: the diff against the message before, the snapshot kept for replay,
and the check for fields the page does not bind. The browser figures above do not
resolve a difference of a few tenths of a millisecond: from 1,000 to 5,000
bindings their p50 rises by about 13 ms on 3.0 and by about 12 ms on 2.5.1.

The scheduled deep-quality job runs the browser measurement nightly as a
**trend** and keeps ninety days of reports; it asserts only that every sample
produced a measurement, because timing on a shared runner is not a fact a pull
request should fail on.

## `skipUnchanged` — what a keystroke costs with and without it

`tests/benchmarks/skip-unchanged.bench.ts` (Vitest bench, jsdom): one message
carrying 300 fields of which one changed, on a page with 300 bindings, awaiting
the flush's `afterUpdate`. jsdom's `requestAnimationFrame` is a ~16 ms timer,
so every figure includes that floor; the difference between the columns is the
work.

| Population             | off, mean | on, mean | work removed |
| ---------------------- | --------: | -------: | -----------: |
| 300 text bindings      |   18.6 ms |  16.4 ms |         ~6 × |
| 300 rich-text bindings |   82.4 ms |  18.0 ms |        ~33 × |

Measured 2026-12-05 for 3.0.0-rc.8, the middle of three runs. The last column
takes 16 ms as the floor, and in the text row a tenth of a millisecond in the
"on" column moves it by a quarter, so read it as an order of size. 2.5.1, in
turn with it: 18.9 / 16.5 ms and 81.4 / 18.0 ms. On 2026-11-02, for 2.3.1:
19.3 / 16.6 ms and 95.0 / 19.1 ms.

Two findings from getting these numbers right. The first version of this
bench awaited a `setTimeout(0)` and reported ~1.6 ms in both modes: the
scheduler flushes on `requestAnimationFrame`, so it was timing message dispatch
alone. And the first identity sorted object keys, which allocates a fresh
object per node: 0.685 ms for 300 small Lexical documents against 0.110 ms to
render them — the comparison cost six times the work it was avoiding. Plain
`JSON.stringify` is 0.153 ms for the same 300, and a reordered object simply
counts as changed, which is the safe direction.

## Structural updates: keyed morph versus replace

`tests/benchmarks/hot-paths.bench.ts`, "structural apply — morph versus
replace". Pre-seeded 100-item `<ul>` containers; the sample is one update.
What the morph keeps and what it never crosses is
[ADR 0008 — Keyed morph](architecture/0008-keyed-morph-ownership.md).

| Case                     | replace  | morph    | Δ over three runs |
| ------------------------ | -------- | -------- | ----------------- |
| one of 100 items changed | 0.728 ms | 0.697 ms | −4 % to +1 %      |
| 100 items reordered      | 0.622 ms | 0.608 ms | −5 % to +2 %      |

The morph keeps the live element and edits it; what retention costs on a
changed item is the attribute diff and the child walk. In the three runs of
2026-12-05 (jsdom, 3.0.0-rc.8, the table states the middle run) that cost did
not show: morph and replace stayed within 5 % of each other in both cases, in
either direction. A trend, not a gate. 2.5.1, in turn with it: 1.140 / 1.181 ms
and 1.021 / 1.006 ms. On 2026-11-02, for 2.3.1: 1.185 / 1.280 ms and 1.184 /
1.112 ms; on 2026-08-27: 0.425 / 0.455 ms and 0.357 / 0.361 ms.

## Tree shaking — what one import costs

`npm run test:treeshake` (`scripts/check-tree-shaking.ts`): a one-line consumer
imports one symbol, Vite 8 bundles it against the built package resolved through
`node_modules` (so `exports` and `sideEffects` apply as after `npm install`),
with the minifier Vite picks by default, gzip level 9. Each row is held to the gzip ceiling in the table,
which is `TREE_SHAKING_FIXTURES` in `scripts/tree-shaking-budgets.ts`; a row
more than 2 % under its ceiling is reported, so the ceiling stays close to the
size.

| Consumer imports                                                 | gzip ceiling |
| ---------------------------------------------------------------- | ------------ |
| `escapeHtml` from `payload-live-preview`                         | 223 B        |
| `lexicalToHtml` from `payload-live-preview`                      | 6,420 B      |
| `initLivePreview` from `payload-live-preview`                    | 56,395 B     |
| `generateInlineScript` from `payload-live-preview`               | 58,160 B     |
| `initLivePreview` from `payload-live-preview/client`             | 56,395 B     |
| `lexicalToHtml` from `payload-live-preview/lexical`              | 6,420 B      |
| `morphElement` from `payload-live-preview/client`                | 1,515 B      |
| `createLivePreviewMiddleware` from `payload-live-preview/nextjs` | 64,457 B     |
| `useLivePreviewDocument` from `payload-live-preview/react`       | 6,383 B      |
| `useLivePreviewDocument` from `payload-live-preview/vue`         | 6,270 B      |
| `PluginManager` from `payload-live-preview/client`               | 3,299 B      |
| `livePreview` from `payload-live-preview/plugin`                 | 1,196 B      |

Vite drops what a project does not use inside a file. webpack and Turbopack
take a file whole once one export of it is used, so for them the same gate
reads a second set of rows off `dist`, without a bundler: the chunk an entry
takes a name from and everything that chunk imports, in raw bytes
(`WHOLE_FILE_ROWS` in `scripts/whole-file-budgets.ts`). The build draws a
chunk boundary around every module that defines a public name
(`scripts/chunk-boundaries.ts`), and these rows are what holds it.

| A project takes from `payload-live-preview/client` | raw ceiling |
| -------------------------------------------------- | ----------- |
| `escapeHtml`                                       | 576 B       |
| `highlightPlugin`                                  | 2,310 B     |
| `PluginManager`                                    | 10,240 B    |
| `morphElement`                                     | 5,655 B     |
| `createDocumentSession`                            | 19,700 B    |
| `initLivePreview`                                  | 176,448 B   |

Before this gate existed, every row was 64 KB gzip: the root barrel
did not tree-shake at all. Three causes, all fixed in the same change:

1. esbuild's `keepNames` — implemented with top-level helper statements a
   consumer's bundler cannot prove pure. Name preservation now happens in
   the terser pass with the public allow-list (`scripts/build-dist.ts`), so
   `fn.name` on exported classes and functions is unchanged.
2. Minification in esbuild strips `/* @__PURE__ */` annotations (114 in the
   root bundle) that Rollup needs to drop unused constructions. esbuild now
   only bundles; terser minifies with `preserve_annotations`.
3. Import-time side effects in the library: the built-in renderer table
   (object spreads at module scope), Lexical node registration by
   `register()` calls at import, and an eager `new TextEncoder()`. Each is
   now a pure table or created on first use.

Rollup's `experimentalLogSideEffects` reports no remaining top-level side
effect in the source graph; the gate keeps it that way.
