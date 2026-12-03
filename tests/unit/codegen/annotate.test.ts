import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  annotatableEntities,
  annotatablePaths,
  annotateTemplates,
  formatAnnotateReport,
} from '../../../src/tools/codegen/annotate/index';
import { scanTemplate } from '../../../src/tools/codegen/annotate/scan';
import type { PreviewInventory } from '../../../src/tools/codegen/inventory';

/**
 * The annotator's contract is what it *refuses*. Adding `data-payload-field`
 * where a template prints a field saves an afternoon; adding one where the tool
 * only guessed writes a value into the wrong element on every keystroke, and
 * nobody looks for that in a diff they asked a codemod to produce.
 *
 * The fixture is therefore read twice: once for what it annotates, once for the
 * list of places it deliberately leaves to a human.
 */

const FIXTURE = resolve('tests/fixtures/annotate/page.astro');

const INVENTORY: PreviewInventory = {
  globals: [],
  collections: [
    {
      slug: 'pages',
      typeName: 'Page',
      fields: [
        { path: 'title', kind: 'scalar', localized: false, required: true },
        { path: 'subtitle', kind: 'scalar', localized: false, required: false },
        { path: 'body', kind: 'scalar', localized: false, required: false },
        { path: 'publishedAt', kind: 'scalar', localized: false, required: false },
        { path: 'hero', kind: 'group', localized: false, required: false },
        { path: 'hero.eyebrow', kind: 'scalar', localized: false, required: false },
        { path: 'slides', kind: 'array', localized: false, required: false },
        { path: 'slides.*.caption', kind: 'scalar', localized: false, required: false },
      ],
    },
  ],
};

async function run(write = false): Promise<{
  code: string;
  annotated: readonly string[];
  refusals: readonly string[];
  report: string;
}> {
  const written: Record<string, string> = {};
  const result = await annotateTemplates({
    files: [FIXTURE],
    inventory: INVENTORY,
    write,
    io: {
      read: (path) => readFile(path, 'utf8'),
      write: (path, content) => {
        written[path] = content;
        return Promise.resolve();
      },
    },
  });
  const file = result.files[0];
  expect(file).toBeDefined();
  if (write) expect(Object.keys(written)).toEqual([FIXTURE]);
  else expect(written).toEqual({});
  return {
    code: file?.code ?? '',
    annotated: file?.annotations.map((entry) => entry.path) ?? [],
    refusals: file?.refusals.map((entry) => entry.reason) ?? [],
    report: formatAnnotateReport(result),
  };
}

describe('annotating a template', () => {
  it('binds every element whose whole content is one known field', async () => {
    const { code, annotated } = await run();

    expect(annotated).toEqual(['title', 'subtitle', 'hero.eyebrow']);
    expect(code).toContain('<h1 data-payload-field="title">{page.title}</h1>');
    expect(code).toContain('<p data-payload-field="subtitle" class="lede">{page.subtitle}</p>');
    expect(code).toContain('<p data-payload-field="hero.eyebrow">{page.hero.eyebrow}</p>');
  });

  it('leaves everything it would have to guess, and says why', async () => {
    const { refusals, code } = await run();

    expect(refusals).toEqual([
      // `Published {page.publishedAt}` — a binding would replace the label too.
      'the value is printed beside other content — a binding replaces the whole text, so the markup has to be split first',
      // `{formatDate(page.publishedAt)}` — derived, no single field to name.
      'not a plain field access — a call, an operator or an index cannot be traced to one field',
      // `{page.internalNote}` — the schema has no such field.
      'the schema has no field `internalNote`; the binding would name something that never arrives',
      // `{slide.caption}` in a loop — an item, not a document field.
      '`slide` is a loop item — a binding names a field of the document, and `caption` there is a different value, or none',
    ]);
    // The component keeps its props, and the hand-written binding is untouched.
    expect(code).toContain('<Hero title={page.title} />');
    expect(code).toContain('<p data-payload-field="body">{page.body}</p>');
    expect(code).not.toContain('data-payload-field="publishedAt"');
  });

  it('writes nothing without `write`, and exactly the annotated source with it', async () => {
    const dry = await run(false);
    const wet = await run(true);

    expect(wet.code).toBe(dry.code);
    expect(dry.report).toContain('would annotate 3 element(s); 4 left for a human');
    expect(wet.report).toContain('annotated 3 element(s); 4 left for a human');
  });

  it('is idempotent: the annotated file has nothing left to add', async () => {
    const { code } = await run();

    const second = scanTemplate(code, { entities: annotatableEntities(INVENTORY) });

    expect(second.candidates).toEqual([]);
  });
});

