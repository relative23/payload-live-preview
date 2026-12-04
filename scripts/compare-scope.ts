/**
 * Like for like: how much code this package spends on the job
 * `@payloadcms/live-preview` also does, measured rather than quoted.
 *
 * "21 884 against 488 lines" compares a DOM runtime plus a toolchain with a
 * merge helper, and a number that unfair is a number nobody can use. This
 * measures the same job on both sides — the handshake, the origin decision, the
 * REST merge, the protocol shapes, and (for their React wrapper) the document
 * session a hook subscribes to.
 *
 * Their source is recovered from the `sourcesContent` of the source maps they
 * ship, so both sides are authored TypeScript and neither is a build artifact.
 * Run it: `npx tsx scripts/compare-scope.ts`.
 */

import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
const THEIR_DIST = resolve(ROOT, 'node_modules/@payloadcms/live-preview/dist');

/**
 * Our code lines in the comparable scope, as reviewed. It is here rather than
 * in `quality/complexity-budget.json` because one number belongs with the
 * measurement that produces it; a change means this line moves and someone
 * says why in the commit.
 *
 * 837 for the protocol and the merge (theirs: 185), 149 for the hook session
 * (their React wrapper is a separate package and not measured here).
 * 2026-09-24: +60 protocol lines retain an already accepted, token-stripped
 * message for local navigation replay and fence every replay against a newer
 * generation or reentrant acceptance. That state belongs at ingress because
 * only the bus knows a message passed origin, source, shape and token checks.
 * 2026-09-25: +27 code lines bind explicit merge response identities to their
 * dispatched target, with a reentrant-validation fence. Errors-only documents
 * remain valid: the installed Payload global REST handler can return one.
 * 2026-09-29 (H13, ADR 0023): +9 hook-session lines carry `revision`, the
 * message the snapshot's data came from, so a component can tell merged from
 * painted; it is compared and published like the other snapshot fields.
 * 2026-09-29 (PHD-11): -2 protocol lines. The replay's detach guard and its
 * second reentrancy guard repeated checks the origin match and the first guard
 * already make, and its null branch could not be reached on a value that is
 * itself a structured clone; the core mutation run named all three.
 */
