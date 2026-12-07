/**
 * File what the latest watch saw fail: each integration on `latest` as an issue of its own, and
 * every pre-release entry in one pinned issue. An entry that stopped before it installed its
 * release says nothing about that release, so such entries share one issue about the run. An
 * issue is closed once a later run shows that it no longer holds; one that stands for more than
 * one entry needs a run that left every result. The watch jobs install published code with
 * read-only permissions and leave one result folder each; the report job installs nothing, runs
 * this file with plain `node`, and alone may write issues.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { closeIssue, fileIssue } from './github-issue.mjs';

export interface LatestResult {
  /** The matrix entry, e.g. `nuxt` or `hooks`. */
  readonly integration: string;
  /** `latest`, or `prerelease` for the channel `scripts/prerelease-channel.ts` picked. */
  readonly lane: string;
  /** The dist-tag installed; several, space-separated, for the hooks; empty when none was. */
  readonly channel: string;
  /**
   * The job's status when its last step ran: `success`, `failure` or `cancelled`, or `none`
   * when there was no channel to install.
   */
  readonly outcome: string;
  /**
   * How the step that installs the channel ended. `success` and `failure` are the release's;
   * anything else (`skipped`, `cancelled`) means the job stopped before it had installed one.
   */
  readonly install: string;
  /** What `npm ls --json --depth=0` resolved, by package name. */
  readonly versions: Readonly<Record<string, string>>;
}

/**
 * An artifact's name. The workflow sets it from the matrix entry, outside the job's own steps,
 * so it says which entry a folder is from whatever the file inside says.
 */
const ENTRY = /^latest-watch-(?<integration>.+)-(?<lane>latest|prerelease)$/u;

/**
 * One folder per downloaded artifact, each with `result.json` and, when npm got that far,
 * `npm-ls.json`. A result speaks for the entry that left it and for no other, since a passing
 * one closes that entry's issue: one that names another entry than its folder is refused.
 */
export function readResults(directory: string): LatestResult[] {
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(directory, entry.name))
    .filter((folder) => existsSync(join(folder, 'result.json')))
    .sort()
    .map((folder) => {
      const result = JSON.parse(readFileSync(join(folder, 'result.json'), 'utf8')) as {
        integration: string;
        lane?: string;
        channel?: string;
        outcome: string;
        install?: string;
      };
      const lane = result.lane ?? 'latest';
      const named = ENTRY.exec(basename(folder))?.groups ?? {};
      if (named['integration'] !== result.integration || named['lane'] !== lane) {
        throw new Error(
          `latest-watch: the result in ${basename(folder)} names another entry (${result.integration} on ${lane})`,
        );
      }
      return {
        integration: result.integration,
        lane,
        channel: result.channel?.trim() ?? '',
        outcome: result.outcome,
        install: result.install ?? '',
        versions: versionsIn(folder),
      };
    });
}

/** `npm ls` exits non-zero on an invalid tree and may write nothing; an unreadable file names no version. */
function versionsIn(folder: string): Record<string, string> {
  const path = join(folder, 'npm-ls.json');
  if (!existsSync(path)) return {};
  try {
    const tree = JSON.parse(readFileSync(path, 'utf8')) as {
      dependencies?: Record<string, { version?: string }>;
    };
    return Object.fromEntries(
      Object.entries(tree.dependencies ?? {}).flatMap(([name, dependency]) =>
        dependency.version === undefined ? [] : [[name, dependency.version]],
      ),
    );
  } catch {
    return {};
  }
}

const failed = (result: LatestResult): boolean =>
  result.outcome !== 'success' && result.outcome !== 'none';

/** The job ended before it had installed its channel: whatever failed, it was not that release. */
const stoppedEarly = (result: LatestResult): boolean =>
  failed(result) && result.install !== 'success' && result.install !== 'failure';

const releaseFailed = (result: LatestResult): boolean => failed(result) && !stoppedEarly(result);

/**
 * The entries of a whole run: the hooks and the four integrations, each on `latest` and on its
 * pre-release channel (the matrices of `latest-watch.yml`, which a unit case counts).
 */
export const WATCH_ENTRIES = 10;

/** Every entry left its result, so the run can speak for a lane and for itself as a whole. */
const whole = (results: readonly LatestResult[]): boolean =>
  new Set(results.map((result) => `${result.integration} ${result.lane}`)).size >= WATCH_ENTRIES;

export function issueTitle(integration: string): string {
  return `Latest watch: the latest ${integration} release fails against this package`;
}

export function issueBody(result: LatestResult, run: string): string {
  const versions = Object.entries(result.versions);
  return [
    `The daily latest watch installed the latest \`${result.integration}\` packages over its`,
    `fixture without a lockfile, and the job ended \`${result.outcome}\`: ${run}`,
    '',
    ...(versions.length === 0
      ? ['The install did not get far enough to list what it resolved.']
      : [
          '| Package | Installed |',
          '| --- | --- |',
          ...versions.map(([name, version]) => `| \`${name}\` | ${version} |`),
        ]),
    '',
    'CI installs exact lockfiles, so a release of these packages shows up here first. The run',
    `log names the failing step; \`latest-watch-${result.integration}-${result.lane}\` holds the full \`npm ls\`.`,
    '',
    'Filed by `scripts/report-latest-watch.ts` from the Latest Watch workflow.',
  ].join('\n');
}

