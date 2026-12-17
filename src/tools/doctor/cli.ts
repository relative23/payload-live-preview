#!/usr/bin/env node
/**
 * The `pll` binary: `pll doctor <url>`, `pll doctor --v3 <path>` and
 * `pll doctor --updates` here, `pll migrate <path>` in migrate/cli. Doctor exit
 * codes: 0 no error-level findings, 1 usage error or the URL, the path or the
 * registry could not be read, 2 at least one error-level finding, 3 a call in
 * the source that 3.0 changes, 4 a newer version on the registry.
 */
import { runMigrateCommand } from '../migrate/cli';
import { runInitCommand } from '../init/cli';
import { formatReport } from './format';
import { describeFailure, redactToken, runDoctor, type DoctorFetch } from './probe';
import { formatUpdates, readUpdates } from './updates';
import { changesWithV3, formatV3Readiness, runV3Readiness } from './v3-readiness';

interface ParsedArgs {
  url: string | undefined;
  adminOrigin: string | undefined;
  json: boolean;
  v2: boolean;
  /** The source path from `--v3`; with it the command reads source and probes nothing. */
  v3: string | undefined;
  /** `--updates`: ask the registry which versions it holds, and probe and read nothing else. */
  updates: boolean;
  /** The registry from `--registry`, for `--updates` behind a mirror. */
  registry: string | undefined;
  showHelp: boolean;
  unknown: string[];
  /** Headers for the preview probe, from every `--header`/`-H` and `--header-env`. */
  headers: Record<string, string>;
  /** The first `--header`, `--header-env` or `--param` that could not be read, as the message to print. */
  usageError: string | undefined;
  /** Query parameter names from every `--param`. */
  params: string[];
  /** The token parameter from `--token-param`, where the strategy reads one other than `previewToken`. */
  tokenParam: string | undefined;
}

