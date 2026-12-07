import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  PRERELEASE_TITLE,
  RUN_TITLE,
  WATCH_ENTRIES,
  closuresFor,
  issueBody,
  issueTitle,
  issuesFor,
  readResults,
  type LatestResult,
} from '../../scripts/report-latest-watch';
import { parseWorkflow } from '../../scripts/workflow-contracts';
import { WORKFLOW_EXPECTATIONS } from '../../scripts/workflow-expectations';

/**
 * The latest watch is a scheduled run nobody watches, and each integration that fails gets an
 * issue of its own. These hold what the report job reads from the watch jobs' artifacts and
 * what the issue says, and that the right to write it sits on the job that installs nothing.
 */

const folders: string[] = [];
function artifacts(entries: Record<string, { result: unknown; ls?: unknown }>): string {
  const root = mkdtempSync(join(tmpdir(), 'plp-latest-watch-'));
  folders.push(root);
  for (const [name, { result, ls }] of Object.entries(entries)) {
    mkdirSync(join(root, name));
    writeFileSync(join(root, name, 'result.json'), JSON.stringify(result));
    if (ls !== undefined) {
      writeFileSync(
        join(root, name, 'npm-ls.json'),
        typeof ls === 'string' ? ls : JSON.stringify(ls),
      );
    }
  }
  return root;
}

function result(partial: Partial<LatestResult> & { integration: string }): LatestResult {
  return {
    lane: 'latest',
    channel: 'latest',
    outcome: 'failure',
    install: 'success',
    versions: {},
    ...partial,
  };
}

/** The ten results of a run in which everything passed and no pre-release channel was found. */
function wholeRun(): LatestResult[] {
  return ['hooks', 'astro', 'next', 'sveltekit', 'nuxt'].flatMap((integration) => [
    result({ integration, outcome: 'success' }),
    result({ integration, lane: 'prerelease', channel: '', outcome: 'none', install: 'skipped' }),
  ]);
}

/** A run's results with one entry replaced, or left out when no replacement is given. */
function runWith(
  integration: string,
  lane: string,
  replacement?: Partial<LatestResult>,
): LatestResult[] {
  return wholeRun().flatMap((entry) => {
    if (entry.integration !== integration || entry.lane !== lane) return [entry];
    return replacement === undefined ? [] : [{ ...entry, ...replacement }];
  });
}

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

describe('what the report job reads', () => {
  it('reads one result per artifact folder, with the versions npm resolved', () => {
    const root = artifacts({
      'latest-watch-nuxt-latest': {
        result: {
          integration: 'nuxt',
          lane: 'latest',
          channel: 'latest',
          outcome: 'failure',
          install: 'skipped',
        },
        ls: { dependencies: { nuxt: { version: '4.7.0' }, vue: { version: '3.6.0' }, broken: {} } },
      },
      'latest-watch-hooks-prerelease': {
        result: {
          integration: 'hooks',
          lane: 'prerelease',
          channel: '  rc ',
          outcome: 'success',
          install: 'success',
        },
      },
    });

    expect(readResults(root)).toEqual([
      {
        integration: 'hooks',
        lane: 'prerelease',
        channel: 'rc',
        outcome: 'success',
        install: 'success',
        versions: {},
      },
      {
        integration: 'nuxt',
        lane: 'latest',
        channel: 'latest',
        outcome: 'failure',
        install: 'skipped',
        versions: { nuxt: '4.7.0', vue: '3.6.0' },
      },
    ]);
  });

  it('refuses a result that names another entry than the folder it came in', () => {
    // The folder is the artifact's name, which the workflow sets from the matrix entry. A passing
    // result closes its integration's issue, so the file inside may speak for that entry only.
    const integration = artifacts({
      'latest-watch-astro-latest': {
        result: { integration: 'next', lane: 'latest', outcome: 'success', install: 'success' },
      },
    });
    const lane = artifacts({
      'latest-watch-next-prerelease': {
        result: { integration: 'next', lane: 'latest', outcome: 'success', install: 'success' },
      },
    });

    expect(() => readResults(integration)).toThrow(
      'latest-watch: the result in latest-watch-astro-latest names another entry (next on latest)',
    );
    expect(() => readResults(lane)).toThrow(
      'latest-watch: the result in latest-watch-next-prerelease names another entry (next on latest)',
    );
  });

  it('names no version when npm wrote nothing it can read', () => {
    const root = artifacts({
      'latest-watch-next-latest': { result: { integration: 'next', outcome: 'failure' }, ls: '' },
    });

    expect(readResults(root)).toEqual([
      {
        integration: 'next',
        lane: 'latest',
        channel: '',
        outcome: 'failure',
        install: '',
        versions: {},
      },
    ]);
  });
});