describe('the paths it will bind', () => {
  it('excludes array item paths, which no template can name', () => {
    // `slides.*.caption` is how the runtime resolves an item; a template says
    // `slide.caption` inside a loop, and the two only look alike.
    expect(annotatablePaths(INVENTORY).has('slides.*.caption')).toBe(false);
    expect(annotatablePaths(INVENTORY).has('hero.eyebrow')).toBe(true);
  });

  it('keeps each collection and global apart, and the union is the same paths', () => {
    const entities = annotatableEntities({
      globals: [{ fields: [{ path: 'tagline' }] }],
      collections: [{ fields: [{ path: 'title' }, { path: 'slides.*.caption' }] }],
    });

    expect(entities.map((paths) => [...paths])).toEqual([['tagline'], ['title']]);
  });
});

describe('a loop item whose field shares a name with a document field', () => {
  // Measured on 2.0.1: `{slide.title}` inside `page.slides.map(...)` became
  // `bind('title')`, silently, because the scanner dropped the root variable
  // and `title` is a top-level field. Typing into the page title would then
  // overwrite every slide heading in the preview.
  const entities = [new Set(['title', 'subtitle', 'slides'])];
  /** Bound by hand, so `page` is the document and only the loop item is refused. */
  const anchor = '<p data-payload-field="subtitle">{page.subtitle}</p>';

  it.each([
    ['a .map callback', '{page.slides.map((slide) => <li><h2>{slide.title}</h2></li>)}'],
    ['a .map callback without parentheses', '{page.slides.map(slide => <h2>{slide.title}</h2>)}'],
    ['a callback with an index', '{page.slides.map((slide, index) => <h2>{slide.title}</h2>)}'],
    ['a flatMap callback', '{page.slides.flatMap((slide) => [<h2>{slide.title}</h2>])}'],
    ['a Svelte each block', '{#each data.slides as slide}<h2>{slide.title}</h2>{/each}'],
    ['a for…of loop', '{(() => { for (const slide of page.slides) {} })()}<h2>{slide.title}</h2>'],
  ])('is refused in %s, not bound to the document field', (_label, loop) => {
    const { candidates, refusals } = scanTemplate(`${anchor}<h1>{page.title}</h1>${loop}`, {
      entities,
    });

    expect(candidates.map((candidate) => candidate.path)).toEqual(['title']);
    expect(refusals).toEqual([
      expect.objectContaining({
        expression: 'slide.title',
        reason: expect.stringContaining('`slide` is a loop item') as unknown as string,
      }),
    ]);
  });
});

describe('the shapes the scanner accepts', () => {
  const entities = [new Set(['title', 'subtitle'])];

  it('takes the same shape in JSX and Svelte as in Astro', () => {
    for (const source of [
      '<p data-payload-field="subtitle">{page.subtitle}</p><h1>{page.title}</h1>',
      '<p data-payload-field="subtitle">{ data.subtitle }</p><h1>{ data.title }</h1>',
    ]) {
      expect(scanTemplate(source, { entities }).candidates).toHaveLength(1);
    }
  });

  it('refuses an uppercase tag, whose children belong to the component', () => {
    expect(scanTemplate('<Title>{page.title}</Title>', { entities }).candidates).toEqual([]);
  });

  it('refuses a bare identifier, which names no document', () => {
    const result = scanTemplate('<h1>{title}</h1>', { entities });

    expect(result.candidates).toEqual([]);
    expect(result.refusals[0]?.reason).toContain('not a plain field access');
  });

  it('refuses a <template> wrapper, which renders no DOM element', () => {
    const result = scanTemplate(
      '<h1 data-payload-field="title">{page.title}</h1><template>{page.subtitle}</template>',
      { entities },
    );

    expect(result.candidates).toEqual([]);
    expect(result.refusals[0]?.reason).toContain('`<template>`');
  });
});

