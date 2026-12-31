# Mutation and property testing

The ordinary unit suite includes bounded, deterministic fast-check properties for
the security and lifecycle boundaries. Each assertion uses a fixed seed and
fast-check reports the shrink path for every failure, so a counterexample can be
replayed without relying on CI timing.

Run the PR-sized properties with the normal unit suite. Increase exploration for a
scheduled run without maintaining a second corpus:

```sh
PLP_PROPERTY_SEED=20260814 PLP_PROPERTY_RUNS=1000 npx vitest run tests/unit/property
```

PR tests use stable per-property seeds. The scheduled job rotates
`PLP_PROPERTY_SEED` from its recorded workflow run ID and prints it before testing.
Reusing it locally generates the same case stream, while the seed and shrink path
in a fast-check failure identify the exact counterexample.

The properties cover CSP parsing and merge fixed points, URL/origin policy, safe
dotted data paths, sanitizer fixed points and sink invariants, MessageBus guards and
ordered async token outcomes, the fragment endpoint's body bounds, the keyed morph,
subfield coverage and an aimed sanitizer fuzz, plus model-based state machines for
MessageBus attachments, scheduler revision ownership, and plugin resource ownership.
The final scheduled profile completes all 36 tests at 10,000 runs per property,
including its contract for replayable environment overrides. On a development
host with two workers (two runs on 2026-10-17) that took about 3.5 minutes,
almost all of it the aimed sanitizer fuzz.

## Stryker profiles

The default profile is intentionally bounded for pull requests. It mutates the CSP,
URL, and prototype-safe field-path boundaries and selects their related Vitest tests:

```sh
npx stryker run stryker.config.js
```

The scheduled profile covers every file classified as critical by
`quality/coverage-policy.json`, plus the PR-only field-path boundary and the shared
A11y lease. Reading the central policy at startup prevents coverage and mutation
risk classifications from drifting apart:

```sh
STRYKER_SCOPE=nightly npx stryker run stryker.config.js
```

The core profile mutates the trusted core alone — the modules
`quality/trusted-core.json` names, read from that file so the two lists cannot
drift — because the figure the audit page quotes has to be the core's own
and not the average of the whole scope. Its target is every mutant
killed; `quality/mutation-policy-core.json` holds the measured score, and its
`equivalent` list names every survivor that is left, one entry each: the file,
line and column, the mutator, the text it replaced and what it put there, and
one sentence saying why the program does the same with and without it. The
policy holds the list in both directions — a survivor the list does not name
fails the run, and so does an entry whose mutant is killed now (a ratchet to
take), moved, or described with other text — so the score below 100 is not a
gap but a reviewed remainder, and the survivors stay visible in every report.
It runs in the Critical Gates workflow with the six shards of the scheduled
profile, every night and for a commit whose version is not on npm yet, and at
once for a push to `main` that changes a module of the core, the list that
names them, its policy or Stryker's setup
([ADR 0013 §13 and §14](../architecture/0013-release-pipeline.md)). Until
2026-11-27 it ran on every push, 111 minutes at the median over six weeks, and
reported no mutant in that time. Its 1,409 mutants took 90
minutes on the runner on 2026-11-25, as long as a shard of the same run (77 to
95 minutes). Its cap is 150 minutes and theirs 180. The scheduled report cannot
stand in for it — that one is a single score over 84 files with a drift band,
while this one is exact and names every survivor. 2.0.3 is what the gate is for: a registry name
moved onto the realm, no test held it, and only the core run said so.

Its timeout ceiling and the scheduled one sit above the counts measured on the
runner (`timeoutMaximum` in the two policy files): a loaded runner turns mutants the tests kill
outright into timeouts, which count as detected and leave the score alone. Its
error ceiling is 1, as in the scheduled policy: a mutant of the message bus's
drain loop never ends and crashed its worker on one runner (2026-12-31). The
score minimum and the `equivalent` list stay exact.

By hand, on the same scope:

```sh
STRYKER_SCOPE=core npx stryker run stryker.config.js
npm run test:mutation:policy:core
```

The PR profile is a hard 90% gate, with 90–95% shown as its improvement band. The
critical Nightly profile has a defensive native Stryker floor of 70%; the stricter
machine-readable report policy pins its exact scope and total, its reviewed score
within a drift band, and its terminal status counts. A dry run alone cannot
justify either ratchet.

Validate the generated reports explicitly after Stryker:

```sh
npm run test:mutation:policy:pr
npm run test:mutation:policy
```