describe('the issue', () => {
  it('names the integration, how the job ended, the run and what was installed', () => {
    const body = issueBody(
      result({ integration: 'sveltekit', versions: { '@sveltejs/kit': '3.2.0' } }),
      'https://github.com/owner/repo/actions/runs/1',
    );

    expect(issueTitle('sveltekit')).toBe(
      'Latest watch: the latest sveltekit release fails against this package',
    );
    expect(body).toContain('`sveltekit`');
    expect(body).toContain('`failure`');
    expect(body).toContain('https://github.com/owner/repo/actions/runs/1');
    expect(body).toContain('| `@sveltejs/kit` | 3.2.0 |');
    expect(body).toContain('`latest-watch-sveltekit-latest`');
  });

  it('says so when the install did not get far enough to list anything', () => {
    expect(issueBody(result({ integration: 'astro' }), 'run')).toContain(
      'The install did not get far enough to list what it resolved.',
    );
  });
});

describe('which issues a run files', () => {
  it('one per integration that failed on latest, none for a success', () => {
    const issues = issuesFor(
      [result({ integration: 'next' }), result({ integration: 'astro', outcome: 'success' })],
      'run',
    );

    expect(issues.map(({ label, pin }) => ({ label, pin }))).toEqual([
      { label: 'latest-watch-next', pin: false },
    ]);
  });

  it('one pinned issue for the whole pre-release lane, listing every entry', () => {
    const issues = issuesFor(
      [
        result({ integration: 'next', lane: 'prerelease', channel: 'canary' }),
        result({ integration: 'astro', lane: 'prerelease', channel: '', outcome: 'none' }),
        result({ integration: 'hooks', lane: 'prerelease', channel: 'rc', outcome: 'success' }),
      ],
      'run',
    );

    expect(issues).toHaveLength(1);
    expect(issues[0]?.label).toBe('prerelease-watch');
    expect(issues[0]?.title).toBe(PRERELEASE_TITLE);
    expect(issues[0]?.pin).toBe(true);
    expect(issues[0]?.body).toContain('| next | `canary` | failure |');
    expect(issues[0]?.body).toContain('| astro | (none above latest) | none |');
    expect(issues[0]?.body).toContain('| hooks | `rc` | success |');
  });

  it('nothing when no channel was above latest and latest passed', () => {
    expect(
      issuesFor(
        [
          result({ integration: 'nuxt', outcome: 'success' }),
          result({ integration: 'nuxt', lane: 'prerelease', channel: '', outcome: 'none' }),
        ],
        'run',
      ),
    ).toEqual([]);
  });
});