/** A query parameter name: no separator, no space, and not the next option. */
const PARAM_NAME = /^[^\s&=#?-][^\s&=#]*$/u;

/** An HTTP field name (RFC 9110 token), a colon, then the value. */
const HEADER_LINE = /^([!#$%&'*+.^_`|~0-9A-Za-z-]+):[ \t]*(.*)$/u;

/** A POSIX shell variable name. */
const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/u;

const HEADER_USAGE =
  'pll doctor: --header takes "Name: value", such as --header "Cookie: payload-token=…"';

function addHeader(parsed: ParsedArgs, line: string | undefined, invalid = HEADER_USAGE): void {
  // A missing value would otherwise read the next argument: `https://example.com/`
  // matches as name `https`, and `--v2` as no header at all.
  const match =
    line === undefined || line.startsWith('-') || isAbsoluteUrl(line)
      ? null
      : HEADER_LINE.exec(line);
  const name = match?.[1];
  const value = match?.[2];
  if (name === undefined || value === undefined) {
    // The value is not echoed: a mistyped header can still hold half a token.
    parsed.usageError ??= invalid;
    return;
  }
  // Header names are case-insensitive; a second spelling would be joined onto
  // the first by fetch, and a repeat would silently replace it.
  if (Object.keys(parsed.headers).some((given) => given.toLowerCase() === name.toLowerCase())) {
    parsed.usageError ??= `pll doctor: --header "${name}" is given twice; join the values into one header`;
    return;
  }
  parsed.headers[name] = value;
}

/**
 * A header line read from the environment. The shell expands `--header "Cookie: …=$TOKEN"` into
 * the doctor's argv, which every user of a Linux host can read in /proc/<pid>/cmdline while it
 * runs; /proc/<pid>/environ is readable by the owner alone.
 */
function addHeaderFromEnv(parsed: ParsedArgs, name: string | undefined): void {
  if (name === undefined || !ENV_NAME.test(name)) {
    parsed.usageError ??=
      'pll doctor: --header-env takes the name of an environment variable that holds "Name: value", such as --header-env PLP_DOCTOR_HEADER';
    return;
  }
  const line = process.env[name];
  if (line === undefined || line === '') {
    parsed.usageError ??= `pll doctor: --header-env ${name}: the variable is not set`;
    return;
  }
  addHeader(
    parsed,
    line,
    `pll doctor: --header-env ${name} must hold "Name: value", such as "Cookie: payload-token=…"`,
  );
}

function addParam(parsed: ParsedArgs, name: string | undefined): void {
  if (name === undefined || !PARAM_NAME.test(name)) {
    parsed.usageError ??= 'pll doctor: --param takes a query parameter name, such as --param draft';
    return;
  }
  parsed.params.push(name);
}

function setTokenParam(parsed: ParsedArgs, name: string | undefined): void {
  if (name === undefined || !PARAM_NAME.test(name)) {
    parsed.usageError ??=
      'pll doctor: --token-param takes a query parameter name, such as --token-param lpt';
    return;
  }
  parsed.tokenParam = name;
}

function setSourcePath(parsed: ParsedArgs, path: string | undefined): void {
  if (path === undefined || path === '' || path.startsWith('-')) {
    parsed.usageError ??= 'pll doctor: --v3 takes the path to read, such as --v3 ./src';
    return;
  }
  parsed.v3 = path;
}

function setRegistry(parsed: ParsedArgs, url: string | undefined): void {
  let protocol: string | undefined;
  try {
    protocol = url === undefined ? undefined : new URL(url).protocol;
  } catch {
    protocol = undefined;
  }
  if (url === undefined || (protocol !== 'https:' && protocol !== 'http:')) {
    parsed.usageError ??=
      'pll doctor: --registry takes the URL of an npm registry, such as --registry https://registry.npmjs.org/';
    return;
  }
  parsed.registry = url;
}

function parseArgs(argv: readonly string[]): ParsedArgs {
  const parsed: ParsedArgs = {
    url: undefined,
    adminOrigin: undefined,
    json: false,
    v2: false,
    v3: undefined,
    updates: false,
    registry: undefined,
    showHelp: false,
    unknown: [],
    headers: {},
    usageError: undefined,
    params: [],
    tokenParam: undefined,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === undefined) continue;
    if (token === '-h' || token === '--help') parsed.showHelp = true;
    else if (token === '--json') parsed.json = true;
    else if (token === '--v2') parsed.v2 = true;
    else if (token === '--v3') {
      setSourcePath(parsed, argv[i + 1]);
      i += 1;
    } else if (token.startsWith('--v3=')) setSourcePath(parsed, token.slice('--v3='.length));
    else if (token === '--updates') parsed.updates = true;
    else if (token === '--registry') {
      setRegistry(parsed, argv[i + 1]);
      i += 1;
    } else if (token.startsWith('--registry=')) {
      setRegistry(parsed, token.slice('--registry='.length));
    } else if (token === '--admin' || token === '-a') {
      parsed.adminOrigin = argv[i + 1];
      i += 1;
    } else if (token.startsWith('--admin=')) parsed.adminOrigin = token.slice('--admin='.length);
    else if (token === '--header' || token === '-H') {
      addHeader(parsed, argv[i + 1]);
      i += 1;
    } else if (token.startsWith('--header=')) addHeader(parsed, token.slice('--header='.length));
    else if (token === '--header-env') {
      addHeaderFromEnv(parsed, argv[i + 1]);
      i += 1;
    } else if (token.startsWith('--header-env=')) {
      addHeaderFromEnv(parsed, token.slice('--header-env='.length));
    } else if (token === '--param') {
      addParam(parsed, argv[i + 1]);
      i += 1;
    } else if (token.startsWith('--param=')) addParam(parsed, token.slice('--param='.length));
    else if (token === '--token-param') {
      setTokenParam(parsed, argv[i + 1]);
      i += 1;
    } else if (token.startsWith('--token-param=')) {
      setTokenParam(parsed, token.slice('--token-param='.length));
    } else if (token.startsWith('-')) parsed.unknown.push(token);
    else parsed.url ??= token;
  }
  return parsed;
}

const HELP_TEXT = `pll doctor — audit what a live-preview deployment actually serves
pll migrate — rewrite the names and entries a major release renamed or moved
pll init — lay the README's quick start for your framework into this project

Usage:
  pll doctor <url> [--admin <origin>] [--header <name: value>]... [--header-env <var>]...
             [--param <name>]... [--token-param <name>] [--json] [--v2]
  pll doctor --v3 <path> [--json]
  pll doctor --updates [--registry <url>] [--json]
  pll migrate <path> [--write] [--only <id,id>]
  pll init [--framework <name>] [--dry-run]

The URL is fetched twice: once as an ordinary visitor, without any intent
parameter, and once the way the Payload admin's iframe loads it, with
?preview=true and the iframe's headers.
Most findings come from the difference between the two responses. Redirects
are reported, not followed.

Options of pll doctor:
  -a, --admin <origin>  Admin origin the preview is embedded from. Enables the
                        frame-ancestors check to verify the origin is admitted,
                        not merely that a policy exists.
  -H, --header <h>      A header for the preview request only, as "Name: value";
                        repeat it for more. A preview behind authorizePreview
                        needs an editor's credentials: a Payload session Cookie,
                        or an x-preview-token where the token strategy sets
                        transport: { kind: 'header' }. A signed token travels in
                        the URL by default, as ?previewToken=…, which the visitor
                        request drops. The visitor request stays anonymous and
                        values are never printed, but a shell keeps them in its
                        history, so prefer a short-lived token.
      --header-env <var>
                        Like --header, with "Name: value" read from the
                        environment variable <var>; repeat it for more. The
                        shell puts a --header value into the doctor's command
                        line, which other users of the host can read while it
                        runs; the environment only the doctor's owner can.
      --param <name>    A query parameter the deployment reads as preview intent,
                        for an adapter whose previewQueryParams replaces the
                        default preview, draft and livePreview; repeat it for
                        more. The first one is what the preview request carries
                        as <name>=true; none of them reaches the visitor request.
      --token-param <n> The query parameter the signed-token strategy reads,
                        where its transport names one other than previewToken.
                        Treated like previewToken: dropped from the visitor
                        request, counted as the credential, never printed.
      --json            Emit the report as JSON instead of text
      --v2              Also report which of the four runtime defaults that 2.0
                        changed the page still runs with its 1.x value
      --v3 <path>       Read the source under <path> instead of a URL and list,
                        by row of the 3.0 ledger (ADR 0007), the calls of the
                        package that 3.0 changes, with file and line. It reads
                        options written as a literal, as a const of the same
                        file or of a relatively imported one, and names the
                        calls it could not read. It also names the files
                        pll migrate rewrites, and the option names 3.0 refuses
                        at startup that are written where no codemod reaches.
                        Requires ts-morph.
      --updates         Ask the npm registry which versions it holds under its
                        dist-tags and say whether the installed one is behind.
                        One request that names the package and nothing of the
                        project. The package asks for this nowhere else: no
                        build, server or page of it looks for updates.
      --registry <url>  With --updates, the registry to ask in place of
                        https://registry.npmjs.org/, such as a mirror.
  -h, --help            Show this help

Exit codes of pll doctor:
  0  no error-level findings; with --v3, no call it could read changes
  1  usage error, or the URL, the path or the registry could not be read
  2  at least one error-level finding
  3  with --v3, at least one place that 3.0 changes: a call, a file pll migrate
     rewrites, or a name 3.0 refuses at startup
  4  with --updates, the registry holds a newer version than the installed one

pll migrate has its own options and exit codes: pll migrate --help

Examples:
  pll doctor https://example.com/
  pll doctor https://example.com/blog/hello --admin https://cms.example.com
  pll doctor "https://example.com/?previewToken=$PREVIEW_TOKEN" --v2
  pll doctor https://example.com/ --header "Cookie: payload-token=$PAYLOAD_TOKEN"
  PLP_DOCTOR_HEADER="Cookie: payload-token=$PAYLOAD_TOKEN" \\
    pll doctor https://example.com/ --header-env PLP_DOCTOR_HEADER
  pll doctor --v3 ./src
  pll doctor --updates
`;

function isAbsoluteUrl(value: string): boolean {
  try {
    return new URL(value).origin !== 'null';
  } catch {
    return false;
  }
}

/** `--v3`: the source under `path`, and nothing of a deployment. */
async function runSourceCheck(path: string, args: ParsedArgs): Promise<number> {
  if (args.url !== undefined) {
    process.stderr.write(
      'pll doctor: --v3 reads source and probes no URL; run the two checks one after the other\n',
    );
    return 1;
  }
  let report;
  try {
    report = await runV3Readiness(path);
  } catch (error) {
    process.stderr.write(`pll doctor: could not read ${path}: ${describeFailure(error)}\n`);
    return 1;
  }
  process.stdout.write(
    args.json ? `${JSON.stringify(report, undefined, 2)}\n` : formatV3Readiness(report),
  );
  return changesWithV3(report) ? 3 : 0;
}

/** `--updates`: the registry's dist-tags against the installed version, and nothing else. */
async function runUpdatesCheck(
  args: ParsedArgs,
  fetchImpl: DoctorFetch | undefined,
): Promise<number> {
  if (args.url !== undefined || args.v3 !== undefined) {
    process.stderr.write(
      'pll doctor: --updates asks the registry and reads neither a URL nor source; run the checks one after the other\n',
    );
    return 1;
  }
  let report;
  try {
    report = await readUpdates({ registry: args.registry, fetchImpl });
  } catch (error) {
    process.stderr.write(`pll doctor: could not ask the registry: ${describeFailure(error)}\n`);
    return 1;
  }
  process.stdout.write(
    args.json ? `${JSON.stringify(report, undefined, 2)}\n` : formatUpdates(report),
  );
  return report.outdated ? 4 : 0;
}

/** @param fetchImpl Seam for tests; the bin shim never passes it. */
export async function run(argv: readonly string[], fetchImpl?: DoctorFetch): Promise<number> {
  const [subcommand, ...rest] = argv;
  if (subcommand === undefined || subcommand === '-h' || subcommand === '--help') {
    process.stdout.write(HELP_TEXT);
    return subcommand === undefined ? 1 : 0;
  }
  if (subcommand === 'migrate') return runMigrateCommand(rest);
  if (subcommand === 'init') return runInitCommand(rest);
  if (subcommand !== 'doctor') {
    process.stderr.write(`pll: unknown command "${subcommand}". Try \`pll --help\`.\n`);
    return 1;
  }
  const args = parseArgs(rest);
  if (args.showHelp) {
    process.stdout.write(HELP_TEXT);
    return 0;
  }
  if (args.unknown.length > 0) {
    process.stderr.write(`pll doctor: unknown option ${args.unknown.join(', ')}\n`);
    return 1;
  }
  if (args.usageError !== undefined) {
    process.stderr.write(`${args.usageError}\n`);
    return 1;
  }
  if (args.updates) return runUpdatesCheck(args, fetchImpl);
  if (args.registry !== undefined) {
    process.stderr.write(
      'pll doctor: --registry names the registry for --updates; add --updates\n',
    );
    return 1;
  }
  if (args.v3 !== undefined) return runSourceCheck(args.v3, args);
  if (args.url === undefined) {
    process.stderr.write('pll doctor: a URL is required. Try `pll doctor --help`.\n');
    return 1;
  }
  if (args.adminOrigin !== undefined && !isAbsoluteUrl(args.adminOrigin)) {
    process.stderr.write(
      `pll doctor: --admin must be an absolute URL such as https://cms.example.com (got "${args.adminOrigin}")\n`,
    );
    return 1;
  }
  let report;
  try {
    report = await runDoctor({
      url: args.url,
      ...(args.adminOrigin !== undefined ? { adminOrigin: args.adminOrigin } : {}),
      ...(args.v2 ? { v2: true } : {}),
      ...(Object.keys(args.headers).length > 0 ? { previewHeaders: args.headers } : {}),
      ...(args.params.length > 0 ? { previewQueryParams: args.params } : {}),
      ...(args.tokenParam === undefined ? {} : { tokenQueryParam: args.tokenParam }),
      ...(fetchImpl !== undefined ? { fetchImpl } : {}),
    });
  } catch (error) {
    const message = describeFailure(error);
    const shown = redactToken(args.url, args.tokenParam);
    if (args.json) {
      process.stdout.write(`${JSON.stringify({ url: shown, error: message }, undefined, 2)}\n`);
    } else {
      process.stderr.write(`pll doctor: could not probe ${shown}: ${message}\n`);
    }
    return 1;
  }
  process.stdout.write(
    args.json ? `${JSON.stringify(report, undefined, 2)}\n` : formatReport(report),
  );
  return report.errors > 0 ? 2 : 0;
}

/** Matches the entry's basename only, so importing this module from a path containing `pll` never runs it. */
export function isCliInvocation(argv: readonly (string | undefined)[] = process.argv): boolean {
  if (typeof process === 'undefined') return false;
  const entry = argv[1];
  if (entry === undefined || entry === '') return false;
  const name = entry.split(/[\\/]/u).pop() ?? '';
  return name === 'pll' || name === 'pll.cmd' || name.startsWith('doctor-cli');
}

if (isCliInvocation()) {
  void run(process.argv.slice(2)).then((code) => {
    process.exit(code);
  });
}
