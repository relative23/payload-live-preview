# Bundle & Tree-Shaking Budget History

Chronological ledger of why each inline, package-entry, tree-shaking, and whole-file byte budget moved.
Moved out of the TypeScript budget modules on 2026-12-02 (`v3.0.0-rc.6`) so contributors never hit ESLint's 600-line file cap when recording a new budget change.

## 2026-12-20 (Vite 8.4.4 and Rolldown 1.5.1)

- **Tree-shaking (`scripts/tree-shaking-budgets.ts`)** — Bundling the same `dist` with Vite 8.4.0 and Rolldown 1.3.4, then 8.4.4 and 1.5.1, reduced the raw sizes by 102 B for the root `generateInlineScript` and 23 B for the plugin’s `livePreview`. Gzip sizes rose from 59_737 to 59_760 B and from 1_191 to 1_197 B. The limits move from 59_755 to 59_778 B and from 1_196 to 1_202 B to preserve the 18 B and 5 B reserves.

## 2026-12-17 (the 3.1.0 version string)

- **Inline runtime (`scripts/bundle-budgets.ts`):** the Version PR for 3.1.0 writes the new version into the inline runtime, and at the same raw and gzip size the default inline script's Brotli row moves from 40_841 (main's build in CI, 4b2456cf) to 40_894 on the Version PR's tree (Node 24.22.3), one byte over its budget. The row's budget moves by the measured `+53` to 40_946; its reserve stays 52 bytes. The route and fragment rows pass on that tree as they stand.