describe('a run that stopped before it installed a release', () => {
  // Run 47372238619 (2026-12-04): the package's own build failed its size gate in every entry,
  // and five issues said that the latest Astro, Next.js, Nuxt and SvelteKit and a Next.js canary
  // fail against this package.
  const stopped = [
    result({ integration: 'astro', install: 'skipped' }),
    result({ integration: 'next', install: 'skipped' }),
    result({ integration: 'next', lane: 'prerelease', channel: 'canary', install: 'skipped' }),
    result({ integration: 'hooks', outcome: 'success' }),
    result({ integration: 'hooks', lane: 'prerelease', channel: 'rc', outcome: 'success' }),
  ];

  it('files one issue about the run and none about a release', () => {
    const issues = issuesFor(stopped, 'https://github.com/owner/repo/actions/runs/2');

    expect(issues.map(({ label, title, pin }) => ({ label, title, pin }))).toEqual([
      { label: 'latest-watch-run', title: RUN_TITLE, pin: false },
    ]);
    expect(RUN_TITLE).toBe('Latest watch: the run stopped before it installed a release');
    expect(issues[0]?.body).toContain('https://github.com/owner/repo/actions/runs/2');
    expect(issues[0]?.body).toContain('| astro | latest | failure |');
    expect(issues[0]?.body).toContain('| next | latest | failure |');
    expect(issues[0]?.body).toContain('| next | prerelease | failure |');
    expect(issues[0]?.body).not.toContain('hooks');
  });

  it('is kept apart from an entry that met its release, down to an install that failed', () => {
    const issues = issuesFor(
      [
        result({ integration: 'sveltekit', install: 'failure' }),
        result({ integration: 'astro', outcome: 'cancelled', install: 'cancelled' }),
        result({ integration: 'next', lane: 'prerelease', channel: 'canary' }),
        result({ integration: 'nuxt', lane: 'prerelease', channel: 'rc', install: 'skipped' }),
      ],
      'run',
    );

    expect(issues.map(({ label }) => label)).toEqual([
      'latest-watch-sveltekit',
      'prerelease-watch',
      'latest-watch-run',
    ]);
    expect(issues[1]?.body).toContain('| next | `canary` | failure |');
    expect(issues[1]?.body).toContain('| nuxt | `rc` | failure before the install |');
    expect(issues[2]?.body).toContain('| astro | latest | cancelled |');
    expect(issues[2]?.body).toContain('| nuxt | prerelease | failure |');
    expect(issues[2]?.body).not.toContain('| next |');
    expect(issues[2]?.body).not.toContain('sveltekit');
  });
});

describe('which issues a run closes', () => {
  it('the issue of each integration that passed on latest, the pre-release one and the run one', () => {
    const closures = closuresFor(
      runWith('next', 'prerelease', { channel: 'canary', outcome: 'success', install: 'success' }),
      'https://github.com/owner/repo/actions/runs/3',
    );

    expect(closures.map((closure) => closure.label)).toEqual([
      'latest-watch-hooks',
      'latest-watch-astro',
      'latest-watch-next',
      'latest-watch-sveltekit',
      'latest-watch-nuxt',
      'prerelease-watch',
      'latest-watch-run',
    ]);
    expect(closures.slice(2)).toEqual([
      {
        label: 'latest-watch-next',
        comment:
          'The latest `next` release passes against this package again: https://github.com/owner/repo/actions/runs/3',
        unpin: false,
      },
      {
        label: 'latest-watch-sveltekit',
        comment:
          'The latest `sveltekit` release passes against this package again: https://github.com/owner/repo/actions/runs/3',
        unpin: false,
      },
      {
        label: 'latest-watch-nuxt',
        comment:
          'The latest `nuxt` release passes against this package again: https://github.com/owner/repo/actions/runs/3',
        unpin: false,
      },
      {
        label: 'prerelease-watch',
        comment:
          'No pre-release channel fails against this package any more: https://github.com/owner/repo/actions/runs/3',
        unpin: true,
      },
      {
        label: 'latest-watch-run',
        comment:
          'Every entry of the latest watch reached its install again: https://github.com/owner/repo/actions/runs/3',
        unpin: false,
      },
    ]);
  });

  it('none that the run still shows to hold', () => {
    const closures = closuresFor(
      [
        result({ integration: 'astro' }),
        result({ integration: 'next', outcome: 'cancelled' }),
        result({ integration: 'next', lane: 'prerelease', channel: 'canary' }),
        result({ integration: 'nuxt', install: 'skipped' }),
      ],
      'run',
    );

    expect(closures).toEqual([]);
  });

  it('not the pre-release issue while an entry of that lane stopped before its install', () => {
    const closures = closuresFor(
      runWith('next', 'prerelease', { channel: 'canary', outcome: 'failure', install: 'skipped' }),
      'run',
    );

    expect(closures.map((closure) => closure.label)).toEqual([
      'latest-watch-hooks',
      'latest-watch-astro',
      'latest-watch-next',
      'latest-watch-sveltekit',
      'latest-watch-nuxt',
    ]);
  });

  it('neither the pre-release issue nor the run one from a run that lacks a result', () => {
    // The job of `next` on its pre-release channel ended before it could leave its result.
    const closures = closuresFor(runWith('next', 'prerelease'), 'run');

    expect(closures.map((closure) => closure.label)).toEqual([
      'latest-watch-hooks',
      'latest-watch-astro',
      'latest-watch-next',
      'latest-watch-sveltekit',
      'latest-watch-nuxt',
    ]);
  });
});