// 2026-10-03: +485 measured code lines for schema-owned v2 collection GETs,
// including the whole 402-code-line primitive and the separate stream-work guard.
// 2026-10-03: +2 code lines charge repeated allowed-target scans to shared planning work.
// 2026-10-03: +3 code lines charge actual block-definition lookup candidates.
// 2026-10-04: +8 measured merger code lines fence endpoint/body/response getters;
// -4 guard code lines delegate normalization to the existing fail-closed parser.
// 2026-10-04: -1 measured code line removes the legacy planner's duplicate cleared-value
// check for monomorphic relations. The central relationship validator still skips cleared
// values, while traversal, identity, request and response-body limits remain unchanged.
// 2026-10-08: +1 measured code line normalizes Payload v2's numeric empty-row
// sentinel only for schema-owned arrays and blocks in the planner's document copy.
// The existing malformed-container guard and traversal limits still apply.
// 2026-10-16: +1 measured code line makes the body-less branch of the population body refuse
// when its interruption marker wins the race, as the stream branch already does; before, the
// marker could come back as the parsed value. No limit, capability or request path changes.
// 2026-10-29: +11 measured code lines in origin.ts read the frame's parent where the browser names it
// (`location.ancestorOrigins`) and send the ready handshake there instead of to the guessed localhost ports.
// 2026-10-31: +42 measured code lines in document-session.ts: a session given a `document` checks
// each update's collection, global, id and locale before it moves its revision, and warns once in
// development about an update that names no document. No request path changes.
// 2026-10-31: +38 measured code lines: data-merger.ts races every wait on the server against an
// opt-in deadline (+35) and document-session.ts passes the option and names it in its error (+3).
// 2026-10-31: +6 measured code lines: a message with `fieldSchemaJSON` warns once in development that
// 3.0 ends Payload 2 support, from the protocol tracker and from document-session.ts. No request path changes.
// 2026-10-31: 1 585 → 1 591, the factory and its header that make the session public.
// 2026-11-02: +3 in data-merger.ts, the flag that reports a merge deadline as one.
// 2026-11-03: +5 in document-session.ts (227 → 232), the `DocumentSession` interface the factory
// returns, so no entry's declarations offer the class as a value. No request path changes.
// 2026-11-03 (2.4): 1 599 → 1 639. origin.ts +13 (1 367 → 1 380 with the rest of its scope), a
// detector that trusts the referrer by default says once that 3.0 stops; document-session.ts
// +27 (232 → 259), the three hook notices for the defaults 3.0 changes and `requireLocale`, which
// takes row 31's 3.0 behaviour now. No request path changes.
// 2026-11-04 (2.4): 1 639 → 1 654. origin.ts +3 (1 380 → 1 383 with the rest of its scope) and
// document-session.ts +12 (259 → 271): the notices read `process.env.NODE_ENV` in place, inside a
// `try`, so a production build drops them. No request path changes.
// 2026-11-24: 1 654 → 1 656. data-merger.ts +2: the endpoint path aborts a response the server
// refuses and checks that the abort accepted no newer merge, as the population path already did.
// 2026-11-25 (3.0, ADR 0007 row 25): 1 656 → 1 146. Payload 2's transport leaves: legacy-population.ts
// is gone, data-merger.ts loses the population branch and message-guards.ts the schema parse
// (1 385 → 873 for the protocol scope). document-session.ts no longer keeps a schema and reports an
// update of a Payload 2 admin as unavailable instead of merging it (271 → 273).
// 2026-11-27 (3.0, ADR 0007 rows 26 and 31): 1 146 → 1 137. document-session.ts −9 (273 → 264): a
// session requires `document` and leaves alone an update without the locale it names, so the two
// notices that announced both and the `requireLocale` switch are gone, and a refusal of what a
// JavaScript caller can still pass came in. No request path changes.
// 2026-11-27 (3.0, ADR 0007 row 22): 1 137 → 1 121. origin.ts −16: a detector trusts a referrer
// only where `enableReferrerDetection: true` asks for it, and the notice that announced it is gone.
// 2026-11-27 (3.0, one table of defaults): 1 121 → 1 126. origin.ts +2 and document-session.ts
// +3: both read their fallbacks from the defaults table, an import each and the lines the longer
// names wrap to; a hook leaves an unset referrer switch to the detector. No request path changes.
// 2026-11-27 (3.0, ADR 0007 row 27): 1 126 → 1 111. document-session.ts −15: a hook's merge has
// the table's deadline, and the notice that announced one, with the field it read, is gone.
// 2026-11-27 (3.0, the defaults are written once): 1 111 → 1 110. document-session.ts −1: the
// hook hands its referrer switch to the detector in one expression, not a conditional spread.
// 2026-11-27 (3.0, ADR 0007 row 39): 1 110 → 1 112. document-session.ts +2: a session locks onto
// the origin of the first update it accepts and lets go when its last subscriber leaves.
// 2026-12-04 (3.0.0-rc.7): 1 112 → 1 114. message-bus.ts +2: skip `snapshotForReplay()` when no
// `onReplay` handler is registered so hook sessions avoid per-keystroke `structuredClone` overhead.
export const REVIEWED_SCOPE_LINES = 1114;

interface OurFile {
  readonly file: string;
  /** The part of the job this file does, in the words the report uses. */
  readonly does: string;
}

interface ScopeGroup {
  readonly title: string;
  readonly ours: readonly OurFile[];
  /** Their counterpart, when it is installed and can be measured. */
  readonly theirs?: 'base-package';
  readonly note?: string;
}

const GROUPS: readonly ScopeGroup[] = [
  {
    title: 'Protocol, origin and merge',
    theirs: 'base-package',
    ours: [
      {
        file: 'src/runtime/core/protocol/message-bus.ts',
        does: 'ingress: origin, source, shape, token queue',
      },
      { file: 'src/runtime/core/protocol/message-guards.ts', does: 'per-type shape guards' },
      {
        file: 'src/runtime/core/merge/data-merger.ts',
        does: 'the REST merge, with abort and ordering',
      },
      { file: 'src/runtime/detection/origin.ts', does: 'which origins are trusted, and locking' },
      { file: 'src/runtime/types/payload-protocol.ts', does: 'the wire shapes both sides read' },
    ],
  },
  {
    title: 'Document session behind a hook',
    note: 'their `@payloadcms/live-preview-react` wrapper is a separate package, not installed here',
    ours: [
      {
        file: 'src/adapters/shared/document-session.ts',
        does: 'the snapshot a hook or composable subscribes to',
      },
    ],
  },
];

