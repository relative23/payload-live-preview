/**
 * File a scheduled workflow's finding as a GitHub issue, or comment on the open one with its
 * label, and close it once a run shows the finding no longer holds. A red cron run is easy to
 * miss; an issue is where a person looks, and one left open says the finding still stands. `gh`
 * is used instead of a pinned action: the token is the workflow's own and the commands are
 * auditable here.
 */

import { execFileSync } from 'node:child_process';

/** @param {readonly string[]} args */
function gh(args) {
  return execFileSync('gh', [...args], { encoding: 'utf8' }).trim();
}

/**
 * The number of the open issue with a label, or nothing when there is none.
 * @param {string} label
 */
function openIssue(label) {
  return gh([
    'issue',
    'list',
    '--state',
    'open',
    '--label',
    label,
    '--limit',
    '1',
    '--json',
    'number',
    '--jq',
    '.[0].number // empty',
  ]);
}

/**
 * `pin` puts a new issue at the top of the issue list, for one that stands for a whole lane.
 * @param {{ label: string; labelDescription: string; title: string; body: string; log: string; pin?: boolean }} issue
 * @returns {void}
 */
export function fileIssue({ label, labelDescription, title, body, log, pin = false }) {
  const existing = openIssue(label);
  if (existing.length === 0) {
    // The label is created on demand: a fresh checkout of this repository has
    // no labels, and a missing one would fail the create.
    try {
      gh(['label', 'create', label, '--description', labelDescription, '--force']);
    } catch {
      // A repository where labels cannot be written still gets the issue.
    }
    const url = gh(['issue', 'create', '--title', title, '--body', body, '--label', label]);
    process.stdout.write(`[${log}] filed ${url}\n`);
    if (pin) gh(['issue', 'pin', url]);
    return;
  }
  gh(['issue', 'comment', existing, '--body', body]);
  process.stdout.write(`[${log}] updated issue #${existing}\n`);
}

/**
 * The newest Actions run a text links to, as its number; 0 when it links to none.
 * @param {string} text
 */
function newestRunIn(text) {
  return Math.max(
    0,
    ...Array.from(text.matchAll(/\/actions\/runs\/(\d+)/gu), (match) => Number(match[1])),
  );
}

/**
 * A text on GitHub with whoever wrote it, as `gh` prints an issue and its comments.
 * @typedef {{ author?: { login?: string } | null; body: string; viewerDidAuthor?: boolean }} Written
 */

/**
 * Who wrote an issue or a comment. `gh` names an app `app/<login>` as an issue's author and by
 * its bare login as a comment's.
 * @param {Written} entry
 */
function writerOf(entry) {
  return (entry.author?.login ?? '').replace(/^app\//u, '');
}

/**
 * @param {{ label: string; comment: string; log: string; unpin: boolean }} closure
 * @returns {void}
 */
function closeOpenIssue({ label, comment, log, unpin }) {
  const existing = openIssue(label);
  if (existing.length === 0) return;
  const own = newestRunIn(comment);
  if (own !== 0) {
    // Runs can report out of order. One older than the run that last wrote to the issue says
    // nothing about what that run found, so it leaves the issue to a run that is newer. Only
    // what the issue's own filer and this job's own login wrote counts: anyone can comment on
    // an issue, and a link in a visitor's comment is no report.
    /** @type {Written & { comments: Written[] }} */
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- the shape is `gh`'s own for the fields asked for
    const issue = JSON.parse(gh(['issue', 'view', existing, '--json', 'author,body,comments']));
    const filer = writerOf(issue);
    const written = [
      issue.body,
      ...issue.comments
        .filter((entry) => entry.viewerDidAuthor === true || writerOf(entry) === filer)
        .map((entry) => entry.body),
    ].join('\n');
    if (newestRunIn(written) > own) {
      process.stdout.write(`[${log}] left issue #${existing} open: a newer run wrote to it\n`);
      return;
    }
  }
  // Unpinned first: a closed issue is no longer found by its label, so an unpin that failed
  // after the close could not be tried again by the next run.
  if (unpin) gh(['issue', 'unpin', existing]);
  gh(['issue', 'close', existing, '--comment', comment]);
  process.stdout.write(`[${log}] closed issue #${existing}\n`);
}

/**
 * Close the open issue with a label; the comment names the run that showed it no longer holds.
 * `unpin` takes an issue that stood for a whole lane off the top of the issue list again.
 * Closing is housekeeping: a call that fails is a warning in the job's log and the issue stays
 * for the next run, so the job ends as its caller's findings make it end.
 * @param {{ label: string; comment: string; log: string; unpin?: boolean }} closure
 * @returns {void}
 */
export function closeIssue({ label, comment, log, unpin = false }) {
  try {
    closeOpenIssue({ label, comment, log, unpin });
  } catch (error) {
    const [reason] = (error instanceof Error ? error.message : String(error)).split('\n', 1);
    process.stdout.write(
      `::warning title=${log}::the issue labelled ${label} was not closed: ${reason}\n`,
    );
  }
}