describe('the workflow that files it', () => {
  it('writes issues only from the report job, which installs nothing', () => {
    const watch = WORKFLOW_EXPECTATIONS['latest-watch.yml'];

    expect(watch?.permissions).toEqual({ contents: 'read' });
    expect(watch?.jobs['report']?.permissions).toEqual({ contents: 'read', issues: 'write' });
    const reportRuns = (watch?.jobs['report']?.steps ?? []).flatMap((step) =>
      'run' in step ? [step.run] : [],
    );
    expect(reportRuns).toEqual(['node scripts/report-latest-watch.ts latest-watch']);
    for (const name of ['hooks', 'frameworks'] as const) {
      const job = watch?.jobs[name];
      expect(job?.permissions, name).toBeUndefined();
      const installs = (job?.steps ?? []).flatMap((step) =>
        'run' in step && /\binstall --no-/u.test(step.run) ? [step.run] : [],
      );
      expect(installs.length, name).toBeGreaterThan(0);
      for (const install of installs) expect(install, name).toContain('--ignore-scripts');
    }
  });

  it('records how the step that installs the release ended', () => {
    const workflow = parseWorkflow(
      readFileSync(resolve(process.cwd(), '.github/workflows/latest-watch.yml'), 'utf8'),
    );
    const jobs = workflow['jobs'] as Record<string, { steps: Record<string, unknown>[] }>;
    for (const [name, installs] of [
      ['hooks', "Install the hooks' peers over the lockfile, without saving them"],
      ['frameworks', "Install the integration's channel over the fixture"],
    ] as const) {
      const steps = jobs[name]?.steps ?? [];
      const carriers = steps.filter((step) => step['id'] === 'install');
      expect(
        carriers.map((step) => step['name']),
        name,
      ).toEqual([installs]);
      const record = steps.find(
        (step) => step['name'] === 'Record what was installed and how the job ended',
      );
      expect(String(record?.['run']), name).toContain('"install":"${{ steps.install.outcome }}"');
    }
  });

  it('calls an entry channel-less only when the lookup itself succeeded', () => {
    const workflow = parseWorkflow(
      readFileSync(resolve(process.cwd(), '.github/workflows/latest-watch.yml'), 'utf8'),
    );
    const jobs = workflow['jobs'] as Record<string, { steps: Record<string, unknown>[] }>;
    const recorded = (name: string): string =>
      String(
        (jobs[name]?.steps ?? []).find(
          (step) => step['name'] === 'Record what was installed and how the job ended',
        )?.['run'],
      );

    expect(recorded('frameworks')).toContain(
      `"outcome":"\${{ (steps.channel.outcome == 'success' && steps.channel.outputs.tag == '') && 'none' || job.status }}"`,
    );
    expect(recorded('hooks')).toContain(
      `"outcome":"\${{ (steps.react.outcome == 'success' && steps.vue.outcome == 'success' && steps.svelte.outcome == 'success' && steps.react.outputs.tag == '' && steps.vue.outputs.tag == '' && steps.svelte.outputs.tag == '') && 'none' || job.status }}"`,
    );
  });

  it('runs as many entries as the report job takes for a whole run', () => {
    const workflow = parseWorkflow(
      readFileSync(resolve(process.cwd(), '.github/workflows/latest-watch.yml'), 'utf8'),
    );
    const jobs = workflow['jobs'] as Record<
      string,
      { strategy: { matrix: { lane: string[]; integration?: string[] } } }
    >;
    const entries = (name: string): number => {
      const matrix = jobs[name]?.strategy.matrix;
      return (matrix?.lane.length ?? 0) * (matrix?.integration?.length ?? 1);
    };

    expect(entries('hooks')).toBe(2);
    expect(entries('frameworks')).toBe(8);
    expect(WATCH_ENTRIES).toBe(10);
  });
});
