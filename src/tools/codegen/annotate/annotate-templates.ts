/**
 * `pll-codegen annotate`: put `data-payload-field` where a template already
 * prints a field, and report every place it would have had to guess.
 *
 * The schema decides what exists — the same inventory `--inventory` writes, so
 * an annotation and a runtime binding spell a path the same way. What the tool
 * cannot attribute is listed, never invented: an unbound field costs an editor
 * one invisible edit, a wrongly bound one writes a value into the wrong element
 * on every keystroke.
 */

import { readFile, writeFile } from 'node:fs/promises';
import { extname, relative } from 'node:path';
import type { PreviewInventory } from '../inventory';
import {
  applyAnnotations,
  scanTemplate,
  type AnnotationCandidate,
  type AnnotationRefusal,
} from './scan';

/** Templates this scanner understands: Astro, JSX/TSX, Svelte and Vue SFCs. @internal */
export const ANNOTATABLE_EXTENSIONS: readonly string[] = [
  '.astro',
  '.jsx',
  '.tsx',
  '.svelte',
  '.vue',
];

/** @internal */
export interface AnnotateFileResult {
  readonly file: string;
  /** The annotated source; identical to the input when nothing was added. */
  readonly code: string;
  readonly annotations: readonly AnnotationCandidate[];
  readonly refusals: readonly AnnotationRefusal[];
  readonly changed: boolean;
}

/** @internal */
export interface AnnotateResult {
  readonly files: readonly AnnotateFileResult[];
  readonly annotationCount: number;
  readonly refusalCount: number;
  /** Whether the files were written; `false` is a dry run. */
  readonly written: boolean;
}

/** @internal */
export interface AnnotateOptions {
  /** Template files to read. */
  readonly files: readonly string[];
  /** The schema's addressable paths, from `generateTypes().inventory`. */
  readonly inventory: PreviewInventory;
  /** Write the annotated sources back. Without it nothing is touched. */
  readonly write?: boolean;
  /** Resolves the paths in the report. Defaults to `process.cwd()`. */
  readonly cwd?: string;
  /** Reader/writer injection for tests. */
  readonly io?: {
    readonly read: (path: string) => Promise<string>;
    readonly write: (path: string, content: string) => Promise<void>;
  };
}

/**
 * The part of an inventory the annotator reads: the paths, and nothing else.
 *
 * `PreviewInventory` from `generateTypes()` satisfies it, and so does an object
 * a project writes by hand. Naming the minimum keeps the build plugin's public
 * surface free of the extracted-field union behind the full inventory — a dozen
 * types a consumer of a Vite plugin has no reason to meet.
 *
 * @beta
 */
export interface AnnotatableSchema {
  readonly globals: readonly { readonly fields: readonly { readonly path: string }[] }[];
  readonly collections: readonly { readonly fields: readonly { readonly path: string }[] }[];
}

/**
 * The paths each collection and global can address, one set per entity.
 *
 * An array's items are spelled `slides.*.caption` in the inventory because that
 * is how the runtime resolves them; a template writes `slide.caption` inside a
 * loop, where nothing connects `slide` to `slides`. Those paths are therefore
 * kept out: the scanner would otherwise match a name that only looks right.
 * The sets stay apart because one template variable holds one document, so a
 * path is only bindable together with the fields bound by hand on the same
 * variable.
 * @internal
 */
export function annotatableEntities(inventory: AnnotatableSchema): readonly ReadonlySet<string>[] {
  return [...inventory.globals, ...inventory.collections].map(
    (entry) =>
      new Set(entry.fields.map((field) => field.path).filter((path) => !path.includes('*'))),
  );
}

/** Every path of every collection and global, in one set: the same paths, not kept apart. @internal */
export function annotatablePaths(inventory: AnnotatableSchema): ReadonlySet<string> {
  return new Set(annotatableEntities(inventory).flatMap((paths) => [...paths]));
}

/** @internal */
export async function annotateTemplates(options: AnnotateOptions): Promise<AnnotateResult> {
  const read = options.io?.read ?? ((path: string) => readFile(path, 'utf8'));
  const write =
    options.io?.write ?? ((path: string, content: string) => writeFile(path, content, 'utf8'));
  const root = options.cwd ?? process.cwd();
  const entities = annotatableEntities(options.inventory);
  const files: AnnotateFileResult[] = [];

  for (const file of options.files) {
    const source = await read(file);
    const { candidates, refusals } = scanTemplate(source, {
      entities,
      syntax: extname(file) === '.vue' ? 'vue' : 'default',
    });
    const code = candidates.length === 0 ? source : applyAnnotations(source, candidates);
    const changed = code !== source;
    if (changed && options.write === true) await write(file, code);
    files.push({
      file: relative(root, file) || file,
      code,
      annotations: candidates,
      refusals,
      changed,
    });
  }

  return {
    files,
    annotationCount: files.reduce((total, file) => total + file.annotations.length, 0),
    refusalCount: files.reduce((total, file) => total + file.refusals.length, 0),
    written: options.write === true,
  };
}

/** The report, one line per annotation and per refusal, in file order. @internal */
export function formatAnnotateReport(result: AnnotateResult): string {
  const lines: string[] = [];
  for (const file of result.files) {
    if (file.annotations.length === 0 && file.refusals.length === 0) continue;
    lines.push(file.file);
    for (const annotation of file.annotations) {
      lines.push(`  ${String(annotation.line)}: <${annotation.tag}> → ${annotation.path}`);
    }
    for (const refusal of file.refusals) {
      lines.push(
        `  ${String(refusal.line)}: left alone — ${refusal.reason} (${refusal.expression})`,
      );
    }
  }
  const verb = result.written ? 'annotated' : 'would annotate';
  lines.push(
    `${verb} ${String(result.annotationCount)} element(s); ` +
      `${String(result.refusalCount)} left for a human`,
  );
  return `${lines.join('\n')}\n`;
}
