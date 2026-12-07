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
 * Close the open issue with a label; the comment names the run that showed it no longer holds.
 * `unpin` takes an issue that stood for a whole lane off the top of the issue list again.
 * @param {{ label: string; comment: string; log: string; unpin?: boolean }} closure
 * @returns {void}
 */
export function closeIssue({ label, comment, log, unpin = false }) {
  const existing = openIssue(label);
  if (existing.length === 0) return;
  // Runs can report out of order. One older than the run that last wrote to the issue says
  // nothing about what that run found, so it leaves the issue to a run that is newer.
  const own = newestRunIn(comment);
  const written = gh([
    'issue',
    'view',
    existing,
    '--json',
    'body,comments',
    '--jq',
    '[.body, .comments[].body] | join("\\n")',
  ]);
  if (own !== 0 && newestRunIn(written) > own) {
    process.stdout.write(`[${log}] left issue #${existing} open: a newer run wrote to it\n`);
    return;
  }
  // Unpinned first: a closed issue is no longer found by its label, so an unpin that failed
  // after the close could not be tried again by the next run.
  if (unpin) gh(['issue', 'unpin', existing]);
  gh(['issue', 'close', existing, '--comment', comment]);
  process.stdout.write(`[${log}] closed issue #${existing}\n`);
}