export interface LineCount {
  readonly total: number;
  readonly code: number;
}

/** Blank lines and comment-only lines are not what a reader has to follow. */
export function countLines(source: string): LineCount {
  const lines = source.split('\n');
  return {
    total: lines.length,
    code: lines.filter((line) => !/^\s*(?:\/\/|\/\*|\*|$)/u.test(line)).length,
  };
}

function add(left: LineCount, right: LineCount): LineCount {
  return { total: left.total + right.total, code: left.code + right.code };
}

const EMPTY: LineCount = { total: 0, code: 0 };

export interface ScopeMeasurement {
  readonly ours: LineCount;
  readonly theirs: LineCount;
  readonly theirFiles: number;
  readonly groups: readonly { readonly title: string; readonly ours: LineCount }[];
}

/**
 * Their authored source, from the maps they publish. Reading `dist/*.js` would
 * measure a compiler's line breaks instead of anyone's code.
 */
export async function measureTheirSource(): Promise<{ lines: LineCount; files: number }> {
  let lines = EMPTY;
  let files = 0;
  for (const name of (await readdir(THEIR_DIST)).sort()) {
    if (!name.endsWith('.js.map')) continue;
    const map = JSON.parse(await readFile(resolve(THEIR_DIST, name), 'utf8')) as {
      sourcesContent?: readonly string[];
    };
    const content = map.sourcesContent?.[0];
    if (content === undefined) continue;
    files += 1;
    lines = add(lines, countLines(content));
  }
  return { lines, files };
}

export async function measureScope(): Promise<ScopeMeasurement> {
  const groups: { title: string; ours: LineCount }[] = [];
  let ours = EMPTY;
  for (const group of GROUPS) {
    let groupLines = EMPTY;
    for (const entry of group.ours) {
      groupLines = add(groupLines, countLines(await readFile(resolve(ROOT, entry.file), 'utf8')));
    }
    groups.push({ title: group.title, ours: groupLines });
    ours = add(ours, groupLines);
  }
  const theirs = await measureTheirSource();
  return { ours, theirs: theirs.lines, theirFiles: theirs.files, groups };
}

function format(measurement: ScopeMeasurement): string {
  const ratio = (measurement.ours.code / Math.max(measurement.theirs.code, 1)).toFixed(1);
  const rows = [
    'scope                              ours (total/code)   theirs (total/code)',
    ...GROUPS.map((group, index) => {
      const ours = measurement.groups[index]?.ours ?? EMPTY;
      const theirs =
        group.theirs === 'base-package'
          ? `${String(measurement.theirs.total)}/${String(measurement.theirs.code)}`
          : '— not installed';
      return `${group.title.padEnd(34)} ${`${String(ours.total)}/${String(ours.code)}`.padEnd(19)} ${theirs}`;
    }),
    '',
    `ours ${String(measurement.ours.code)} code lines against their ${String(measurement.theirs.code)} — ${ratio}×, ` +
      `across ${String(measurement.theirFiles)} of their files.`,
    'What the difference implements: abort and ordering on the merge, the token',
    'queue in arrival order, the source policy, per-type shape guards, origin',
    'locking, the locale index, and owner scoping. Each of those is a measured',
    'failure of the smaller version (see the comparison report, section 5).',
  ];
  return `${rows.join('\n')}\n`;
}

async function main(): Promise<void> {
  const measurement = await measureScope();
  process.stdout.write(format(measurement));
  if (!process.argv.includes('--check')) return;
  if (measurement.ours.code !== REVIEWED_SCOPE_LINES) {
    throw new Error(
      `comparable scope moved: ${String(measurement.ours.code)} code lines against the reviewed ` +
        `${String(REVIEWED_SCOPE_LINES)}. Update REVIEWED_SCOPE_LINES in this file and say why — ` +
        'this is the number the comparison report quotes.',
    );
  }
}

const invokedPath = process.argv[1] === undefined ? undefined : resolve(process.argv[1]);
if (invokedPath !== undefined && fileURLToPath(import.meta.url) === invokedPath) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
