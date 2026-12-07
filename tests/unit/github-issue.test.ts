/**
 * `scripts/github-issue.mjs` closes a watch's issue once a run shows that it no longer holds.
 * It runs against a stand-in `gh` that writes down each call and answers the lookup with the
 * number it was handed, so what would reach GitHub can be read without a token.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeIssue } from '../../scripts/github-issue.mjs';

const FAKE_GH = `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$PLP_FAKE_GH_CALLS"
if [ "$1 $2" = "issue list" ]; then printf '%s' "$PLP_FAKE_GH_OPEN"; fi
`;

const LOOKUP = (label: string): string =>
  `issue list --state open --label ${label} --limit 1 --json number --jq .[0].number // empty`;

let directory: string;
let path: string | undefined;
let written: string[];
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'plp-github-issue-'));
  writeFileSync(join(directory, 'gh'), FAKE_GH, { mode: 0o755 });
  writeFileSync(join(directory, 'calls'), '');
  path = process.env['PATH'];
  process.env['PATH'] = [directory, path].join(delimiter);
  process.env['PLP_FAKE_GH_CALLS'] = join(directory, 'calls');
  written = [];
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
    written.push(String(chunk));
    return true;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  process.env['PATH'] = path;
  delete process.env['PLP_FAKE_GH_CALLS'];
  delete process.env['PLP_FAKE_GH_OPEN'];
  rmSync(directory, { recursive: true, force: true });
});

function calls(): string[] {
  return readFileSync(join(directory, 'calls'), 'utf8').split('\n').filter(Boolean);
}

describe('closing a watch issue', () => {
  it('closes the open issue with the label, with the comment that says why', () => {
    process.env['PLP_FAKE_GH_OPEN'] = '412';

    closeIssue({ label: 'latest-watch-next', comment: 'passes again: run 7', log: 'latest-watch' });

    expect(calls()).toEqual([
      LOOKUP('latest-watch-next'),
      'issue close 412 --comment passes again: run 7',
    ]);
    expect(written).toEqual(['[latest-watch] closed issue #412\n']);
  });

  it('takes an issue that stood for a whole lane off the top of the list', () => {
    process.env['PLP_FAKE_GH_OPEN'] = '9';

    closeIssue({
      label: 'prerelease-watch',
      comment: 'none fails',
      log: 'latest-watch',
      unpin: true,
    });

    expect(calls()).toEqual([
      LOOKUP('prerelease-watch'),
      'issue close 9 --comment none fails',
      'issue unpin 9',
    ]);
  });

  it('does nothing when no issue with the label is open', () => {
    process.env['PLP_FAKE_GH_OPEN'] = '';

    closeIssue({ label: 'latest-watch-run', comment: 'reached', log: 'latest-watch', unpin: true });

    expect(calls()).toEqual([LOOKUP('latest-watch-run')]);
    expect(written).toEqual([]);
  });
});
