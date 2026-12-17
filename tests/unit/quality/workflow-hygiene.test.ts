import { describe, expect, it } from 'vitest';
import {
  findActionPinViolations,
  findCheckoutCredentialViolations,
  parseWorkflow,
} from '../../../scripts/workflow-contracts';

describe('workflow hygiene', () => {
  it('keeps checkout credentials out of every job that does not push', () => {
    const document = parseWorkflow(
      [
        'jobs:',
        '  test:',
        '    steps:',
        '      - uses: actions/checkout@0123456789012345678901234567890123456789',
        '  quiet:',
        '    steps:',
        '      - uses: actions/checkout@0123456789012345678901234567890123456789',
        '        with:',
        '          persist-credentials: false',
        '',
      ].join('\n'),
    );
    expect(findCheckoutCredentialViolations([{ name: 'x.yml', document }])).toEqual([
      'x.yml job test keeps checkout credentials; set persist-credentials: false',
    ]);
  });

  it('lets the publish job keep its credentials, and not the Version PR job', () => {
    const pushing = parseWorkflow(
      'jobs:\n  publish:\n    steps:\n      - uses: actions/checkout@0123456789012345678901234567890123456789\n  version:\n    steps:\n      - uses: actions/checkout@0123456789012345678901234567890123456789\n',
    );
    expect(findCheckoutCredentialViolations([{ name: 'release.yml', document: pushing }])).toEqual([
      'release.yml job version keeps checkout credentials; set persist-credentials: false',
    ]);
    expect(findCheckoutCredentialViolations([{ name: 'ci.yml', document: pushing }])).toHaveLength(
      2,
    );
  });

  it('pins job-level reusable workflow references as strictly as step actions', () => {
    const document = parseWorkflow(
      'jobs:\n  build:\n    uses: octo/build/.github/workflows/build.yml@main\n  local:\n    uses: ./.github/workflows/build.yml\n',
    );
    expect(findActionPinViolations([{ name: 'x.yml', document }])).toEqual([
      'x.yml job build uses an unpinned action: octo/build/.github/workflows/build.yml@main',
    ]);
  });
});