Both profiles use per-test coverage selection and write their machine-readable and
HTML reports under the ignored `test-results/` directory. CI and baseline runs do
not use cached results. Local repeat runs can opt in explicitly with
`STRYKER_INCREMENTAL=1`; threshold values are calibrated from an uncached baseline.

There are no blanket mutant exclusions. A surviving mutant must be handled in one of
three ways: add an invariant that kills it, remove unreachable production code, or
document the exact mutant and why it is genuinely equivalent. An equivalent-mutant
record in a policy's `equivalent` list names the file, line and column, the
mutator, the original and replacement text, and one sentence on why; it does not
lower the threshold or exclude an entire function/file.

## Initial PR baseline

The baseline is recorded from a clean default-profile run on the release candidate.
Update this section only with the exact report and runtime from that run; ordinary
coverage percentages are not a substitute for mutation evidence.

- Status: passing hard gate
- Scope: `src/runtime/security/csp.ts`, `src/runtime/security/url-validator.ts`,
  `src/runtime/core/update/field-value.ts`
- Current baseline (`quality/mutation-policy-pr.json`, the file that decides):
  523 total, mutation score 96.75%, zero no-coverage, error and ignored mutants,
  a timeout ceiling of 2 and a score drift band of 2 mutants. Measured on
  2026-12-17 with Stryker 10.1.1, whose `CallExpression` mutator removes a call
  statement: nine more mutants with no source change, all killed; 506 killed and
  the same 17 survived in 6 minutes 36 seconds with four workers.
- The baseline before it, measured on 2026-12-06 with Stryker 9.6.1, after the
  review below gave four survivors a case: 514 total, 497 killed and 17 survived
  in 6 minutes 13 seconds with four workers.
- The one before that, measured earlier on 2026-12-06 (3.0, `field-value.ts`
  keeps the segments of a path and the text of the last format and locale): 514
  total, 493 killed and 21 survived in 6 minutes 40 seconds with four workers.
