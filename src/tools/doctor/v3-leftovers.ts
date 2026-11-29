/**
 * What `pll doctor --v3` reads beside the calls: the files `pll migrate` rewrites, and the option
 * names 3.0 refuses at startup that are still written once the codemods have run. A project
 * that builds its options in an object of its own (a type, a JSON document, a function) hands
 * them to the package where no rule and no codemod can follow, and its type check passes, since
 * a spread carries a name the package's type no longer has. The first sign was the preview that
 * did not start. The name itself is in the source, so the source is searched for it.
 */
import type { SourceFile } from 'ts-morph';
import { loadTsMorph, parseScript } from '../migrate/ast';
import { TURNED_SWITCHES } from '../migrate/codemods/rename-disable-switches';
import { lineNumberAt, migrateSource } from '../migrate/migrate-source';
import { scriptBlocks } from '../migrate/script-blocks';

/** A file `pll migrate` rewrites, with the codemods that have work in it. */
export interface V3Rewrite {
  /** Relative to the path that was read. */
  readonly file: string;
  readonly codemods: readonly string[];
  /** Places in it a codemod names and leaves to a person. */
  readonly byHand: number;
}

/** A name 3.0 refuses at startup, written where no codemod reaches it. */
export interface V3Leftover {
  readonly file: string;
  /** The line once `pll migrate` has run; the same line before it unless a codemod adds one above. */
  readonly line: number;
  readonly name: string;
}

/** The names the adapters, the generator and the client refuse (ADR 0007, rows 19 and 38), and what to write. */
export const REFUSED_NAMES: Readonly<Record<string, string>> = {
  ...Object.fromEntries(
    Object.entries(TURNED_SWITCHES).map(([before, now]) => [
      before,
      `\`${now}\`, with the value turned round`,
    ]),
  ),
  onUnboundChange: "`onUnfaithfulPatch`, where 'route' is 'escalate'",
};

const REFUSED = Object.keys(REFUSED_NAMES);

/**
 * Build output the file walker does not know: a folder whose name starts with a dot, `build` and
 * `out`. A bundle there carries the package's own code, which reads these names on every line
 * that handles them. Measured on a project that kept a built site under `tests/out/build`.
 */
const GENERATED = /(?:^|\/)(?:\.[^/]+|build|out)\//u;

/** Every place a script writes one of the names: a key, a member, a string that names it. */
function refusedNamesIn(script: SourceFile): { readonly name: string; readonly line: number }[] {
  const { Node } = loadTsMorph();
  const found: { name: string; line: number }[] = [];
  for (const node of script.getDescendants()) {
    const name =
      Node.isStringLiteral(node) || Node.isNoSubstitutionTemplateLiteral(node)
        ? node.getLiteralText()
        : Node.isIdentifier(node)
          ? node.getText()
          : undefined;
    if (name !== undefined && Object.hasOwn(REFUSED_NAMES, name)) {
      found.push({ name, line: node.getStartLineNumber() });
    }
  }
  return found;
}

/** One file against the codemods and the refused names; `name` is how the report calls it. */
export function readLeftovers(
  source: string,
  file: string,
  name: string,
): { readonly rewrite: V3Rewrite | undefined; readonly leftovers: readonly V3Leftover[] } {
  const migrated = migrateSource(source, { fileName: file });
  const rewrite =
    migrated.output === source && migrated.conflicts.length === 0
      ? undefined
      : {
          file: name,
          codemods: migrated.edits.map((edit) => edit.codemod),
          byHand: migrated.conflicts.length,
        };
  // Parsing every file of a project for four names would cost what the whole check costs.
  if (GENERATED.test(name) || !REFUSED.some((refused) => migrated.output.includes(refused))) {
    return { rewrite, leftovers: [] };
  }
  const leftovers = new Map<string, V3Leftover>();
  for (const block of scriptBlocks(migrated.output, file)) {
    const script = parseScript(migrated.output.slice(block.start, block.end), block.kind);
    const firstLine = lineNumberAt(migrated.output, block.start);
    for (const place of refusedNamesIn(script)) {
      const line = place.line + firstLine - 1;
      leftovers.set(`${String(line)} ${place.name}`, { file: name, line, name: place.name });
    }
  }
  return { rewrite, leftovers: [...leftovers.values()] };
}

/** The two sections as lines of the text report; none for a project that has neither. */
export function formatLeftovers(
  root: string,
  rewrites: readonly V3Rewrite[],
  leftovers: readonly V3Leftover[],
): string[] {
  const lines: string[] = [];
  if (rewrites.length > 0) {
    lines.push(`\`pll migrate\` has work in ${String(rewrites.length)} file(s):`);
    for (const rewrite of rewrites) {
      const byHand = rewrite.byHand === 0 ? [] : [`${String(rewrite.byHand)} place(s) left to you`];
      lines.push(`  ${rewrite.file}  ${[...rewrite.codemods, ...byHand].join(', ')}`);
    }
    lines.push(
      `  Run \`npx pll migrate ${root} --write\` with payload-live-preview 3 installed: ` +
        'the entry moves and the switch rename are codemods of 3.0.',
      '',
    );
  }
  if (leftovers.length > 0) {
    lines.push(
      'Refused at startup, and written where no codemod reaches (ADR 0007, rows 19 and 38):',
    );
    for (const refused of REFUSED) {
      const places = leftovers.filter((leftover) => leftover.name === refused);
      if (places.length === 0) continue;
      lines.push(`  \`${refused}\`: write ${REFUSED_NAMES[refused] ?? ''}`);
      for (const place of places) lines.push(`    ${place.file}:${String(place.line)}`);
    }
    lines.push(
      '  These reach the package through an object of the project (a type of its own, JSON, a ' +
        'function), which the type check lets pass. Rename each by hand.',
      '',
    );
  }
  return lines;
}
