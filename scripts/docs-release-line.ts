/**
 * While main is a release candidate, the README it shows describes a version that a plain
 * `npm install` does not hand out, so the page says how to install the candidate. That sentence
 * is wrong from the day the line leaves pre mode. It is held to `.changeset/pre.json`: there
 * while the mode is `pre`, gone in the pull request that exits it.
 */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

/** What `.changeset/pre.json` says, as far as the README depends on it. */
export interface PreMode {
  readonly mode: string;
  readonly tag: string;
}

/** The pre mode of the repository under `root`; `undefined` when it is in none. */
export async function readPreMode(root: string): Promise<PreMode | undefined> {
  const text = await readFile(resolve(root, '.changeset/pre.json'), 'utf8').catch(() => undefined);
  if (text === undefined) return undefined;
  const { mode, tag } = JSON.parse(text) as { mode?: unknown; tag?: unknown };
  return typeof mode === 'string' && typeof tag === 'string' ? { mode, tag } : undefined;
}

/** An install by dist-tag, as the README writes one: `@rc`, not `@3`. */
const TAGGED_INSTALL = /npm install payload-live-preview@(?!\d)([\w.-]+)/u;

/** The README names the candidate's dist-tag exactly while the line is a candidate. */
export function candidateNoteViolations(readme: string, pre: PreMode | undefined): string[] {
  const candidate = pre?.mode === 'pre' ? pre.tag : undefined;
  const named = TAGGED_INSTALL.exec(readme)?.[1];
  if (named === candidate) return [];
  if (candidate === undefined) {
    return [
      `README.md installs by the dist-tag "${named ?? ''}" and the line is not in pre mode: remove the note on the release candidate`,
    ];
  }
  return [
    `README.md does not say how to install the candidate: name \`npm install payload-live-preview@${candidate}\` while the line is in pre mode`,
  ];
}