- Earlier, measured on 2026-11-05 (2.4.2, the CSP merge also
  reaches a page's own `script-src-elem`): 502 total, 481 killed and 21 survived
  in 3 minutes 14 seconds with four workers. Stryker on that host completed no
  test, or a few, for 13 mutants it called survived; applied by hand, 12 were
  killed, and the one left is the empty-directive mutant classified below.
- Initial uncached result (2026-08-13): 296 total, 278 killed, 18 survived, zero
  no-coverage, zero timeout, and zero error mutants; mutation score 93.92%.
- Final related-test run of that baseline: 569 tests passed in 9 seconds.
  Complete uncached mutation run: 1 minute 43 seconds with four workers. A
  preceding run exposed a random-byte-dependent slash replacement survivor;
  deterministic `+` and `/` inputs made the 93.92% result repeatable.
- Threshold: 90% break, 90% low, 95% high. Against 96.75% of 523 mutants the
  break threshold is crossed after thirty-six detected mutants are lost; the
  report policy fails first, on the third, because it allows a drift of two.

### Surviving-mutant review

No survivor is ignored by configuration. The review below classifies all 17
survivors of the current baseline (523 mutants at 96.75%, none uncovered) and
was last revised on 2026-12-17, against the report of that day.
`quality/mutation-policy-pr.json` declares no `equivalent` list, so
the survivors are held by the score alone. All remain visible in every report.
Line and column are the report's; the original and the replacement name the
mutant where a later change has moved the line:

| Survivor                | Original → replacement                                 | Why no answer changes                                                                                                                                                                                                                                             |
| ----------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `field-value.ts` 47:7   | `path.includes('.')` → `true`                          | A path without a dot is then read segment by segment, which is the direct lookup that has just missed, read again.                                                                                                                                                |
| `field-value.ts` 47:21  | `'.'` → `''`                                           | Every path includes the empty string: the mutant above.                                                                                                                                                                                                           |
| `csp.ts` 9:30           | `/[\t\n\f\r ]+/` → `/[\t\n\f\r ]/`                     | A search finds the first whitespace at the same index, and a split at each whitespace leaves empty tokens, which the merge skips.                                                                                                                                 |
| `csp.ts` 29:10          | `start < end` → `true`                                 | The scan from the front runs before `end` moves, and a read past the end matches no whitespace.                                                                                                                                                                   |
| `csp.ts` 29:10          | `start < end` → `start <= end`                         | As above: the one more read is past the end.                                                                                                                                                                                                                      |
| `csp.ts` 30:10          | `end > start` → `true`                                 | The scan from the back passes `start` only in a value that is all whitespace; a slice that ends before it starts is empty, as that value's trim is.                                                                                                               |
| `csp.ts` 30:10          | `end > start` → `end >= start`                         | As above.                                                                                                                                                                                                                                                         |
| `csp.ts` 31:10          | `start === 0 && end === value.length` → `false`        | A slice of the whole string is the string.                                                                                                                                                                                                                        |
| `csp.ts` 31:25          | `end === value.length` → `true`                        | A value without leading whitespace comes back with its trailing whitespace. Of the two calls in `mergeCspPolicy`, the first's result is cut at its first whitespace and the rest goes to the second, whose argument begins with whitespace and takes no shortcut. |
| `csp.ts` 31:25          | `end === value.length` → `end !== value.length`        | As above; an untouched value is then sliced whole.                                                                                                                                                                                                                |
| `csp.ts` 94:50          | `allowNone = false` → `allowNone = true`               | The early return it opens gives `'none'` for no `'self'` and no origin, which the end of `buildFrameAncestors` returns for the same input.                                                                                                                        |
| `csp.ts` 97:7           | `allowNone && !self && origins.length === 0` → `false` | As above: without the early return the end of the function answers.                                                                                                                                                                                               |
| `csp.ts` 231:63         | `current.length === 0` → `false`                       | An addition to an empty directive then goes through the token merge, which writes a repeated source once and a run of whitespace as one space. The text can differ; the policy allows the same.                                                                   |
| `csp.ts` 264:33         | `whitespaceIndex < 0` → `whitespaceIndex <= 0`         | The directive was trimmed and is not empty, so its first whitespace is never at index 0.                                                                                                                                                                          |
| `csp.ts` 268:19         | `whitespaceIndex < 0` → `whitespaceIndex <= 0`         | As above.                                                                                                                                                                                                                                                         |
| `url-validator.ts` 8:23 | `[a-zA-Z0-9_-]+\/?` → `[a-zA-Z0-9_-]\/?`               | The pattern is tested, not captured, and matches a prefix: one character of the run is a match as the run is.                                                                                                                                                     |
| `url-validator.ts` 41:7 | `trimmed.length === 0` → `false`                       | An empty string starts with none of the accepted prefixes, the URL parse refuses it, and the relative-path pattern needs a character: `false` either way.                                                                                                         |

The URL check had six survivors before 2026-09-11. The other four — the empty
check before trimming and the safe-URL guard the external-URL patterns imply —
were lines the trusted-core mutation run showed no test could reach, and are gone.

The review of 2026-12-06 took four `field-value.ts` survivors off this list,
because they change an answer and a case can tell. Two had been counted as
duplicates of the next iteration's guard, which holds for every segment of a
path but the last: with the check of the last read removed, a dotted path whose
last segment is missing no longer falls back to the locale-suffixed key. The
other two had not been classified: an empty sibling name entered a binding's
identity, and a sibling value without an identity gave the binding one, so
the binding would have counted as unchanged. `field-value-resolution.test.ts`
and `field-value.test.ts` hold a case for each.

No diagnostic-text mutant survives: `csp.test.ts` and the CSP property test
assert each part of the Web-Crypto remediation text.

Owner: package maintainers. Review these classifications whenever one of the three
files changes, and no later than 2027-03-06. A refactor that removes equivalent
branches is preferable to accumulating ignore annotations.

## Critical Nightly baseline

The reviewed baseline is `quality/mutation-policy.json`: the exact file scope,
the mutant total, the minimum score, and the no-coverage, timeout, error and
ignored maxima. `npm run test:mutation:policy` fails on a regression and on an
improvement alike until a maintainer ratchets the file, so a scope reduction and
a better score are both visible review events rather than silent changes to the
quality contract. Three numbers are not exact: the score passes within
`mutationScoreDriftMutants` mutants of the recorded minimum, and
`timeoutMaximum` and `errorMaximum` are ceilings — more fail, fewer print a
notice. The error ceiling is 1: a mutant that never ends, which one runner
records as a timeout, crashed a worker on another (2026-10-17).
Earlier baselines — an eight-file slice, then fourteen files — are in this
file's Git history; their numbers describe a scope that no longer exists.

The scope is the union `stryker.config.js` builds: every `criticalFiles` entry of
`quality/coverage-policy.json`, the three PR-profile files and `src/runtime/core/bindings/a11y.ts`.
How the baseline is refreshed when a file joins that set is the numbered
procedure under "Adding a file to `criticalFiles`" in
[docs/testing.md](../testing.md).