describe('Vue SFC templates (.vue)', () => {
  const entities = [new Set(['title', 'subtitle', 'hero.eyebrow', 'publishedAt'])];

  it('annotates mustache fields in a .vue SFC and ignores script, style, comments and single braces', async () => {
    const sfc = `<script setup lang="ts">
const sample = '<p>{{ page.subtitle }}</p>';
</script>

<template>
  <!-- <p>{{ page.subtitle }}</p> -->
  <article>
    <h1 data-payload-field="title">{{ page.title }}</h1>
    <p v-bind:class="lede">{{ page.subtitle }}</p>
    <p>{{ page.hero.eyebrow }}</p>
    <p>Literal {page.subtitle} stays plain text</p>
    <p>Published {{ page.publishedAt }}</p>
    <p v-bind="bindings.subtitle">{{ page.subtitle }}</p>
    <template v-if="show">{{ page.subtitle }}</template>
    <ul>
      <li v-for="(slide, index) in page.slides" :key="index">
        <h2>{{ slide.title }}</h2>
      </li>
    </ul>
  </article>
</template>

<style scoped>
h1 { color: red; }
</style>
`;

    const result = await annotateTemplates({
      files: ['/site/src/pages/Home.vue'],
      inventory: INVENTORY,
      cwd: '/site',
      io: {
        read: () => Promise.resolve(sfc),
        write: () => Promise.reject(new Error('dry run')),
      },
    });
    const [file] = result.files;
    expect(file?.annotations.map((entry) => entry.path)).toEqual(['subtitle', 'hero.eyebrow']);
    expect(file?.code).toContain(
      '<p data-payload-field="subtitle" v-bind:class="lede">{{ page.subtitle }}</p>',
    );
    expect(file?.code).toContain(
      '<p data-payload-field="hero.eyebrow">{{ page.hero.eyebrow }}</p>',
    );
    expect(file?.refusals.map((entry) => entry.reason)).toEqual([
      expect.stringContaining('beside other content'),
      expect.stringContaining('spreads attributes'),
      expect.stringContaining('`<template>`'),
      expect.stringContaining('`slide` is a loop item'),
    ]);

    const second = scanTemplate(file?.code ?? '', {
      entities: annotatableEntities(INVENTORY),
      syntax: 'vue',
    });
    expect(second.candidates).toEqual([]);
  });

  it.each([
    [
      ':data-payload-field with single quotes',
      `<h1 :data-payload-field="'title'">{{ page.title }}</h1>`,
    ],
    [
      'v-bind:data-payload-field with double quotes',
      `<h1 v-bind:data-payload-field='"title"'>{{ page.title }}</h1>`,
    ],
    [
      'v-bind helper spread (double quotes)',
      `<h1 v-bind="preview.bind('title')">{{ page.title }}</h1>`,
    ],
    ['v-bind helper spread (single quotes)', `<h1 v-bind='bind("title")'>{{ page.title }}</h1>`],
  ])('recognises %s as a hand-bound anchor', (_label, anchor) => {
    const result = scanTemplate(`${anchor}\n<p>{{ page.subtitle }}</p>`, {
      entities,
      syntax: 'vue',
    });

    expect(result.candidates.map((candidate) => candidate.path)).toEqual(['subtitle']);
    expect(result.refusals).toEqual([]);
  });

  it('skips dynamic :data-payload-field and v-bind="bindByPath(...)" without treating expressions as literals', () => {
    const result = scanTemplate(
      `<h1 :data-payload-field="dynamicField">{{ page.title }}</h1>
       <h2 v-bind="bindByPath((d) => d.title)">{{ page.title }}</h2>
       <p>{{ page.subtitle }}</p>`,
      { entities, syntax: 'vue' },
    );

    expect(result.candidates).toEqual([]);
    expect(result.refusals).toEqual([
      expect.objectContaining({
        expression: 'page.subtitle',
        reason: expect.stringContaining('binds no field of `page`') as unknown as string,
      }),
    ]);
  });

  it.each([
    [
      'v-for="slide in page.slides"',
      '<li v-for="slide in page.slides"><h2>{{ slide.title }}</h2></li>',
    ],
    [
      'v-for="slide of page.slides"',
      "<li v-for='slide of page.slides'><h2>{{ slide.title }}</h2></li>",
    ],
  ])('refuses loop items declared with %s', (_label, loop) => {
    const result = scanTemplate(`<h1 data-payload-field="title">{{ page.title }}</h1>${loop}`, {
      entities,
      syntax: 'vue',
    });

    expect(result.candidates).toEqual([]);
    expect(result.refusals).toEqual([
      expect.objectContaining({
        expression: 'slide.title',
        reason: expect.stringContaining('`slide` is a loop item') as unknown as string,
      }),
    ]);
  });
});
