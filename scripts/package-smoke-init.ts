/**
 * `pll init` from the packed archive in a fresh project. The unit cases run the
 * module from the repository, where the README sits beside it; only the archive
 * shows that the bundled binary finds the README the package ships, two folders
 * up from `dist/doctor-cli.js`, and writes the quick start's files from it.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { detailFor, exists, run } from './package-smoke-support';

const SVELTEKIT_FILES = ['src/env.ts', 'src/hooks.server.ts', 'src/routes/+layout.svelte'];

function pllBinary(consumer: string): string {
  return resolve(consumer, 'node_modules/.bin', process.platform === 'win32' ? 'pll.cmd' : 'pll');
}

export async function checkPackedInit(
  consumer: string,
  version: string,
): Promise<readonly string[]> {
  const site = resolve(consumer, 'init-site');
  await mkdir(site, { recursive: true });
  await writeFile(
    resolve(site, 'package.json'),
    `${JSON.stringify({ name: 'init-site', private: true, dependencies: { '@sveltejs/kit': '^3.0.0' } })}\n`,
    'utf8',
  );
  const result = run(pllBinary(consumer), ['init'], site);
  if (result.status !== 0) return [`packed \`pll init\` failed:\n${detailFor(result)}`];
  const failures: string[] = [];
  if (!result.stdout.includes(`from the README of payload-live-preview ${version}`)) {
    failures.push(`packed \`pll init\` did not name the archive's version:\n${detailFor(result)}`);
  }
  for (const path of SVELTEKIT_FILES) {
    const file = resolve(site, path);
    if (!(await exists(file))) {
      failures.push(`packed \`pll init\` did not write ${path}`);
    } else if (!((await readFile(file, 'utf8')).split('\n', 1)[0] ?? '').includes(path)) {
      failures.push(`packed \`pll init\` wrote ${path} without the README's naming line`);
    }
  }
  return failures;
}
