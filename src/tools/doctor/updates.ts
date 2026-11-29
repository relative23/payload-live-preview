/**
 * `pll doctor --updates`: the installed version of the package against what the npm registry
 * holds under its dist-tags. One request, made because the command was asked for it, that names
 * the package and nothing of the project. No build, server or page of the package asks for this.
 */
import { VERSION } from '@/version';
import { createDefaultFetch, type DoctorFetch } from './probe';

const PACKAGE_NAME = 'payload-live-preview';

const DEFAULT_REGISTRY = 'https://registry.npmjs.org/';

/** The dist-tags of a package are a few lines; an answer far beyond that is not one. */
const MAX_ANSWER_BYTES = 64 * 1024;

/** A version the registry holds under a dist-tag, above the installed one. */
export interface NewerVersion {
  readonly tag: string;
  readonly version: string;
  /** A higher major changes or removes things; the upgrade guide is the place to start. */
  readonly major: boolean;
  readonly prerelease: boolean;
}

export interface UpdatesReport {
  readonly package: string;
  readonly installed: string;
  readonly registry: string;
  /** The dist-tags that point at the installed version. */
  readonly current: readonly string[];
  /** Newest first: `latest` when it is ahead, and every tag ahead of both. */
  readonly newer: readonly NewerVersion[];
  /** Whether an install of this kind is behind: a release behind a release, a pre-release behind anything. */
  readonly outdated: boolean;
}

export interface ReadUpdatesOptions {
  readonly registry?: string | undefined;
  /** Seam for tests; the command reads the package's own version. */
  readonly installed?: string | undefined;
  readonly fetchImpl?: DoctorFetch | undefined;
}

interface Version {
  readonly core: readonly [number, number, number];
  /** The dot-separated identifiers after the hyphen; none for a release. */
  readonly pre: readonly string[];
}

/** Semantic Versioning 2.0.0; build metadata is not part of the order and is not kept. */
const SEMVER =
  /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z.-]+)?$/u;

/** A tag is printed, so only what a tag may consist of is taken. */
const TAG = /^[\w.-]{1,64}$/u;

const NUMERIC = /^\d+$/u;

function parse(version: string): Version | undefined {
  const match = SEMVER.exec(version);
  if (match === null) return undefined;
  return {
    core: [Number(match[1]), Number(match[2]), Number(match[3])],
    pre: match[4] === undefined ? [] : match[4].split('.'),
  };
}

/** Precedence by section 11 of the specification: a pre-release sorts before its release. */
function compare(a: Version, b: Version): number {
  for (let index = 0; index < 3; index += 1) {
    const delta = (a.core[index] ?? 0) - (b.core[index] ?? 0);
    if (delta !== 0) return delta;
  }
  if (a.pre.length === 0 || b.pre.length === 0) return b.pre.length - a.pre.length;
  for (let index = 0; index < Math.max(a.pre.length, b.pre.length); index += 1) {
    const left = a.pre[index];
    const right = b.pre[index];
    // The shorter of two that agree so far comes first.
    if (left === undefined) return -1;
    if (right === undefined) return 1;
    const leftNumeric = NUMERIC.test(left);
    const rightNumeric = NUMERIC.test(right);
    if (leftNumeric && rightNumeric) {
      const delta = Number(left) - Number(right);
      if (delta !== 0) return delta;
    } else if (leftNumeric !== rightNumeric) return leftNumeric ? -1 : 1;
    else if (left !== right) return left < right ? -1 : 1;
  }
  return 0;
}

function distTagsUrl(registry: string): string {
  return new URL(
    `-/package/${PACKAGE_NAME}/dist-tags`,
    registry.endsWith('/') ? registry : `${registry}/`,
  ).href;
}

/** The registry's answer as tag and version pairs; what is not a tag or not a version is left out. */
function readTags(body: string, url: string): [string, Version, string][] {
  let answer: unknown;
  try {
    answer = JSON.parse(body);
  } catch {
    throw new Error(`${url} did not answer with JSON`);
  }
  if (typeof answer !== 'object' || answer === null || Array.isArray(answer)) {
    throw new Error(`${url} did not answer with the package's dist-tags`);
  }
  const tags: [string, Version, string][] = [];
  for (const [tag, version] of Object.entries(answer)) {
    const parsed = typeof version === 'string' && TAG.test(tag) ? parse(version) : undefined;
    if (parsed !== undefined) tags.push([tag, parsed, version as string]);
  }
  return tags;
}

/** Ask the registry once and place every dist-tag against the installed version. */
export async function readUpdates(options: ReadUpdatesOptions = {}): Promise<UpdatesReport> {
  const installed = options.installed ?? VERSION;
  const own = parse(installed);
  if (own === undefined) throw new Error(`"${installed}" is not a version this check can compare`);
  const registry = options.registry ?? DEFAULT_REGISTRY;
  const url = distTagsUrl(registry);
  const fetchImpl = options.fetchImpl ?? createDefaultFetch({ maxBodyBytes: MAX_ANSWER_BYTES });
  const response = await fetchImpl(url, { headers: { Accept: 'application/json' } });
  if (response.status !== 200) throw new Error(`${url} answered ${String(response.status)}`);
  const tags = readTags(response.body, url);
  const latest = tags.find(([tag]) => tag === 'latest')?.[1];
  const ahead = tags
    .filter(
      ([tag, version]) =>
        compare(version, own) > 0 &&
        // A candidate that `latest` has overtaken is of no use to anyone.
        (tag === 'latest' || latest === undefined || compare(version, latest) > 0),
    )
    .sort((a, b) => compare(b[1], a[1]));
  const newer = ahead.map(([tag, version, text]) => ({
    tag,
    version: text,
    major: version.core[0] > own.core[0],
    prerelease: version.pre.length > 0,
  }));
  return {
    package: PACKAGE_NAME,
    installed,
    registry,
    current: tags.filter(([, version]) => compare(version, own) === 0).map(([tag]) => tag),
    newer,
    outdated: newer.some((version) => own.pre.length > 0 || !version.prerelease),
  };
}

/** The report as the lines the command prints. */
export function formatUpdates(report: UpdatesReport): string {
  const lines: string[] = [];
  const tags = report.current.map((tag) => `\`${tag}\``).join(' and ');
  lines.push(
    report.current.length > 0
      ? `${report.package} ${report.installed} is installed, the registry's ${tags}.`
      : `${report.package} ${report.installed} is installed.`,
  );
  if (report.newer.length === 0) {
    lines.push(`${report.registry} holds nothing newer under a dist-tag.`);
    return `${lines.join('\n')}\n`;
  }
  lines.push(`${report.registry} holds:`);
  for (const version of report.newer) {
    const kind = version.prerelease ? ', a pre-release' : version.major ? ', a new major' : '';
    lines.push(`  ${version.version}  under \`${version.tag}\`${kind}`);
  }
  const next = report.newer.find((version) => !version.prerelease) ?? report.newer[0];
  if (report.outdated && next !== undefined) {
    lines.push(`Install it with \`npm install ${report.package}@${next.version}\`.`);
    if (next.major) {
      lines.push(
        'A new major changes or removes things: read its upgrade guide in docs/migration.md first.',
      );
    }
  }
  return `${lines.join('\n')}\n`;
}
