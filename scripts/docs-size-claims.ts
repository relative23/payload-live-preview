/**
 * The guides quote sizes: the runtime's transfer size, and the bytes a visitor is charged per delivery path.
 * Both are measurements that move with the code, so each claim is held to the number that decides it: the
 * release gate's budgets for the gzip figures, the delivery budgets' pinned overheads and the runtime
 * artifact for the byte counts. A decision record keeps the numbers of its day and is not read here.
 */

/**
 * The runtime's transfer size drifted from 21 KB to 29 KB in the README without
 * anyone noticing, and from 44 KB to 42 and 33 in a guide the check did not read.
 * Every page that names it is held to the release gate's budget within a
 * kilobyte.
 */
export function sizeClaimViolations(text: string, file: string, gzipBudget: number): string[] {
  const violations: string[] = [];
  const check = (claim: RegExpMatchArray, budget: number, what: string): void => {
    const expected = Math.round(budget / 1024);
    if (Math.abs(Number(claim[1]) - expected) <= 1) return;
    const line = text.slice(0, claim.index).split('\n').length;
    violations.push(
      `${file}:${String(line)} says ${claim[1] ?? ''} KB gzip for ${what}, the budget is ${String(expected)} KB`,
    );
  };
  for (const claim of text.matchAll(/about (\d+) K(?:i)?B gzip/gu)) {
    check(claim, gzipBudget, 'the default inline script');
  }
  return violations;
}

/** What the docs quote in bytes for the delivery paths, and what the code says they are. */
export interface DeliveryFacts {
  /** The runtime artifact, as `runtimeBuildInfo().size` reports it. */
  readonly runtime: number;
  /** `overheadBytes` of the rows in `tests/fixtures/delivery-budgets.ts`. */
  readonly nextBootstrap: number;
  readonly astroLoader: number;
  readonly astroInline: number;
  readonly nextAuthorized: number;
}

export interface DeliveryClaim {
  readonly family: string;
  readonly line: number;
  readonly claimed: number;
  readonly expected: number;
}

const digits = (value: string | undefined): number => Number((value ?? '').replace(/\s/gu, ''));

/**
 * The byte counts the delivery guide, the Next.js guide and the options page
 * quote. Each family is a phrase the docs use today; a family no page matches
 * any more is reported by the caller, so a reworded sentence cannot slip out of
 * the check unnoticed.
 */
export function deliveryFamilies(
  facts: DeliveryFacts,
): readonly (readonly [string, RegExp, number])[] {
  return [
    ['runtime artifact', /the current (\d[\d ]*\d)-byte runtime artifact/gu, facts.runtime],
    [
      'Astro inline row',
      /Astro static build, `mode: 'inline'`\s*\|[^|]*\|\s*(\d[\d ]*\d)\s*\|/gu,
      facts.runtime + facts.astroInline,
    ],
    [
      'authorized Next.js row',
      /`await LivePreviewScript\(…\)` for an authorized editor\s*\|[^|]*\|\s*(\d[\d ]*\d), twice/gu,
      facts.runtime + facts.nextAuthorized,
    ],
    [
      'authorized Next.js total',
      /against (\d[\d ]*\d) (?:bytes )?for authorized inline delivery/gu,
      facts.runtime + facts.nextAuthorized,
    ],
    // The bootstrap carries the options, so its size is the example's: the guide names that.
    [
      'Next.js bootstrap on the example',
      /(\d[\d ]*\d) bytes on the\s+example/gu,
      facts.nextBootstrap,
    ],
    [
      'Next.js bootstrap in the guide',
      /Next\.js fixture's delivery is a (\d[\d ]*\d)-byte/gu,
      facts.nextBootstrap,
    ],
    [
      'Next.js bootstrap in the options',
      /is (\d[\d ]*\d) bytes\s+in its direct script element/gu,
      facts.nextBootstrap,
    ],
    [
      'Next.js bootstrap row',
      /Next\.js, `delivery: 'asset'`\s*\|[^|]*\|\s*(\d[\d ]*\d), twice/gu,
      facts.nextBootstrap,
    ],
    [
      'Astro loader row',
      /Astro static build, `mode: 'loader'`\s*\|[^|]*\|\s*(\d+)\s*\|/gu,
      facts.astroLoader,
    ],
    ['Astro loader floor', /(\d+) bytes is the floor of this table/gu, facts.astroLoader],
  ];
}

