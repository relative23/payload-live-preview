import { describe, expect, it } from 'vitest';
import { candidateNoteViolations } from '../../../scripts/docs-release-line';

const PLAIN = '```bash\nnpm install payload-live-preview\n```\n';
const NOTED = `${PLAIN}\nInstall the candidate with \`npm install payload-live-preview@rc\`.\n`;

describe('the README and the release candidate', () => {
  it('accepts the note while the line is in pre mode under that tag', () => {
    expect(candidateNoteViolations(NOTED, { mode: 'pre', tag: 'rc' })).toEqual([]);
  });

  it('asks for the note while the line is in pre mode, by the tag of that mode', () => {
    expect(candidateNoteViolations(PLAIN, { mode: 'pre', tag: 'rc' })).toEqual([
      'README.md does not say how to install the candidate: name `npm install payload-live-preview@rc` while the line is in pre mode',
    ]);
    expect(candidateNoteViolations(NOTED, { mode: 'pre', tag: 'next' })).toEqual([
      'README.md does not say how to install the candidate: name `npm install payload-live-preview@next` while the line is in pre mode',
    ]);
  });

  it('refuses the note once the line exits pre mode, and with no pre mode at all', () => {
    const left =
      'README.md installs by the dist-tag "rc" and the line is not in pre mode: remove the note on the release candidate';
    expect(candidateNoteViolations(NOTED, { mode: 'exit', tag: 'rc' })).toEqual([left]);
    expect(candidateNoteViolations(NOTED, undefined)).toEqual([left]);
  });

  it('accepts a page without the note outside pre mode, and an install by version', () => {
    expect(candidateNoteViolations(PLAIN, undefined)).toEqual([]);
    expect(
      candidateNoteViolations(`${PLAIN}npm install payload-live-preview@3\n`, undefined),
    ).toEqual([]);
  });
});