## 2026-12-17 (Astro's swap ends the route work of the page that was left)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** the navigation lifecycle calls the runtime's `leaveRoute` at `astro:after-swap`, which cancels the update still under way, aborts the strategy work and forgets what the route owes (ADR 0004 §10, ADR 0018). Measured against the build of main (7fd2b8fc) at six commit times, Node 24.22.3 (raw / gzip / brotli, the same at every time): default `+172 / +57 / +11` (`147_090 / 46_943 / 40_841`), route `+172 / +183 / +196` (`156_753 / 49_999 / 43_332`), fragments `+172 / +193 / +140` (`162_326 / 51_887 / 44_941`); reserves unchanged. The default, route and fragment profiles rise alike in raw size, so the delivery overhead of the authorized Next.js row stays. The docs' rounded figure for the default script follows: about 144 KiB, 46 KiB gzip.
- **Package entries (`scripts/entry-budgets.ts`):** the five entries that carry the generator `+172` to `+189` raw / `+68` to `+86` gzip / `+107` to `+178` Brotli, `client.js` `+140 / +41 / +29`, `index.js` `+312 / +108 / +1645` (its Brotli row, which fell with the previous entry, comes back: 83_391 to 83_424 over the base's six builds, 84_956 to 85_069 over these six), `ALL_JAVASCRIPT_BUDGET` `+312 / +121 / +242`; the three client bridges that carry the navigation lifecycle (`adapters/nextjs/client.js`, `adapters/nuxt/client.js`, `adapters/sveltekit/client.js`) `+17` raw / `+7` to `+10` gzip / `+4` to `+34` Brotli; each by the top of the six builds against the top of the base's six; reserves kept.
- **Tree-shaking (`scripts/tree-shaking-budgets.ts`):** `initLivePreview` from `payload-live-preview` `+34 B gzip` (`57_506 → 57_540`), `generateInlineScript` `+63` (`59_692 → 59_755`), `initLivePreview` from `payload-live-preview/client` `+35` (`57_516 → 57_551`), `createLivePreviewMiddleware` `+63` (`65_983 → 66_046`); `docs/benchmarks.md` follows.
- **Whole files (`scripts/whole-file-budgets.ts`):** `initLivePreview` from `dist/client.js` `+123 B raw` (`178_988 → 179_111`); `docs/benchmarks.md` follows, and `docs/deployment.md` and `docs/options.md` take the runtime artifact (147 030 B) and the authorized Next.js total (164 745 B).

## 2026-12-16 (a nested array stays in view where a custom element around its slot changes its classes)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** in an array item each nested slot is named by the JSON of its scope (its key and the keys on it and around it) and its place in that scope, which the plan pairs first, apart from the elements around it, and each element around slots, the item included, by the names of those it holds; the morph takes such a name as a key, a protected item is kept only where its name equals the rendered one's, a slot whose nested template is empty is static content to the morph as to the plan, a slot's and a holder's name start with their own key, a slot in or as a protected element takes only its nested template, where the morph keeps it and where the applier moves it, another slot the applier moves takes the morph's attribute rule, a slot whose own key changed gives its rows to the rendered one, and the applier releases the islands an update takes out of the page, of those connected before it (ADR 0008 §12). Measured against the build of main (24749196, whose `pll init` moved no inline row) at six commit times, Node 24.22.3 (raw / gzip / brotli, the same at every time): default `+877 / +319 / +296` (`146_918 / 46_886 / 40_830`), route `+926 / +212 / +153` (`156_581 / 49_816 / 43_136`), fragments `+926 / +195 / +268` (`162_154 / 51_694 / 44_801`); reserves unchanged. The route and the fragment prelude carry the morph, which moves the delivery overhead of the authorized Next.js row (`tests/fixtures/delivery-budgets.ts`) by `+49`.
- **Package entries (`scripts/entry-budgets.ts`):** the five entries that carry the generator `+975` raw / `+251` to `+268` gzip / `+137` to `+189` Brotli, `client.js` `+1032 / +353 / +260`, `fragment.js` `+1032 / +343 / +324`, `index.js` `+2007 / +619 / −1181` (its Brotli row fell from 84_452 to 84_605 over the base's six builds to 83_391 to 83_424 over these six), `ALL_JAVASCRIPT_BUDGET` `+2007 / +611 / +412`, each by the top of the six builds against the top of the base's six; reserves kept (the Brotli rows that move with the commit's time 114 to 137 B over the largest build).
- **Tree-shaking (`scripts/tree-shaking-budgets.ts`):** `initLivePreview` from `payload-live-preview` `+396 B gzip` (`57_110 → 57_506`), `generateInlineScript` `+251` (`59_441 → 59_692`), `initLivePreview` from `payload-live-preview/client` `+398` (`57_118 → 57_516`), `morphElement` `+30` (`2_041 → 2_071`), `createLivePreviewMiddleware` `+256` (`65_727 → 65_983`); `docs/benchmarks.md` follows.
- **Whole files (`scripts/whole-file-budgets.ts`):** `morphElement` from `dist/client.js` `+51 B raw` (`6_722 → 6_773`) and `initLivePreview` `+1032 B` (`177_956 → 178_988`); `docs/benchmarks.md` follows, and `docs/deployment.md` and `docs/options.md` take the runtime artifact (146 858 B) and the authorized Next.js total (164 573 B).

## 2026-12-16 (`pll init` reads no comparison as type arguments, a `public` accessor as unreadable, and a missing manifest as naming nothing)

- **Package entries (`scripts/entry-budgets.ts`):** `doctor-cli.js` `+202` raw, `+83` gzip, `+79` Brotli, the same in nine builds at the commit times of the 2026-12-15 measurement (100_003 / 34_028 / 29_469). The archive by the same raw difference, gzip `+84` (216_942..216_962) and Brotli `+77`, each at the top of the range. No other row moved.

## 2026-12-16 (`pll init` reads type arguments before a call and a function's braced return type, and an escaped option key as unreadable)

- **Package entries (`scripts/entry-budgets.ts`):** `doctor-cli.js` `+189` raw, `+77` gzip, `+67` Brotli, the same in nine builds at the commit times of the 2026-12-15 measurement (99_801 / 33_945 / 29_390). The archive by the same raw difference, gzip `+76` (216_858..216_878) and Brotli `+28`, each at the top of the range. No other row moved.

## 2026-12-16 (`pll init` reads past parentheses only around one whole function, splits no declaration at a regular expression, and names a file whose draft stays)

- **Package entries (`scripts/entry-budgets.ts`):** `doctor-cli.js` `+435` raw, `+118` gzip, `+108` Brotli, the same in nine builds at the commit times of the 2026-12-15 measurement (99_612 / 33_868 / 29_323). The archive by the same raw difference, gzip `+118` (216_782..216_802) and Brotli `+157` at the top of the range. No other row moved.

## 2026-12-16 (`pll init` counts a typed default and a link that leads nowhere as the project's, and names what it wrote before a failure)

- **Package entries (`scripts/entry-budgets.ts`):** `doctor-cli.js` `+344` raw, `+104` gzip, `+53` Brotli, the same in nine builds at the commit times of the 2026-12-15 measurement (99_177 / 33_750 / 29_215); the reading of a module's text moved to its own module, which the bundle joins again. The archive by the same raw difference, gzip `+101` (216_664..216_684) and Brotli `+73` at the top of the range. No other row moved.

## 2026-12-16 (`pll init` reads the whole default export, so a called or comma-joined arrow is no default function)

- **Package entries (`scripts/entry-budgets.ts`):** `doctor-cli.js` `+357` raw, `+132` gzip, `+165` Brotli, the same in nine builds at the commit times of the 2026-12-15 measurement (98_833 / 33_646 / 29_162). The archive by the same raw difference, gzip `+133` (216_563..216_583) and Brotli `+124` at the top of the range (187_764..187_910). No other row moved.

## 2026-12-16 (`pll init` counts a parenthesised arrow as a default function, divides after a postfix operator, and withholds the hook where an option's key is computed)

- **Package entries (`scripts/entry-budgets.ts`):** `doctor-cli.js` `+63` raw, `+21` gzip, `−6` Brotli, the same in nine builds at the commit times of the 2026-12-15 measurement (98_476 / 33_514 / 28_997). The archive by the same raw and gzip difference (216_430..216_450) and Brotli `+19` at the top of the range (187_640..187_786). No other row moved.

## 2026-12-16 (`pll init` reads a regular expression as no string, and a default in parentheses only before an arrow)

- **Package entries (`scripts/entry-budgets.ts`):** `doctor-cli.js` carries the scan of a regular expression literal and the narrower default-function check: `+515` raw, `+260` gzip, `+234` Brotli, the same in nine builds at the commit times of the 2026-12-15 measurement (98_413 / 33_493 / 29_003). The archive by the same raw difference, gzip `+261` (216_409..216_429) and Brotli `+204` at the top of the range (187_621..187_767). No other row moved.

## 2026-12-16 (`pll init` reads the export SvelteKit reads, wires only an authorizer with a default function, and writes a file whole)

- **Package entries (`scripts/entry-budgets.ts`):** `doctor-cli.js` carries the source with its strings blanked, the check of the site's own authorizer for a default function and the write beside the path that is then linked in: `+899` raw, `+357` gzip, `+286` Brotli, the same in nine builds at the commit times of the 2026-12-15 measurement (97_898 / 33_233 / 28_769). The archive by the same raw difference, gzip `+353` (216_148..216_168) and Brotli `+307` at the top of the range (187_417..187_563). No other row moved.

## 2026-12-16 (`pll init` reads `src/env.ts`'s declarations and writes nothing through a link out of the project)

- **Package entries (`scripts/entry-budgets.ts`):** `doctor-cli.js` reads the `defineEnvVars` call of the project's own `src/env.ts` with comments blanked, each name with the module that exports it, and checks a file's folder for a link out of the project before planning and before writing: `+1_918` raw, `+658` gzip, `+541` Brotli, the same in nine builds at the same commit times (96_999 / 32_876 / 28_483). The archive by the same raw difference, gzip `+654` (215_795..215_815) and Brotli `+547` at the top of the range (187_110..187_256). No other row moved.

## 2026-12-16 (`pll init` holds a SvelteKit hook the project's environment does not declare)

- **Package entries (`scripts/entry-budgets.ts`):** `doctor-cli.js` carries the check of the names a SvelteKit hook imports from `$app/env/private` and `$app/env/public` against the project's own `src/env.ts`: `+783` raw, `+255` gzip, `+226` Brotli, the same in nine builds at the same commit times (95_081 / 32_218 / 27_942). The archive by the same raw difference, gzip `+257` (215_141..215_161) and Brotli `+212` at the top of the range (186_563..186_709). No other row moved.

## 2026-12-16 (`pll init` keeps a site's own authorizer)

- **Package entries (`scripts/entry-budgets.ts`):** `doctor-cli.js` carries the check for a folder's index under the quick start's name and the hold on a file that names a module `pll init` did not write: `+857` raw, `+311` gzip, `+263` Brotli, the same in nine builds at the same commit times (94_298 / 31_963 / 27_716). The archive by the same raw difference, gzip `+310` (214_884..214_904) and Brotli `+260` at the top of the range (186_351..186_497). No other row moved.

## 2026-12-16 (`pll init` prints what it must not write)

- **Package entries (`scripts/entry-budgets.ts`):** `doctor-cli.js` carries the two checks `pll init` makes before it writes (a module of the same name under another extension, a package the manifest does not name): `+1_734` raw, `+596` gzip, `+498` Brotli, the same in nine builds at the commit times of the 2026-12-15 measurement (93_441 / 31_652 / 27_453). The archive by the same raw difference, gzip `+595` (214_574..214_594) and Brotli `+486` at the top of the range (186_091..186_237). No other row moved.

## 2026-12-15 (`pll init` writes the README's quick start)

- **Package entries (`scripts/entry-budgets.ts`):** `doctor-cli.js` carries `pll init` and the README extractor it shares with the quick start replay (ADR 0033): `+7_284` raw, `+2_752` gzip, `+2_250` Brotli against CI's row of main 8a29a050 (84_566 / 28_363 / 24_791); the row was the same in nine builds at different commit times. The archive by the same raw and gzip difference; its Brotli row 120 B over the largest of the nine builds (185_605..185_751 before the last `+86` of the CLI, 185_691..185_837 with it). No entry a page loads moved, and the inline, tree-shaking and whole-file rows are unchanged.

## 2026-12-15 (a refresh being aborted asks for no retry)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** `retryAfter` also refuses once its refresh's signal is aborted, which its abort listeners see while the refresh is still the one in flight (ADR 0018, addendum of 2026-12-15). Measured against the build of the commit before at the same commit time, with Node 24.22.3 first on the path (raw / gzip / brotli): default `+6 / +5 / −54` (`146_041 / 46_567 / 40_483`), route `+6 / +5 / −48`, fragments `+6 / +5 / +9`. Each budget moves by the measured difference; reserves unchanged. The docs' rounded figures follow the measurement: the default inline script is about 143 KiB raw and 45 KiB gzip, 48 to 50 KiB gzip with a prelude.
- **Package entries (`scripts/entry-budgets.ts`):** raw and gzip by the measured difference (`+5` to `+11` raw, `+1` to `+13` gzip), `client.js` and `fragment.js` Brotli by theirs (`+40`, `−5`). The Brotli rows of the five adapter entries, `index.js` and the archive were set to the top of 17 builds at 17 commit times plus 120 B.
- **Tree-shaking and whole files (`scripts/tree-shaking-budgets.ts`, `scripts/whole-file-budgets.ts`):** the four imports that carry the runtime by their gzip rise (`+3` to `+4`), the whole-file row of `initLivePreview` by `+5` raw; reserves kept.

## 2026-12-15 (any later route render replaces a held-back one, and a settled refresh asks for no retry)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** every route refresh that starts clears a trailing run a window still holds back, through one helper that the trailing run's own arming uses too, and `retryAfter` arms only while its refresh is the one in flight (ADR 0018, addendum of 2026-12-15). Measured against the build of the commit before at the same commit time, with Node 24.22.3 first on the path (raw / gzip / brotli): default `−3 / +3 / +12` (`146_035 / 46_562 / 40_537`), route `−3 / +2 / −26`, fragments `−3 / +11 / −3`. Each budget moves by the measured difference; reserves unchanged.
- **Package entries (`scripts/entry-budgets.ts`):** raw and gzip by the measured difference (`−3` to `−6` raw, `−4` to `+10` gzip), `client.js` and `fragment.js` Brotli by theirs (`+17`, `+7`). The Brotli rows of the five adapter entries, `index.js` and the archive were set to the top of 17 builds at 17 commit times plus 120 B.
- **Tree-shaking and whole files (`scripts/tree-shaking-budgets.ts`, `scripts/whole-file-budgets.ts`):** the four imports that carry the runtime by their gzip rise (`+1` to `+7`), the whole-file row of `initLivePreview` by `−3` raw; reserves kept.

## 2026-12-15 (a later save's render replaces a held-back one, and a late retry is ignored)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** a save's render clears a trailing run an earlier save's window still holds back, and `retryAfter` arms nothing once its refresh was aborted (ADR 0018, addendum of 2026-12-15). Measured against the build of the commit before at the same commit time, with Node 24.22.3 first on the path (raw / gzip / brotli): default `+70 / +22 / +47` (`146_038 / 46_559 / 40_525`), route `+70 / +19 / +79`, fragments `+70 / +20 / +25`. Each budget moves by the measured difference; reserves unchanged.
- **Package entries (`scripts/entry-budgets.ts`):** raw and gzip by the measured rise (`+70` / `+7` to `+24` for the adapter entries, `+70` / `+16` for `client.js`, `+140` / `+32` for `index.js`, `+140` / `+29` for the archive). `client.js` keeps its Brotli budget: its size moves by up to 86 B between two builds of the same code whose comments differ, because the chunk names it imports hash the source maps. The Brotli rows of the five adapter entries, `index.js` and the archive were set to the top of 17 builds at 17 commit times plus 120 B, and their gzip rows to the top plus 8 B where that was higher (`adapters/sveltekit/index.js`).
- **Tree-shaking and whole files (`scripts/tree-shaking-budgets.ts`, `scripts/whole-file-budgets.ts`):** the four imports that carry the runtime by their gzip rise (`+13` to `+21`), the whole-file row of `initLivePreview` by `+70` raw; reserves kept.

## 2026-12-15 (a save's held-back render runs for the current revision)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** a save's route render that the strategy's window held back now runs for the revision current when the window closes, so a custom strategy sees that revision in its context (ADR 0018, addendum of 2026-12-15). Measured against the build of the commit before at the same commit time, with Node 24.22.3 first on the path (raw / gzip / brotli): default `+23 / +11 / +7` (`145_968 / 46_537 / 40_478`), route `+23 / +14 / +12`, fragments `+23 / +12 / −4`. Each budget moves by the measured difference; reserves unchanged.
- **Package entries (`scripts/entry-budgets.ts`):** raw and gzip by the measured rise (`+23` / `+11` to `+17` for the adapter entries, `+25` / `+11` for `client.js`, `+48` / `+28` for `index.js`, `+48` / `+26` for the archive). The Brotli rows of the five adapter entries, `index.js` and the archive were set to the top of 17 builds at 17 commit times plus 120 B.
- **Tree-shaking and whole files (`scripts/tree-shaking-budgets.ts`, `scripts/whole-file-budgets.ts`):** the four imports that carry the runtime by their gzip rise (`+7` to `+18`), the whole-file row of `initLivePreview` by `+25` raw; reserves kept.

## 2026-12-15 (a save after an unbound edit renders the route once more)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** a save's route render now waits for one more save where an unbound edit came since the last save's render, because Payload saves an edit that reached its form during a save only in the next one; and a save's render held back by the strategy's one-second window still runs when a newer revision comes (ADR 0018, addendum of 2026-12-15). Measured against the build of the commit before at the same commit time (raw / gzip / brotli): default `+257 / +66 / −69` (`145_945 / 46_526 / 40_471`), route `+257 / +63 / +15` (`155_559 / 49_564 / 42_864`), fragments `+257 / +71 / +35` (`161_132 / 51_451 / 44_547`). Raw and gzip rise by the measured difference, Brotli by the rise where there is one; reserves unchanged.
- **Package entries (`scripts/entry-budgets.ts`):** raw by the measured rise (`+257` for the adapter entries, `+234` for `client.js`, `+491` for `index.js` and the archive), gzip by the largest rise over three commit times (`+53` to `+126`), `client.js` Brotli by its rise (`+81`). The Brotli rows of the five adapter entries, `index.js` and the archive were set to the top of eight builds at eight commit times plus 120 B, or kept where the old budget was higher.
- **Tree-shaking and whole files (`scripts/tree-shaking-budgets.ts`, `scripts/whole-file-budgets.ts`):** the four imports that carry the runtime by their gzip rise (`+63` to `+77`), the whole-file row of `initLivePreview` by `+234` raw; reserves kept.

## 2026-12-15 (an array item that goes moves no other)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** the applier that commits an array update placed the items in their order and removed what no value paired with afterwards, so every item after a removed one was moved (ADR 0008 §11). It now removes those first. Measured against the build of 3.0.1 (f190ea61) at the same commit time (raw / gzip / brotli): default `+11 / +4 / +31` (`145_688 / 46_460 / 40_540`), route `+11 / +6 / −17` (`155_302 / 49_501 / 42_849`), fragments `+11 / +4 / +53` (`160_875 / 51_380 / 44_512`). The route and fragment reserves are unchanged. The default row's Brotli reserve goes back to the 34 B it had on 2026-12-14: the version string 3.0.1 had taken 32 of them, and a Version PR moves it again.

## 2026-12-14 (siblings without a key pair in order)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** the morph paired siblings without a key by position and looked one element ahead, so a conditional element that went away cost every sibling after it its pair, and with it what the editor had typed there and what a script had put there (ADR 0008 §11). It now pairs them as two lists in one order, the alike ones first and by their attribute values and the text the server wrote where that leaves a choice, and removes what has no pair before it places anything; an array item puts a nested slot back where the element around it was replaced, and hands the items to the new slot where the slot itself is replaced. Measured against the build of the commit before (raw / gzip / brotli): default `+1_178 / +516 / +451` (`145_677 / 46_456 / 40_477`), route `+2_244 / +909 / +730` (`155_291 / 49_495 / 42_862`), fragments `+2_247 / +924 / +696` (`160_864 / 51_376 / 44_424`); reserves unchanged. The route and the fragment prelude carry a second copy of the morph, as they did before, which also moves the delivery overhead of the authorized Next.js row (`tests/fixtures/delivery-budgets.ts`) by `+1069`.
- **Package entries (`scripts/entry-budgets.ts`):** the five entries that carry the generator `+3_313 raw / +1130 to +1185 gzip`, `client.js` `+1177 / +537 / +371 brotli`, `fragment.js` `+1177 / +529 / +480`, `index.js` `+4_490 / +1_689`, `ALL_JAVASCRIPT_BUDGET` `+4_490 / +1_714`. The seven Brotli rows that move with the commit's time are set again 120 B over the largest of nine builds of this form at different times (72 to 121 B between the smallest and the largest): `63_162`, `56_015`, `60_953`, `62_129`, `61_721`, `84_486`, `183_435`.
- **Tree-shaking (`scripts/tree-shaking-budgets.ts`):** `initLivePreview` from `payload-live-preview` `+613 B gzip` (`56_395 → 57_008`), `generateInlineScript` from `payload-live-preview` `+1165 B gzip` (`58_160 → 59_325`), `initLivePreview` from `payload-live-preview/client` `+620 B gzip` (`56_395 → 57_015`), `morphElement` from `payload-live-preview/client` `+526 B gzip` (`1_515 → 2_041`), `createLivePreviewMiddleware` from `payload-live-preview/nextjs` `+1157 B gzip` (`64_457 → 65_614`); reserves kept.
- **Whole files (`scripts/whole-file-budgets.ts`):** `morphElement` from `dist/client.js` `+1067 B raw` (`5_655 → 6_722`) and `initLivePreview` `+1177 B` (`176_448 → 177_625`); `docs/benchmarks.md` follows.

## 2026-12-08 (`pll migrate` lists an `import()` that is not awaited and a held module it cannot read whole)

- **Package entries (`scripts/entry-budgets.ts`):** the change below read a member off an `import()` that is not awaited as a name of the module (`import('…').then(…)` decided by `then`), took a name that holds the module and is exported, or of which the script reads no member, as taking no name, and decided such a name in the script of a component file by the script alone, whose template reads it too, so each went to `payload-live-preview/client` without a line. Each is listed and left now. Measured against the build of the commit before at the same commit time (raw / gzip / brotli): `doctor-cli.js` `+178 / +79 / +90` (`84_443 / 28_315 / 24_897 → 84_621 / 28_394 / 24_987`), `ALL_JAVASCRIPT_BUDGET` `+178 / +81` (`581_653 / 209_436 → 581_831 / 209_517`), its Brotli row set again 120 B over the largest of nine builds at different times (`181_826` to `181_930`: `182_050`). No other row moved.

## 2026-12-08 (`pll migrate` reads what a `require()` takes from the core entry)

- **Package entries (`scripts/entry-budgets.ts`):** `move-core-entry` took every `require()`, every `import()` and every namespace import as the module taken whole and sent it to `payload-live-preview/client`, a destructured `require()` of `bind` included, which `/client` does not export. It now reads the pattern such a call is destructured into, a member read off the call and the members read off a name that holds the module, and lists a place whose names it cannot read. Measured against a build of the commit before at the same commit time (raw / gzip / brotli): `doctor-cli.js` `+1_505 / +364 / +319` (`82_938 / 27_951 / 24_578 → 84_443 / 28_315 / 24_897`; the row does not move with the commit's time), `ALL_JAVASCRIPT_BUDGET` `+1_505 / +362` (`580_148 / 209_074 → 581_653 / 209_436`), its Brotli row set 120 B over the largest of nine builds at different times (`181_757` to `181_861`: `181_981`). No other row moved: the codemods are in the binary alone, and `client.js` and `index.js` measure what they did.

## 2026-12-06 (a walk keeps its count when a member read compares in turn)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** the walk of the entries below counts what it met in three variables of the module, and a comparison begun by code that a member read runs set them to nothing and left its own totals in them: two equal values of 66 KiB were told unchanged where the released comparison counts them as changed, and a short unchanged value changed. `sameValue` keeps the three as it found them and sets them back when its walk is done. Measured against the build of the commit before (raw / gzip / brotli): default `+41 / +27 / −42` (`144_505 / 45_946 / 39_940`), route `+41 / +34 / +52` (`153_053 / 48_594 / 42_140`), fragments `+41 / +30 / +44` (`158_623 / 50_460 / 43_729`). Each budget moves by its measured difference; every reserve unchanged.
- **Package entries (`scripts/entry-budgets.ts`):** the five entries that carry the generator `+41 raw / +23 to +36 gzip`, `client.js` `+39 / +16 / −77 brotli`, `index.js` `+80 / +45`, `ALL_JAVASCRIPT_BUDGET` `+80 / +57`. The seven Brotli rows that move with the commit's time are set again 120 B over the largest of 17 builds of this form at different times (93 to 157 B between the smallest and the largest): `62_373`, `55_186`, `60_138`, `61_342`, `60_895`, `83_582`, `181_678`; one gzip row is raised to 8 B over its largest (`72_887`).
- **Tree-shaking (`scripts/tree-shaking-budgets.ts`):** `initLivePreview` from the root `+20 B gzip` (`56_375 → 56_395`) and from `payload-live-preview/client` `+14 B` (`56_381 → 56_395`), `generateInlineScript` `+28 B` (`58_132 → 58_160`), `createLivePreviewMiddleware` from `payload-live-preview/nextjs` `+26 B` (`64_431 → 64_457`); reserves kept.
- **Whole files (`scripts/whole-file-budgets.ts`):** `initLivePreview` from `dist/client.js` `+39 B raw` (`176_409 → 176_448`); `docs/benchmarks.md` follows.

## 2026-12-06 (a value that throws when it is read is left to the identities)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** the walk of the entries below reads a value's members, its `toJSON` and its prototype before the identities are asked, and what such a read throws left the comparison, where the released one writes the value out inside a `try` and counts it as changed. `sameValue` runs the walk inside a `try` and leaves what it throws to the identities. Measured against the build of the commit before (raw / gzip / brotli): default `+13 / +6 / +76` (`144_464 / 45_919 / 39_982`), route `+13 / +7 / −6` (`153_012 / 48_560 / 42_088`), fragments `+13 / +6 / +17` (`158_582 / 50_430 / 43_685`). Each budget moves by its measured difference; every reserve unchanged.
- **Package entries (`scripts/entry-budgets.ts`):** the five entries that carry the generator `+13 raw / +6 to +11 gzip`, `client.js` `+11 / +8 / +68 brotli`, `index.js` `+24 / +9`, `ALL_JAVASCRIPT_BUDGET` `+24 / +17`. The seven Brotli rows that move with the commit's time are set again 120 B over the largest of 17 builds of this form at different times (89 to 176 B between the smallest and the largest): `62_335`, `55_205`, `60_155`, `61_306`, `60_901`, `83_581`, `181_626`; their gzip rows keep 8 B and more over their largest.
- **Tree-shaking (`scripts/tree-shaking-budgets.ts`):** `initLivePreview` from the root `+7 B gzip` (`56_368 → 56_375`) and from `payload-live-preview/client` `+9 B` (`56_372 → 56_381`), `generateInlineScript` `+6 B` (`58_126 → 58_132`), `createLivePreviewMiddleware` from `payload-live-preview/nextjs` `+1 B` (`64_430 → 64_431`); reserves kept.
- **Whole files (`scripts/whole-file-budgets.ts`):** `initLivePreview` from `dist/client.js` `+11 B raw` (`176_398 → 176_409`); `docs/benchmarks.md` follows.

## 2026-12-06 (two members that are `undefined` are told alike)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** the walk of the entries below left a member that is `undefined` to the identities, and an admin posts one, `blockName`, with every block that has no name (`@payloadcms/ui`, `addFieldStatePromise`, read in 3.94.2 and 4.0.0-beta.12): each such block was walked and then written out twice, and on blocks of that shape one message took 0.40 ms at 312 bindings where rc.10 takes 0.41 to 0.42 ms. `toldAlike` tells two members that are `undefined` alike, as JSON leaves both out, and counts nothing for the key of one (0.38 ms). Measured against the build of the commit before (raw / gzip / brotli): default `+56 / +12 / +9` (`144_451 / 45_913 / 39_906`), route `+56 / +16 / +80` (`152_999 / 48_553 / 42_094`), fragments `+56 / +13 / −56` (`158_569 / 50_424 / 43_668`). Each budget moves by its measured difference; every reserve unchanged.
- **Package entries (`scripts/entry-budgets.ts`):** the five entries that carry the generator `+56 raw / +6 to +13 gzip`, `client.js` `+56 / +8 / −2 brotli`, `index.js` `+112 / +22`, `ALL_JAVASCRIPT_BUDGET` `+112 / +21`. The seven Brotli rows that move with the commit's time are set again 120 B over the largest of 17 builds of this form at different times (75 to 155 B between the smallest and the largest): `62_333`, `55_175`, `60_136`, `61_324`, `60_872`, `83_557`, `181_633`; three gzip rows are raised to 8 B over their largest (`65_734`, `73_351`, `72_855`).
- **Tree-shaking (`scripts/tree-shaking-budgets.ts`):** `initLivePreview` from the root `+18 B gzip` (`56_350 → 56_368`) and from `payload-live-preview/client` `+15 B` (`56_357 → 56_372`), `generateInlineScript` `+14 B` (`58_112 → 58_126`), `createLivePreviewMiddleware` from `payload-live-preview/nextjs` `+17 B` (`64_413 → 64_430`); reserves kept.
- **Whole files (`scripts/whole-file-budgets.ts`):** `initLivePreview` from `dist/client.js` `+56 B raw` (`176_342 → 176_398`); `docs/benchmarks.md` follows.

## 2026-12-06 (a value too long for an identity is told changed without writing it)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** a walk whose text estimate had passed the bound could no longer tell two values alike and went on over up to 65,536 members before both were written out (the review of the pull request named it; a `layout` of 100 blocks, 255 kB, that did not change compared in 0.82 ms where the released module takes 0.46 ms, and one message on the page of 5,012 bindings with the edit beside the blocks took 6.0 to 6.3 ms against 5.8 to 6.0 ms). `toldAlike` keeps a length the newer side's text is sure to reach and answers "changed" once it is past the limit, with neither side written (0.15 ms for that `layout`), and `sameValue` writes one of two values told alike, not both. Measured against the build of the commit before (raw / gzip / brotli): default `+123 / +49 / −35` (`144_395 / 45_901 / 39_897`), route `+123 / +55 / +28` (`152_943 / 48_537 / 42_014`), fragments `+123 / +49 / +103` (`158_513 / 50_411 / 43_724`). Each budget moves by its measured difference; every reserve unchanged.
- **Package entries (`scripts/entry-budgets.ts`):** the five entries that carry the generator `+123 raw / +48 to +54 gzip`, `client.js` `+102 / +40 / +56 brotli`, `index.js` `+225 / +92`, `ALL_JAVASCRIPT_BUDGET` `+225 / +76`. The Brotli rows of the five adapter entries, of `index.js` and of the archive are no longer moved by the difference of two builds: at the same raw size they move with the commit's time, because the hashed chunk names change with the stamp (143 to 161 B between the smallest and the largest of 40 builds of the commit before, 94 to 168 B over 17 builds of this one; the inline rows and the other entries do not move). A pull request is built at its merge commit's time, and the build of the commit before failed there by 10 B in `adapters/astro/middleware-entry.js`, whose reserve of 103 B over one local build was under the range. Each of the seven rows is set 120 B over the largest of the 17 builds (`62_344`, `55_215`, `60_112`, `61_294`, `60_859`, `83_525`, `181_602`), and the Nuxt entry's gzip row 8 B over its largest (`73_337`).
- **Tree-shaking (`scripts/tree-shaking-budgets.ts`):** `initLivePreview` from the root `+34 B gzip` (`56_316 → 56_350`) and from `payload-live-preview/client` `+43 B` (`56_314 → 56_357`), `generateInlineScript` `+52 B` (`58_060 → 58_112`), `createLivePreviewMiddleware` from `payload-live-preview/nextjs` `+49 B` (`64_364 → 64_413`); reserves kept.
- **Whole files (`scripts/whole-file-budgets.ts`):** `initLivePreview` from `dist/client.js` `+102 B raw` (`176_240 → 176_342`); `docs/benchmarks.md` follows.

## 2026-12-06 (the walk lists the older group after the members)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** the walk of the entries below listed the keys of both groups before it read a member; the older side's list is needed only once every member met its partner (the review of the pull request named the lists of a group wider than a walk may meet; on one group of 65,536 members a changed member compared in 9.9 ms and in 5.1 ms now, an unchanged group in 26.5 ms and 21.3 ms, of which 14.2 ms are the two JSON texts). `toldAlike` lists the older group after its loop. Measured against the build of the commit before (raw / gzip / brotli; the inline rows read the same in a build at that commit's stamp): default `+2 / −3 / +77` (`144_272 / 45_852 / 39_932`), route `+2 / −3 / +7` (`152_820 / 48_482 / 41_986`), fragments `+2 / −3 / +12` (`158_390 / 50_362 / 43_621`). Each budget moves by its measured difference; every reserve unchanged.
- **Package entries (`scripts/entry-budgets.ts`):** the five entries that carry the generator `+2 raw / −2 to +3 gzip`, `client.js` `+2 / 0`, `index.js` `+4 / −5`, `ALL_JAVASCRIPT_BUDGET` `+4 / +5`; Brotli by the measured difference.
- **Tree-shaking (`scripts/tree-shaking-budgets.ts`):** `initLivePreview` from the root `+6 B gzip` (`56_310 → 56_316`) and from `payload-live-preview/client` `+8 B` (`56_306 → 56_314`), `generateInlineScript` `−2 B` (`58_062 → 58_060`), `createLivePreviewMiddleware` from `payload-live-preview/nextjs` `−3 B` (`64_367 → 64_364`); `docs/benchmarks.md` follows.
- **Whole files (`scripts/whole-file-budgets.ts`):** `initLivePreview` from `dist/client.js` `+2 B raw` (`176_238 → 176_240`); `docs/benchmarks.md` follows.

## 2026-12-06 (the walk reads no member past the values it may meet)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** the walk of the entry below counted the values it met and answered nothing past 65,536 of them, but its loops went on over the rest of a list or a group, each further member read and answered with nothing (the review of the pull request named it; an unchanged list of a million values compared in 13.2 ms where the two JSON texts alone take 5.3 to 5.5, and in 6.4 ms now). Each loop of `toldAlike` asks before it reads a member, and the check at the walk's entry is gone. Measured against the build of the commit before at the same stamp (raw / gzip / brotli): default `+22 / +5 / −79` (`144_270 / 45_855 / 39_855`), route `+22 / +6 / −4` (`152_818 / 48_485 / 41_979`), fragments `+22 / +5 / −130` (`158_388 / 50_365 / 43_609`). Each budget moves by its measured difference; every reserve unchanged.
- **Package entries (`scripts/entry-budgets.ts`):** the five entries that carry the generator `+22 raw / −4 to +6 gzip`, `client.js` `+16 / +9`, `index.js` `+38 / +11`, `ALL_JAVASCRIPT_BUDGET` `+38 / +19`; Brotli by the measured difference. One reserve is raised: the SvelteKit entry's Brotli row to 120 B over the build (`60_787`; it was 43 B), because the commit's time moves the row.
- **Tree-shaking (`scripts/tree-shaking-budgets.ts`):** `initLivePreview` from the root `+10 B gzip` (`56_300 → 56_310`) and from `payload-live-preview/client` `+8 B` (`56_298 → 56_306`), `generateInlineScript` `+5 B` (`58_057 → 58_062`), `createLivePreviewMiddleware` from `payload-live-preview/nextjs` `+7 B` (`64_360 → 64_367`); `docs/benchmarks.md` follows.
- **Whole files (`scripts/whole-file-budgets.ts`):** `initLivePreview` from `dist/client.js` `+16 B raw` (`176_222 → 176_238`); `docs/benchmarks.md` follows.

## 2026-12-06 (the declared look tells plain content alike without writing it out)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** `src/runtime/core/update/subfield-coverage.ts` compares two values that are plain JSON member by member before it asks for their identities (`toldAlike`, with the two checks of what JSON writes as itself, a count of values and a bound on the length of the JSON text). Measured against the parent's build (main `0da41c26`) with Node 24.22.3 (raw / gzip / brotli): default `+936 / +283 / +277` (`143_312 / 45_567 / 39_657 → 144_248 / 45_850 / 39_934`), route `+936 / +286 / +265` (`151_860 / 48_193 / 41_718 → 152_796 / 48_479 / 41_983`), fragments `+936 / +275 / +376` (`157_430 / 50_085 / 43_363 → 158_366 / 50_360 / 43_739`). Each budget rises by its measured difference with its reserve unchanged, but for two Brotli rows set to 120 B over the commit's build, because the commit's time moves them: default `40_054` (the reserve was 74 B), route `42_103` (115 B). The walk's own check of an object literal stays: taking `isPlainObject` from `core/protocol/message-guards.ts` saved 85 B raw here and moved 351 B into the React and Vue entries and the document session's whole-file row, because the bundler then shares that module's chunk.
- **Package entries (`scripts/entry-budgets.ts`):** the five entries that carry the generator `+936 raw / +289 to +315 gzip`, `client.js` `+933 / +348`, `index.js` `+1_869 / +591` (the walk as a module and in the generator), and `ALL_JAVASCRIPT_BUDGET` `+1_869 / +574` (`577_734 / 208_261 → 579_603 / 208_835`). Brotli by the measured difference; every reserve unchanged.
- **Tree-shaking (`scripts/tree-shaking-budgets.ts`):** `initLivePreview` from the root `+326 B gzip` (`55_974 → 56_300`) and from `payload-live-preview/client` `+320 B` (`55_978 → 56_298`), `generateInlineScript` `+270 B` (`57_787 → 58_057`), `createLivePreviewMiddleware` from `payload-live-preview/nextjs` `+276 B` (`64_084 → 64_360`); `docs/benchmarks.md` follows.
- **Whole files (`scripts/whole-file-budgets.ts`):** `initLivePreview` from `dist/client.js` `+933 B raw` (`175_289 → 176_222`); `docs/benchmarks.md` follows.

## 2026-12-05 (a path's segments and a binding's format text are kept between messages)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** `src/runtime/core/update/field-value.ts` keeps the segments of a dotted path (`pathSegments`, a `Map` held to 20,000 paths) and the text of the last format and locale a binding's identity was written with; `moved-rows.ts` reads the kept segments. Measured against the parent's build with Node 24.22.3 (raw / gzip / brotli): default `+154 / +75 / +56` (`143_157 / 45_492 / 39_551 → 143_311 / 45_567 / 39_607`), route `+154 / +77 / +57` (`151_705 / 48_116 / 41_655 → 151_859 / 48_193 / 41_712`), fragments `+154 / +67 / +117` (`157_275 / 50_018 / 43_332 → 157_429 / 50_085 / 43_449`). Budgets `143_326 / 45_586 / 39_731`, `151_881 / 48_210 / 41_833` and `157_466 / 50_115 / 43_571`: every reserve unchanged. `tests/unit/bundle-budgets.test.ts` and the byte counts the docs pin follow.
- **Package entries (`scripts/entry-budgets.ts`):** the five entries that carry the generator `+154 raw / +78 to +87 gzip`, `client.js` `+165 / +85`, `index.js` `+319 / +153`, `fragment.js` `0 / +1` (it names a chunk whose hashed name changed), and `ALL_JAVASCRIPT_BUDGET` `+319 / +153` (`577_477 / 208_152 → 577_796 / 208_305`). Brotli by the measured difference; every reserve unchanged.
- **Tree-shaking (`scripts/tree-shaking-budgets.ts`):** `initLivePreview` from the root `+94 B gzip` (`55_880 → 55_974`) and from `payload-live-preview/client` `+81 B` (`55_897 → 55_978`), `generateInlineScript` `+88 B` (`57_699 → 57_787`), `createLivePreviewMiddleware` from `payload-live-preview/nextjs` `+89 B` (`63_995 → 64_084`); `docs/benchmarks.md` follows.
- **Whole files (`scripts/whole-file-budgets.ts`):** `initLivePreview` from `dist/client.js` `+165 B raw` (`175_124 → 175_289`); `docs/benchmarks.md` follows.

## 2026-12-05 (the paths above a name are built on first use)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** `src/runtime/core/update/unbound-fields.ts` builds the set of paths above every bound name and cover when the first question about a path comes, where it built it with the coverage. Measured against the parent's build (main `741e7e95`) with Node 24.22.3 (raw / gzip / brotli): default `+32 / +22 / 0` (`143_125 / 45_470 / 39_551 → 143_157 / 45_492 / 39_551`), route `+32 / +24 / −57` (`151_673 / 48_092 / 41_712 → 151_705 / 48_116 / 41_655`), fragments `+32 / +25 / −24` (`157_243 / 49_993 / 43_356 → 157_275 / 50_018 / 43_332`). Budgets `143_172 / 45_511 / 39_675`, `151_727 / 48_133 / 41_776` and `157_312 / 50_048 / 43_454`: the raw and gzip reserves unchanged; Brotli set to about 121 B over this build on the route and fragment rows, where the release commit's timestamp had left 35 B and 89 B. `tests/unit/bundle-budgets.test.ts` and the byte counts the docs pin follow.
- **Package entries (`scripts/entry-budgets.ts`):** the five entries that carry the generator `+32 raw / +22 to +30 gzip`, `client.js` `+35 / +23`, `index.js` `+67 / +48`, and `ALL_JAVASCRIPT_BUDGET` `+67 / +38` (`577_410 / 208_114 → 577_477 / 208_152`). Brotli by the measured difference; every row keeps more than 130 B over this build.
- **Tree-shaking (`scripts/tree-shaking-budgets.ts`):** `initLivePreview` from the root `+17 B gzip` (`55_863 → 55_880`) and from `payload-live-preview/client` `+15 B` (`55_882 → 55_897`), `generateInlineScript` `+24 B` (`57_675 → 57_699`), `createLivePreviewMiddleware` from `payload-live-preview/nextjs` `+25 B` (`63_970 → 63_995`); `docs/benchmarks.md` follows.
- **Whole files (`scripts/whole-file-budgets.ts`):** `initLivePreview` from `dist/client.js` `+35 B raw` (`175_089 → 175_124`); `docs/benchmarks.md` follows.

## 2026-12-05 (the page's coverage is kept between messages)

- **Inline runtime (`scripts/bundle-budgets.ts`, `scripts/bundle-prelude-budgets.ts`):** `src/runtime/core/update/unbound-fields.ts` keeps the coverage it read from the cache until the cache changes and answers whether anything is bound below a path from a set, and `subfield-coverage.ts` answers for a missing previous value before it serialises anything. Measured against the parent's build with Node 24.22.3 (raw / gzip / brotli): default `+350 / +139 / +124` (`142_775 / 45_331 / 39_430 → 143_125 / 45_470 / 39_554`), route `+350 / +129 / +132` (`151_323 / 47_963 / 41_494 → 151_673 / 48_092 / 41_626`), fragments `+350 / +143 / +179` (`156_893 / 49_850 / 43_144 → 157_243 / 49_993 / 43_323`). Budgets `143_140 / 45_489 / 39_675`, `151_695 / 48_109 / 41_747` and `157_280 / 50_023 / 43_445`: the raw and gzip reserves unchanged, about 121 B on Brotli over this build. `tests/unit/bundle-budgets.test.ts` and the byte counts the docs pin follow.
- **Package entries (`scripts/entry-budgets.ts`):** the five entries that carry the generator `+350 raw / +129 to +152 gzip`, `client.js` `+364 / +135`, `index.js`, which carries both, `+714 / +260`, and `ALL_JAVASCRIPT_BUDGET` `+714 / +254` (`576_696 / 207_860 → 577_410 / 208_114`). Brotli by the measured difference, and 120 B over this build where that left less (`adapters/astro/middleware-entry.js`, `adapters/nextjs/index.js`, `client.js`).
- **Tree-shaking (`scripts/tree-shaking-budgets.ts`):** `initLivePreview` from the root `+153 B gzip` (`55_710 → 55_863`) and from `payload-live-preview/client` `+162 B` (`55_720 → 55_882`), `generateInlineScript` `+145 B` (`57_530 → 57_675`), `createLivePreviewMiddleware` from `payload-live-preview/nextjs` `+145 B` (`63_825 → 63_970`); `docs/benchmarks.md` follows.
- **Whole files (`scripts/whole-file-budgets.ts`):** `initLivePreview` from `dist/client.js` `+364 B raw` (`174_725 → 175_089`); `docs/benchmarks.md` follows.

## 2026-12-05 (the refusal of another copy's context is named)

- **Adapter entries (`scripts/entry-budgets.ts`):** `src/adapters/shared/authorize-hook.ts` warns once where the hook hands back a context of another copy of the package, and brings `runtime/types/dev-warning.ts` into the one closure that did not hold it. Measured with Node 24.22.3 in two steps (raw / gzip / brotli): the warning against the rows of the entry below, then the look that cannot fail the request (`new Object()`, `try`) against the warning, `+26` raw in each of the five entries and in the archive, gzip where it rose, Brotli left where it is. `adapters/astro/index.js` `+498 / +194 / +152` and `+26 / +3 / 0` (`233_574 / 73_767 / 61_802`), `adapters/astro/middleware-entry.js` `+900 / +343 / +217` and `+26 / 0 / 0` (`207_126 / 65_138 / 54_617`), `adapters/nextjs/index.js` `+498 / +186 / +111` and `+26 / +1 / 0` (`225_184 / 71_318 / 59_531`), `adapters/nuxt/index.js` `+498 / +203 / +154` and `+26 / +1 / 0` (`229_609 / 72_729 / 60_804`), `adapters/sveltekit/index.js` `+498 / +182 / +152` and `+26 / +5 / 0` (`228_259 / 72_217 / 60_352`), `ALL_JAVASCRIPT_BUDGET` `+530 / +222 / +180` and `+26 / 0 / 0` (`576_696 / 207_860 / 180_630`). With the entry below, each row stands at main `9d77797d`'s budget plus the measured differences, and keeps the reserve it had.
- **Tree-shaking (`scripts/tree-shaking-budgets.ts`):** `createLivePreviewMiddleware` from `payload-live-preview/nextjs` `+170 B gzip` for the warning and `+15 B` for the look (`63_640 → 63_825`); `docs/benchmarks.md` follows. No other row moves.

## 2026-12-05 (`withLivePreview()` takes a config annotated with Next's `NextConfig`)

- **Next.js entry (`scripts/entry-budgets.ts`):** the wrapper hands back a list where the config's own `headers()` returns a list, and a promise where that returns one, in place of an `async` function. Measured against main `9d77797d` with Node 24.22.3: `adapters/nextjs/index.js` `+40 raw / +11 gzip` (`224_620 / 71_120 → 224_660 / 71_131`), `ALL_JAVASCRIPT_BUDGET` `+40 raw / +18 gzip` (`576_100 / 207_620 → 576_140 / 207_638`). Brotli stays where it is: rows whose raw size did not change moved by up to 21 B with the commit the build is stamped with, and the Next.js row's 78 B are inside its reserve.

## 2026-12-03 (`v3.0.0-rc.6`, `@vitejs/plugin-vue` 6.1+ Rollup environment shim)

- **Nuxt module (`scripts/entry-budgets.ts`):** `adapters/nuxt/module.js` rises `+409 raw / +166 gzip / +169 brotli` (`5_106 / 2_083 / 1_963 → 5_515 / 2_249 / 2_132`; `ALL_JAVASCRIPT_BUDGET` `573_970 / 206_900 / 179_700 → 574_379 / 207_074 / 179_879`) to wrap `load` and `transform` in `fragmentComponentPlugins()` with a Rollup `this.environment` context shim for `@vitejs/plugin-vue@6.1.1+` inside Nitro.

## 2026-12-02 (`v3.0.0-rc.6`, pre-GA hardening, opt-in preludes, Vue SFC annotator)

- **Opt-in runtime preludes (`auto-bind.generated.ts`, `hydration-{react,vue,sveltekit,manual}.generated.ts`):** `RUNTIME_SOURCE` drops from 147 616 to 141 837 raw bytes (−5 779 B raw; default inline script −5 880 B raw, −2 090 B gzip, −1 933 B brotli). Default inline script budget moves to `142_008 / 45_083 / 39_341` (measured `141_897 / 45_029 / 39_208`); route inline profile to `150_500 / 47_674 / 41_423` (measured `150_393 / 47_619 / 41_233`); fragment inline profile to `156_086 / 49_581 / 42_984` (measured `155_963 / 49_507 / 42_870`).
- **Delivery overheads (`tests/fixtures/delivery-budgets.ts`):** `Next.js, delivery: asset` moves `1_344 → 2_602` (`LOADER_REACT_SOURCE` `1_013 → 2_271` so the fetched runtime shares the armed React commit waiter without bundling React hydration in `RUNTIME_SOURCE`; still 1.64 % of authorized inline delivery). `AUTHORIZED_NEXT_DELIVERY` moves `14_187 → 16_545` (+34 B in `FRAGMENT_SOURCE` from root-only focus capture in `morph.ts`, +2 323 B `HYDRATION_REACT_SOURCE`, +1 B separator; total emitted authorized script still falls `161_803 → 158_382`, −3 421 B).
- **Package entries & tree-shaking (`scripts/entry-budgets.ts`, `scripts/tree-shaking-budgets.ts`, `scripts/whole-file-budgets.ts`):** Server entries that carry `generator.ts` (`adapters/*/index.js`, `adapters/astro/middleware-entry.js`, `index.js`) and `generateInlineScript` / `createLivePreviewMiddleware` rise because the generator holds the five opt-in prelude sources so each page receives only the preludes its options enable. `client.js` / `initLivePreview` / `lexical.js` / `lexicalToHtml` reflect incremental `MergeNeed` indexing (`cache.ts`, `merge-need.ts`, `observers.ts`), WHATWG `srcset` URL validation (`sanitizer.ts`, Trusted Core 1 647 lines), and folding `__INLINE_BUILD__: false` out of the ESM build (`tsup.config.ts`). `annotate.js` and `codegen-cli.js` grow for `.vue` SFC `<template>` support.

---

## Archived pre-RC6 ledgers

### Inline runtime profile (`scripts/bundle-budgets.ts`)

```text
The inline-profile byte budgets, and the log of why each number is what it
is. The measurement itself is in `bundle-measure.ts`, moved out when this
log reached the 500-line limit the way `entry-budgets.ts` did before it —
every reason recorded here stays where the notes that cite it point.
/
2026-10-17 (media URLs resolve against `serverURL`): paired builds at the same HEAD epoch1792233083 (Node24.19/npm12.0.2); every row that embeds the runtime moves by its exact measured
delta (raw +331 adapters/lean/inline, +340 core/client, +671 index barrels; gzip +64 to +173) and keeps its reserves; a Brotli budget rises only where Brotli rose.
2026-10-05 (ADR 0004): accepted data snapshots and owned merge outcomes; paired 2.1.0 measurements at epoch1791096072 (Node24.19/npm12.0.2) retain each row's reserves.
2026-10-05 (ADR 0004): trailing merge timers own their requests and handles.
Measured against the prior 2.1.0 archive with Node24.19/npm12.0.2, epoch1791096072;
changed rows move by their exact measured deltas and retain their previous reserves.
2026-10-04 (2.1.0): stop superseded merges after diagnostics and simplify legacy
relation planning. Paired Node24.19/npm12.0.2 measurements at epoch1791096072 move
changed rows by their measured deltas and preserve existing raw/gzip/Brotli reserves.
Exact inline transfer-size ceilings used by the release gate.
Set 2026-08-28 after the 2.0 correctness pass: 26 910 → 28 736 gzip. The
+1 745 is new behaviour, not slack — Payload 3.x link/table/inline-block
rendering, class-based Lexical output, `mailto:` and responsive-image
writes, local-time date inputs, one value contract across the renderers,
the morph's focus and selection restore, and the scheduler's flush deadline.
A page without `fragments` still carries no fragment client at all; that
client is the difference to INLINE_FRAGMENT_BUDGET.

Raised again the same day: 28 736 → 28 923 gzip. The +187 buys the reveal's
identity ledger, which lets a field the server re-renders be recognised as
the edited one, the binding-level reveal that picks the edited document's
element when a page previews several, and a rejection boundary around the
update pipeline so an unexpected throw is logged instead of escaping.

Raised 2026-09-04: 28 923 → 28 966 gzip. The +43 makes the reveal ledger
record what a revision revealed rather than what it saw, so a message that
supersedes one before its reveal point still owes — and pays — the reveal.
A slow first reveal caused the admin to re-send, and the re-send cancelled
the only reveal there was; Firefox in CI reproduced it one run in seven.

Raised 2026-09-05: 28 966 → 29 035 gzip. The +69 is net. The sanitizer
policy became instance state (ADR 0002) — it travels through the runtime
options into every render context, so two clients on one page no longer
share whichever policy was set last — and that costs about a hundred bytes;
the LRU helpers behind both caches and the fragment client's shared abort
scaffolding give a third of it back. The reveal ledger as its own module and
the `revision` and `hidesWhenEmpty` names are free.

Raised 2026-09-06: 29 035 → 29 071 gzip. The +36 is what every page pays so
that any page can refresh its route. The route strategy used to arrive only
inside the fragment prelude, which the generator emitted only for a page that
configured a fragment endpoint — so `data-payload-strategy="route"` and a
binding in `<head>` did nothing outside Astro, the one framework with an
endpoint helper. The runtime now looks for a second prelude
(`__LIVE_PREVIEW_ROUTE__`) as well, and those two `typeof` checks and the
branch between them are the bytes. A page that carries neither prelude still
carries no strategy code at all.

Raised 2026-09-06: 29 071 → 29 729 gzip. The +658 buys `onUnboundChange`: the
runtime now knows whether a changed field has anywhere on the page to land,
and can refresh the route instead of dropping the edit. Most of it is the
addressability rules that the LP0201 diagnostic and the strategy decision now
share (`src/runtime/core/update/unbound-fields.ts`) — the locale suffix, the owner scope, and
the fact that a binding on `hero.eyebrow` covers the top-level field `hero`
the diff reports. The rest is the baseline flag on the diff and the LP0807
message.

This is the largest single raise so far, and a page that leaves the option at
`'ignore'` pays it too. It is in the runtime rather than in the route prelude
because the decision needs the binding cache, the message locale and the owner
scope, none of which cross the strategy seam — moving it would mean a second,
weaker copy of the same rules. Making the seam carry them is the way to get
these bytes back; see the Ü9 note in the private roadmap.

Raised 2026-09-06: 29 729 → 30 221 gzip. The +492 is `data-payload-format`:
the closed vocabulary that decides how a date or a number is written, and the
LP0408 message that names the whole vocabulary when a page asks for something
outside it. It buys the fields a template formats server-side — a price, a
long date — the ability to be bound at all; until now they had to be left out,
and a field nobody binds is one an editor changes without seeing anything.

Raised 2026-09-06: 30 221 → 30 290 gzip. The +32 measured is the two strategy
warnings (LP0407, LP0806) becoming shared functions rather than methods, so
the lean profile below can keep answering a page that asks for a strategy it
does not carry. The rest is headroom.

Raised 2026-09-06 (Ü11): +165 gzip for LP0503 — the line a page prints when an
admin it trusts sends a message this runtime does not recognise. The wire
format is mirrored by hand here, so drift was silent until now: the message
was dropped and the preview simply stopped updating. One sentence in the
console is what turns that into a report.
2026-09-06 (LP0409): +~450 B raw / ~130 B gzip in every inline profile for
the message the strict sanitizer prints when it drops an attribute the 1.x
`'compat'` default kept. The lean profile carries it too: the sanitizer is
not one of the features that profile leaves out, so the report belongs there
as much as anywhere.
2026-09-07 (LP-1, the relationship tracker): every artifact that embeds the
runtime rises +431 B raw / ~120 B gzip / ~110 B brotli, measured against the
same build without the change. The bytes are an identity for Payload's
document event and a comparison against the document the message previews.
`externallyUpdatedRelationship` is not a flag: the panel fills it from
`useDocumentEvents().mostRecentUpdate`, which every save of the previewed
document raises and which nothing ever clears, so from the first save on it
was set in every message. What stood here before was `typeof x === 'object'`,
and the distance between "the field is present" and "the field means
something that has not happened yet" is exactly this code — an identity kept
between messages (`entitySlug`, id, `updatedAt`; never id alone, a global's
save carries none) plus the slug-and-id comparison. Replaying the recorded
3.88 admin session that crosses a save: four `relationshipUpdate` events
become none, and thirteen writes after the save are skipped that were not.
About a third of it is the id comparison, and that third is what keeps a page
previewing a collection from missing a sibling document's save; dropping it
would fit under the old numbers and hand back half the finding.

Raised 2026-09-07: raw 98 739 → 98 930 (measured 98 777). The gzip and the
fragment-profile raw rows below still hold and stay where they are.

Raised 2026-09-07 (brotli): 27 395 → 27 500 (measured 27 371). Not paid for by
new code — it restores the ~120 B cushion this file has documented since
2026-08-27 and which the raise above ate. Brotli does not reproduce here:
three builds from byte-identical raw and gzip output measured 49 731, 49 758
and 49 785 B for `index.js`. A row sitting 24 B under its ceiling is a coin
flip, not a budget.

Corrected the same day: the observation was right, the explanation was not.
Brotli is deterministic; the artifact was not. Two builds had the same raw
length and the same gzip but six different bytes, all of them inside
`RUNTIME_BUILD_INFO.generatedAt` — a wall clock embedded in the runtime that
`index.js` and `index.cjs` carry. A substitution of equal length is invisible
to raw and to gzip and visible to brotli, which is why only brotli looked
unstable. `npm run build:runtime` now derives SOURCE_DATE_EPOCH from the
tested commit the way `.github/workflows/build.yml` already did, so two builds
of one commit are byte-identical on a developer machine as well
(`tests/integration/reproducible-runtime-build.test.ts`). The cushion stays
for the one difference this host cannot measure — the brotli library in CI's
Node — not for a build that moved under its own feet.

2026-09-07 (LP-2, keeping a block the registry cannot render): every artifact
that embeds the runtime rises +672 B raw / ~245 B gzip / ~190 B brotli — the
lean profile +643, which is the same code minus what it shares with the morph
it does not carry. Measured against the same build without the change.

What the bytes buy is an image that stops disappearing. A `block` node whose
slug has no registered renderer rendered as an empty `<div class="lp-block
lp-block--mediablock">`, and that empty div was written over the `<figure>`
with the `<img>` the project's own server had already rendered for it. In the
demo: 1 286 characters and one image before the patch, 501 and none after,
triggered by an edit to the *title*. The runtime now writes the rest of the
document and leaves that subtree standing — it pairs each placeholder with
the live element in its position and moves it across, descending only while
the child counts agree, so a page whose markup does not line up gets exactly
what it got before. The rest is LP0410, the line that names the slug to
register; without it the reader sees a block that renders in one place and
not the other, and nothing anywhere says why.

Raised 2026-09-07 (LP-2): raw 98 930 → 99 550 (measured 99 449), gzip 30 918 →
31 200 (measured 31 156), brotli 27 500 → 27 680 (measured 27 559).

2026-09-07 (Z3, escalate instead of degrade): every artifact that embeds the
runtime rises +1 303 B raw / ~440 B gzip / ~390 B brotli, the lean profile
+907, measured against the same build without the change. Four things,
measured apart: the fidelity verdict itself and its LP0411 line 380 B, the
escalation (fragment when a boundary covers the finding, route otherwise)
248 B, the plan-over-chosen-boundaries the escalation shares with
`planFragments` 131 B, the flush that drains the queue 132 B; the rest is the
two reporting sites in the writer, the one in the rich-text write, and two
fields on the runtime state.

What the bytes buy is the difference between "as complete as the annotation"
and "never worse than the route". The runtime already knew, and threw away,
three facts: a renderer that refused the value it was handed (LP0402 said so
and nothing acted on it), a Lexical block whose server markup the write had
to drop because the two trees do not line up (Z2 left exactly this case
degrading), and a changed field with no anchor anywhere. Each of those leaves
the page showing something the server would not have drawn. They now escalate
to whichever strategy can draw the region, once per element — and a page with
no strategy at all pays these bytes for nothing but the diagnostic, which is
the same trade `onUnboundChange` already made and the reason both live in the
runtime rather than behind the strategy seam.

Raised 2026-09-07 (Z3): raw 99 550 → 100 840 (measured 100 731), gzip 31 200 →
31 620 (measured 31 572), brotli 27 680 → 28 090 (measured 27 965).

2026-09-07 (Z4, merge only when it adds something): every artifact that embeds
the runtime rises +2 712 B raw / ~830 B gzip / ~700 B brotli, the lean profile
+2 716, measured against the same build without the change. Two parts, each
measured on its own by building the change minus that part: the decision
itself 1 333 B (`src/runtime/core/merge/merge-need.ts` — what the page reads, what one
changed field is worth, and the document carried over from the last answer),
the window a burst of requests shares 1 013 B, and the remaining 462 B the
pipeline plumbing both need (the resolved document as its own step, the
refinement pass, the window on the runtime's dependencies).

What the bytes buy is a request per keystroke. Every accepted message cost one
authenticated POST to Payload's REST API to have its relationships populated —
18 messages, 18 requests, and 19 of them on a page with no binding at all,
where nobody could read the answer. The runtime now asks only when the answer
can change what the page shows: a plain text field costs nothing, a page of
plain scalar bindings costs nothing, and a burst on a relationship or a
rich-text field costs two requests instead of eighteen — one that opens it,
one that closes it. That last line must not fall to zero, and the tests
(`tests/unit/core/merge-need.test.ts`) count it: without a request the page
would show a document id where its title belongs.

It is in the runtime rather than behind an option because the decision needs
the binding cache, the message diff and the last resolved document at once,
and because a page that pays for it is every page: the runtime that does not
carry it is the one that never merges, and that one has no `dataMerge` and
makes no request either way. A project that turns the debounce off turns the
window off with it and keeps the two skips.

Raised 2026-09-07 (Z4): raw 100 840 → 103 550 (measured 103 443), gzip 31 620 →
32 450 (measured 32 397), brotli 28 090 → 28 750 (measured 28 630).

2026-09-07 (Z5, the write that opens a quiet phase): every artifact that
embeds the runtime rises +172 B raw / ~50 B gzip / ~50 B brotli, measured
against the same build without the change. It is one timestamp, one
comparison and one branch in the scheduler, plus the guard that keeps a
window from flushing a buffer its own leading write already emptied.

What the bytes buy is 50 ms. Until now a keystroke waited out the whole
debounce before anything reached the DOM — 66.6 ms p95 in the jsdom
interaction gate, of which 50 was a window with nothing to coalesce, because
the first message of a quiet phase is alone in it by definition. The first
write now goes out on the next frame and opens the window that batches the
rest of the burst: 16.6 ms p95, one animation frame, and the debounce still
does what it was for. This is only reachable because Z4 took the merge out of
the common path — a leading write that had to wait for a REST round trip
would be a frame plus the network, which is what it was replacing.

It is not an option because the choice it makes is not one a page can state
per edit: the burst a debounce exists for begins with a write that is not yet
a burst. A page that sets `debounceMs: 0` has no window and is unaffected.

Raised 2026-09-07 (Z5): raw 103 550 → 103 720 (measured 103 615). gzip and
brotli still hold and stay where Z4 left them — gzip by one byte, which the
next task in this runtime will have to raise.
Raised 2026-09-07 (Z6): raw 103 720 → 104 160 (measured 104 051), gzip 32 450 →
32 610 (measured 32 568), brotli 28 750 → 28 950 (measured 28 829). The 331 B
are the trailing run of a refused route refresh and the counter that stops
calling it a failure. The audit measured two unbound changes 286 ms apart
against a 1 000 ms minimum interval: one refresh, one refusal, and nothing
afterwards — an editor who stopped typing there never saw the second change.
The refusal now asks the runtime to run it once when the window closes, and
the runtime holds at most one such request, always the newest.

It is in the runtime and not in the prelude because the timer belongs to the
revision, not to the request: the runtime is what knows whether the revision
that asked is still the one on screen, and a newer one cancels it.

2026-09-07 (Z7, LP0201 one level down): every artifact that embeds the
runtime rises +244 B raw / ~80 B gzip / ~55 B brotli, measured against the
same build without the change. It is the descent itself — a group the page
addresses nowhere is opened once and its scalars are named with the path a
binding would carry — plus the report becoming a function because two call
sites now share it.

What the bytes buy is a diagnostic that has caught up with the runtime.
Dotted bindings have worked since 1.x (`venue.title`), and LP0201 looked at
the top level only: an edit to `admission.priceFrom` stayed invisible in the
preview and `orphanFields` never named it — the audit read
`[endsAt, generateSlug, slug, startsAt, state]` and had to find the real
cause by hand. The descent stops at one level and skips arrays, because
deeper the shape is a rich-text tree more often than a group and a missing
anchor inside an array is a template decision.

It costs what it costs in every page because the diagnostic is in the update
pipeline, where the message and the binding cache meet; there is no seam
behind which a page could leave it. The restraint that keeps it small is also
the one that keeps it honest: only a group `createFieldAddressability` already
calls unaddressable is opened, which is the same field `onUnfaithfulPatch`
escalates on, so the two cannot drift apart.

Raised 2026-09-07 (Z7): raw 104_160 → 104_410 (measured 104_295), gzip
32_610 → 32_690 (measured 32_641). Brotli holds at 91 B of cushion.

2026-09-07 (Z22, an item rebuilt from a template keeps what the template
cannot carry): the full inline profile rises +448 B raw / ~157 B gzip /
~105 B brotli, the lean profile +25, measured against the same build without
the change. The 25 are the attribute rule becoming a shared predicate
(`isWritableAttribute`); the lean profile carries neither array renderer, so
it pays for the rule and nothing for the fix.

What the bytes buy is the one class of defect the runtime cannot detect by
itself. Every escalation Z3 added hangs on a write that could not be made;
here the write succeeds — the list is rebuilt, correctly — and still differs
from what the server would have sent, because the framework's scoped-style
marker (`data-astro-cid-…`, `data-v-…`, Svelte's class) lives in the markup
the compiler wrote and not in the author's item template. The fidelity oracle
measured it on the Astro fixture: the patched `<ul data-payload-field="tags">`
was styled differently from the server's, and nothing in the runtime could
notice, because noticing needs the server's version. The rebuilt item now
inherits what every item in the list already carried, minus what no write of
ours may set. Naming no framework is the point: what identifies these
attributes is that the whole list has them with the same value.

The exception in `tests/fixtures/fidelity-corpus.ts` is deleted, and the
oracle is green without it — a difference that stopped happening fails the
gate as loudly as a new one, so this is the acceptance and not a claim.

Raised 2026-09-07 (Z22): raw 104_410 → 104_860 (measured 104_743), gzip
32_690 → 32_845 (measured 32_798), brotli 28_950 → 29_090 (measured 28_964).

Raised 2026-09-10 (Z20): raw 104_860 → 105_700 (measured 105_592), gzip
32_845 → 33_170 (measured 33_122), brotli 29_090 → 29_340 (measured 29_212).
The +851 B raw in every artifact that embeds the runtime is LP0412, and it is
the most expensive diagnostic in the runtime so far. Nearly a third of it is
the message itself: it has to print both readings of the same value, because
the whole finding is that they differ and only a human can say which is right.

What it buys is the oldest entry in the oracle's ledger. A `<time>` bound to
`publishedAt` shows what the template printed — in all four shipped fixtures
the stored ISO instant — and the date renderer writes a formatted one over
it. The patch succeeds, so nothing in Z3's escalation path sees it, and the
preview stops matching the server without a sound. Z3 measured that
escalating makes it worse (the route redraws the template's format and the
re-apply overwrites it again) and that withholding needs a judgement the
runtime cannot make (the first message may already carry unsaved edits), so
what is left is to say it, once per binding, before the reading is gone.

The cost is bounded on purpose. The check runs only on the first write to a
binding a formatting renderer owns (`date`, `number`, `checkbox`) that has no
`data-payload-format`, so a page of text bindings reads no DOM for it at all,
and a 5 000-binding page pays one `WeakSet` lookup per binding, once.
Raised 2026-09-10 (Z9): raw 105_700 → 109_615 (measured 109_505), gzip
33_170 → 34_532 (34_482), brotli 29_340 → 30_509 (30_379). +3 913 B raw /
~1 360 gzip against Z20 is auto-binding (ADR 0014): the one search on the
first message — value table, shape rules, the measured floor, the walk with
its boundaries, per-element uniqueness, the two-fields idioms, the stamping —
plus the option slot, the marker and two inspection fields. Paid by a page
that leaves `autoBind` off, because the search needs the cache, locale, owner
scope and observers, none of which cross the strategy seam; a prelude emitted
only for a page that turns it on is the way to get the bytes back.
Lowered 2026-09-10 (Z25): raw 109_615 → 108_328 (measured 108_218), gzip
34_532 → 34_010 (33_960), brotli 30_509 → 30_061 (29_931). The −1 287 B raw
is the frozen diagnostic-code table, which had shipped in every page since
Z6: one `DIAGNOSTIC_CODES.UnboundChangeRefresh` read in the strategy runner
pulled the whole record in, against the rule in the registry's own header.
The site writes the literal now, like every other browser-side site, and a
test holds the artifact free of the table's rows. The lean profile never
carried it — it has no strategy runner — and does not move.
Raised 2026-09-10 (Z26): raw 108_328 → 109_249 (measured 109_128), gzip
34_010 → 34_313 (34_258), brotli 30_061 → 30_290 (30_142). The +910 B raw
is what a route refresh needs to keep the guesses auto-binding made: the
fresh markup carries no stamp, so the search runs once more over it — for
the fields the baseline bound, by the value each was found by and by the
revision's value, and for nothing else (ADR 0014, Consequences). A stamp
that survives the morph would have been cheaper and is wrong: the morph
pairs unkeyed siblings by position, and a paragraph the server inserted took
the guess with it. Paid by a page with `autoBind` off, for Z9's reason.
Lowered 2026-09-11 (Z28): raw 109_249 → 108_432 (measured 108_311), gzip 34_313 → 34_173
(34_118), brotli 30_290 → 30_253 (30_105). The −817 B raw are lines the trusted core's
own mutation run showed no test could reach, now gone: the merger's abort-
signal check the attempt counter already implies, its unreachable
collection-slug fallback and `encodeURIComponent` probes, the bus's repeated
generation checks and its array-with-compaction queue (a linked list now),
the escape helpers' empty-string fast paths, the URL validator's pre-trim
empty check and the guard `isExternalHttpUrl` implied itself, and the
sanitizer's unwrap loop (`replaceWith`). Behaviour is unchanged; the tests
that hold each removed line's property are in the same commit.
Raised 2026-09-11 (Z30): raw 108_432 → 109_196 (measured 109_075), gzip 34_173 → 34_353
(34_298), brotli 30_253 → 30_350 (30_202). The +764 B raw is the line about a
block nobody registered a renderer for, spoken where it can be true. LP0410
was reported by the node renderer while it produced the placeholder — before
the write knew whether the pairing would find the server's markup — so on a
page where it did not, the console said "keeping what the server rendered"
while the image was being deleted (measured on the demo, Z30). The renderer
now only names the slug through the render context (`onUnrenderedBlock`, one
context per document instead of a shared one), and the write judges each
placeholder once it has moved what it could: LP0410 where a live element
took the placeholder's place, the new LP0413 where one is still standing
over markup the element had, and no line where there was nothing to keep.
The second verdict is what `reportUnfaithful` was already told; it now also
reaches the console. The rest is `inspect().fidelity` — three counters in the
runtime state (`unfaithful`, `escalated`, the field names), counted before
the mode decides anything, so a page with no strategy shows the gap.
Raised 2026-09-11 (Z29): raw 109_196 → 109_498 (measured 109_368), gzip 34_353 → 34_447
(34_391), brotli 30_350 → 30_432 (30_270). The +293 B raw is the wrapper the
block-keeping write (LP-2, above) could not see. It pairs the bound element's
children with the rendered document's positionally and stops where the
counts disagree — and a template's `<div class="prose">` around the field is
one child where the document has five, so on the demo post the pairing
stopped there and the image went after an edit to the title, exactly as
before LP-2 (Z29, measured on the demo). The write now finds that wrapper,
pairs inside it and writes into it, so the wrapper and the classes the
typography hangs on stay. The bytes are the recognition and its two guards:
only a `div`, `section` or `article` (Lexical renders content as none of
them — a lone paragraph gaining a sibling is not a wrapper), and unlike
every top-level element of the rendered document by tag and class (a `<div>`
a registered block renders is content, and the paragraph typed after it
lands beside it). A single rendered element decides nothing; the positional
pairing already keeps a lone server-rendered block whole.
Raised 2026-09-11 (Z27): raw 109_498 → 111_423 (measured 111_293), gzip 34_447 → 35_158
(35_102), brotli 30_432 → 31_094 (30_932). The +1 925 B raw is the wait for
React (ADR 0015). On a Next page the runtime started on `DOMContentLoaded`,
posted `ready`, and wrote the admin's document 81 ms before React walked the
server markup; React threw `Hydration failed`, regenerated the tree and
dropped the write, once per load — the mock admin's replay loop was what
kept the fixture green. The runtime now reads a new wire slot, `hydration:
'react'`, that the Next adapter sets, and under it does not start until
React has committed a root that holds a binding, observed through the hook
React injects into (`__REACT_DEVTOOLS_GLOBAL_HOOK__`, wrapped if a DevTools
extension owns it), capped at 5 s with LP0607. The bytes: the hook, the
recorder the asset bootstrap shares with it and the commit judgement
(`hydration.ts`), the two-stage start the lifecycle handed to `startup.ts`
when it crossed 500 lines, the cap message, and `inspect().hydration`.
Every profile pays it: the wait sits in `start()`. Pressed once on the way:
the first draft measured +1 633 with a hook that lacked the `renderers` map
Fast Refresh walks — and that hook stopped the Next fixture from hydrating
at all, so the map and a per-renderer id came back for +290.
Raised 2026-09-11 (merge of main #64/#65): raw 112_508 → 112_943 (measured
112_813), gzip 35_490 → 35_658 (35_602) — the measured difference, cushions kept.
Raised 2026-09-11 (Z31): raw 111_423 → 112_508 (measured 112_378), gzip 35_158 → 35_490
(35_434), brotli 31_094 → 31_376 (31_214). The +1 085 B raw is the wait for Vue
(ADR 0015, addendum). On a Nuxt page the runtime wrote the admin's document
at 25 ms and Vue's hydration repaired every value back to the server's at
94 ms, quietly; what mended it was the mock admin answering the runtime's
second `ready`, which Payload's admin does not. The Nuxt adapter now sets
`hydration: 'vue'`, the second value of Z27's slot, and under it the
runtime does not start until Vue has mounted the app around a binding: an
accessor on `Element.prototype` for the `__vue_app__` property Vue assigns
as `mount()` returns, the walk a late runtime makes up from its first
binding, and the Suspense wait for a Nuxt app still hydrating at the mount
(`hydration-vue.ts`); cap and waiters are shared with React's wait. The
bytes are Vue's and Nuxt's names and the accessor's property calls, which
no minifier shortens. Every profile pays it: the wait sits in `start()`.
Raised 2026-09-12 (Testlauf B, F1): raw 112_943 → 113_230 (measured 113_126),
gzip 35_658 → 35_739 (35_688), brotli 31_514 → 31_620 (31_466) — the measured
difference in each metric, cushions kept. The +287 B raw
is the second cause of an unfaithful patch reaching the ledger: a changed
field with no binding anywhere. The decision was already made on every
revision that could refresh; what is new is that it is made under every mode
and on a page with no strategy, and that each field it finds is recorded once.
`inspect().fidelity` used to answer `0` for exactly the page it was written
for — one that binds little, edits much and has nowhere to escalate to.
Raised 2026-09-12 (B-01): raw 113_330 → 113_506 (measured 113_410), gzip
35_739 → 35_788 (35_777) — the measured difference, cushions kept. The +176 B
raw is the fix for a row that lacks one of the template's fields: it wrote the
placeholder into the page, which is what an editor saw the moment they added a
row. A placeholder no row can fill is still written out, because that one is a
typo in the template.
The entry rows in entry-budgets.ts move with the same change and are recorded
here, because that log sits on its 500-line limit: `core.*` and `client.*`
+203 B raw, the two barrels +379, `structural.*` +182, every adapter +176,
and the gzip rows by their own measured difference. That file's numbers were
raised by exactly the difference between a build of this tree without the
change and one with it, so none of it is this host's drift.
Raised 2026-09-14 (2.0.1, three diagnostics that said what did not happen): gzip 35 788 → 35 801 (+13 B, measured 35 783 → 35 796).
Raised 2026-09-15 (2.0.1: merge-race fix, doctor --header, migrate notice): raw 113 506 → 113 555 (+49 B, measured 113 479 → 113 528); gzip 35 801 → 35 814 (+13 B, measured 35 796 → 35 809).
Raised 2026-09-17 (2.0.2: the shared sanitizer document, annotate's loop-item refusal, the doctor's token rule and help texts): gzip 35 814 → 35 819 (+5 B, measured 35 809 → 35 814).
2026-09-17 (2.0.3: the Trusted Types policy on the realm, islands hearing every change, the owed route refresh, the doctor's --token-param): raw 113 555 → 113 996 (+441 B, measured 113 545 → 113 986); gzip 35 819 → 35 928 (+109 B, measured 35 814 → 35 923); brotli 31 620 → 31 689 (measured 31 602 → 31 629, cushion kept).
2026-09-18 (2.0.3, the release build): brotli is not byte-stable — CI compressed index.js 2 B over a budget that kept 46 B over the local figure; every brotli row now keeps ~120 B (or under the 2 % notice on a small file) and every gzip row at least 12 B over this host's 2.0.3 measurement: brotli 31 689 → 31 798 (measured 31 678).
2026-09-18 (2.0.4, diagnostics that say what the page does): raw 113_996 → 114_908 (+912 B), gzip 35_928 → 36_239 (+311 B), brotli 31_798 → 31_998 (+200 B) — the difference between a build of this tree without the change and one with it, cushions kept. The bytes are two console lines and the branch that picks them: a field with no binding says LP0203 when it came with a value and keeps LP0201 for the empty one; `onUnfaithfulPatch: 'escalate'` with no strategy says so once (LP0808); `inspect().fidelity.canEscalate` reports whether a strategy exists. The entry rows in entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli), that file being at its line limit: `adapters/astro/index.js` +917 / +321 / +254, `adapters/astro/middleware-entry.js` +917 / +318 / +256, `adapters/nextjs/index.js` +917 / +324 / +238, `adapters/nuxt/index.js` +917 / +323 / +166, `adapters/sveltekit/index.js` +917 / +316 / +246, `client.cjs` +955 / +321 / +255, `client.js` +955 / +321 / +247, `codegen.cjs` -740 / -240 / -222, `codegen.js` -740 / -233 / -226, `core.cjs` +955 / +326 / +254, `core.js` +955 / +321 / +290, `doctor-cli.js` +53 / +20 / +14, `doctor.js` +53 / +18 / +23, `fragment.cjs` +53 / +18 / +27, `fragment.js` +53 / +17 / +18, `index.cjs` +1872 / +623 / +364, `index.js` +1872 / +632 / +282, `lean.cjs` +431 / +166 / +122, `lean.js` +431 / +166 / +170, `plugins.cjs` +53 / +17 / +3, `plugins.js` +53 / +15 / +14. `codegen.*` falls by the dead `checkPreviewBindings` it no longer carries; the tool rows carry the two codes in the registry.
2026-09-19 (focus survives a keyed move in a structural list): raw 114_908 → 114_932 (+24 B), gzip 36_239 → 36_256 (+17 B), brotli 31_998 → 31_985 (-13 B) — the difference between a build of main and this branch, cushions kept. The bytes are the structural applier capturing the focused element before its commit and restoring it after: placing a retained item is a remove-and-insert, which blurred a control the visitor was typing into (ADR 0008 §1, found by the morph contract suite in three browsers). The lean profile carries no structural arrays and does not move. The entry rows in entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli), that file being at its line limit: `adapters/astro/index.js` +24 / +24 / +8, `adapters/astro/middleware-entry.js` +24 / +19 / +46, `adapters/nextjs/index.js` +24 / +23 / +6, `adapters/nuxt/index.js` +24 / +22 / +2, `adapters/sveltekit/index.js` +24 / +21 / +0, `client.cjs` +18 / +26 / -23, `client.js` +18 / +25 / +85, `core.cjs` +18 / +21 / +38, `core.js` +18 / +19 / +34, `index.cjs` +42 / +30 / -22, `index.js` +42 / +45 / +19, `structural.cjs` +23 / +11 / +8, `structural.js` +23 / +8 / +14.
2026-09-19 (the sanitizer empties `is`): raw 114_932 → 114_973 (+41 B), gzip 36_256 → 36_264 (+8 B), brotli 31_985 → 32_006 (+21 B) — the difference between a build of main and this branch, cushions kept. The bytes are one branch in the sanitizer: a parsed element's `is` value is immutable and the serialiser writes it back after the attribute is removed, so removing it handed the re-parse the page's customised built-in by name; the attribute is emptied instead (found by the XSS corpus, ADR 0016). Every row that carries the sanitizer moves: the runtime rows, `lean.*`, `lexical.*` and `structural.*`. The entry rows in entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli), that file being at its line limit: `adapters/astro/index.js` +41 / +9 / +54, `adapters/astro/middleware-entry.js` +41 / +12 / +24, `adapters/nextjs/index.js` +41 / +9 / +19, `adapters/nuxt/index.js` +41 / +10 / +68, `adapters/sveltekit/index.js` +41 / +12 / +64, `client.cjs` +41 / +13 / +21, `client.js` +41 / +14 / +5, `core.cjs` +41 / +13 / -11, `core.js` +41 / +11 / -14, `index.cjs` +82 / +29 / +86, `index.js` +82 / +24 / +11, `lean.cjs` +41 / +8 / -25, `lean.js` +41 / +9 / +83, `lexical.cjs` +41 / +13 / +11, `lexical.js` +41 / +13 / +13, `structural.cjs` +41 / +17 / +11, `structural.js` +41 / +16 / +13.
2026-09-19 (2.1: the sanitizer document named per call): raw 114_973 → 115_036 (+63 B), gzip 36_264 → 36_293 (+29 B), brotli 32_006 → 32_001 (-5 B) — the difference between a build of main and this branch, cushions kept. The bytes are one operand: `options.document` wins over the process-wide slot when the sanitizer resolves its DOM, and the Lexical renderer hands its own `document` option through. Every row that carries the sanitizer or the renderer moves. The entry rows in entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli), that file being at its line limit: `adapters/astro/index.js` +63 / +23 / +64, `adapters/astro/middleware-entry.js` +63 / +27 / +10, `adapters/nextjs/index.js` +63 / +27 / +16, `adapters/nuxt/index.js` +63 / +25 / -12, `adapters/sveltekit/index.js` +63 / +29 / +5, `client.cjs` +83 / +24 / -41, `client.js` +83 / +24 / +1, `core.cjs` +71 / +23 / -3, `core.js` +71 / +20 / +1, `index.cjs` +134 / +43 / +46, `index.js` +134 / +47 / +11, `lean.cjs` +63 / +21 / -4, `lean.js` +63 / +21 / +4, `lexical.cjs` +633 / +173 / +164, `lexical.js` +633 / +178 / +157, `structural.cjs` +13 / +6 / +5, `structural.js` +13 / +7 / +4.
2026-09-19 (2.1: one scope per runtime session): raw 115_036 → 115_550 (+514 B), gzip 36_293 → 36_489 (+196 B), brotli 32_001 → 32_196 (+195 B) — the difference between a build of main and this branch, cushions kept. The bytes are the session scope: the runtime opens a ResourceScope per session (the plugin registrations' class, now in src/runtime/core) and hands it the teardown, so destroy(), suspend() and a failed start release the same way; the hand-written cleanup list and its guard go, a minimal LifetimeScope class comes into the runtime bundle (ADR 0005, 2.1 note). The lean profile carries the runtime and moves with it. The entry rows in entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli), that file being at its line limit: `adapters/astro/index.js` +514 / +195 / +54, `adapters/astro/middleware-entry.js` +514 / +195 / +192, `adapters/nextjs/index.js` +514 / +199 / +125, `adapters/nuxt/index.js` +514 / +196 / +187, `adapters/sveltekit/index.js` +514 / +193 / +194, `client.cjs` +322 / +142 / +184, `client.js` +322 / +141 / +126, `core.cjs` +322 / +133 / +171, `core.js` +322 / +142 / +153, `index.cjs` +836 / +344 / +233, `index.js` +836 / +352 / +182, `lean.cjs` +514 / +195 / +198, `lean.js` +514 / +196 / +215.
2026-09-22 (2.1: the morph takes its ownership rule): raw 115_550 → 115_503 (measured −47 B), gzip 36_489 → 36_492 (+3 B), brotli 32_196 → 32_261 (measured +27 B, then restored to 120 B over this host). Moving the package predicate beside the island rule lets a coordinator replace or extend it; one decision in `morphElement` now retains compatible owned roots and replaces incompatible keyed boundaries, so the root and child paths agree with ADR 0008 §4. Main and branch were built with the same `SOURCE_DATE_EPOCH`; raw and gzip cushions are kept, and brotli rows below ~120 B regain it for the commit-epoch change. The two small fragment entries keep their prior 91 B instead, below the 2 % improvement notice as this budget's header requires.
The entry rows in entry-budgets.ts move by these measured differences (raw / gzip / brotli): `adapters/astro/index.js` −123 / −318 / +18, `adapters/astro/middleware-entry.js` −123 / −317 / −115, `adapters/nextjs/index.js` −123 / −312 / −33, `adapters/nuxt/index.js` −123 / −308 / −96, `adapters/sveltekit/index.js` −123 / −309 / −128, `client.cjs` −32 / +31 / +16, `client.js` −32 / +31 / +63, `core.cjs` −32 / +25 / +23, `core.js` −32 / +28 / +6, `fragment.cjs` −31 / +8 / −5, `fragment.js` −31 / +15 / +20, `index.cjs` −155 / −258 / −61, `index.js` −155 / −273 / +6, `structural.cjs` +56 / +35 / +29, `structural.js` +66 / +40 / +35. The default inline profile is −47 / +3 / +27; route and fragment profiles are recorded beside their rows.
2026-09-22 (2.1: exact fragment response identity): the fragment prelude moves +19 B raw / +0 gzip / +64 brotli. The client now compares the echoed key with the requested key and gives absent and empty internal keys distinct request identities, so mismatched server HTML cannot reach the morph. The comparison used the same dirty morph tree and `SOURCE_DATE_EPOCH`, with only those two handler changes removed. Entry deltas (raw / gzip / brotli), with their existing cushions preserved: `adapters/astro/index.js` +19 / +6 / −19, `adapters/astro/middleware-entry.js` +19 / +6 / −30, `adapters/nextjs/index.js` +19 / +5 / +55, `adapters/nuxt/index.js` +19 / +3 / −15, `adapters/sveltekit/index.js` +19 / +6 / +6, `fragment.cjs` +19 / +3 / +18, `fragment.js` +19 / +6 / −16, `index.cjs` +19 / +4 / −140, `index.js` +19 / +3 / −103. The default and route inline profiles do not carry the fragment client and stay fixed; the fragment-profile row is recorded in bundle-prelude-budgets.ts.
2026-09-23 (H03: the fragment request is bounded while it is read): only the four server-adapter entries move. The shared endpoint now counts consumed bytes instead of UTF-16 code units after full buffering, stops an acquired reader at the cap, gives the whole body read one deadline and validates both limits before serving. A declared over-limit length refuses before acquiring or cancelling the stream so SvelteKit can write the 413 instead of destroying its Node request. Against the H06 V025 build at the same commit epoch, measured deltas (raw / gzip / brotli) are `adapters/astro/index.js` +1_774 / +573 / +462, `adapters/nextjs/index.js` +1_774 / +583 / +423, `adapters/nuxt/index.js` +1_774 / +586 / +517 and `adapters/sveltekit/index.js` +1_772 / +581 / +513. The rows in entry-budgets.ts rise by exactly those differences, preserving their existing raw, gzip and roughly 120 B brotli cushions.
2026-09-23 (H08: managed head as an ordered multiset): the route code adds +254 / +54 / +36 to its inline profile and +254 / −19 / −112 to the fragment profile. Entry deltas (raw / gzip / brotli) are `adapters/astro/index.js` +508 / +532 / +203, `adapters/astro/middleware-entry.js` +508 / +525 / +255, `adapters/nextjs/index.js` +508 / +521 / +221, `adapters/nuxt/index.js` +508 / +524 / +197, `adapters/sveltekit/index.js` +508 / +507 / +216, `fragment.cjs` +228 / +74 / +63, `fragment.js` +228 / +68 / +65, `index.cjs` +508 / +515 / +182 and `index.js` +508 / +507 / +323. It buys duplicate metadata, full stale-attribute removal, deterministic order and owner preservation; measured alone against the H03 snapshot with one commit epoch.
2026-09-23 (H14: aborted waiters leave the fragment gate): on the H08 tree the fragment profile adds +525 / +189 / +184. Entry deltas are `adapters/astro/index.js` +525 / +132 / +162, `adapters/astro/middleware-entry.js` +525 / +139 / +118, `adapters/nextjs/index.js` +525 / +143 / +174, `adapters/nuxt/index.js` +525 / +141 / +138, `adapters/sveltekit/index.js` +525 / +138 / +135, `fragment.cjs` +530 / +186 / +177, `fragment.js` +530 / +186 / +185, `index.cjs` +525 / +135 / +171 and `index.js` +525 / +135 / +105. These bytes remove cancelled queued work and close the permit-handoff abort race; they do not claim to stop server CPU. Every affected row moves by the measured delta and keeps its prior cushion.
2026-09-23 (H06: fragment request generation identity): the signal generation joins the request dedupe key, so a later runtime or owner generation that reuses the same public revision cannot inherit the earlier generation's promise. The fragment profile moves +96 / +46 / +96. Entry deltas (raw / gzip / brotli) are `adapters/astro/index.js` +96 / +43 / +9, `adapters/astro/middleware-entry.js` +96 / +39 / +42, `adapters/nextjs/index.js` +96 / +39 / +37, `adapters/nuxt/index.js` +96 / +36 / +83, `adapters/sveltekit/index.js` +96 / +38 / +24, `fragment.cjs` +119 / +36 / +24, `fragment.js` +119 / +42 / +44, `index.cjs` +96 / +39 / +37 and `index.js` +96 / +42 / +46. The default and route profiles do not carry the fragment client. Every affected row moves by the measured delta and keeps its prior cushion.
2026-09-24 (2.1, router-commit replay): the runtime profiles add 904 raw bytes. Their measured gzip deltas are 205 to 210 bytes and brotli deltas are 142 to 198 bytes. Adapter and entry rows move by the exact paired-build differences recorded below; existing cushions stay unchanged. The bytes invalidate work owned by the old route, establish a navigation replay baseline, defer Astro's initial page-load listener, and carry framework route-commit facts without static framework imports.
Entry deltas (raw / gzip / brotli): `adapters/astro/index.js` +1_103 / +257 / +270, `adapters/astro/middleware-entry.js` +1_094 / +248 / +219, `adapters/nextjs/index.js` +1_104 / +245 / +285, `adapters/nuxt/index.js` +1_104 / +248 / +228, `adapters/sveltekit/index.js` +1_201 / +298 / +354, `client.cjs` +620 / +103 / +90, `client.js` +620 / +104 / +94, `core.cjs` +620 / +109 / +72, `core.js` +620 / +99 / +109, `doctor-cli.js` +23 / +13 / +9, `doctor.js` +23 / +12 / +20, `index.cjs` +1_867 / +429 / +247, `index.js` +1_867 / +421 / +280, `lean.cjs` +904 / +206 / +202 and `lean.js` +904 / +205 / +91.
2026-09-24 (2.1 source freeze): the owner-scoped fragment and island paths,
late-stream discovery, and re-entrancy guards measure 124_979 raw / 39_149
gzip / 34_318 brotli together. The ceiling keeps 10 B raw, 5 B gzip and the
documented 120 B brotli cushion. The lean, route and fragment measurements
sit beside their rows; runtime-carrying package entries move to the same
final build in entry-budgets.ts.
2026-09-24 (H03, SvelteKit's 413 survives a chunked over-limit body): the
shared endpoint lets that transport drain discarded bytes under the existing deadline instead of mapping cancellation to a socket reset. Paired package-copy measurements (raw / gzip / brotli) are Astro +126 / +63 / +29, Next.js +126 / +55 / +59, Nuxt +126 / +66 / +63 and SvelteKit +138 / +60 / +21. Only these four server entries move; entry-budgets.ts keeps its existing raw/gzip cushions and restores about 120 B for brotli.
2026-09-24 (streamed React hydration): raw 124_979 → 125_475 (+496 B),
gzip 39_149 → 39_285 (+136 B), brotli 34_318 → 34_451 (+133 B).
The React commit judge now keeps the FiberRoot, walks its current tree and
waits while a root-wide Suspense or Activity server boundary is dehydrated;
the first partial App Router commit can no longer release the initial admin
document into markup React will regenerate. Paired builds used the same
2.1 tree and commit epoch; the prior 10 B raw, 5 B gzip and 120 B brotli
cushions stay unchanged. Profile and entry deltas are recorded beside their
rows; the plain loader remains 431 B and the armed React loader shrinks
1_036 → 1_013 B because it records the root instead of its container.
2026-09-24 (H01 route fidelity): raw 125_475 → 125_530 (+55 B), gzip
39_285 → 39_308 (+23 B), brotli 34_451 → 34_456 (+5 B). The built-in route
strategy now distinguishes a snapshot-free render from one proven to know
the current unsaved revision and exposes that count through inspection.
Paired builds used this working tree and one commit epoch; all prior cushions
remain. Entry deltas (raw / gzip / brotli): Astro +47 / +18 / +19,
middleware +47 / +24 / -6, Next.js +47 / +21 / +55, Nuxt +47 / +23 / -12,
SvelteKit +47 / +21 / -2, client.cjs +55 / +27 / +47, client.js +55 / +25 /
+26, core.cjs +55 / +25 / +45, core.js +55 / +25 / -32, index.cjs +102 /
+51 / +30 and index.js +102 / +45 / -44.
2026-09-25 (H11, ADR 0004 §4c): explicit response-identity guards add
282 raw / 72 gzip / 80 brotli to the default inline script. The lean,
route and fragment profiles add the same 282 raw and 75–84 gzip. Paired
builds use the same HEAD epoch; prior raw/gzip cushions remain, brotli keeps
at least 120 B. Merger-bearing entries add 60–96 gzip (root 145–148 because
it carries both source and embedded runtime). No unchanged entry moves.
2026-09-27 (PHD-05): guarded fragment-only island handoff and per-snapshot
deduplication. Measured +167/+100/+78 B raw/gzip/brotli against the retained
source-built archive; preserve the 10/5/120 B cushions.
2026-09-28 (H05 fragment islands, ADR 0021): measured +1991/+611/+489 B; same 10/5/120 B cushions.
2026-09-28 (PHD-07, strategy work a newer revision supersedes or outlives): measured +569/+151/+144 B; same 10/5/120 B cushions.
2026-09-28 (PHD-03, styles through the CSSOM under a strict style-src): measured -8/+7/+39 B; same 10/5/120 B cushions.
2026-09-29 (PHD-02, owner-scoped route planning): measured +75/+41/-6 B; same 10/5/120 B cushions.
2026-09-29 (H02, sub-field coverage declared, ADR 0022): measured +2924/+890/+753 B; same 10/5/120 B cushions.
2026-09-29 (H13, revision display state, ADR 0023): measured +3168/+1057/+947 B; same 10/5/120 B cushions.
2026-09-29 (H10, lexical render can require a document, ADR 0025): measured +71/+42/-7 B; same 10/5/120 B cushions.
2026-09-29 (PHD-11, the bus's replay drops two unreachable guards): measured -149/-27/-26 B; same 10/5/120 B cushions.
2026-10-01 (PHD-13, the first write waits for SvelteKit's root to mount, ADR 0015): measured +426/+191/+163 B; same 10/5/120 B cushions.
2026-10-02 (H06, a fragment render lands in the boundary that replaced its own): measured +360/+112/+114 B; same 10/5/120 B cushions.
2026-10-02 (PHD-19, the sanitizer settles on a fixed point and reads a scheme through whitespace, ADR 0016): measured +616/+259/+262 B; same 10/5/120 B cushions.
2026-10-04 (combined 2.1: bounded v2 population, locale cache and depth/React integration): paired Node24.19/npm12.0.2, epoch1790957103; measured +7525/+2442/+2129 B; cushions 10/5/120 B.
2026-10-04 (2.1.0: bounded v2/locale/depth/React integration and owner/scheduler fixes):
Paired Node24.19/npm12.0.2, epoch1791096072; +7999/+2573/+2171 B raw/gzip/Brotli; reserves 10/5/120 B.
2026-10-04 (2.1.0): merger reentrancy and accepted-locale/consumer recovery.
Node24.19/npm12.0.2, epoch1791096072; previous sample +314/+39/+24 B raw/gzip/Brotli; reserves 10/5/120 B.
2026-10-08: measured 2.1.0 after fixes for empty v2 fields and fragment response ownership.
Node24.19/npm12.0.2, epoch1791096072: +22/+11/-54 B raw/gzip/Brotli;
retain the prior 10/5/120 B reserves.
2026-10-10 (PR 125, `data-payload-morph` opts a custom element into the morph, ADR 0008 §10): paired Node24.19/npm12.0.2, epoch1791096072;
+66/+14/+16 B raw/gzip/Brotli; retain the prior 10/5/120 B reserves.
2026-10-16 (the json-only population body refuses an interruption, as its stream branch does): paired Node24.19/npm12.0.2, epoch1791096072,
the build of this source against the build before the one statement; +12/+2/+75 B raw/gzip/Brotli; retain the prior reserves (Brotli rises only where it rose).
2026-10-23 (a write no longer waits for an animation frame the browser does not give: a 100 ms fallback in the scheduler, after
WebKit gave a visible preview frame none for seconds): paired Node24.19/npm12.0.2, epoch1792703690, this source against the same HEAD
without the change; +297/+68/+130 B raw/gzip/Brotli; prior reserves kept. The entry rows move with the same change (raw / gzip /
brotli): `adapters/astro/index.js` +297 / +65 / +64, `adapters/astro/middleware-entry.js` +297 / +65 / +75, `adapters/nextjs/index.js`
+297 / +58 / +91, `adapters/nuxt/index.js` +297 / +59 / +57, `adapters/sveltekit/index.js` +297 / +68 / +117, `client.cjs` +289 / +47 /
+110, `client.js` +289 / +48 / +26, `core.cjs` +289 / +45 / +35, `core.js` +289 / +49 / +31, `index.cjs` +586 / +114 / +79, `index.js`
+586 / +118 / +130, `lean.cjs` +297 / +72 / +76, `lean.js` +297 / +71 / 0 (measured lower); the lean and prelude inline rows in their files.
2026-10-23 (the Version PR's own build): the release candidate of #117 at 71ee21a, version string 2.1.0 and its epoch, measured
gzip `lean.js` 37 351 against 37 350 (red), `lean.cjs` 37 358, this row 45 651, `fragment.cjs` 6 480 and `index.cjs` 110 349 — 0 to
3 B under ceilings that kept no gzip reserve. Each of the five gzip ceilings is that measurement + 5 B, the reserve of the other
rows; raw and Brotli stay. The entry rows are recorded here, as above.
2026-10-25 (a saved-only route render runs again on Payload's save): paired Node24.22.1/npm12.0.2, epoch1792958286, this source against the same HEAD without the change; +368/+145/+113 B raw/gzip/Brotli; prior reserves kept.
2026-10-26 (LP0808 names the missing boundary): paired Node24.22.1/npm12.0.2; +209/+75/+78 B; prior reserves kept.
2026-10-26 (the merge decision reads rich text by its shape): the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2): `core.cjs` +656 / +185 / +173, `core.js` +656 / +212 / +121, `index.cjs` +1268 / +391 / -1917 and `index.js` +1268 / +379 / -1910; the two index brotli budgets are not lowered, the drop is compression, not code.
2026-10-26 (the merge decision reads rich text by its shape): paired Node24.22.1/npm12.0.2; +612/+206/+173 B; prior reserves kept.
2026-10-26 (the 2.2 review fixes): the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2; a component that fell is left where it was): `core.cjs` +75 / +15 / -3, `core.js` +75 / +15 / +26, `index.cjs` +486 / +144 / +77, `index.js` +486 / +141 / +187.
2026-10-26 (the 2.2 review fixes): paired Node24.22.1/npm12.0.2; +60/+23/+17 B; prior reserves kept.
2026-10-28 (format and locale reach the binding): the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2, epoch1793120979): `core.cjs` +46 / +30 / +116, `core.js` +46 / +21 / +82, `index.cjs` +80 / +28 / +167, `index.js` +80 / +40 / +63.
2026-10-28 (format and locale reach the binding): paired Node24.22.1/npm12.0.2, epoch1793120979; +34/+21/+23 B; prior reserves kept.
2026-10-28 (the renderers write what the element expects): the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2, epoch1793120979): `core.cjs` +1251 / +449 / +306, `core.js` +1251 / +438 / +319, `index.cjs` +2445 / +824 / +2265, `index.js` +2445 / +828 / +2365.
2026-10-28 (the renderers write what the element expects): paired Node24.22.1/npm12.0.2, epoch1793120979; +1192/+403/+343 B; prior reserves kept.
2026-10-28 (fidelity escalates again on a new value): the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2, epoch1793120979): `core.cjs` +731 / +243 / +179, `core.js` +730 / +237 / +189, `index.cjs` +1434 / +479 / +636, `index.js` +1434 / +476 / +575.
2026-10-28 (fidelity escalates again on a new value): paired Node24.22.1/npm12.0.2, epoch1793120979; +704/+241/+301 B; prior reserves kept.
2026-10-29 (the route renders only for real changes): the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2): `core.cjs` +920 / +262 / +214, `core.js` +920 / +270 / +261, `index.cjs` +1821 / +565 / +325, `index.js` +1821 / +569 / +455.
2026-10-29 (the route renders only for real changes): paired Node24.22.1/npm12.0.2; +901/+256/+238 B; prior reserves kept.
2026-10-29 (the handshake and the gate respect the page): the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2): `core.cjs` +462 / +157 / +151, `core.js` +462 / +154 / +126, `index.cjs` +870 / +323 / +1719, `index.js` +870 / +306 / +988.
2026-10-29 (the handshake and the gate respect the page): the tree-shaking ceilings in tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, Node24.22.1, the same HEAD with and without the change; each keeps the reserve it had): `initLivePreview` +177 from the root and +171 from ./core, `generateInlineScript` +138, `createLivePreviewMiddleware` +130, `LEAN_RUNTIME` +139, `useLivePreviewDocument` +47 from ./react and +49 from ./vue.
2026-10-29 (the handshake and the gate respect the page): paired Node24.22.1/npm12.0.2; +408/+144/+48 B; prior reserves kept.
2026-10-29 (2.2.1, the sanitizer writes the nodes it cleaned): the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2; a component that fell is left where it was): `core.cjs` +199 / +56 / +71, `core.js` +199 / +51 / +51, `index.cjs` +392 / +111 / -318 and `index.js` +392 / +105 / +453. The `index.js` Brotli ceiling stays: 72 962 measured against 74 708.
2026-10-29 (2.2.1, the sanitizer writes the nodes it cleaned): the tree-shaking ceilings in tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, Node24.22.1, the same HEAD with and without the change; each keeps the reserve it had): `lexicalToHtml` +69 from the root, `initLivePreview` +60 from the root, +56 from ./core, `lexicalToHtml` +66 from ./lexical, `generateInlineScript` +53, `createLivePreviewMiddleware` +54, `LEAN_RUNTIME` +59; `morphElement` +1 is left.
2026-10-29 (2.2.1, the sanitizer writes the nodes it cleaned): paired Node24.22.1/npm12.0.2; +193/+49/+139 B; prior reserves kept.
2026-10-30 (the sanitizer checks every URL it admits): the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2): `core.cjs` +84 / +34 / +8, `core.js` +84 / +36 / +8, `index.cjs` +158 / +58 / +47, `index.js` +158 / +61 / +39.
2026-10-30 (the sanitizer checks every URL it admits): the tree-shaking ceilings in tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, Node24.22.1, the same HEAD with and without the change; each keeps the reserve it had): `lexicalToHtml` +33 from the root and +34 from ./lexical, `initLivePreview` +34 from the root and +34 from ./core, `generateInlineScript` +28, `createLivePreviewMiddleware` +26, `LEAN_RUNTIME` +28.
2026-10-30 (the sanitizer checks every URL it admits): paired Node24.22.1/npm12.0.2; +73/+26/-8 B; prior reserves kept. The Brotli ceiling stays where it was: it fell.
2026-10-30 (the CSP merge starts from the fallback): the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2): `index.cjs` +494 / +158 / +78, `index.js` +494 / +141 / +154. csp.ts is server code: no client entry and no inline script moves.
2026-10-30 (the CSP merge starts from the fallback): the tree-shaking ceiling in tree-shaking-budgets.ts moves with the same change and is recorded here, that file being at its line limit (gzip, Node24.22.1, the same HEAD with and without the change; it keeps the reserve it had): `createLivePreviewMiddleware` +164.
2026-10-30 (the session strategy remembers the origin): the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2): `index.cjs` +339 / +106 / +174, `index.js` +339 / +105 / +154, `server.cjs` +335 / +119 / +109, `server.js` +335 / +122 / +124. preview-session.ts is server code: no client entry, no inline script and no tree-shaking row moves.
2026-10-30 (an authorized preview is never cached): the tree-shaking ceiling in tree-shaking-budgets.ts moves with the same change and is recorded here, that file being at its line limit (gzip, Node24.22.1, the same HEAD with and without the change; it keeps the reserve it had): `createLivePreviewMiddleware` +17. The change is in the adapters' shared response code: no root, client or inline row moves.
2026-10-30 (the forwarded cookie is not enumerable): the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2; a component that fell is left where it was): `index.cjs` +68 / +23 / -75, `index.js` +68 / +23 / +69, `server.cjs` +68 / +36 / +8, `server.js` +68 / +37 / +21. The tree-shaking rows do not move, except `lexicalToHtml` from the root by +1 B gzip at the same raw size, which is left inside its reserve. No client entry or inline script moves.
2026-10-30 (strict says when NODE_ENV is unset): the tree-shaking ceiling in tree-shaking-budgets.ts moves with the same change and is recorded here, that file being at its line limit (gzip, Node24.22.1, the same HEAD with and without the change; it keeps the reserve it had): `createLivePreviewMiddleware` +137. strict.ts is adapter code: no root, client or inline row moves.
2026-10-30 (a token lives at most an hour when verified): the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2; a component that fell is left where it was): `index.cjs` +45 / +13 / -17, `index.js` +45 / +11 / -80, `server.cjs` +41 / +9 / +9, `server.js` +41 / +8 / +11. No tree-shaking, client or inline row moves.
2026-10-30 (a CSP source must fit its header): the tree-shaking ceiling in tree-shaking-budgets.ts moves with the same change and is recorded here, that file being at its line limit (gzip, Node24.22.1, the same HEAD with and without the change; it keeps the reserve it had): `createLivePreviewMiddleware` +130. policy.ts is adapter code: no root, client or inline row moves.
2026-10-30 (a ping keeps its safe targets around any whitespace): the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2; a component that fell is left where it was): `core.cjs` +1 / +0 / +35, `core.js` +1 / +0 / +0, `index.cjs` +2 / +2 / +30, `index.js` +2 / +1 / -3.
2026-10-30 (a ping keeps its safe targets around any whitespace): paired Node24.22.1/npm12.0.2; +1/+2/+21 B; prior reserves kept.
2026-10-30 (the CSP fallback table is a Map): the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2; a component that fell is left where it was): `index.cjs` +220 / +6 / +42, `index.js` +220 / +3 / +53.
2026-10-30 (the CSP fallback table is a Map): the tree-shaking ceiling in tree-shaking-budgets.ts moves with the same change and is recorded here, that file being at its line limit (gzip, Node24.22.1, the same HEAD with and without the change; it keeps the reserve it had): `createLivePreviewMiddleware` +3. csp.ts is server code: no client or inline row moves.
2026-10-31 (a hook given a document merges only its updates): the tree-shaking ceilings in tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, Node24.22.1, the same HEAD with and without the change; each keeps the reserve it had): `useLivePreviewDocument` +400 from ./react and +342 from ./vue.
2026-10-31 (an opt-in deadline for the merge): the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2; a component that fell is left where it was): `core.cjs` +386 / +131 / +93, `core.js` +386 / +140 / +134, `index.cjs` +771 / +276 / +175, `index.js` +771 / +285 / +131.
2026-10-31 (an opt-in deadline for the merge): paired Node24.22.1/npm12.0.2; +385/+144/+111 B; prior reserves kept.
2026-10-31 (an opt-in deadline for the merge): the tree-shaking ceilings in tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, Node24.22.1, the same HEAD with and without the change; each keeps the reserve it had): `initLivePreview` +136 from the root, `generateInlineScript` +146, +158 from ./core, `createLivePreviewMiddleware` +142, `LEAN_RUNTIME` +157, `useLivePreviewDocument` +228 from ./react, +217 from ./vue.
2026-10-31 (the runtime takes the merge deadline): the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2; a component that fell is left where it was): `core.cjs` -122 / -44 / +8, `index.js` -221 / -71 / +42.
2026-10-31 (a page can say when it has hydrated): the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2; a component that fell is left where it was): `core.cjs` +223 / +44 / +26, `core.js` +223 / +45 / +50, `index.cjs` +521 / +164 / +56, `index.js` +521 / +147 / +65.
2026-10-31 (a page can say when it has hydrated): paired Node24.22.1/npm12.0.2; +226/+89/+141 B; prior reserves kept.
2026-10-31 (a page can say when it has hydrated): the tree-shaking ceilings in tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, Node24.22.1, the same HEAD with and without the change; each keeps the reserve it had): `initLivePreview` +53 from the root, `generateInlineScript` +89 from the root, `initLivePreview` +64 from ./core, `createLivePreviewMiddleware` +106 from ./nextjs, `LEAN_RUNTIME` +74 from ./lean.
2026-10-31 (the config plugin takes `order` and nullable resolvers and carries its slug): the tree-shaking ceiling of `livePreview` in tree-shaking-budgets.ts moves 1 228 → 1 268 B gzip, measured 1 223 → 1 263 on the same HEAD, recorded here, that file being at its line limit; the five-byte cushion stays.
2026-10-31 (a project on Payload 2 hears that 3.0 ends its support): the tree-shaking ceilings in tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired on the same HEAD): root client +132, root generator +101, core client +114, Next.js middleware +105, React hook +90, Vue composable +84, lean +2; the cushions stay.
a project on Payload 2 hears that 3.0 ends its support: the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2; a component that fell is left where it was): `core.cjs` +274 / +122 / +94, `core.js` +274 / +125 / +59, `index.cjs` +500 / +234 / +365, `index.js` +500 / +249 / +335.
a project on Payload 2 hears that 3.0 ends its support: paired Node24.22.1/npm12.0.2; +226/+106/-33 B; the Brotli ceiling stays, it fell; prior reserves kept.
2026-10-31 (moved rows, kept blocks, select labels, the details reveal, variants, picture sources and internalLinkPattern): the tree-shaking ceilings in tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired, same epoch): lexicalToHtml from root +255, initLivePreview from root +880, generateInlineScript from root +744, initLivePreview from core +863, lexicalToHtml from lexical +246, createLivePreviewMiddleware from nextjs +760, LEAN_RUNTIME from lean +617.
2026-10-31: moved rows, kept blocks, select labels, the details reveal, variants, picture sources and internalLinkPattern: the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2; a component that fell is left where it was): `core.cjs` +2246 / +756 / +576, `core.js` +2246 / +750 / +620, `index.cjs` +4405 / +1442 / -737, `index.js` +4405 / +1446 / -719.
2026-10-31: moved rows, kept blocks, select labels, the details reveal, variants, picture sources and internalLinkPattern: paired Node24.22.1/npm12.0.2; +2132/+733/+590 B; prior reserves kept.
2026-10-31: gated Astro components, route after save, LP0204, LP0711, field factories, the public session factory: the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2; a component that fell is left where it was): `core.cjs` +4817 / +1500 / +1319, `core.js` +4808 / +1529 / +1291, `index.cjs` +1828 / +565 / +390, `index.js` +1828 / +558 / +315, `server.cjs` +303 / +68 / +58, `server.js` +303 / +65 / +56.
2026-10-31: gated Astro components, route after save, LP0204, LP0711, field factories, the public session factory: paired Node24.22.1/npm12.0.2; +673/+225/+196 B; prior reserves kept.
2026-10-31 (gated Astro components, route after save, LP0204, LP0711, field factories, the public session factory): the tree-shaking ceilings in tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired, same epoch): initLivePreview from root +255, generateInlineScript from root +253, initLivePreview from core +242, createLivePreviewMiddleware from nextjs +254, LEAN_RUNTIME from lean +38.
The two prelude profiles, each the runtime plus a prelude that moves on its own,
keep their budgets and their log in bundle-prelude-budgets.ts: this log reached
the 500-line limit a second time, and a split by profile keeps every note next
to the number it explains.
```

### Inline prelude profiles (`scripts/bundle-prelude-budgets.ts`)

```text
The byte budgets of the two inline profiles that carry a prelude ahead of the
runtime — fragments (ADR 0011) and the route refresh — and the log of why
each number is what it is. Split out of `bundle-budgets.ts` on 2026-09-11,
when that log reached the 500-line limit for the second time; the runtime
profiles and their reasons stay there, and every "the prelude did not move"
below refers to the runtime's own change recorded in `INLINE_BUDGET`.
/
2026-10-05 (ADR 0004): accepted data snapshots and owned merge outcomes; paired 2.1.0 measurements at epoch1791096072 (Node24.19/npm12.0.2) retain each row's reserves.
2026-10-05 (ADR 0004): trailing merge timers own their requests and handles.
Measured against the prior 2.1.0 archive with Node24.19/npm12.0.2, epoch1791096072;
changed rows move by their exact measured deltas and retain their previous reserves.
2026-10-04 (2.1.0): stop superseded merges after diagnostics and simplify legacy
relation planning. Paired Node24.19/npm12.0.2 measurements at epoch1791096072 move
changed rows by their measured deltas and preserve existing raw/gzip/Brotli reserves.
The inline script with the fragment prelude ahead of the runtime (ADR 0011);
only a page configured with `fragments` receives it. The prelude itself grew
by the bounded streaming reader that replaced an unbounded `response.text()`.
Raised 2026-09-07 (LP-1, brotli only): 30 581 → 30 690 (measured 30 566). Raw
and gzip still hold — this profile had the most room — so only the metric that
does not reproduce gets its cushion back.
Raised 2026-09-07 (LP-2): raw 110 147 → 110 930 (measured 110 812), gzip
34 697 → 34 975 (measured 34 927), brotli 30 690 → 30 910 (measured 30 748).
Lowered 2026-09-07 (Z19): brotli 30 910 → 30 870, measured 30 748 on a build
that now reproduces. Of the four inline profiles this one had kept the widest
cushion — 162 B where the file documents ~120 — because it had the most room
when the noise was paid for. The other three sit between 115 and 121 B over
their measurement and stay where LP-2 left them.
Raised 2026-09-07 (Z3): raw 110 930 → 112 210 (measured 112 094), gzip 34 975
→ 35 390 (measured 35 339), brotli 30 870 → 31 240 (measured 31 111). This is
the profile the escalation is actually for: with both preludes present a
finding inside a boundary goes to the fragment endpoint and only one outside
every boundary reaches the route.
Raised 2026-09-07 (Z4): raw 112 210 → 114 930 (measured 114 806), gzip 35 390 →
36 220 (measured 36 163), brotli 31 240 → 31 900 (measured 31 775). A boundary
is rendered by a server that is handed exactly these fields, so this profile
is also the one where a page with no binding at all still has a consumer — and
the decision asks the DOM for a boundary before it decides that it has none.
Raised 2026-09-07 (Z5): raw 114 930 → 115 100 (measured 114 978). Both prelude
profiles move by the same 172 B as the runtime they wrap; gzip and brotli hold.
Raised 2026-09-07 (Z6): raw 115 100 → 115 790 (measured 115 668), gzip 36 220 →
36 460 (measured 36 420), brotli 31 900 → 32 150 (measured 32 022). Both
prelude profiles move by the runtime's 331 B plus the 237 B the route strategy
itself grew: the trailing hand-back, and the branch that prefers a host's own
router refresh to fetching the route and morphing it.
Raised 2026-09-07 (Z7): raw 115_790 → 116_030 (measured 115_912), gzip
36_460 → 36_560 (measured 36_511). Brotli holds. Both prelude profiles move
by the runtime's 244 B and nothing of their own.
Raised 2026-09-07 (Z22): raw 116_030 → 116_480 (measured 116_360), gzip
36_560 → 36_620 (measured 36_574), brotli 32_150 → 32_230 (measured 32_108).
The brotli row did not cross; the growth left it 42 B under, and this file
keeps ~120 for the one difference it cannot measure here.
Raised 2026-09-10 (Z9): the runtime's own +3 913 B raw; the prelude did not move.
Lowered 2026-09-10 (Z25): raw 121_260 → 119_973 (measured 119_863), gzip
38_386 → 37_868 (37_818), brotli 33_758 → 33_275 (33_145) — the runtime's
own −1 287 B, the diagnostic table; the prelude did not move.
Raised 2026-09-10 (Z26): raw 119_973 → 120_894 (measured 120_773), gzip
37_868 → 38_164 (38_109), brotli 33_275 → 33_526 (33_399) — the runtime's
own +910 B; the prelude did not move.
Lowered 2026-09-11 (Z28): raw 120_894 → 120_077 (measured 119_956), gzip 38_164 → 38_026
(37_971), brotli 33_526 → 33_416 (33_286) — the runtime's own −817 B (see
INLINE_BUDGET); the prelude did not move.
Raised 2026-09-11 (Z30): raw 120_077 → 120_841 (measured 120_720), gzip 38_026 → 38_207
(38_152), brotli 33_416 → 33_575 (33_445) — the runtime's own +764 B (see
INLINE_BUDGET); the prelude did not move.
Raised 2026-09-11 (Z29): raw 120_841 → 121_143 (measured 121_013), gzip 38_207 → 38_302
(38_246), brotli 33_575 → 33_647 (33_517) — the runtime's own +293 B (see
INLINE_BUDGET); the prelude did not move.
Raised 2026-09-11 (Z27): raw 121_143 → 123_068 (measured 122_938), gzip 38_302 → 39_010
(38_954), brotli 33_647 → 34_239 (34_109) — the runtime's own +1 925 B (see
INLINE_BUDGET); the prelude did not move.
Raised 2026-09-11 (merge of main #64/#65): by the measured difference to the
merged tree, cushions kept (route 119_071 → 119_506 raw measured).
Raised 2026-09-11 (Z31): raw 123_068 → 124_153 (measured 124_023), gzip 39_010 → 39_338
(39_282), brotli 34_239 → 34_589 (34_427) — the runtime's own +1 085 B (see
INLINE_BUDGET); the prelude did not move.
Raised 2026-09-12 (Testlauf B, F1): raw 124_588 → 124_875 (measured 124_754),
gzip 39_505 → 39_588 (39_537), brotli 34_740 → 34_803 (34_631) — the runtime's
own +287 B (see INLINE_BUDGET); the prelude did not move.
Raised 2026-09-12 (B-01): raw 124_875 → 125_051 (measured 125_038) — the
runtime's own +176 B (see INLINE_BUDGET); the prelude did not move.
Raised 2026-09-14 (2.0.1, guesses in a fragment boundary): raw 125_051 → 125_095
(measured 125_077) — the runtime's own +44 B, which the default inline script
took inside its cushion; the prelude did not move.
Raised 2026-09-14 (2.0.1, three diagnostics that said what did not happen): raw 125 095 → 125 125 (+30 B, measured 125 077 → 125 107).
Raised 2026-09-15 (2.0.1: merge-race fix, doctor --header, migrate notice): raw 125 125 → 125 174 (+49 B, measured 125 107 → 125 156).
Raised 2026-09-17 (2.0.2: the shared sanitizer document, annotate's loop-item refusal, the doctor's token rule and help texts): raw 125 174 → 125 191 (+17 B, measured 125 156 → 125 173).
2026-09-17 (2.0.3: the Trusted Types policy on the realm, islands hearing every change, the owed route refresh, the doctor's --token-param): raw 125 191 → 125 632 (+441 B, measured 125 173 → 125 614); gzip 39 588 → 39 703 (+115 B, measured 39 567 → 39 682).
2026-09-18 (2.0.4, diagnostics that say what the page does): raw 125_632 → 126_544 (+912 B), gzip 39_703 → 40_004 (+301 B), brotli 34_803 → 35_065 (+262 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
2026-09-19 (focus survives a keyed move in a structural list): raw 126_544 → 126_568 (+24 B), gzip 40_004 → 40_022 (+18 B), brotli 35_065 → 35_100 (+35 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
2026-09-19 (the sanitizer empties `is`): raw 126_568 → 126_609 (+41 B), gzip 40_022 → 40_032 (+10 B), brotli 35_100 → 35_117 (+17 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
2026-09-19 (2.1: the sanitizer document named per call): raw 126_609 → 126_672 (+63 B), gzip 40_032 → 40_060 (+28 B), brotli 35_117 → 35_132 (+15 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
2026-09-19 (2.1: one scope per runtime session): raw 126_672 → 127_186 (+514 B), gzip 40_060 → 40_258 (+198 B), brotli 35_132 → 35_312 (+180 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
2026-09-22 (2.1: the morph takes its ownership rule): raw 127_186 → 127_101 (−85 B), gzip 40_258 → 40_350 (+92 B), brotli 35_312 → 35_447 (measured +97 B, then restored to 120 B over this host); cushions kept. The reason and common measurement are in bundle-budgets.ts.
2026-09-22 (2.1: exact fragment response identity): raw 127_101 → 127_120 (measured 127_065 → 127_084, +19 B), gzip unchanged at 40_350 (measured 40_321), brotli 35_447 → 35_511 (measured 35_327 → 35_391, +64 B). The comparison used the same dirty morph tree and SOURCE_DATE_EPOCH with only the two handler changes removed; existing cushions stay intact.
2026-09-23 (H08): raw 127_120 → 127_374 (+254 B), gzip 40_350 → 40_331 (−19 B), brotli 35_511 → 35_399 (−112 B); measured with only the managed-head reconciliation added, cushions kept. H14 then moves raw 127_374 → 127_899 (+525 B), gzip 40_331 → 40_520 (+189 B), brotli 35_399 → 35_583 (+184 B) for abort-aware fragment waiters. The reasons and entry measurements are in bundle-budgets.ts.
2026-09-23 (H06: fragment request generation identity): raw 127_899 → 127_995
(+96 B), gzip 40_520 → 40_566 (+46 B), brotli 35_583 → 35_679 (+96 B).
The signal generation now belongs to the dedupe key, so equal revision
numbers in later runtime or owner generations cannot inherit an earlier
promise. Measured against the H08/H14 snapshot, existing cushions kept.
2026-09-24 (2.1, router-commit replay): +904 raw / +210 gzip / +142 brotli in a paired build; the prior cushion stays unchanged. The common measurement and reason are in bundle-budgets.ts.
2026-09-24 (2.1 source freeze): 137_457 raw / 43_196 gzip / 37_714 brotli; the prior 36 B raw, 29 B gzip and 120 B brotli cushions stay unchanged.
2026-09-24 (streamed React hydration): 137_953 raw / 43_336 gzip / 37_838
brotli (+496 / +140 / +124); only the common root-wide dehydrated-boundary
scan moves, and the prior 36 B / 29 B / 120 B cushions stay unchanged.
2026-09-24 (H01 route fidelity): 137_953 / 43_336 / 37_838 →
138_004 / 43_359 / 37_850; the prior cushions stay unchanged.
2026-09-25 (H11): +282 raw / +84 gzip / +146 brotli; the response guards
and paired measurement are in bundle-budgets.ts. Prior cushions retained.
2026-09-27 (PHD-05): guarded island handoff and deduplication in the runtime,
measured +167/+82/+5 B; retain 36/29/120 B cushions. Prelude unchanged.
2026-09-28 (H05 fragment islands, ADR 0021): measured +3295/+903/+686 B; same 36/29/120 B cushions.
2026-09-28 (PHD-07, strategy work a newer revision supersedes or outlives): measured +569/+151/+213 B; same 36/29/120 B cushions.
2026-09-28 (PHD-03, styles through the CSSOM under a strict style-src): measured -8/+6/-64 B; same 36/29/120 B cushions.
2026-09-29 (PHD-02, owner-scoped route planning): measured +97/+52/+44 B; same 36/29/120 B cushions.
2026-09-29 (H02, sub-field coverage declared, ADR 0022): measured +2924/+883/+766 B; same 36/29/120 B cushions.
2026-09-29 (H13, revision display state, ADR 0023): measured +3168/+1034/+880 B; same 36/29/120 B cushions.
2026-09-29 (H10, lexical render can require a document, ADR 0025): measured +71/+44/+48 B; same 36/29/120 B cushions.
2026-09-29 (PHD-11, the bus's replay drops two unreachable guards): measured -149/-43/-36 B; same 36/29/120 B cushions.
2026-09-29 (H15, a host route refresh settles after the host commits, ADR 0028): measured +178/+98/+100 B; same 36/29/120 B cushions.
2026-10-01 (PHD-13, the first write waits for SvelteKit's root to mount, ADR 0015): measured +426/+188/+118 B; same 36/29/120 B cushions.
2026-10-02 (H06, a fragment render lands in the boundary that replaced its own): measured +360/+106/+102 B; same 36/29/120 B cushions.
2026-10-02 (PHD-19, the sanitizer settles on a fixed point and reads a scheme through whitespace, ADR 0016): measured +616/+262/+218 B; same 36/29/120 B cushions.
2026-10-04 (combined 2.1: bounded v2 population, locale cache and depth/React integration): paired Node24.19/npm12.0.2, epoch1790957103; measured +7525/+2732/+2094 B; cushions 36/29/120 B.
2026-10-04 (2.1.0: bounded v2/locale/depth/React integration and owner/scheduler fixes):
Paired Node24.19/npm12.0.2, epoch1791096072; +7999/+2867/+2317 B raw/gzip/Brotli; reserves 36/29/120 B.
2026-10-04 (2.1.0): merger reentrancy and accepted-locale/consumer recovery.
Node24.19/npm12.0.2, epoch1791096072; previous sample +314/+68/-57 B raw/gzip/Brotli; reserves 36/29/120 B.
2026-10-08: measured 2.1.0 after fixes for empty v2 fields and fragment response ownership.
Node24.19/npm12.0.2, epoch1791096072: +153/+63/+14 B raw/gzip/Brotli;
retain the prior 36/29/120 B reserves.
2026-10-10 (PR 125, `data-payload-morph` opts a custom element into the morph, ADR 0008 §10): paired Node24.19/npm12.0.2, epoch1791096072;
+111/+27/+74 B raw/gzip/Brotli; retain the prior reserves.
2026-10-16 (the json-only population body refuses an interruption, as its stream branch does): paired Node24.19/npm12.0.2, epoch1791096072,
the build of this source against the build before the one statement; +12/+11/+15 B raw/gzip/Brotli; retain the prior reserves (Brotli rises only where it rose).
2026-10-23 (the scheduler's frame fallback, recorded with INLINE_BUDGET): paired, +297/+68/+117 B raw/gzip/Brotli; prior reserves kept.
2026-10-25 (a saved-only route render runs again on Payload's save): paired Node24.22.1/npm12.0.2, epoch1792958286, this source against the same HEAD without the change; +368/+137/+93 B raw/gzip/Brotli; prior reserves kept.
2026-10-26 (LP0808 names the missing boundary): paired Node24.22.1/npm12.0.2; +209/+76/+54 B; prior reserves kept.
2026-10-26 (the merge decision reads rich text by its shape): paired Node24.22.1/npm12.0.2; +612/+199/+199 B; prior reserves kept.
2026-10-26 (the 2.2 review fixes): paired Node24.22.1/npm12.0.2; +60/+21/+22 B; prior reserves kept.
2026-10-28 (format and locale reach the binding): paired Node24.22.1/npm12.0.2, epoch1793120979; +34/+22/+35 B; prior reserves kept.
2026-10-28 (the renderers write what the element expects): paired Node24.22.1/npm12.0.2, epoch1793120979; +1192/+419/+333 B; prior reserves kept.
2026-10-28 (fidelity escalates again on a new value): paired Node24.22.1/npm12.0.2, epoch1793120979; +704/+218/+202 B; prior reserves kept.
2026-10-29 (the route renders only for real changes): paired Node24.22.1/npm12.0.2; +901/+294/+301 B; prior reserves kept.
2026-10-29 (the handshake and the gate respect the page): paired Node24.22.1/npm12.0.2; +408/+142/+235 B; prior reserves kept.
2026-10-29 (2.2.1, the sanitizer writes the nodes it cleaned): paired Node24.22.1/npm12.0.2; +193/+49/-26 B; prior reserves kept, the brotli figure that fell left where it was.
2026-10-30 (the sanitizer checks every URL it admits): paired Node24.22.1/npm12.0.2; +73/+25/+13 B; prior reserves kept.
2026-10-30 (a ping keeps its safe targets around any whitespace): paired Node24.22.1/npm12.0.2; +1/+1/+99 B; prior reserves kept.
2026-10-31 (an opt-in deadline for the merge): paired Node24.22.1/npm12.0.2; +385/+143/+89 B; prior reserves kept.
2026-10-31 (a page can say when it has hydrated): paired Node24.22.1/npm12.0.2; +226/+89/+16 B; prior reserves kept.
a project on Payload 2 hears that 3.0 ends its support: paired Node24.22.1/npm12.0.2; +226/+97/+61 B; prior reserves kept.
2026-10-31: moved rows, kept blocks, select labels, the details reveal, variants, picture sources and internalLinkPattern: paired Node24.22.1/npm12.0.2; +2132/+722/+539 B; prior reserves kept.
2026-10-31: gated Astro components, route after save, LP0204, LP0711, field factories, the public session factory: paired Node24.22.1/npm12.0.2; +673/+227/+260 B; prior reserves kept.
2.3.1: an image string with a space, a picture's sources, a Payload 4 upload's srcset, the deadline's report: paired Node24.22.1/npm12.0.2; +144/+88/+169 B; prior reserves kept.
The ledger of bundle-budgets.ts continues here: that file is at its line limit.
2.3.1: an image string with a space, a picture's sources, a Payload 4 upload's srcset, the deadline's report: the entry rows in entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.1/npm12.0.2; a component that fell is left where it was): `core.cjs` +141 / +87 / +66, `core.js` +141 / +84 / +41, `index.cjs` +288 / +181 / +97, `index.js` +288 / +183 / +80.
2.3.1: an image string with a space, a picture's sources, a Payload 4 upload's srcset, the deadline's report: paired Node24.22.1/npm12.0.2; +144/+111/+124 B; prior reserves kept.
2026-11-02 (2.3.1: an image string with a space, a picture's sources, a Payload 4 upload's srcset, the deadline's report): the tree-shaking ceilings in tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired, same epoch): initLivePreview from root +92, generateInlineScript from root +89, initLivePreview from core +91, createLivePreviewMiddleware from nextjs +89, LEAN_RUNTIME from lean +96, useLivePreviewDocument from vue +8.
2026-11-25 (3.0, Payload 2 leaves and its admin is refused with LP0504, ADR 0007 row 25): paired Node24.22.3/npm12.0.2; -9897/-3418/-2708 B; prior reserves kept.
2026-11-26 (3.0, the 2.x aliases leave, ADR 0007 rows 1, 13, 16, 19, 20, 24 and 32): paired Node24.22.3/npm12.0.2; -90/-49/-36 B; prior reserves kept.
2026-11-27 (3.0, a render without a document is refused, ADR 0007 row 18): paired Node24.22.3/npm12.0.2; -31/-16/-5 B; prior reserves kept.
2026-11-27 (3.0, the detector trusts no referrer unasked and Astro delivers through the loader, ADR 0007 rows 22 and 33): paired Node24.22.3/npm12.0.2; +1/+1/+83 B; prior reserves kept.
2026-11-27 (3.0, a partly bound group is covered path by path, ADR 0007 row 17): paired Node24.22.3/npm12.0.2; -496/-214/-242 B; prior reserves kept.
2026-11-27 (3.0, a route refresh returns a promise, ADR 0007 row 23): paired Node24.22.3/npm12.0.2; +32/+8/-2 B; prior reserves kept.
2026-11-27 (3.0, one runtime: the lean profile leaves, ADR 0007 row 37): paired Node24.22.3/npm12.0.2; -20/-4/-1 B; prior reserves kept.
2026-11-27 (3.0, the switches say what they turn on, ADR 0007 row 38): paired Node24.22.3/npm12.0.2; -4/0/+13 B; prior reserves kept.
2026-11-27 (3.0, a rebound binding is written again): paired Node24.22.3/npm12.0.2; +40/+11/+92 B; prior reserves kept.
2026-11-27 (3.0, the defaults are written once): paired Node24.22.3/npm12.0.2; -227/-90/-161 B; prior reserves kept.
2026-11-27 (3.0, a merge has a deadline, ADR 0007 row 27): paired Node24.22.3/npm12.0.2; +32/+15/+32 B; prior reserves kept.
2026-11-27 (3.0, a row id is not a field in the reports): paired Node24.22.3/npm12.0.2; +74/+20/+1 B; prior reserves kept.
2026-11-27 (3.0, ADR 0007 row 40: the route belongs to the router): paired Node24.22.3/npm12.0.2; +555/+205/+156 B; prior reserves kept.
2026-11-27 (3.0, ADR 0007 row 47: the route of a hydrated page goes through the router alone): paired Node24.22.3/npm12.0.2; +47/+30/+41 B; prior reserves kept.
2026-11-28 (3.0, the three runtime files at the 600-line cap are cut: the route's run, the scan of the page, the report of a refused message and the end of a flush are modules of their own): paired Node24.22.3/npm12.0.2; -278/+156/+45 B; prior reserves kept. The bytes fell and the compressed size rose: a method's name and `this` repeat across the file and compress to almost nothing, a function's short name and its extra parameter do not.
2026-11-28 (3.0, a route held until the save no longer holds the patches of the same edit): paired Node24.22.3/npm12.0.2; +29/+9/+27 B; prior reserves kept.
2026-11-30 (3.0, the first save after a load renders the route once): paired Node24.22.3/npm12.0.2; +168/+75/+67 B; prior reserves kept.
2026-11-30 (3.0, the document event the panel posts when it becomes ready is not a save): paired Node24.22.3/npm12.0.2; +289/+92/+80 B; prior reserves kept.
2026-12-01 (3.0.0-rc.4 review: morph detach fix, route hardening, sanitizer policy cache, rel preservation & iterative depth ceiling, incremental skipUnchanged field index & single-pass cache walk): paired Node24.22.3/npm12.0.2; +3622/+1303/+993 B (prelude shrank -154 raw from morph.ts); prior reserves kept.
The inline script with the route prelude and no fragment endpoint: the
delivery shape for a page that wants a route refresh and nothing more.

The distance to `INLINE_FRAGMENT_BUDGET` is the point of the split: the route
prelude costs 2 058 gzip on top of the runtime, the fragment prelude 3 773.
The 1 723 in between are the endpoint request, the fragment protocol and its
abort scaffolding — none of which a route refresh calls.
/
Raised 2026-09-07 (LP-1): raw 105 202 → 105 380 (measured 105 214), gzip
33 014 → 33 070 (measured 33 016), brotli 29 114 → 29 180 (measured 29 049).
Both prelude profiles move by the same 431 B as the runtime they wrap; the
distance between the two, which is the point of this pair, is unchanged.
Raised 2026-09-07 (LP-2): raw 105 380 → 106 000 (measured 105 886), gzip
33 070 → 33 300 (measured 33 258), brotli 29 180 → 29 390 (measured 29 271).
Both prelude profiles move by the same 672 B as the runtime they wrap.
Raised 2026-09-07 (Z3): raw 106 000 → 107 280 (measured 107 168), gzip 33 300
→ 33 730 (measured 33 675), brotli 29 390 → 29 780 (measured 29 658). Both
prelude profiles move by the same 1 303 B as the runtime they wrap.
Raised 2026-09-07 (Z4): raw 107 280 → 109 990 (measured 109 880), gzip 33 730 →
34 540 (measured 34 490), brotli 29 780 → 30 470 (measured 30 342). Both
prelude profiles move by the same 2 712 B as the runtime they wrap. The route
prelude is the one this decision deliberately does not count as a reason to
ask: a refresh re-renders the page from the server and never reads the merged
values, so a page whose only answer to an edit is a route refresh now makes no
REST request at all.
Raised 2026-09-07 (Z5): raw 109 990 → 110 170 (measured 110 052), gzip 34 540 →
34 590 (measured 34 541). Brotli holds. This is the profile where the leading
write matters least and is still worth its bytes: a route refresh is a
server round trip either way, and the patch that lands before it is what the
editor sees in the meantime.
Raised 2026-09-07 (Z6): raw 110 170 → 110 860 (measured 110 744), gzip 34 590 →
34 800 (measured 34 756), brotli 30 470 → 30 710 (measured 30 584). This is the
profile the change is for. Of the 574 B, 237 are the strategy's own: a refusal
hands the request back instead of dropping it, and a page that has registered
a router refresh gets a re-render the framework performs rather than HTML this
package morphs over a reconciler's nodes — which also removes the second HTML
request from every refresh such a page makes.
Raised 2026-09-07 (Z7): raw 110_860 → 111_100 (measured 110_988), gzip
34_800 → 34_890 (measured 34_841). Brotli holds. The route profile is the one
that acts on an unbound change; now the console names the field inside the
group it refreshed the page for.
Raised 2026-09-07 (Z22): raw 111_100 → 111_550 (measured 111_436), gzip
34_890 → 35_040 (measured 34_995), brotli 30_710 → 30_890 (measured 30_767).
Both prelude profiles move by the runtime's 448 B and nothing of their own.
Raised 2026-09-10 (Z9): the runtime's own +3 913 B raw; the prelude did not move.
Lowered 2026-09-10 (Z25): raw 116_308 → 115_021 (measured 114_911), gzip
36_730 → 36_205 (36_155), brotli 32_306 → 31_885 (31_755) — the runtime's
own −1 287 B, the diagnostic table; the prelude did not move.
Raised 2026-09-10 (Z26): raw 115_021 → 115_942 (measured 115_821), gzip
36_205 → 36_492 (36_437), brotli 31_885 → 32_081 (31_934) — the runtime's
own +910 B, in the profile whose refresh strips the stamps they restore.
Lowered 2026-09-11 (Z28): raw 115_942 → 115_125 (measured 115_004), gzip 36_492 → 36_355
(36_300), brotli 32_081 → 31_972 (31_825) — the runtime's own −817 B (see
INLINE_BUDGET); the prelude did not move.
Raised 2026-09-11 (Z30): raw 115_125 → 115_889 (measured 115_768), gzip 36_355 → 36_539
(36_484), brotli 31_972 → 32_143 (31_996) — the runtime's own +764 B (see
INLINE_BUDGET); the prelude did not move. This is the profile in which the
LP0413 verdict has somewhere to go: the route redraws the region.
Raised 2026-09-11 (Z29): raw 115_889 → 116_191 (measured 116_061), gzip 36_539 → 36_631
(36_575), brotli 32_143 → 32_212 (32_065) — the runtime's own +293 B (see
INLINE_BUDGET); the prelude did not move.
Raised 2026-09-11 (Z27): raw 116_191 → 118_116 (measured 117_986), gzip 36_631 → 37_344
(37_288), brotli 32_212 → 32_848 (32_701) — the runtime's own +1 925 B (see
INLINE_BUDGET); the prelude did not move.
Raised 2026-09-11 (Z31): raw 118_116 → 119_201 (measured 119_071), gzip 37_344 → 37_673
(37_617), brotli 32_848 → 33_153 (32_991) — the runtime's own +1 085 B (see
INLINE_BUDGET); the prelude did not move.
Raised 2026-09-12 (Testlauf B, F1): raw 119_636 → 119_923 (measured 119_800),
gzip 37_840 → 37_925 (37_873), brotli 33_288 → 33_352 (33_187) — the runtime's
own +287 B (see INLINE_BUDGET). This is the profile that acts on the finding:
the refresh was always taken, only the ledger behind it was empty.
Raised 2026-09-12 (B-01): raw 119_923 → 120_099 (measured 120_084), gzip
37_925 → 37_970 (37_954) — the runtime's own +176 B (see INLINE_BUDGET); the
prelude did not move.
Raised 2026-09-14 (2.0.1, guesses in a fragment boundary): raw 120_099 → 120_143
(measured 120_123) — the runtime's own +44 B; the prelude did not move.
Raised 2026-09-14 (2.0.1, three diagnostics that said what did not happen): raw 120 143 → 120 173 (+30 B, measured 120 123 → 120 153); gzip 37 970 → 37 983 (+13 B, measured 37 960 → 37 973); brotli 33 352 → 33 445 (measured 33 325, 27 B left, inside brotli's run-to-run swing; ~120 B as the other brotli rows).
Raised 2026-09-15 (2.0.1: merge-race fix, doctor --header, migrate notice): raw 120 173 → 120 222 (+49 B, measured 120 153 → 120 202); gzip 37 983 → 37 995 (+12 B, measured 37 973 → 37 985).
Raised 2026-09-17 (2.0.2: the shared sanitizer document, annotate's loop-item refusal, the doctor's token rule and help texts): raw 120 222 → 120 239 (+17 B, measured 120 202 → 120 219); gzip 37 995 → 37 998 (+3 B, measured 37 985 → 37 988).
2026-09-17 (2.0.3: the Trusted Types policy on the realm, islands hearing every change, the owed route refresh, the doctor's --token-param): raw 120 239 → 120 680 (+441 B, measured 120 219 → 120 660); gzip 37 998 → 38 112 (+114 B, measured 37 988 → 38 102).
2026-09-18 (2.0.3, the release build): brotli is not byte-stable — CI compressed index.js 2 B over a budget that kept 46 B over the local figure; every brotli row now keeps ~120 B (or under the 2 % notice on a small file) and every gzip row at least 12 B over this host's 2.0.3 measurement: brotli 33 445 → 33 534 (measured 33 414).
2026-09-18 (2.0.4, diagnostics that say what the page does): raw 120_680 → 121_592 (+912 B), gzip 38_112 → 38_421 (+309 B), brotli 33_534 → 33_786 (+252 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
2026-09-19 (focus survives a keyed move in a structural list): raw 121_592 → 121_616 (+24 B), gzip 38_421 → 38_444 (+23 B), brotli 33_786 → 33_814 (+28 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
2026-09-19 (the sanitizer empties `is`): raw 121_616 → 121_657 (+41 B), gzip 38_444 → 38_453 (+9 B), brotli 33_814 → 33_819 (+5 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
2026-09-19 (2.1: the sanitizer document named per call): raw 121_657 → 121_720 (+63 B), gzip 38_453 → 38_481 (+28 B), brotli 33_819 → 33_851 (+32 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
2026-09-19 (2.1: one scope per runtime session): raw 121_720 → 122_234 (+514 B), gzip 38_481 → 38_675 (+194 B), brotli 33_851 → 34_027 (+176 B) — the measured difference against a build of this tree without the change, cushions kept; the LP0201/LP0203 split, LP0808 once for an escalation with nowhere to go, and `canEscalate`. The log in bundle-budgets.ts has the whole change.
2026-09-22 (2.1: the morph takes its ownership rule): raw 122_234 → 122_149 (−85 B), gzip 38_675 → 38_684 (+9 B), brotli 34_027 → 34_043 (+16 B); cushions kept. The reason and common measurement are in bundle-budgets.ts.
2026-09-23 (H08): raw 122_149 → 122_403 (+254 B), gzip 38_684 → 38_738 (+54 B), brotli 34_043 → 34_079 (+36 B); the ordered managed-head projection replaces the duplicate-collapsing map and removes stale attributes while keeping owned and foreign tags. Measured against the same H03/H06/morph snapshot, cushions kept. H14 does not enter the route prelude.
2026-09-24 (2.1, router-commit replay): +904 raw / +209 gzip / +192 brotli in a paired build; the prior cushion stays unchanged. The common measurement and reason are in bundle-budgets.ts.
2026-09-24 (2.1 source freeze): 132_025 raw / 41_427 gzip / 36_152 brotli; the prior 20 B raw, 10 B gzip and 120 B brotli cushions stay unchanged.
2026-09-24 (streamed React hydration): 132_521 raw / 41_563 gzip / 36_365
brotli (+496 / +136 / +213); only the common root-wide dehydrated-boundary
scan moves, and the prior 20 B / 10 B / 120 B cushions stay unchanged.
2026-09-24 (H01 route fidelity): 132_521 / 41_563 / 36_365 →
132_572 / 41_585 / 36_346; the prior cushions stay unchanged.
2026-09-25 (H11): +282 raw / +75 gzip / +24 brotli; response guards,
same HEAD epoch and prior cushions (bundle-budgets.ts).
2026-09-27 (PHD-05): shared guarded island handoff and deduplication,
measured +167/+93/+97 B; retain 20/10/120 B cushions. Prelude unchanged.
2026-09-28 (H05 fragment islands, ADR 0021): measured +3291/+793/+605 B; same 20/10/120 B cushions.
2026-09-28 (PHD-07, strategy work a newer revision supersedes or outlives): measured +569/+148/+154 B; same 20/10/120 B cushions.
2026-09-28 (PHD-03, styles through the CSSOM under a strict style-src): measured -8/+6/-15 B; same 20/10/120 B cushions.
2026-09-29 (PHD-02, owner-scoped route planning): measured +97/+62/+52 B; same 20/10/120 B cushions.
2026-09-29 (H02, sub-field coverage declared, ADR 0022): measured +2924/+880/+793 B; same 20/10/120 B cushions.
2026-09-29 (H13, revision display state, ADR 0023): measured +3164/+1042/+845 B; same 20/10/120 B cushions.
2026-09-29 (H10, lexical render can require a document, ADR 0025): measured +71/+41/+43 B; same 20/10/120 B cushions.
2026-09-29 (PHD-11, the bus's replay drops two unreachable guards): measured -149/-22/-4 B; same 20/10/120 B cushions.
2026-09-29 (H15, a host route refresh settles after the host commits, ADR 0028): measured +180/+73/+69 B; same 20/10/120 B cushions.
2026-10-01 (PHD-13, the first write waits for SvelteKit's root to mount, ADR 0015): measured +426/+194/+156 B; same 20/10/120 B cushions.
2026-10-02 (H06, a fragment render lands in the boundary that replaced its own): measured +360/+122/+92 B; same 20/10/120 B cushions.
2026-10-02 (PHD-19, the sanitizer settles on a fixed point and reads a scheme through whitespace, ADR 0016): measured +616/+253/+230 B; same 20/10/120 B cushions.
2026-10-04 (combined 2.1: bounded v2 population, locale cache and depth/React integration): paired Node24.19/npm12.0.2, epoch1790957103; measured +7525/+2679/+2114 B; cushions 20/10/120 B.
2026-10-04 (2.1.0: bounded v2/locale/depth/React integration and owner/scheduler fixes):
Paired Node24.19/npm12.0.2, epoch1791096072; +7999/+2813/+2245 B raw/gzip/Brotli; reserves 20/10/120 B.
2026-10-04 (2.1.0): merger reentrancy and accepted-locale/consumer recovery.
Node24.19/npm12.0.2, epoch1791096072; previous sample +314/+52/+25 B raw/gzip/Brotli; reserves 20/10/120 B.
2026-10-08: measured 2.1.0 after fixes for empty v2 fields and fragment response ownership.
Node24.19/npm12.0.2, epoch1791096072: +22/+10/+29 B raw/gzip/Brotli;
retain the prior 20/10/120 B reserves.
2026-10-10 (PR 125, `data-payload-morph` opts a custom element into the morph, ADR 0008 §10): paired Node24.19/npm12.0.2, epoch1791096072;
+111/+26/+62 B raw/gzip/Brotli; retain the prior reserves.
2026-10-16 (the json-only population body refuses an interruption, as its stream branch does): paired Node24.19/npm12.0.2, epoch1791096072,
the build of this source against the build before the one statement; +12/+10/+26 B raw/gzip/Brotli; retain the prior reserves (Brotli rises only where it rose).
2026-10-23 (the scheduler's frame fallback, recorded with INLINE_BUDGET): paired, +297/+68/+136 B raw/gzip/Brotli; prior reserves kept.
2026-10-25 (a saved-only route render runs again on Payload's save): paired Node24.22.1/npm12.0.2, epoch1792958286, this source against the same HEAD without the change; +368/+163/+130 B raw/gzip/Brotli; prior reserves kept.
2026-10-26 (LP0808 names the missing boundary): paired Node24.22.1/npm12.0.2; +209/+88/+43 B; prior reserves kept.
2026-10-26 (the merge decision reads rich text by its shape): paired Node24.22.1/npm12.0.2; +612/+242/+166 B; prior reserves kept.
2026-10-26 (the 2.2 review fixes): paired Node24.22.1/npm12.0.2; +60/+22/+25 B; prior reserves kept.
2026-10-28 (format and locale reach the binding): paired Node24.22.1/npm12.0.2, epoch1793120979; +34/+20/+34 B; prior reserves kept.
2026-10-28 (the renderers write what the element expects): paired Node24.22.1/npm12.0.2, epoch1793120979; +1192/+406/+362 B; prior reserves kept.
2026-10-28 (fidelity escalates again on a new value): paired Node24.22.1/npm12.0.2, epoch1793120979; +704/+222/+185 B; prior reserves kept.
2026-10-29 (the route renders only for real changes): paired Node24.22.1/npm12.0.2; +901/+288/+334 B; prior reserves kept.
2026-10-29 (the handshake and the gate respect the page): paired Node24.22.1/npm12.0.2; +408/+148/+76 B; prior reserves kept.
2026-10-29 (2.2.1, the sanitizer writes the nodes it cleaned): paired Node24.22.1/npm12.0.2; +193/+49/+107 B; prior reserves kept.
2026-10-30 (the sanitizer checks every URL it admits): paired Node24.22.1/npm12.0.2; +73/+26/+37 B; prior reserves kept.
2026-10-30 (a ping keeps its safe targets around any whitespace): paired Node24.22.1/npm12.0.2; +1/+1/+63 B; prior reserves kept.
2026-10-31 (an opt-in deadline for the merge): paired Node24.22.1/npm12.0.2; +385/+146/+187 B; prior reserves kept.
2026-10-31 (a page can say when it has hydrated): paired Node24.22.1/npm12.0.2; +226/+90/+19 B; prior reserves kept.
a project on Payload 2 hears that 3.0 ends its support: paired Node24.22.1/npm12.0.2; +226/+110/-13 B; the Brotli ceiling stays, it fell; prior reserves kept.
2026-10-31: moved rows, kept blocks, select labels, the details reveal, variants, picture sources and internalLinkPattern: paired Node24.22.1/npm12.0.2; +2132/+726/+627 B; prior reserves kept.
2026-10-31: gated Astro components, route after save, LP0204, LP0711, field factories, the public session factory: paired Node24.22.1/npm12.0.2; +673/+224/+148 B; prior reserves kept.
2.3.1: an image string with a space, a picture's sources, a Payload 4 upload's srcset, the deadline's report: paired Node24.22.1/npm12.0.2; +144/+87/+10 B; prior reserves kept.
2026-11-25 (3.0, Payload 2 leaves and its admin is refused with LP0504, ADR 0007 row 25): paired Node24.22.3/npm12.0.2; -9897/-3463/-2714 B; prior reserves kept.
2026-11-26 (3.0, the 2.x aliases leave, ADR 0007 rows 1, 13, 16, 19, 20, 24 and 32): paired Node24.22.3/npm12.0.2; -90/-43/-49 B; prior reserves kept.
2026-11-27 (3.0, a render without a document is refused, ADR 0007 row 18): paired Node24.22.3/npm12.0.2; -31/-17/-17 B; prior reserves kept.
2026-11-27 (3.0, the detector trusts no referrer unasked and Astro delivers through the loader, ADR 0007 rows 22 and 33): paired Node24.22.3/npm12.0.2; +1/+1/-21 B; prior reserves kept.
2026-11-27 (3.0, a partly bound group is covered path by path, ADR 0007 row 17): paired Node24.22.3/npm12.0.2; -496/-215/-144 B; prior reserves kept.
2026-11-27 (3.0, a route refresh returns a promise, ADR 0007 row 23): paired Node24.22.3/npm12.0.2; +32/+13/+8 B; prior reserves kept.
The notes of the three budget files at their line limit (bundle-budgets.ts, entry-budgets.ts,
tree-shaking-budgets.ts) since 2026-11-25. Until 2026-11-27 they stood in bundle-lean-budgets.ts,
which left with the lean profile (ADR 0007, row 37); its own log left with its budget.
2026-11-25 (3.0, Payload 2 leaves and its admin is refused with LP0504, ADR 0007 row 25): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` -9897/-3150/-2788.
2026-11-25 (3.0, Payload 2 leaves and its admin is refused with LP0504, ADR 0007 row 25): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` -10325/-3221/-2797; `core.js` -10318/-3233/-2798; `index.cjs` -20171/-6299/-3969; `index.js` -20170/-6281/-4284.
2026-11-25 (3.0, Payload 2 leaves and its admin is refused with LP0504, ADR 0007 row 25): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `lexicalToHtml` from `payload-live-preview` -1; `initLivePreview` from `payload-live-preview` -3935; `generateInlineScript` from `payload-live-preview` -3176; `initLivePreview` from `payload-live-preview/core` -3964; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` -3184; `LEAN_RUNTIME` from `payload-live-preview/lean` -3083; `useLivePreviewDocument` from `payload-live-preview/react` -3092; `useLivePreviewDocument` from `payload-live-preview/vue` -3092; `livePreview` from `payload-live-preview/plugin` -46.
2026-11-26 (3.0, the 2.x aliases leave, ADR 0007 rows 1, 13, 16, 19, 20, 24 and 32): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` -90/-41/-66.
2026-11-26 (3.0, the 2.x aliases leave, ADR 0007 rows 1, 13, 16, 19, 20, 24 and 32): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` -524/-141/-96; `core.js` -521/-154/-123; `index.cjs` -1024/-289/-374; `index.js` -1012/-319/-200; `server.cjs` -478/-204/-160; `server.js` -478/-202/-189.
2026-11-26 (3.0, the 2.x aliases leave, ADR 0007 rows 1, 13, 16, 19, 20, 24 and 32): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `escapeHtml` from `payload-live-preview` +1; `lexicalToHtml` from `payload-live-preview` -39; `initLivePreview` from `payload-live-preview` -67; `generateInlineScript` from `payload-live-preview` -37; `initLivePreview` from `payload-live-preview/core` -53; `lexicalToHtml` from `payload-live-preview/lexical` -22; `morphElement` from `payload-live-preview/structural` -2; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` -133; `LEAN_RUNTIME` from `payload-live-preview/lean` -45.
2026-11-27 (3.0, no response on intent alone: the 1.x profile and strict: false leave, ADR 0007 rows 21 and 36): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` +9/+20/-41; `core.js` +9/+29/+23; `index.cjs` +71/+44/-48; `index.js` +71/+35/+35.
2026-11-27 (3.0, no response on intent alone: the 1.x profile and strict: false leave, ADR 0007 rows 21 and 36): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `initLivePreview` from `payload-live-preview` +55; `generateInlineScript` from `payload-live-preview` +29; `initLivePreview` from `payload-live-preview/core` +34; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` -383.
2026-11-27 (3.0, a hook names its document, ADR 0007 rows 26 and 31): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` +13/+8/+83; `core.js` +13/+12/-6; `index.cjs` 0/+1/+42; `index.js` 0/0/-8.
2026-11-27 (3.0, a hook names its document, ADR 0007 rows 26 and 31): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `useLivePreviewDocument` from `payload-live-preview/react` +164; `useLivePreviewDocument` from `payload-live-preview/vue` +159.
2026-11-27 (3.0, a render without a document is refused, ADR 0007 row 18): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` -31/-16/+2.
2026-11-27 (3.0, a render without a document is refused, ADR 0007 row 18): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` -31/-18/-41; `core.js` -31/-19/+16; `index.cjs` -62/-40/-140; `index.js` -62/-36/-21.
2026-11-27 (3.0, a render without a document is refused, ADR 0007 row 18): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `lexicalToHtml` from `payload-live-preview` -20; `initLivePreview` from `payload-live-preview` -17; `generateInlineScript` from `payload-live-preview` -18; `initLivePreview` from `payload-live-preview/core` -16; `lexicalToHtml` from `payload-live-preview/lexical` -19; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` -19; `LEAN_RUNTIME` from `payload-live-preview/lean` -19.
2026-11-27 (3.0, the detector trusts no referrer unasked and Astro delivers through the loader, ADR 0007 rows 22 and 33): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` +1/+1/-8.
2026-11-27 (3.0, the detector trusts no referrer unasked and Astro delivers through the loader, ADR 0007 rows 22 and 33): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` -267/-103/-84; `core.js` -267/-105/-58; `index.cjs` -407/-137/-146; `index.js` -407/-135/-129.
2026-11-27 (3.0, the detector trusts no referrer unasked and Astro delivers through the loader, ADR 0007 rows 22 and 33): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `initLivePreview` from `payload-live-preview` 0; `generateInlineScript` from `payload-live-preview` +1; `initLivePreview` from `payload-live-preview/core` 0; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +1; `LEAN_RUNTIME` from `payload-live-preview/lean` -3; `useLivePreviewDocument` from `payload-live-preview/react` +2; `useLivePreviewDocument` from `payload-live-preview/vue` +2.
2026-11-27 (3.0, a partly bound group is covered path by path, ADR 0007 row 17): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` -496/-223/-169.
2026-11-27 (3.0, a partly bound group is covered path by path, ADR 0007 row 17): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` -593/-215/-165; `core.js` -593/-203/-181; `index.cjs` -1091/-430/-169; `index.js` -1091/-428/+124.
2026-11-27 (3.0, a partly bound group is covered path by path, ADR 0007 row 17): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `escapeHtml` from `payload-live-preview` -1; `initLivePreview` from `payload-live-preview` -205; `generateInlineScript` from `payload-live-preview` -223; `initLivePreview` from `payload-live-preview/core` -203; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` -220; `LEAN_RUNTIME` from `payload-live-preview/lean` -21.
2026-11-27 (3.0, a route refresh returns a promise, ADR 0007 row 23): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `index.cjs` +64/+15/-23; `index.js` +64/+10/-83.
2026-11-27 (3.0, a route refresh returns a promise, ADR 0007 row 23): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `generateInlineScript` from `payload-live-preview` +10; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +5.
2026-11-27 (3.0, one runtime: the lean profile leaves, ADR 0007 row 37): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` -20/-2/+22.
2026-11-27 (3.0, one runtime: the lean profile leaves, ADR 0007 row 37): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` -1944/-641/-463; `core.js` -1940/-658/-565; `index.cjs` -2387/-770/-806; `index.js` -2387/-786/-672.
2026-11-27 (3.0, one runtime: the lean profile leaves, ADR 0007 row 37): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `lexicalToHtml` from `payload-live-preview` -2; `initLivePreview` from `payload-live-preview` -632; `generateInlineScript` from `payload-live-preview` -181; `initLivePreview` from `payload-live-preview/core` -617; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` -205.
2026-11-27 (3.0, one runtime: the lean profile leaves, ADR 0007 row 37): paired Node24.22.3/npm12.0.2; -20/-5/+90 B; prior reserves kept.
2026-11-27 (3.0, the switches say what they turn on, ADR 0007 row 38): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` -4/+2/-2.
2026-11-27 (3.0, the switches say what they turn on, ADR 0007 row 38): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` +333/+83/+52; `core.js` +333/+86/+147; `index.cjs` +419/+104/+132; `index.js` +419/+130/+72.
2026-11-27 (3.0, the switches say what they turn on, ADR 0007 row 38): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `initLivePreview` from `payload-live-preview` +106; `generateInlineScript` from `payload-live-preview` +172; `initLivePreview` from `payload-live-preview/core` +102; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +168.
2026-11-27 (3.0, the switches say what they turn on, ADR 0007 row 38): paired Node24.22.3/npm12.0.2; -4/+2/-101 B; prior reserves kept.
2026-11-27 (3.0, a rebound binding is written again): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` +40/+10/+19.
2026-11-27 (3.0, a rebound binding is written again): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` +40/+17/-37; `core.js` +40/+16/-23; `index.cjs` +80/+27/-49; `index.js` +80/+26/-21.
2026-11-27 (3.0, a rebound binding is written again): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `initLivePreview` from `payload-live-preview` +5; `generateInlineScript` from `payload-live-preview` +12; `initLivePreview` from `payload-live-preview/core` +5; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +13.
2026-11-27 (3.0, a rebound binding is written again): paired Node24.22.3/npm12.0.2; +40/+11/+23 B; prior reserves kept.
2026-11-27 (3.0, the defaults are written once): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` -227/-74/-4.
2026-11-27 (3.0, the defaults are written once): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` -394/-71/-48; `core.js` -396/-72/-39; `index.cjs` -629/-135/-71; `index.js` -629/-165/-420; `server.cjs` +30/+4/+5; `server.js` +30/+6/+4.
2026-11-27 (3.0, the defaults are written once): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `initLivePreview` from `payload-live-preview` -79; `generateInlineScript` from `payload-live-preview` -75; `initLivePreview` from `payload-live-preview/core` -84; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` -76; `useLivePreviewDocument` from `payload-live-preview/react` -4; `useLivePreviewDocument` from `payload-live-preview/vue` -2.
2026-11-27 (3.0, the defaults are written once): paired Node24.22.3/npm12.0.2; -227/-82/-51 B; prior reserves kept.
2026-11-27 (3.0, a merge has a deadline, ADR 0007 row 27): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` +32/+13/-56.
2026-11-27 (3.0, a merge has a deadline, ADR 0007 row 27): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` -371/-128/-96; `core.js` -371/-123/-69; `index.cjs` -165/-89/-93; `index.js` -165/-73/-41.
2026-11-27 (3.0, a merge has a deadline, ADR 0007 row 27): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `lexicalToHtml` from `payload-live-preview` +11; `initLivePreview` from `payload-live-preview` +21; `generateInlineScript` from `payload-live-preview` -213; `initLivePreview` from `payload-live-preview/core` +24; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` -94; `useLivePreviewDocument` from `payload-live-preview/react` -15; `useLivePreviewDocument` from `payload-live-preview/vue` -11.
2026-11-27 (3.0, a merge has a deadline, ADR 0007 row 27): paired Node24.22.3/npm12.0.2; +32/+14/-5 B; prior reserves kept.
2026-11-27 (3.0, a hook hands its referrer switch on in one line): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` -36/-1/+40; `core.js` -36/0/-42; `index.cjs` 0/0/-75; `index.js` 0/0/-24.
2026-11-27 (3.0, a hook hands its referrer switch on in one line): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `useLivePreviewDocument` from `payload-live-preview/react` +2; `useLivePreviewDocument` from `payload-live-preview/vue` +1.
2026-11-27 (3.0, a row id is not a field in the reports): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` +74/+19/+96.
2026-11-27 (3.0, a row id is not a field in the reports): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` +76/+30/+32; `core.js` +76/+30/0; `index.cjs` +150/+40/+103; `index.js` +150/+42/-95.
2026-11-27 (3.0, a row id is not a field in the reports): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `initLivePreview` from `payload-live-preview` +36; `generateInlineScript` from `payload-live-preview` +22; `initLivePreview` from `payload-live-preview/core` +36; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +24.
2026-11-27 (3.0, a row id is not a field in the reports): paired Node24.22.3/npm12.0.2; +74/+20/+44 B; prior reserves kept.
2026-11-27 (3.0, ADR 0007 row 39: a hook session locks onto one origin): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` +53/+10/-14; `core.js` +53/+10/+46; `index.cjs` 0/0/+40; `index.js` 0/-1/+158.
2026-11-27 (3.0, ADR 0007 row 39: a hook session locks onto one origin): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `useLivePreviewDocument` from `payload-live-preview/react` +11; `useLivePreviewDocument` from `payload-live-preview/vue` +7.
2026-11-27 (3.0, ADR 0007 row 40: the route belongs to the router): the rows of bundle-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `INLINE_BUDGET` +555/+220/+101.
2026-11-27 (3.0, ADR 0007 row 40: the route belongs to the router): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `core.cjs` +480/+173/+138; `core.js` +476/+179/+160; `index.cjs` +1033/+387/-137; `index.js` +1029/+390/-1592.
2026-11-27 (3.0, ADR 0007 row 40: the route belongs to the router): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `lexicalToHtml` from `payload-live-preview` -1; `initLivePreview` from `payload-live-preview` +230; `generateInlineScript` from `payload-live-preview` +219; `initLivePreview` from `payload-live-preview/core` +212; `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +236.
2026-11-27 (3.0, ADR 0007 row 40: the route belongs to the router): paired Node24.22.3/npm12.0.2; +555/+206/+146 B; prior reserves kept.
2026-11-27 (3.0, ADR 0007 rows 41 and 42: the payload entry merges into plugin): the rows of entry-budgets.ts move with the same change and are recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `index.cjs` 0/0/+44; `index.js` 0/0/-14.
2026-11-27 (3.0, ADR 0007 rows 41 and 42: the payload entry merges into plugin): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `livePreview` from `payload-live-preview/plugin` -14.
2026-11-27 (3.0, ADR 0007 row 47: the route of a hydrated page goes through the router alone): the row of bundle-budgets.ts moves with the same change and is recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2): the default inline script +47 / +32 / +41, prior reserves kept.
2026-11-27 (3.0, ADR 0007 row 47: the route of a hydrated page goes through the router alone): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): the four adapters +47 raw each for the rule; `adapters/nextjs/client.js`, `adapters/nuxt/client.js`, `adapters/sveltekit/client.js`, `adapters/react/index.js` and `fragment.js` -219 raw each, since the code that keeps a route to a lent refresh left the module they load for its slot (`core/strategies/lent-route.ts`); `client.js` +36, `index.js` +83, `doctor-cli.js` +660 for the doctor's rule, all JavaScript +743.
2026-11-27 (3.0, ADR 0007 row 47: the route of a hydrated page goes through the router alone): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `initLivePreview` from the root and from `/client` +19 each, `generateInlineScript` +25, `createLivePreviewMiddleware` from `/nextjs` +29.
2026-11-27 (3.0, ADR 0007 row 47: the route of a hydrated page goes through the router alone): paired Node24.22.3/npm12.0.2; +47/+30/+55 B; prior reserves kept.
2026-11-28 (3.0, the three runtime files at the 600-line cap are cut: the route's run, the scan of the page, the report of a refused message and the end of a flush are modules of their own): the row of bundle-budgets.ts moves with the same change and is recorded here, that file being at its line limit (raw / gzip / brotli, paired Node24.22.3/npm12.0.2): the default inline script -278 / +188 / +51, prior reserves kept.
2026-11-28 (3.0, the three runtime files at the 600-line cap are cut: the route's run, the scan of the page, the report of a refused message and the end of a flush are modules of their own): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `adapters/astro/index.js` -278 / +169 / +123, `adapters/astro/middleware-entry.js` -278 / +179 / +37, `adapters/nextjs/index.js` -278 / +179 / +59, `adapters/nuxt/index.js` -278 / +175 / +30, `adapters/sveltekit/index.js` -278 / +171 / +106, `client.js` -284 / +82 / +31, `index.js` -562 / +270 / +81, all JavaScript -562 / +293 / +107.
2026-11-28 (3.0, the three runtime files at the 600-line cap are cut: the route's run, the scan of the page, the report of a refused message and the end of a flush are modules of their own): the rows of tree-shaking-budgets.ts and whole-file-budgets.ts move with the same change and are recorded here, the first file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `initLivePreview` from the root +52 and from `/client` +56, `generateInlineScript` +217, `createLivePreviewMiddleware` from `/nextjs` +212; the whole-file row of `initLivePreview` in `client.js` -284 raw.
2026-11-28 (3.0, the three runtime files at the 600-line cap are cut: the route's run, the scan of the page, the report of a refused message and the end of a flush are modules of their own): paired Node24.22.3/npm12.0.2; -278/+161/+34 B; prior reserves kept.
2026-11-28 (3.0, ADR 0007 row 49: the session check sends its origin at once): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `server.js` -456 / -164 / -151; `index.js` -456 / -155 / -154; `client.js` -456 / -154 / -144; `adapters/astro/index.js` -456 / -158 / -175; `adapters/nextjs/index.js` -456 / -163 / -139; `adapters/nuxt/index.js` -456 / -161 / -165; `adapters/sveltekit/index.js` -456 / -162 / -174; all JavaScript -456 / -205 / -197. preview-session.ts is server code: no inline script and no tree-shaking row moves. `client.js` moves because the row counts the files the entry loads, and the chunk with the authorization strategies is among them.
2026-11-28 (3.0, the browser entry takes its names from the modules that define them, so no entry loads a file it uses no binding of): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `client.js` -16356 / -5418 / -4477, the five chunks it no longer loads; `index.js` -3080 / -873 / -651, the default blocks' chunk; `lexical.js` -154 / -59 / -55; `adapters/astro/index.js` 0 / -12 / +52; `adapters/astro/middleware-entry.js` 0 / -18 / -24; `adapters/nextjs/index.js` 0 / +8 / +48; `adapters/nuxt/index.js` 0 / +1 / -34; `adapters/sveltekit/index.js` 0 / +5 / +46; `server.js` 0 / -4 / -3; all JavaScript -322 / -206 / -186. The rows without a raw byte moved because the chunks are drawn anew and their order is what a compressor reads.
2026-11-28 (3.0, the browser entry takes its names from the modules that define them): the row of tree-shaking-budgets.ts moves with the same change and is recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, its reserve kept): `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +119 at the same 190973 raw bytes, from the order of the chunks alone. No inline script and no whole-file row moves.
2026-11-28 (3.0, a route held until the save no longer holds the patches of the same edit): paired Node24.22.3/npm12.0.2; +29/+9/+1 B; prior reserves kept. The default inline script in bundle-budgets.ts moves with the same change and is recorded here, that file being at its line limit: +29/+10/+92 B.
2026-11-28 (3.0, a route held until the save no longer holds the patches of the same edit): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `adapters/astro/index.js` +29 / +5 / +12; `adapters/astro/middleware-entry.js` +29 / +6 / +47; `adapters/nextjs/index.js` +29 / +4 / -32; `adapters/nuxt/index.js` +29 / +7 / +57; `adapters/sveltekit/index.js` +29 / +5 / -6; `client.js` +20 / +5 / +29; `index.js` +49 / +13 / -50; all JavaScript +49 / +17 / +8.
2026-11-28 (3.0, a route held until the save no longer holds the patches of the same edit): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each reserve kept): `initLivePreview` from the root +6, `generateInlineScript` from the root +9, `initLivePreview` from `payload-live-preview/client` +10, `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +7. The whole-file row of `initLivePreview` from `dist/client.js` in whole-file-budgets.ts moves by +20 raw.
2026-11-29 (3.0, `pll doctor --v3` names the files the codemods rewrite and the refused names left in the source): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `doctor-cli.js` +2522 / +769 / +659, the new lists and the codemods' dry run inside the doctor; all JavaScript +2522 / +779 / +695. At the same raw size, from the order of the chunks alone: `adapters/astro/index.js` 0 / +1 / -18; `adapters/astro/middleware-entry.js` 0 / -1 / +44; `adapters/nextjs/index.js` 0 / -2 / +54; `adapters/nuxt/index.js` 0 / -4 / -36; `adapters/sveltekit/index.js` 0 / 0 / +42; `client.js` 0 / +3 / +28; `index.js` 0 / +4 / -41. No inline script, no tree-shaking row and no whole-file row moves.
2026-11-29 (3.0, the help of `pll doctor` says what `--v2` reports on a 3.0 page, and the finding for a preview without the runtime drops "the strict 2.0 default"): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `doctor-cli.js` +46 / +12 / +6, the two texts; all JavaScript +46 / +9 / -28. At the same raw size, from the order of the chunks alone: `adapters/astro/index.js` 0 / -4 / -33; `adapters/astro/middleware-entry.js` 0 / -4 / -81; `adapters/nextjs/index.js` 0 / -3 / +12; `adapters/nuxt/index.js` 0 / +1 / +20; `adapters/sveltekit/index.js` 0 / -5 / -16; `index.js` 0 / 0 / -29. No inline script, no tree-shaking row and no whole-file row moves.
2026-11-29 (3.0, the adapters' startup messages name the option at fault and no "strict mode", and Astro's middleware mode names `authorizePreviewModule`): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `adapters/astro/index.js` +106 / +27 / -3, the two Astro texts; `adapters/astro/middleware-entry.js` +4 / +21 / -22; `adapters/nextjs/index.js` +4 / +13 / -7; `adapters/nuxt/index.js` +4 / +9 / -63; `adapters/sveltekit/index.js` +4 / +6 / -19; `index.js` 0 / +2 / -31; all JavaScript +106 / +35 / +39. Tree-shaking: `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +7 gzip. No inline script and no whole-file row moves.
2026-11-29 (3.0, `pll doctor --updates` asks the registry for the dist-tags and compares them with the installed version): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `doctor-cli.js` +4508 / +1562 / +1265, the comparison, the report and the help; all JavaScript +4425 / +1467 / +1342. At the same raw size, from the order of the chunks alone: `adapters/astro/index.js` 0 / -5 / +50; `adapters/astro/middleware-entry.js` 0 / -5 / +3; `adapters/nextjs/index.js` 0 / 0 / +6; `adapters/nuxt/index.js` 0 / -4 / +45; `adapters/sveltekit/index.js` 0 / -3 / +48; `client.js` 0 / +4 / -5; `index.js` 0 / +6 / +70. No inline script, no tree-shaking row and no whole-file row moves.
2026-11-30 (3.0, `pll doctor --v3` reads the package's `<RichText>` in an Astro template and names an element without a `document`): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `doctor-cli.js` +1938 / +725 / +580, the reader of the elements and the rule; all JavaScript +1938 / +721 / +626. At the same raw size, from the order of the chunks alone: `adapters/astro/index.js` 0 / +1 / -104; `adapters/astro/middleware-entry.js` 0 / +3 / +2; `adapters/nextjs/index.js` 0 / +6 / +14; `adapters/nuxt/index.js` 0 / 0 / -22; `adapters/sveltekit/index.js` 0 / +1 / +28; `index.js` 0 / -2 / +16. No inline script, no tree-shaking row and no whole-file row moves.
2026-11-30 (3.0, the first save after a load renders the route once): paired Node24.22.3/npm12.0.2; +168/+74/+78 B; prior reserves kept. The default inline script in bundle-budgets.ts moves with the same change and is recorded here, that file being at its line limit: +168/+76/+0 B.
2026-11-30 (3.0, the first save after a load renders the route once): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `adapters/astro/index.js` +168 / +81 / +124; `adapters/astro/middleware-entry.js` +168 / +80 / +98; `adapters/nextjs/index.js` +168 / +75 / +48; `adapters/nuxt/index.js` +168 / +81 / +33; `adapters/sveltekit/index.js` +168 / +82 / +115; `client.js` +149 / +59 / +104; `index.js` +317 / +128 / +23; all JavaScript +317 / +139 / +41.
2026-11-30 (3.0, the first save after a load renders the route once): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each reserve kept): `initLivePreview` from the root +59, `generateInlineScript` from the root +86, `initLivePreview` from `payload-live-preview/client` +65, `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +83. The whole-file row of `initLivePreview` from `dist/client.js` in whole-file-budgets.ts moves by +149 raw.
2026-11-30 (3.0, the document event the panel posts when it becomes ready is not a save): paired Node24.22.3/npm12.0.2; +289/+91/+43 B; prior reserves kept. The default inline script in bundle-budgets.ts moves with the same change and is recorded here, that file being at its line limit: +289/+82/+26 B.
2026-11-30 (3.0, the document event the panel posts when it becomes ready is not a save): the rows of entry-budgets.ts move with the same change and are recorded here (raw / gzip / brotli, paired Node24.22.3/npm12.0.2, each row by its delta with its reserve kept): `adapters/astro/index.js` +289 / +86 / +152; `adapters/astro/middleware-entry.js` +289 / +86 / +112; `adapters/nextjs/index.js` +289 / +87 / +9; `adapters/nuxt/index.js` +289 / +89 / +62; `adapters/sveltekit/index.js` +289 / +86 / -23; `client.js` +280 / +105 / +56; `index.js` +569 / +196 / +102; all JavaScript +569 / +174 / +164.
2026-11-30 (3.0, the document event the panel posts when it becomes ready is not a save): the rows of tree-shaking-budgets.ts move with the same change and are recorded here, that file being at its line limit (gzip, paired Node24.22.3/npm12.0.2, each reserve kept): `initLivePreview` from the root +68, `generateInlineScript` from the root +114, `initLivePreview` from `payload-live-preview/client` +58, `createLivePreviewMiddleware` from `payload-live-preview/nextjs` +114. The whole-file row of `initLivePreview` from `dist/client.js` in whole-file-budgets.ts moves by +280 raw.
2026-12-01 (3.0.0-rc.4 review: morph detach fix, route hardening, sanitizer policy cache, rel preservation & iterative depth ceiling, incremental skipUnchanged field index & single-pass cache walk): paired Node24.22.3/npm12.0.2; +3622/+1350/+993 B (prelude shrank -154 raw from morph.ts); prior reserves kept. The default inline script in bundle-budgets.ts moves by +3776/+1317/+982 B.
2026-12-01 (3.0.0-rc.4 review): entry-budgets.ts rows move by paired deltas (Node24.22.3/npm12.0.2, prior reserves kept): `adapters/astro/index.js` +3735/+1531/+1095; `adapters/astro/middleware-entry.js` +3489/+1443/+1162; `adapters/nextjs/index.js` +3735/+1552/+1186; `adapters/nuxt/index.js` +3735/+1555/+1207; `adapters/sveltekit/index.js` +3735/+1544/+1196; `client.js` +3860/+1166/+1032; `fragment.js` +274/+165/+182; `index.js` +7340/+2721/0 (brotli stays 79409, measured 78157); `lexical.js` +277/+145/+135; all JavaScript +7654/+2829/+2353.
2026-12-01 (3.0.0-rc.4 review): tree-shaking-budgets.ts and whole-file-budgets.ts move by paired deltas (Node24.22.3/npm12.0.2, reserves kept): `lexicalToHtml` from root and `/lexical` +130 gzip each; `initLivePreview` from root +1326 and `/client` +1343; `generateInlineScript` +1425; `createLivePreviewMiddleware` +1435; `morphElement` from `/client` tightened -44 gzip (1527 -> 1483); whole-file `morphElement` tightened -279 raw (5900 -> 5621) and `initLivePreview` +3860 raw.
```

### Package entries (`scripts/entry-budgets.ts`)

```text
The byte budgets of the built package, one row per entry and one for the whole.

Since 3.0 the package is one module graph (ADR 0012): the entries share chunks, so a row
measures an entry's closure, its own file with every chunk it loads, in the order the build
reaches them (`entry-closure.ts`). That is what Node parses when a project imports the entry
unbundled. What a bundler keeps of it for one imported name is the tree-shaking gate's
question (`tree-shaking-budgets.ts`), and the closures count a shared chunk once per entry,
so `ALL_JAVASCRIPT_BUDGET` holds what the archive carries: every file once.

2026-11-27 (3.0, one module graph, ADR 0007 row 43): the table starts again on the new
measure. Until then a row was one self-contained file, and the notes of each row, back to
2.0, are in this file's history and in the four files that held the adapter, client, payload
and tool rows. Paired on Node 24.22.3 and npm 12.0.2 against the build of the commit before:
each row is the measured closure plus the reserve its file had (raw, gzip and Brotli each),
and the row of the whole takes the reserves of the root entry. A closure is larger than the
file was, since a chunk carries what any of its entries needs: the four adapters by 3 to 5 %,
the root by 6 %, `core.js` by 14 %, the hooks by 21 and 23 %, `plugins.js` by 72 % and
`fragment.js` by 120 %. All of it is 541 124 bytes in 66 files, against 2 751 547 in the
build before, 1 956 570 of them ESM.

2026-11-27 (3.0, the internal names leave the entries, ADR 0007 row 15): every row moves by
its measured difference against the build of the commit before, paired on Node 24.22.3 and
npm 12.0.2. An entry no longer loads what only its internal exports needed: `structural.js`
goes from 26 539 to 5 776 bytes raw, `codegen.js` from 18 209 to 12 312, the root from
372 577 to 370 808, and all of it from 540 911 to 537 218. The inline scripts are byte for
byte as before.

2026-11-27 (3.0, one browser entry, ADR 0007 row 46): the rows of the core, plugins and
structural entries leave with the entries. `client.js` takes their browser names and goes
from 167 213 to 203 745 bytes raw (the core entry was 189 173), and the root, which exports
`client.js` and the server's names, from 370 808 to 379 870. Part of that is the chunking:
every module that defines a public name is a chunk of its own now
(scripts/chunk-boundaries.ts), 58 chunks where there were 39, and a boundary costs the
import and export lists on both sides and the short names the minifier could give across it.
All of it goes from 537 218 to 544 555 bytes. Every function and class the browser entry
exports keeps its name, and ten names kept for the internal exports that row 15 removed no
longer are. Paired on Node 24.22.3 and npm 12.0.2 against the build of the commit before.

A row moves by its measured difference and keeps its reserve; Brotli moves with the commit
timestamp, so a row keeps about 120 bytes of it.
/
Every JavaScript file under `dist/` once, each measured by itself and the sizes added: what the archive carries.
```

### Tree-shaking ceilings (`scripts/tree-shaking-budgets.ts`)

```text
The gzip budgets of the tree-shaking gate, one per consumer fixture, and the log of why each moved. They live
apart from the gate so that the log can grow without taking the gate past the line limit: the gate measures and
compares, this file decides what a consumer may cost.
/
2026-10-17 (media URLs resolve against `serverURL`): paired builds at the same HEAD epoch1792233083 (Node24.19/npm12.0.2); the five rows that carry the runtime move by their measured gzip delta
(root client +128, generator +70, core client +118, Next middleware +73, lean +80) and keep their cushions.
2026-10-10 (PR 125, `data-payload-morph`, ADR 0008 §10): paired builds at the same HEAD epoch1791096072 (Node24.19/npm12.0.2); the eight rows that carry the runtime or the sanitizer move by their
measured gzip delta (root client +15, generator +42, core client +16, Next middleware +36, lean +8, `./structural` +11, both `lexicalToHtml` +8) and keep their cushions.
2026-10-08 (ADR 0004/0010): response-body cleanup and numeric v2 rows; paired old/current consumer gzip deltas preserve all thirteen reserves.
2026-10-05 (ADR 0004): timer ownership, accepted data snapshots and owned merge outcomes; Node24.19/npm12.0.2 epoch1791096072 measurements retain every reserve.
2026-10-04 (2.1.0): stop superseded merges after diagnostics and simplify legacy
relation planning. Paired Node24.19/npm12.0.2 measurements at epoch1791096072 move
changed rows by their measured deltas and preserve existing raw/gzip/Brotli reserves.
The specifier the consumer imports from.
The one symbol it imports.
How the consumer uses it, so nothing is dropped as unused.
Gzip budget in bytes.
What the number stands for.
Measured 2026-08-27; headroom ~1.5 %.

The three client rows and the generator row rose twice on 2026-09-06: for the
lean profile's own code (the LP0104 message, the renderers that report it, the two
strategy warnings as shared functions). The lean artifact itself is not in any
of them: it lives behind `payload-live-preview/lean`, measured below. Then
again for LP0503, the line a page prints when a trusted admin sends a message
this runtime does not recognise.

2026-09-07 (Z3): the four rows that carry the runtime and the lean row rise
for the fidelity verdict — `initLivePreview` from the barrel 39 236 → 39 650
(measured 39 588), from `./core` 39 211 → 39 590 (39 532), the generator
37 151 → 37 440 (37 383), the Next.js middleware 42 011 → 42 280 (42 221) and
`LEAN_RUNTIME` 25 890 → 26 240 (26 198). Same ~440 B gzip as every other row
that embeds the runtime; the reason is in bundle-budgets.ts.

The three rows carrying the inline runtime were raised on 2026-09-06 for the
~660 B gzip `onUnboundChange` costs it (see bundle-budgets.ts). The generator
row moved furthest because it also gained the route prelude alongside the
fragment one — a second copy of the runtime's own strategy source, which the
generator embeds whole and cannot shake. Raised again the same day for
`data-payload-format`.

2026-11-27: the numbers are Vite 8's (8.4.0, Rolldown 1.3.4, the minifier Vite
picks by default), the bundler Astro 7, SvelteKit 3 and Nuxt 4 install. From
2026-09-06 they were Vite 7's with esbuild as the minifier, because
`@codspeed/vitest-plugin` accepted no newer major. Paired on one tree, each
row moved by its measured difference and kept its reserve: nine fell
(`initLivePreview` from the root by 1 348 B gzip) and three rose (`escapeHtml`
from the root +9, the generator +385, the Next.js middleware +333). In the
first row Rolldown keeps a top-level `Object.freeze({...})` nobody reads,
which Rollup dropped.

The runtime source is emitted as chunks joined at load
(scripts/serialize-source.ts), and Rolldown does not prove that call pure:
importing `escapeHtml` from the barrel came out at 32 512 B gzip, the whole
package, until the expression was annotated `\/* @__PURE__ *\/`. The
annotation is what keeps the barrel shakeable, and the first row holds it.

2026-09-06 (LP0409): the two Lexical rows rise ~350 B gzip. The renderer
writes sanitized HTML, so it pulls the sanitizer, and the sanitizer now
carries the message it prints when the strict policy drops an attribute the
1.x default kept.

2026-09-07 (LP0410): the same two rows rise ~25 B gzip (5 118 → 5 145,
measured 5 143; 5 251 → 5 275, measured 5 272). A `block` node whose slug has
no registered renderer now says so once, naming the slug to register — until
now the only sign was an empty `<div class="lp-block ...">` where the block
should be, in a preview that keeps the server's markup for it (see
bundle-budgets.ts). The line and its warned-once set are all these rows
carry; the write path that keeps the markup is in the field renderers, which
this entry does not pull.

2026-09-07 (Z4): the same five runtime-carrying rows rise for the merge
decision and the window a burst of requests shares — `initLivePreview` from
the barrel 39 650 -> 40 570 (measured 40 505), from `./core` 39 590 -> 40 530
(40 468), the generator 37 440 -> 38 270 (38 215), the Next.js middleware
42 280 -> 43 120 (43 059) and `LEAN_RUNTIME` 26 240 -> 27 060 (27 018). The
same ~830 B gzip every artifact with the runtime pays; what it buys is in
bundle-budgets.ts, and it is a request per keystroke rather than a behaviour.

2026-09-07 (Z5): the leading write of a quiet phase costs ~50 B gzip in every
runtime-carrying row, and only one of the five had that little left:
`LEAN_RUNTIME` 27 060 -> 27 100 (measured 27 062). The other four sit between
5 and 21 B under their ceilings and stay where Z4 left them. What the bytes
buy is 50 ms off a keystroke; see bundle-budgets.ts. *
2026-09-07 (Z6): the trailing run of a refused route refresh and the counter
that stops calling it a failure cost ~100 B gzip in every runtime-carrying
row: `initLivePreview` from the barrel 40 570 -> 40 700 (measured 40 663),
from `./core` 40 530 -> 40 670 (40 630), the generator 38 270 -> 38 650
(38 598) and the Next.js middleware 43 120 -> 43 460 (43 414). `LEAN_RUNTIME`
holds at 27 100 (27 098): the lean profile has no route strategy, and all it pays is the cancelled timer's slot in the runtime state.

2026-09-07 (Z7): LP0201 reaching one level into a group costs ~80 B gzip, and
this time all five runtime-carrying rows crossed: `initLivePreview` from the
barrel 40 700 -> 40 790 (measured 40 746), from `./core` 40 670 -> 40 760
(40 712), the generator 38 650 -> 38 720 (38 681), the Next.js middleware
43 460 -> 43 540 (43 501) and `LEAN_RUNTIME` 27 100 -> 27 220 (27 170). The
diagnostic is in the update pipeline, which every one of them carries; what
the bytes buy is in bundle-budgets.ts.

2026-09-07 (Z22): an item rebuilt from a template keeping the attributes its
predecessors shared costs ~200-440 B gzip in the four rows that carry an array
renderer: `initLivePreview` from the barrel 40 790 -> 41 000 (measured
40 955), from `./core` 40 760 -> 40 950 (40 900), the generator 38 720 ->
39 160 (39 112) and the Next.js middleware 43 540 -> 43 990 (43 939).
`LEAN_RUNTIME` holds at 27 220 (27 174): the lean profile has no array
renderer and no structural applier, so all it pays is the shared attribute
rule. What the bytes buy is in bundle-budgets.ts.

2026-09-10 (Z9): auto-binding costs ~1 360 B gzip in the four rows that carry
the full runtime — `initLivePreview` from the barrel 41 330 -> 42 920
(measured 42 866), from `./core` 41 290 -> 42 860 (42 812), the generator
39 500 -> 40 560 (40 508) and the Next.js middleware 44 330 -> 45 410
(45 358) — and ~190 B in `LEAN_RUNTIME` 27 510 -> 27 750 (27 697), which
carries the option, the marker and the LP0104 line but not the search. What
the bytes buy, and the seam that would take them out of a page that leaves
the option off, is in bundle-budgets.ts.

2026-09-10 (Z25): the frozen diagnostic-code table leaves the runtime, and
the four rows that carry the full one fall ~520 B gzip — `initLivePreview`
from the barrel 42 916 -> 42 402 (measured 42 352), from `./core` 42 862 ->
42 352 (42 302), the generator 40 558 -> 40 034 (39 984) and the Next.js
middleware 45 408 -> 44 879 (44 829). `LEAN_RUNTIME` holds at 27 747
(27 697): the lean profile never carried the table. See bundle-budgets.ts.

2026-09-10 (Z26): keeping a guess through a route refresh costs ~300 B gzip
in the four rows that carry the full runtime — `initLivePreview` from the
barrel 42 402 -> 42 775 (measured 42 725), from `./core` 42 352 -> 42 721
(42 671), the generator 40 034 -> 40 336 (40 281) and the Next.js middleware
44 879 -> 45 179 (45 124). `LEAN_RUNTIME` holds at 27 747 (27 728): the lean profile has no route strategy. See bundle-budgets.ts.

2026-09-11 (Z28): ten rows fall with the runtime and the helpers it shares,
each to its measurement plus the cushion it carried — `escapeHtml` from `payload-live-preview` 224 → 214 (210); `lexicalToHtml` from `payload-live-preview` 5_145 → 5_080 (5_078); `initLivePreview` from `payload-live-preview` 42_775 → 42_577 (42_527); `generateInlineScript` from `payload-live-preview` 40_336 → 40_202 (40_147); `initLivePreview` from `payload-live-preview/core` 42_721 → 42_537 (42_487); `lexicalToHtml` from `payload-live-preview/lexical` 5_275 → 5_203 (5_200); `createLivePreviewMiddleware` from `payload-live-preview/nextjs` 45_179 → 45_046 (44_991); `LEAN_RUNTIME` from `payload-live-preview/lean` 27_747 → 27_587 (27_568); `useLivePreviewDocument` from `payload-live-preview/react` 5_322 → 5_180 (5_100); `useLivePreviewDocument` from `payload-live-preview/vue` 5_311 → 5_176 (5_096).
The bytes are lines the trusted core's mutation run showed no test could
reach; see bundle-budgets.ts.

2026-09-11 (Z30): the five rows that carry the runtime rise by its +764 B raw
(~+180 gzip) — `initLivePreview` from `payload-live-preview` 42_577 → 42_809
(42_759), `generateInlineScript` 40_202 → 40_381 (40_326), `initLivePreview`
from `payload-live-preview/core` 42_537 → 42_785 (42_735),
`createLivePreviewMiddleware` from `payload-live-preview/nextjs` 45_046 →
45_225 (45_170), `LEAN_RUNTIME` from `payload-live-preview/lean` 27_587 →
27_760 (27_741) — and the two Lexical rows fall, because the warn-once for a
block with no renderer left the node renderer for the rich-text write:
`lexicalToHtml` from `payload-live-preview` 5_080 → 5_032 (5_030), from
`payload-live-preview/lexical` 5_203 → 5_165 (5_162). Each to its
measurement plus the cushion it carried; see bundle-budgets.ts.

2026-09-11 (Z29): the same five rows rise by the runtime's +293 B raw
(~+100 gzip) for the wrapper the block-keeping write now pairs inside of —
`initLivePreview` from `payload-live-preview` 42_809 → 42_928 (42_876),
`generateInlineScript` 40_381 → 40_477 (40_420), `initLivePreview` from
`payload-live-preview/core` 42_785 → 42_901 (42_849),
`createLivePreviewMiddleware` from `payload-live-preview/nextjs` 45_225 →
45_319 (45_263), `LEAN_RUNTIME` from `payload-live-preview/lean` 27_760 →
27_865 (27_843). The Lexical rows do not move: the wrapper is the write's
business, not the renderer's. Each to its measurement plus the cushion it
carried; see bundle-budgets.ts.

2026-09-11 (Z27): the same five rows rise by the runtime's +1 925 B raw
(~+710 gzip) for the wait for React's first commit (ADR 0015) —
`initLivePreview` from `payload-live-preview` 42_928 → 43_798 (43_746),
`generateInlineScript` 40_477 → 41_192 (41_135; the generator also carries
the bootstrap built armed for React that it emits for a Next asset page),
`initLivePreview` from `payload-live-preview/core` 42_901 → 43_773 (43_721),
`createLivePreviewMiddleware` from `payload-live-preview/nextjs` 45_319 →
46_374 (46_318; the armed bootstrap and the page facts the adapter threads
through), `LEAN_RUNTIME` from `payload-live-preview/lean` 27_865 → 28_578
(28_556). The Lexical, React and Vue rows do not move: the wait is in
`start()`, which none of them runs. Each to its measurement plus the
cushion it carried; see bundle-budgets.ts.

2026-09-11 (Z31): the same five rows rise by the runtime's +1 085 B raw
(~+330 gzip) for the wait for Vue's mount (ADR 0015, addendum) —
`initLivePreview` from `payload-live-preview` 43_798 → 44_187 (44_135),
`generateInlineScript` 41_192 → 41_520 (41_463), `initLivePreview` from
`payload-live-preview/core` 43_773 → 44_160 (44_108),
`createLivePreviewMiddleware` from `payload-live-preview/nextjs` 46_374 →
46_707 (46_651), `LEAN_RUNTIME` from `payload-live-preview/lean` 28_578 →
28_909 (28_887). No bootstrap moved this time: Vue's mount is state a late
runtime reads, so the generator carries no third bootstrap. The Lexical,
React and Vue rows do not move — the composable never runs `start()`. Each
to its measurement plus the cushion it carried; see bundle-budgets.ts.

2026-09-11 (merge of main #64/#65): the five gzip rows that carry the runtime
rise by the measured difference between the last green build (36fd5ec) and
the merged tree (+120…190 B gzip); each keeps the cushion it carried.

2026-09-11 (Z37): the two rows that carry the generator rise for the
`defaults` profile it now resolves itself — the 1.x row table and the
function that writes it, plus the marker in fixed slot 24 —
`generateInlineScript` from `payload-live-preview` 41_698 → 41_788
(41_731, +202 raw), `createLivePreviewMiddleware` from
`payload-live-preview/nextjs` 46_955 → 47_038 (46_982, +77 raw). The runtime
did not move, so the rows that carry only the runtime keep theirs. Each to
its measurement plus the cushion it carried.

2026-09-12 (Testlauf B, F1): the same five rows rise again, each by the
measured difference with its cushion kept — `initLivePreview` from the
barrel 44_366 → 44_520 (measured 44_466), from `./core` 44_334 → 44_491
(44_437), the generator 41_788 → 41_873 (41_815), the Next.js middleware
47_038 → 47_118 (47_060) and `LEAN_RUNTIME` 29_064 → 29_159 (29_136). The
unbound change reaches the fidelity ledger; the reason is in bundle-budgets.ts.
Raised 2026-09-12 (B-01): the barrel 44_520 → 44_621 (measured 44_567), from
`./core` 44_491 → 44_599 (44_545), the generator 41_873 → 42_252 (42_194) and
the Next.js middleware 47_118 → 47_500 (47_442) — each row by its own measured
difference, every cushion kept. An array row that lacks one of the template's
fields writes nothing where it used to write the placeholder itself; the keys
any row carries are collected once per render and both callers pass them down.
`LEAN_RUNTIME`, `morphElement` and the two renderer rows do not move: none of
them pulls in the array path.

2026-09-14 (2.0.1, three diagnostics): the two Lexical rows rise by +13 gzip,
because `lexicalToHtml` writes through the sanitizer and LP0409 now asks
whether `compat` would have kept `name` before it reports —
`lexicalToHtml` from `payload-live-preview` 5_032 → 5_045 (5_030 → 5_043),
from `payload-live-preview/lexical` 5_165 → 5_178 (5_162 → 5_175). Measured
against origin/main on the same host; each keeps the cushion it carried.

2026-09-17 (2.0.2): the shared sanitizer document and the longer server
warning reach every consumer that carries the sanitizer, each row rising by
its measured difference against 2.0.1 and keeping its cushion — `lexicalToHtml` from `payload-live-preview` 5_045 → 5_090 (5_043 → 5_088); `initLivePreview` from `payload-live-preview` 44_621 → 44_646 (44_601 → 44_626); `initLivePreview` from `payload-live-preview/core` 44_599 → 44_628 (44_579 → 44_608); `lexicalToHtml` from `payload-live-preview/lexical` 5_178 → 5_219 (5_175 → 5_216).

2026-09-17 (2.0.3): the Trusted Types policy on the realm, islands hearing every
change and the owed route refresh reach every consumer that carries the runtime or
the sanitizer, each row rising by its measured difference against 2.0.2 and keeping
its cushion (`LEAN_RUNTIME` had no recorded measurement: 50 B) — `lexicalToHtml` from `payload-live-preview` 5_090 → 5_146 (5088 → 5_144); `initLivePreview` from `payload-live-preview` 44_646 → 44_785 (44626 → 44_765); `generateInlineScript` from `payload-live-preview` 42_252 → 42_400 (42194 → 42_342); `initLivePreview` from `payload-live-preview/core` 44_628 → 44_773 (44608 → 44_753); `lexicalToHtml` from `payload-live-preview/lexical` 5_219 → 5_278 (5216 → 5_275); `createLivePreviewMiddleware` from `payload-live-preview/nextjs` 47_500 → 47_651 (47442 → 47_593); `LEAN_RUNTIME` from `payload-live-preview/lean` 29_203 → 29_366 (— → 29_316).
2026-09-18 (2.0.4): two console lines for a field with no binding (LP0203 beside
LP0201), LP0808 once for an escalation with nowhere to go, and `canEscalate`,
measured against a build of this tree without the change, cushions kept:
`initLivePreview` from `payload-live-preview` 44_785 → 45_069 (measured 44_761 → 45_045);
`generateInlineScript` from `payload-live-preview` 42_400 → 42_714 (measured 42_335 → 42_649);
`initLivePreview` from `payload-live-preview/core` 44_773 → 45_057 (measured 44_749 → 45_033);
`createLivePreviewMiddleware` from `payload-live-preview/nextjs` 47_651 → 47_970 (measured 47_588 → 47_907);
`LEAN_RUNTIME` from `payload-live-preview/lean` 29_366 → 29_531 (measured 29_307 → 29_472).
2026-09-19 (focus survives a keyed move in a structural list): the applier's
focus capture and restore around its commit, measured against a build of main,
cushions kept:
`initLivePreview` from `payload-live-preview` 45_069 → 45_073 (measured 45_045 → 45_049);
`generateInlineScript` from `payload-live-preview` 42_714 → 42_731 (measured 42_649 → 42_666);
`initLivePreview` from `payload-live-preview/core` 45_057 → 45_059 (measured 45_033 → 45_035);
`morphElement` from `payload-live-preview/structural` 1_493 → 1_487 (measured 1_469 → 1_463);
`createLivePreviewMiddleware` from `payload-live-preview/nextjs` 47_970 → 47_986 (measured 47_903 → 47_919).
2026-09-19 (the sanitizer empties `is`): one branch in the sanitizer, carried
by every consumer that carries it, measured against a build of main, cushions
kept:
`lexicalToHtml` from `payload-live-preview` 5_146 → 5_160 (measured 5_144 → 5_158);
`initLivePreview` from `payload-live-preview` 45_073 → 45_087 (measured 45_049 → 45_063);
`generateInlineScript` from `payload-live-preview` 42_731 → 42_739 (measured 42_666 → 42_674);
`initLivePreview` from `payload-live-preview/core` 45_059 → 45_074 (measured 45_035 → 45_050);
`lexicalToHtml` from `payload-live-preview/lexical` 5_278 → 5_291 (measured 5_275 → 5_288);
`createLivePreviewMiddleware` from `payload-live-preview/nextjs` 47_986 → 47_998 (measured 47_914 → 47_926);
`LEAN_RUNTIME` from `payload-live-preview/lean` 29_531 → 29_539 (measured 29_471 → 29_479).
2026-09-19 (2.1: the sanitizer document named per call): one operand in the
sanitizer and one option in the Lexical renderer, measured against a build of
main, cushions kept:
`lexicalToHtml` from `payload-live-preview` 5_160 → 5_367 (measured 5_158 → 5_365);
`initLivePreview` from `payload-live-preview` 45_087 → 45_097 (measured 45_063 → 45_073);
`generateInlineScript` from `payload-live-preview` 42_739 → 42_767 (measured 42_674 → 42_702);
`initLivePreview` from `payload-live-preview/core` 45_074 → 45_092 (measured 45_050 → 45_068);
`lexicalToHtml` from `payload-live-preview/lexical` 5_291 → 5_502 (measured 5_288 → 5_499);
`createLivePreviewMiddleware` from `payload-live-preview/nextjs` 47_998 → 48_026 (measured 47_926 → 47_954);
`LEAN_RUNTIME` from `payload-live-preview/lean` 29_539 → 29_560 (measured 29_479 → 29_500).
2026-09-19 (2.1: one scope per runtime session): the scope class in the
runtime bundle in place of the hand-written cleanup list, measured against a
build of main, cushions kept:
`initLivePreview` from `payload-live-preview` 45_097 → 45_257 (measured 45_073 → 45_233);
`generateInlineScript` from `payload-live-preview` 42_767 → 42_964 (measured 42_702 → 42_899);
`initLivePreview` from `payload-live-preview/core` 45_092 → 45_247 (measured 45_068 → 45_223);
`createLivePreviewMiddleware` from `payload-live-preview/nextjs` 48_026 → 48_249 (measured 47_954 → 48_177);
`LEAN_RUNTIME` from `payload-live-preview/lean` 29_560 → 29_756 (measured 29_500 → 29_696).
2026-09-22 (2.1: the morph takes its ownership rule): five rows move by the
measured difference between main and this branch under the same epoch,
cushions kept — `initLivePreview` from the root 45_257 → 45_296 (measured
45_233 → 45_272), `generateInlineScript` 42_964 → 42_653 (42_899 → 42_588),
`initLivePreview` from `./core` 45_247 → 45_274 (45_223 → 45_250),
`morphElement` from `./structural` 1_487 → 1_512 (1_463 → 1_488), and the
Next.js middleware 48_249 → 47_909 (48_177 → 47_837). Moving the boundary
predicate and making the root and keyed-child decisions agree with ADR 0008
are the same bytes recorded in bundle-budgets.ts.
2026-09-23 (H03/H08/H14/H06 hardening batch): the two generator consumers
move by the measured difference from the post-morph snapshot, with their
existing cushions kept — `generateInlineScript` 42_653 → 43_357 (measured
42_588 → 43_292) and the Next.js middleware 47_909 → 48_653 (47_837 →
48_581). These consumers retain the generated fragment and route sources;
the batch adds bounded fragment reads, ordered managed-head reconciliation,
abort-aware waiters and signal-generation identity for fragment deduping.
The focused entry and inline-profile measurements are recorded beside their
budgets in bundle-budgets.ts and bundle-prelude-budgets.ts.
2026-09-23 (`./plugin`): the new Payload config transform is 1 190 gzip;
its 1 195 B budget keeps the five-byte cushion used by the small entries.
2026-09-24 (last-value preview intent): the plugin consumer measures 1 204
gzip after the URL helper aligns repeated parameters with the adapters; its
1 209 B budget keeps that five-byte cushion.
2026-09-24 (Payload 3's non-localized callback and encoded custom query
key): the same consumer measures 1 223 B gzip; its 1 228 B budget retains
the five-byte cushion.
2026-09-24 (2.1 source freeze): the eight consumers that carry the changed
runtime, morph or hook session were measured again after the owner-scope and
currentness closure. Each row below moves to that measurement with its prior
cushion; the five unaffected consumers retain their existing ceilings.
2026-09-24 (streamed React hydration): the five runtime consumers move by
the paired-build difference from that freeze, with their prior cushions
unchanged — root `initLivePreview` 48_025 → 48_218 (+193 B),
`generateInlineScript` 46_016 → 46_156 (+140 B), core `initLivePreview`
48_014 → 48_205 (+191 B), Next.js middleware 51_297 → 51_432 (+135 B),
and `LEAN_RUNTIME` 31_931 → 32_064 (+133 B). The root-wide dehydrated
boundary scan and its measurement are recorded in ADR 0015 and
bundle-budgets.ts.
2026-09-24 (H01 route fidelity): the five runtime consumers move by the
exact paired-build gzip difference, keeping their prior cushions — root
`initLivePreview` +25 B, `generateInlineScript` +22 B, core
`initLivePreview` +25 B, Next.js middleware +24 B and `LEAN_RUNTIME` +4 B.
The status and inspection counter that cost these bytes are recorded in ADR
0018 and bundle-budgets.ts.
2026-09-25 (H11 explicit response identity, ADR 0004 §4c): paired
measurements add 68–100 B gzip to the seven merger-bearing consumers;
each limit moves by that measured delta with its existing cushion retained.
2026-09-27 (PHD-05 island handoff/deduplication): paired measurements
against the retained source-built archive add 27/101/34/99/108 B gzip to
root client/generator, core client, Next middleware and lean respectively.
Their 24/65/24/72/60 B cushions stay unchanged; other consumers do not move.
2026-09-28 (H05 fragment islands, ADR 0021): paired measurements against the
PHD-05 archive add 682/813/682/827/9 B gzip to root client/generator, core
client, Next middleware and lean, and 13 B to the morph alone; the island
handoff is handed in by the coordinators, so the bare engine carries only
the new option. Cushions 24/65/24/72/60/24 B stay unchanged.
2026-09-28 (PHD-07, strategy work a newer revision supersedes or outlives):
paired measurements against the unfixed source-built archive add
171/156/169/151/55 B gzip to root client/generator, core client, Next
middleware and lean; cushions 24/65/24/72/60 B stay unchanged, other
consumers do not move.
2026-09-28 (PHD-03, styles through the CSSOM under a strict style-src):
paired measurements against the PHD-07 archive add 8/6/8/5 B gzip to root
client/generator, core client and Next middleware (raw shrinks by 7-8 B);
cushions 24/65/24/72 B stay unchanged, lean and the plugin manager do not move.
2026-09-29 (PHD-02, owner-scoped route planning): paired measurements against
the PHD-03 archive: root and core client +42 B gzip, generator -29, Next
middleware -24, lean -10; each ceiling follows with its cushion
(24/65/24/72/60 B) unchanged.
2026-09-29 (H02, sub-field coverage declared, ADR 0022): paired
measurements against the PHD-08 archive: root client +1 155, generator
+908, core client +1 123, Next middleware +912, lean +886 B gzip, the plugin
manager and the root Lexical import +1. The runtime carries the coverage
rule, the bounded comparison, `data-payload-covers` and the dependencies of
rendered boundaries and route markers; every ceiling keeps its cushion
(24/65/24/72/60/56/2 B).
2026-09-29 (H13, revision display state, ADR 0023): paired measurements
against the H02 archive: root client +1 121, generator +1 069, core client
+1 123, Next middleware +1 050, lean +858 B gzip, the React hook +14 and the
Vue composable +21 for `revision`. The runtime carries the per-revision
ledger and its seven call sites; every ceiling keeps its cushion
(24/65/24/72/60/80/59 B).
2026-09-29 (H10, lexical render can require a document, ADR 0025): paired
measurements against the H12 archive: root client +49, generator +48, core
client +46, Next middleware +41, lean +44, the root Lexical import +36 and
`/lexical` +37 B gzip, for `requireDocument` and the longer warning that
names it; every ceiling keeps its cushion.
2026-09-29 (PHD-11, the bus's replay drops two unreachable guards): paired
measurements against the H10 archive: root client -23, generator -27, core
client -8, Next middleware -17, lean -23, the React hook -33 and the Vue
composable -29 B gzip; every ceiling moves down by its difference and keeps
its cushion.
2026-09-29 (O-35, deprecations warn before 3.0, ADR 0026): paired
measurements against the PHD-11 archive: generator +358, Next middleware
+261 and `/lexical` +1 B gzip, for the development warnings the generator
and the adapters give for `defaults: 'v1'` and `onUnboundChange`, and the
helper that prints them once; the browser runtime does not change. Every
ceiling keeps its cushion.
2026-09-29 (H15, a host route refresh settles after the host commits,
ADR 0028): paired measurements against the H07 archive: generator +306 and
Next middleware +332 B gzip. Both carry the route and fragment prelude
sources, which gain the `LP0810` check on a refresh that returns no promise
(route prelude +73 B gzip); every ceiling keeps its cushion.
2026-10-01 (PHD-13, the first write waits for SvelteKit's root to mount,
ADR 0015): paired measurements against the H17 archive: root client +155,
generator +177, core client +155, Next middleware +207 and lean +139 B gzip,
for the wait on SvelteKit's announcer and the table that picks a wait by
framework; every ceiling keeps its cushion.
2026-10-02 (H06, a fragment render lands in the boundary that replaced its
own, ADR 0011): paired measurements against the H08 archive: root client
+177, core client +171, generator -5 and Next middleware -3 B gzip, for the
lookup of the replacement boundary and the cache rebuild before its
fallback patch; every ceiling keeps its cushion.
2026-10-02 (PHD-19, the sanitizer settles on a fixed point and reads a scheme
through whitespace, ADR 0016): paired measurements against the H06 archive
(34d51bb): root `lexicalToHtml` +289, root client +257, generator +219, core
client +251, `/lexical` +292, Next middleware +232 and lean +296 B gzip, for
the second parse, its cap and warning, and the reading of a scheme through
whitespace; every ceiling keeps its cushion.
2026-10-23 (a write no longer waits for an animation frame the browser does not give: the scheduler's 100 ms fallback): paired measurements
of the same HEAD without and with the change: root client +60, generator +66, core client +61, Next middleware +59 (not red, but its cushion
had shrunk to 6 B) and lean +71 B gzip; every ceiling keeps its cushion.
2026-11-03 (2.4, the defaults 3.0 changes say so in development): paired, same Node, each row by its
gzip delta with its reserve kept — `initLivePreview` +172 (root) / +166 (core), `generateInlineScript` +99, `createLivePreviewMiddleware` +100, `useLivePreviewDocument` +404 (React) / +381 (Vue).
2026-11-04 (2.4, those notices read `process.env.NODE_ENV` in place, and the gate defines it as a consumer's production build does): paired, same
Node; the four rows that carry a notice fall by their gzip — `useLivePreviewDocument` −373 (React) / −365 (Vue), `initLivePreview` −188 (root) / −182 (core); nine rows byte-identical; reserves kept.
/
2026-10-28 (the renderers write what the element expects): paired, same epoch: +2 B gzip; reserve kept.
2026-11-27 (3.0, one module graph, ADR 0007 row 43): paired Node24.22.3/npm12.0.2; +112 B gzip; reserve kept.
2026-11-27 (3.0, the internal names leave the entries, ADR 0007 row 15): paired Node24.22.3/npm12.0.2: -130 B gzip; reserve kept.
2026-11-27 (3.0, one browser entry and a chunk boundary per public module, ADR 0007 row 46): paired Node24.22.3/npm12.0.2: +65 B gzip; reserve kept.
2026-10-04: paired combined 2.1 population/locale integration adds +3117 B gzip; retain 24 B cushion.
2026-10-04 (2.1.0): paired owner/scheduler and bounded v2/locale integration, +3259 B gzip.
Node24.19/npm12.0.2, epoch1791096072; retain the original 24 B gzip reserve.
2026-10-04 (2.1.0, epoch1791096072): merger reentrancy and locale recovery +25 B gzip; retain 24 B.
2026-10-25 (a saved-only route render runs again on Payload's save): Node24.22.1, the same HEAD with and
without the change: +170 B gzip; retain the reserve it had.
2026-10-26 (LP0808 names the missing boundary): Node24.22.1, the same HEAD with and
without the change: +86 B gzip; retain the reserve it had.
2026-10-26 (the merge decision reads rich text by its shape): Node24.22.1, the same HEAD with and
without the change: +230 B gzip; retain the reserve it had.
2026-10-26 (the 2.2 review fixes): Node24.22.1, the same HEAD with and
without the change: +28 B gzip; retain the reserve it had.
2026-10-28 (format and locale reach the binding): paired, same epoch: +26 B gzip; reserve kept.
2026-10-28 (the renderers write what the element expects): paired, same epoch: +478 B gzip; reserve kept.
2026-10-28 (fidelity escalates again on a new value): paired, same epoch: +288 B gzip; reserve kept.
2026-10-29 (the route renders only for real changes): Node24.22.1, the same HEAD with and
without the change: +318 B gzip; retain the reserve it had.
2026-11-27 (3.0, one module graph, ADR 0007 row 43): paired Node24.22.3/npm12.0.2; -286 B gzip; reserve kept.
2026-11-27 (3.0, the internal names leave the entries, ADR 0007 row 15): paired Node24.22.3/npm12.0.2: -52 B gzip; reserve kept.
2026-11-27 (3.0, one browser entry and a chunk boundary per public module, ADR 0007 row 46): paired Node24.22.3/npm12.0.2: +299 B gzip; reserve kept.
2026-10-04: paired combined 2.1 population/locale integration adds +2476 B gzip; retain 65 B cushion.
2026-10-04 (2.1.0): paired owner/scheduler and bounded v2/locale integration, +2610 B gzip.
Node24.19/npm12.0.2, epoch1791096072; retain the original 65 B gzip reserve.
2026-10-04 (2.1.0, epoch1791096072): merger reentrancy and locale recovery +37 B gzip; retain 65 B.
2026-10-25 (a saved-only route render runs again on Payload's save): Node24.22.1, the same HEAD with and
without the change: +147 B gzip; retain the reserve it had.
2026-10-26 (LP0808 names the missing boundary): Node24.22.1, the same HEAD with and
without the change: +73 B gzip; retain the reserve it had.
2026-10-26 (the merge decision reads rich text by its shape): Node24.22.1, the same HEAD with and
without the change: +226 B gzip; retain the reserve it had.
2026-10-26 (the 2.2 review fixes): Node24.22.1, the same HEAD with and
without the change: +175 B gzip; retain the reserve it had.
2026-10-28 (format and locale reach the binding): paired, same epoch: +20 B gzip; reserve kept.
2026-10-28 (the renderers write what the element expects): paired, same epoch: +412 B gzip; reserve kept.
2026-10-28 (fidelity escalates again on a new value): paired, same epoch: +239 B gzip; reserve kept.
2026-10-29 (the route renders only for real changes): Node24.22.1, the same HEAD with and
without the change: +270 B gzip; retain the reserve it had.
2026-11-27 (3.0, one module graph, ADR 0007 row 43): paired Node24.22.3/npm12.0.2; -23 B gzip; reserve kept.
2026-10-04: paired combined 2.1 population/locale integration adds +3144 B gzip; retain 24 B cushion.
2026-10-04 (2.1.0): paired owner/scheduler and bounded v2/locale integration, +3286 B gzip.
Node24.19/npm12.0.2, epoch1791096072; retain the original 24 B gzip reserve.
2026-10-04 (2.1.0, epoch1791096072): merger reentrancy and locale recovery +20 B gzip; retain 24 B.
2026-10-25 (a saved-only route render runs again on Payload's save): Node24.22.1, the same HEAD with and
without the change: +172 B gzip; retain the reserve it had.
2026-10-26 (LP0808 names the missing boundary): Node24.22.1, the same HEAD with and
without the change: +87 B gzip; retain the reserve it had.
2026-10-26 (the merge decision reads rich text by its shape): Node24.22.1, the same HEAD with and
without the change: +230 B gzip; retain the reserve it had.
2026-10-26 (the 2.2 review fixes): Node24.22.1, the same HEAD with and
without the change: +30 B gzip; retain the reserve it had.
2026-10-28 (format and locale reach the binding): paired, same epoch: +41 B gzip; reserve kept.
2026-10-28 (the renderers write what the element expects): paired, same epoch: +466 B gzip; reserve kept.
2026-10-28 (fidelity escalates again on a new value): paired, same epoch: +293 B gzip; reserve kept.
2026-10-29 (the route renders only for real changes): Node24.22.1, the same HEAD with and
without the change: +326 B gzip; retain the reserve it had.
2026-11-27 (3.0, one module graph, ADR 0007 row 43): paired Node24.22.3/npm12.0.2; -235 B gzip; reserve kept.
2026-11-27 (3.0, the internal names leave the entries, ADR 0007 row 15): paired Node24.22.3/npm12.0.2: -26 B gzip; reserve kept.
2026-11-27 (3.0, one browser entry and a chunk boundary per public module, ADR 0007 row 46): the row of the core entry, measured from `/client`: +290 B gzip; reserve kept.
2026-11-27 (3.0, one module graph, ADR 0007 row 43): paired Node24.22.3/npm12.0.2; -30 B gzip; reserve kept.
2026-11-27 (3.0, the internal names leave the entries, ADR 0007 row 15): paired Node24.22.3/npm12.0.2: -130 B gzip; reserve kept.
2026-11-27 (3.0, one browser entry and a chunk boundary per public module, ADR 0007 row 46): paired Node24.22.3/npm12.0.2: +65 B gzip; reserve kept.
2026-11-27 (3.0, the internal names leave the entries, ADR 0007 row 15): paired Node24.22.3/npm12.0.2: +1 B gzip; reserve kept.
2026-11-27 (3.0, one browser entry and a chunk boundary per public module, ADR 0007 row 46): the row of the structural entry, measured from `/client`: +11 B gzip; reserve kept.
2026-10-04: paired combined 2.1 population/locale integration adds +2467 B gzip; retain 72 B cushion.
2026-10-04 (2.1.0): paired owner/scheduler and bounded v2/locale integration, +2600 B gzip.
Node24.19/npm12.0.2, epoch1791096072; retain the original 72 B gzip reserve.
2026-10-04 (2.1.0, epoch1791096072): merger reentrancy and locale recovery +41 B gzip; retain 72 B.
2026-10-24 (2.1.1): `manageCsp: 'full'` keeps `frame-ancestors` when no script carries
the nonce, with a development warning. Node24.22.1, same tree with and without it:
58_570 → 58_755, +185 B gzip; retain the 57 B it had.
2026-10-25 (a saved-only route render runs again on Payload's save): Node24.22.1, the same HEAD with and
without the change: +139 B gzip; retain the reserve it had.
2026-10-26 (the adapters forward the visibility gate): Node24.22.1, the same HEAD with and without the change: +29 B gzip; retain the reserve it had.
2026-10-26 (LP0808 names the missing boundary): Node24.22.1, the same HEAD with and
without the change: +76 B gzip; retain the reserve it had.
2026-10-26 (the merge decision reads rich text by its shape): Node24.22.1, the same HEAD with and
without the change: +213 B gzip; retain the reserve it had.
2026-10-26 (the 2.2 review fixes): Node24.22.1, the same HEAD with and
without the change: +176 B gzip; retain the reserve it had.
2026-10-28 (format and locale reach the binding): paired, same epoch: +21 B gzip; reserve kept.
2026-10-28 (the renderers write what the element expects): paired, same epoch: +412 B gzip; reserve kept.
2026-10-28 (fidelity escalates again on a new value): paired, same epoch: +244 B gzip; reserve kept.
2026-10-29 (the route renders only for real changes): Node24.22.1, the same HEAD with and without the change: +266 B gzip; retain the reserve it had.
2026-11-05 (2.4.2, a full-mode merge keeps the page's 'unsafe-inline'): paired, same epoch: 62_529 → 62_695, +166 B gzip; reserve kept.
2026-11-05 (2.4.2, the union also reaches the page's own script-src-elem): paired, same epoch: 62_695 → 62_725, +30 B gzip; reserve kept.
2026-11-24 (each strict refusal names its remedy): paired Node22.23.2: 62_734 → 62_849, +115 B gzip; reserve kept.
2026-11-27 (3.0, one module graph, ADR 0007 row 43): paired Node24.22.3/npm12.0.2; -110 B gzip; reserve kept.
2026-11-27 (3.0, one browser entry and a chunk boundary per public module, ADR 0007 row 46): paired Node24.22.3/npm12.0.2: -2 B gzip; reserve kept.
2026-11-29 (3.0, the startup messages name the option at fault and no strict mode): +7 B gzip; reserve kept.
2026-10-04: paired combined 2.1 population/locale integration adds +3075 B gzip; retain 80 B cushion.
2026-10-04 (2.1.0, epoch1791096072): merger reentrancy and locale recovery -14 B gzip; retain 80 B.
2026-11-27 (3.0, one module graph, ADR 0007 row 43): paired Node24.22.3/npm12.0.2; +14 B gzip; reserve kept.
2026-11-27 (3.0, one browser entry and a chunk boundary per public module, ADR 0007 row 46): paired Node24.22.3/npm12.0.2: +16 B gzip; reserve kept.
2026-10-04: paired combined 2.1 population/locale integration adds +3070 B gzip; retain 80 B cushion.
2026-10-04 (2.1.0, epoch1791096072): merger reentrancy and locale recovery -21 B gzip; retain 80 B.
2026-11-27 (3.0, one module graph, ADR 0007 row 43): paired Node24.22.3/npm12.0.2; +17 B gzip; reserve kept.
2026-11-27 (3.0, the internal names leave the entries, ADR 0007 row 15): paired Node24.22.3/npm12.0.2: +2 B gzip; reserve kept.
2026-11-27 (3.0, one browser entry and a chunk boundary per public module, ADR 0007 row 46): paired Node24.22.3/npm12.0.2: +14 B gzip; reserve kept.
2026-11-27 (3.0, one module graph, ADR 0007 row 43): paired Node24.22.3/npm12.0.2; +16 B gzip; reserve kept.
2026-11-27 (3.0, one browser entry and a chunk boundary per public module, ADR 0007 row 46): the row of the plugins entry, measured from `/client`: -34 B gzip; reserve kept.
2026-11-24 (the URL builder trims its base in a loop): paired Node22.23.2: 1_263 → 1_277, +14 B gzip; the 5 B stay.
```

### Whole-file ceilings (`scripts/whole-file-budgets.ts`)

```text
What a bundler that takes a file whole ships for one export: the chunk the
entry takes the name from and everything that chunk imports, in raw bytes.
webpack and Turbopack bundle that way, and so does a Next.js project; the
tree-shaking rows measure Vite, which drops what is unused inside a file, and
would not move if two features became one chunk. Read off `dist` without a
bundler, so a row moves with the build alone (ADR 0007, row 46).
/
The entry's file under `dist/`.
The one export a project takes from it.
Budget in raw bytes.
What the number stands for.
Measured 2026-11-27 on the build that draws a chunk boundary around every
module that defines a public name (scripts/chunk-boundaries.ts), Node 24.22.3
and npm 12.0.2; each budget is the measurement and about half a percent.
Without the boundaries the client, the plugin manager and the built-in
plugins were one chunk of 123 596 bytes, which is what every one of the first
four rows would have taken; a Next.js 16 app then shipped 17 kB gzip for
`PluginManager` where it ships 2.8 kB.
/
```

### Bundle budget unit pins (`tests/unit/bundle-budgets.test.ts`)

```text
2026-10-04 (2.1.0): stop superseded merges after diagnostics and simplify legacy
relation planning. Paired Node24.19/npm12.0.2 measurements at epoch1791096072 move
changed rows by their measured deltas and preserve existing raw/gzip/Brotli reserves.
2026-10-16 (the json-only population body refuses an interruption): +12/+2/+75 default,
+12/+2/0 lean, +12/+10/+26 route, +12/+11/+15 fragments (Brotli rises only where it rose);
reserves unchanged.
2026-10-10 (PR 125, ADR 0008 §10): +66/+14/+16 default, +21/+8/+14 lean, +111/+26/+62 route,
+111/+27/+74 fragments; reserves unchanged.
2026-10-08: paired Node24.19/npm12.0.2, epoch1791096072; after empty Payload2
fields and fragment response fixes. Exact measured deltas retain each
profile's previous raw/gzip reserves and its 120-byte Brotli reserve.
2026-10-23 (the scheduler's frame fallback): +297/+68/+130 default, +297/+71/+75 lean,
+297/+68/+136 route, +297/+68/+117 fragments; reserves unchanged.
2026-10-23 (the Version PR's own build): gzip + 5 B over its measurement; raw and Brotli unchanged.
2026-10-25 (a saved-only route render runs again on Payload's save): +368/+145/+113 default,
+159/+32/+3 lean, +368/+163/+130 route, +368/+137/+93 fragments; reserves unchanged.
2026-10-26 (LP0808 names the missing boundary): +209/+75/+78 default, lean unchanged,
+209/+88/+43 route, +209/+76/+54 fragments; reserves unchanged.
2026-10-26 (the merge decision reads rich text by its shape): +612/+206/+173 default,
+615/+199/+137 lean, +612/+242/+166 route, +612/+199/+199 fragments; reserves unchanged.
2026-10-26 (the 2.2 review fixes): +60/+23/+17 default, +31/+21/+31 lean,
+60/+22/+25 route, +60/+21/+22 fragments; reserves unchanged.
2026-10-28 (format and locale reach the binding): +34/+21/+23 default, +34/+33/+27 lean,
+34/+20/+34 route, +34/+22/+35 fragments; reserves unchanged.
2026-10-28 (the renderers write what the element expects): +1192/+403/+343 default,
+1192/+389/+374 lean, +1192/+406/+362 route, +1192/+419/+333 fragments; reserves unchanged.
2026-10-28 (fidelity escalates again on a new value): +704/+241/+301 default,
+704/+265/+213 lean, +704/+222/+185 route, +704/+218/+202 fragments; reserves unchanged.
2026-10-29 (2.2.1, the sanitizer writes the nodes it cleaned): +193/+49/+139 default,
+193/+61/+82 lean, +193/+49/+107 route, +193/+49/-26 fragments (Brotli left); reserves unchanged.
2026-10-30 (the sanitizer checks every URL it admits): +73/+26/0 default (Brotli fell, left),
+73/+28/+36 lean, +73/+26/+37 route, +73/+25/+13 fragments; reserves unchanged.
2026-10-30 (a ping keeps its safe targets around any whitespace): +1/+2/+21 default,
+1/+1/-2 lean (Brotli left), +1/+1/+63 route, +1/+1/+99 fragments; reserves unchanged.
2026-10-31 (a project on Payload 2 hears that 3.0 ends its support): +226/+106/-33 default,
+11/+5/+1 lean, +226/+110/-13 route, +226/+97/+61 fragments; reserves unchanged.
2026-10-31 (moved rows, kept blocks, select labels, the details reveal, variants, picture
sources and internalLinkPattern): the pins follow the paired measurement in the budget files.
2026-11-25 (3.0, Payload 2 leaves and its admin is refused with LP0504, ADR 0007 row 25):
-9897/-3150/-2788 default, -9686/-3104/-2672 lean, -9897/-3463/-2714 route,
-9897/-3418/-2708 fragments; reserves unchanged.
2026-11-27 (3.0, ADR 0007 row 47, the route of a hydrated page goes through the router
alone): +47/+32/+41 default, +47/+30/+55 route, +47/+30/+41 fragments; reserves unchanged.
2026-11-30 (3.0, the first save after a load renders the route once): +168/+76/+0 default,
+168/+74/+78 route, +168/+75/+67 fragments; reserves unchanged.
2026-11-30 (3.0, the document event the panel posts when it becomes ready is not a save):
+289/+82/+26 default, +289/+91/+43 route, +289/+92/+80 fragments; reserves unchanged.
2026-12-01 (3.0.0-rc.4 review: morph detach fix, route hardening, sanitizer policy cache,
rel preservation & iterative depth ceiling, incremental skipUnchanged field index &
single-pass cache walk): +3776/+1317/+982 default, +3622/+1350/+993 route,
+3622/+1303/+993 fragments; reserves unchanged.
2026-12-02 (3.0.0-rc.6: opt-in auto-bind & hydration preludes, incremental MergeNeed,
root-only morph focus capture, comment-safe head injection, WHATWG srcset):
-5785/-2041/-1934 default (141_998 / 45_078 / 39_207), 150_480 / 47_664 / 41_303 route,
156_050 / 49_552 / 42_864 fragments.
2026-12-04 (3.0.0-rc.7: bounded Lexical depth/cycle guards sharing traversal state into code,
morph depth ceiling honoring ownership boundaries and retainChildrenOf, ElementCache context
reuse, skip unused MessageBus replay clone, linear srcset slice, stale route-prelude handover guard):
+777/+253/+172 default (142_775 / 45_331 / 39_379), +843/+299/+181 route (151_323 / 47_963 / 41_484),
+843/+298/+279 fragments (156_893 / 49_850 / 43_143; 14_098 B fragment prelude). Entry Brotli reserves
for the generator-bearing bundles (`index.js` measured 82_570 at `ec6dc110`, ceiling 82_760; adapter
entries and `ALL_JAVASCRIPT_BUDGET` keep ~180–260 B Brotli reserve for commit-timestamp drift, <0.4%).
The reason `routeStrategy` exists as its own option: a page that only
refreshes its route must not carry the fragment client.
```