export const PRERELEASE_TITLE =
  'Pre-release watch: a coming framework release fails against this package';

/** One table for the whole lane: what each entry installed and how it ended. */
export function prereleaseBody(results: readonly LatestResult[], run: string): string {
  return [
    `The daily latest watch installed each integration's pre-release channel: ${run}`,
    '',
    '| Integration | Channel | Outcome |',
    '| --- | --- | --- |',
    ...results.map(
      (result) =>
        `| ${result.integration} | ${result.channel === '' ? '(none above latest)' : `\`${result.channel}\``} | ${result.outcome}${stoppedEarly(result) ? ' before the install' : ''} |`,
    ),
    '',
    'A pre-release may change before it ships, so this is early warning, not a broken build.',
    "Each entry's `npm ls` is attached to the run as `latest-watch-<integration>-prerelease`.",
    '',
    'Filed by `scripts/report-latest-watch.ts` from the Latest Watch workflow.',
  ].join('\n');
}

export const RUN_TITLE = 'Latest watch: the run stopped before it installed a release';

/** The entries that never reached their install, in one table. */
export function runBody(results: readonly LatestResult[], run: string): string {
  return [
    `The daily latest watch stopped before these entries installed their release: ${run}`,
    '',
    '| Integration | Lane | Outcome |',
    '| --- | --- | --- |',
    ...results.map((result) => `| ${result.integration} | ${result.lane} | ${result.outcome} |`),
    '',
    'No release of an integration was installed in them, so the cause is in this repository or',
    "its tooling: the package's own install or build, or the browser install. The run log names",
    'the failing step.',
    '',
    'Filed by `scripts/report-latest-watch.ts` from the Latest Watch workflow.',
  ].join('\n');
}

export interface Issue {
  readonly label: string;
  readonly labelDescription: string;
  readonly title: string;
  readonly body: string;
  readonly pin: boolean;
}

/**
 * An issue per integration whose `latest` release failed, one pinned issue if a pre-release did,
 * and one for the entries that stopped before they installed anything.
 */
export function issuesFor(results: readonly LatestResult[], run: string): Issue[] {
  const issues: Issue[] = results
    .filter((result) => result.lane === 'latest' && releaseFailed(result))
    .map((result) => ({
      label: `latest-watch-${result.integration}`,
      labelDescription: `The latest ${result.integration} release fails`,
      title: issueTitle(result.integration),
      body: issueBody(result, run),
      pin: false,
    }));
  const prerelease = results.filter((result) => result.lane === 'prerelease');
  if (prerelease.some(releaseFailed)) {
    issues.push({
      label: 'prerelease-watch',
      labelDescription: 'A pre-release of an integration fails',
      title: PRERELEASE_TITLE,
      body: prereleaseBody(prerelease, run),
      pin: true,
    });
  }
  const early = results.filter(stoppedEarly);
  if (early.length > 0) {
    issues.push({
      label: 'latest-watch-run',
      labelDescription: 'A latest watch run stopped before an install',
      title: RUN_TITLE,
      body: runBody(early, run),
      pin: false,
    });
  }
  return issues;
}

export interface Closure {
  readonly label: string;
  readonly comment: string;
  readonly unpin: boolean;
}

/**
 * What a run shows to no longer hold: the issue of an integration that passed on `latest`, the
 * pre-release issue when no entry of that lane failed, and the run's issue when every entry
 * reached its install. The last two stand for more than one entry: a run that lacks a result, of
 * a job that ended before it could leave one, cannot say they no longer hold.
 */
export function closuresFor(results: readonly LatestResult[], run: string): Closure[] {
  const closures: Closure[] = results
    .filter((result) => result.lane === 'latest' && result.outcome === 'success')
    .map((result) => ({
      label: `latest-watch-${result.integration}`,
      comment: `The latest \`${result.integration}\` release passes against this package again: ${run}`,
      unpin: false,
    }));
  if (!whole(results)) return closures;
  const prerelease = results.filter((result) => result.lane === 'prerelease');
  if (!prerelease.some(failed)) {
    closures.push({
      label: 'prerelease-watch',
      comment: `No pre-release channel fails against this package any more: ${run}`,
      unpin: true,
    });
  }
  if (!results.some(stoppedEarly)) {
    closures.push({
      label: 'latest-watch-run',
      comment: `Every entry of the latest watch reached its install again: ${run}`,
      unpin: false,
    });
  }
  return closures;
}

function main(): void {
  const directory = process.argv[2] ?? 'latest-watch';
  const run = process.env['PLP_LATEST_WATCH_RUN'] ?? 'see the Latest Watch run';
  const results = readResults(directory);
  if (results.length === 0) {
    // Every watch job uploads its result whatever happens; none at all means the download broke.
    throw new Error(`latest-watch: no results under ${directory}`);
  }
  for (const issue of issuesFor(results, run)) fileIssue({ ...issue, log: 'latest-watch' });
  for (const closure of closuresFor(results, run)) closeIssue({ ...closure, log: 'latest-watch' });
}

const invokedPath = process.argv[1] === undefined ? undefined : resolve(process.argv[1]);
if (invokedPath !== undefined && fileURLToPath(import.meta.url) === invokedPath) main();