export function deliveryClaims(text: string, facts: DeliveryFacts): DeliveryClaim[] {
  const claims: DeliveryClaim[] = [];
  for (const [family, pattern, expected] of deliveryFamilies(facts)) {
    for (const match of text.matchAll(pattern)) {
      const line = text.slice(0, match.index).split('\n').length;
      claims.push({ family, line, claimed: digits(match[1]), expected });
    }
  }
  return claims;
}

export function deliveryClaimViolations(claims: readonly DeliveryClaim[], file: string): string[] {
  return claims
    .filter((claim) => claim.claimed !== claim.expected)
    .map(
      (claim) =>
        `${file}:${String(claim.line)} says ${String(claim.claimed)} bytes for the ${claim.family}, the code says ${String(claim.expected)}`,
    );
}

/** `143 383`: the docs group a byte count by thousands with a space. */
const grouped = (value: number): string => String(value).replace(/\B(?=(\d{3})+$)/gu, ' ');

/**
 * `text` with every byte count that carries the runtime artifact set to what the code says. The artifact
 * carries the package version, so a version of another length moves these counts and no others: the step
 * that writes the version writes them too (`npm run version:release`), after the Version PR for
 * `3.0.0-rc.0` failed this check by five bytes in five places. A count the artifact is no part of is left
 * for a person to read.
 */
export function withRuntimeClaimsSet(text: string, facts: DeliveryFacts): string {
  const moved = deliveryFamilies({ ...facts, runtime: facts.runtime + 1 });
  let result = text;
  deliveryFamilies(facts).forEach(([, pattern, expected], index) => {
    if (moved[index]?.[2] === expected) return;
    const spans = [...result.matchAll(new RegExp(pattern.source, `${pattern.flags}d`))]
      .map((match) => match.indices?.[1])
      .filter((span) => span !== undefined);
    for (const [start, end] of spans.reverse()) {
      result = result.slice(0, start) + grouped(expected) + result.slice(end);
    }
  });
  return result;
}

/** `overheadBytes` of the row called `name` in the delivery budgets' source. */
export function deliveryOverhead(source: string, name: string): number {
  const at = source.indexOf(`name: '${name}'`);
  const found = at === -1 ? null : /overheadBytes: ([\d_]+)/u.exec(source.slice(at));
  if (found === null) throw new Error(`delivery-budgets.ts has no overheadBytes for "${name}"`);
  return Number(found[1]?.replaceAll('_', ''));
}

/** One ceiling of the tree-shaking gate, as a table row names it: the symbol, the entry where the row has one, the bytes. */
export interface ImportCeiling {
  readonly symbol: string;
  /** The specifier a row of the first table imports from; absent in the table of whole files. */
  readonly from?: string;
  readonly bytes: number;
}

const CEILING_ROW = /^\| `(\w+)`(?: from `([^`]+)`)?\s*\|\s*(\d[\d,]*) B\s*\|$/gmu;

/**
 * `docs/benchmarks.md` prints the ceilings of the tree-shaking gate as two
 * tables. They fell behind the budget files twice within a day (2026-11-27 and
 * the change after it), because nothing compared them. Every row must be a
 * ceiling of the gate with its number, and every ceiling must have its row.
 */
export function importCeilingViolations(
  text: string,
  file: string,
  ceilings: readonly ImportCeiling[],
): string[] {
  const violations: string[] = [];
  const key = (symbol: string, from: string | undefined): string =>
    from === undefined ? symbol : `${symbol} from ${from}`;
  const open = new Map(ceilings.map((ceiling) => [key(ceiling.symbol, ceiling.from), ceiling]));
  for (const row of text.matchAll(CEILING_ROW)) {
    const name = key(row[1] ?? '', row[2]);
    const line = text.slice(0, row.index).split('\n').length;
    const ceiling = open.get(name);
    if (ceiling === undefined) {
      violations.push(
        `${file}:${String(line)} has a row for ${name}, which the gate does not measure`,
      );
      continue;
    }
    open.delete(name);
    const claimed = digits((row[3] ?? '').replaceAll(',', ''));
    if (claimed !== ceiling.bytes) {
      violations.push(
        `${file}:${String(line)} says ${String(claimed)} B for ${name}, the budget is ${String(ceiling.bytes)}`,
      );
    }
  }
  for (const name of open.keys()) {
    violations.push(`${file} has no row for ${name}, which the tree-shaking gate measures`);
  }
  return violations;
}
