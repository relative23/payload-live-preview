/**
 * `pll init [--framework <name>] [--dry-run]`, hosted by the `pll` binary.
 * Exit codes: 0 every file of the quick start is in place, 1 usage or I/O
 * error, 3 at least one printed block is left for the reader to place.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  applyInit,
  detectFrameworks,
  FRAMEWORKS,
  isFramework,
  packageReadme,
  planInit,
  type FileAction,
  type Framework,
  type InitPlan,
  type PackageReadme,
} from './init';

export const INIT_HELP = `pll init — lay the README's quick start for your framework into this project

Usage:
  pll init [--framework <name>] [--dry-run]

Run it in the site's project. The framework is read from package.json; name
it with --framework when there is none or more than one. Each file the quick
start adds is written where the project has none. A file the project already
has, under the quick start's name, the same name with another module
extension or as a folder's index, is never changed: the block to add to it is
printed. A file that imports a package package.json does not name, names a
file of the quick start that is not in place (the project's own counts where
it exports a function as its default), reads an environment name src/env.ts
does not declare, or would be written through a folder that links out of the
project, is printed, not written. A file is written whole or not at all. A page
of the site is shown as an example, never written. The block for the Payload
config and the environment variables the files read are printed last.

Options:
      --framework <name>  ${Object.keys(FRAMEWORKS).join(', ')}
      --dry-run           Write nothing; say what would be written
  -h, --help              Show this help

Exit codes:
  0  every file of the quick start is in place
  1  usage error, no framework found, or a file could not be read or written
  3  at least one printed block is left to place: an existing file to merge
     into, or a file that needs a package first
`;

interface InitArgs {
  readonly framework: string | undefined;
  readonly dryRun: boolean;
  readonly help: boolean;
  readonly unknown: string | undefined;
}

function parseArgs(argv: readonly string[]): InitArgs {
  let framework: string | undefined;
  let dryRun = false;
  let help = false;
  let unknown: string | undefined;
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === undefined) continue;
    if (token === '-h' || token === '--help') help = true;
    else if (token === '--dry-run') dryRun = true;
    else if (token === '--framework') {
      framework = argv[index + 1] ?? '';
      index += 1;
    } else if (token.startsWith('--framework=')) framework = token.slice('--framework='.length);
    else unknown ??= token;
  }
  return { framework, dryRun, help, unknown };
}

/** The seams a test sets; the binary passes none. */
export interface InitOptions {
  readonly cwd?: string;
  readonly source?: PackageReadme;
  readonly out?: (text: string) => void;
  readonly err?: (text: string) => void;
}

export function runInitCommand(argv: readonly string[], options: InitOptions = {}): number {
  const out = options.out ?? ((text: string) => process.stdout.write(text));
  const err = options.err ?? ((text: string) => process.stderr.write(text));
  const args = parseArgs(argv);
  if (args.help) {
    out(INIT_HELP);
    return 0;
  }
  if (args.unknown !== undefined) {
    err(`pll init: unknown argument ${args.unknown}\n`);
    return 1;
  }
  const project = options.cwd ?? process.cwd();
  try {
    const framework = chooseFramework(project, args.framework);
    if (typeof framework !== 'string') {
      err(`pll init: ${framework.reason}\n`);
      return 1;
    }
    const source = options.source ?? packageReadme();
    const plan = planInit(project, framework, source.readme);
    if (!args.dryRun) applyInit(project, plan);
    out(report(plan, source.version, args.dryRun));
    return plan.files.some((action) => ['merge', 'needs', 'waits', 'linked'].includes(action.kind))
      ? 3
      : 0;
  } catch (error) {
    err(`pll init: ${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
}

function chooseFramework(
  project: string,
  named: string | undefined,
): Framework | { reason: string } {
  const names = Object.keys(FRAMEWORKS).join(', ');
  if (named !== undefined) {
    return isFramework(named) ? named : { reason: `unknown framework "${named}"; one of ${names}` };
  }
  let manifest: unknown;
  try {
    manifest = JSON.parse(readFileSync(join(project, 'package.json'), 'utf8'));
  } catch {
    return {
      reason: `no readable package.json here; run it in the site's project or pass --framework (${names})`,
    };
  }
  const found = detectFrameworks(manifest);
  if (found.length === 1 && found[0] !== undefined) return found[0];
  if (found.length === 0) {
    return {
      reason: `package.json names no framework the quick start covers; pass --framework (${names})`,
    };
  }
  return { reason: `package.json names ${found.join(' and ')}; pass --framework to choose` };
}

function report(plan: InitPlan, version: string, dryRun: boolean): string {
  const of = (kind: FileAction['kind']): FileAction[] =>
    plan.files.filter((action) => action.kind === kind);
  const lines = [
    `pll init: ${FRAMEWORKS[plan.framework].name}, from the README of payload-live-preview ${version}`,
    '',
  ];
  const paths = (actions: FileAction[]): string[] =>
    actions.map((action) => `  ${action.file.path}`);
  const written = of('write');
  if (written.length > 0) lines.push(dryRun ? 'Would write:' : 'Wrote:', ...paths(written), '');
  const same = of('same');
  if (same.length > 0) lines.push('Already as the quick start has it:', ...paths(same), '');
  for (const action of plan.files) {
    if (action.kind !== 'merge') continue;
    const named = action.existing === action.file.path ? '' : ` (${action.file.path})`;
    lines.push(
      `${action.existing} exists and was left as it is. The quick start's version${named}, to merge into it by hand:`,
      '',
      fenced(action.file.content),
      '',
    );
  }
  for (const action of plan.files) {
    if (action.kind !== 'waits') continue;
    const reason =
      action.undeclared !== undefined
        ? `${action.on.join(', ')} does not declare ${action.undeclared.join(', ')}`
        : action.unfit
          ? `it names ${action.on.join(', ')}, which has no default export written as a function`
          : `it names ${action.on.join(', ')}, which is not in place`;
    lines.push(
      `${action.file.path} was not written: ${reason}. Set that up first and run pll init again, or merge the quick start's version by hand:`,
      '',
      fenced(action.file.content),
      '',
    );
  }
  for (const action of plan.files) {
    if (action.kind !== 'needs') continue;
    lines.push(
      `${action.file.path} was not written: it imports ${action.packages.join(', ')}, which package.json does not name. Add the package and run pll init again, or set the file up by hand from the quick start's version:`,
      '',
      fenced(action.file.content),
      '',
    );
  }
  for (const action of plan.files) {
    if (action.kind !== 'linked') continue;
    lines.push(
      `${action.file.path} was not written: ${action.through} leads out of the project through a link. Set the file up by hand from the quick start's version:`,
      '',
      fenced(action.file.content),
      '',
    );
  }
  for (const action of of('example')) {
    lines.push(
      `A page reads the draft like this (${action.file.path}, not written):`,
      '',
      fenced(action.file.content),
      '',
    );
  }
  lines.push(
    "In the Payload config (the site's origin is its development server):",
    '',
    fenced(plan.payload),
    '',
  );
  if (plan.environment.length > 0) {
    lines.push(`The files read these environment variables: ${plan.environment.join(', ')}`, '');
  }
  return lines.join('\n');
}

function fenced(content: string): string {
  return `\`\`\`\n${content.endsWith('\n') ? content : `${content}\n`}\`\`\``;
}
