import { bench, describe } from 'vitest';
import { EventEmitter } from '@events/emitter';
import { LivePreviewRuntime } from '@core/session/lifecycle';
import type { FieldRenderer } from '@core/types';

/**
 * What one message costs from the post to `afterUpdate`, with one field
 * changed and the frame delivered at once: the runtime's own work per
 * keystroke, without the 16 ms a frame takes to arrive (the `skipUnchanged`
 * bench and the browser spec keep that wait).
 *
 * Two shapes, because the work differs. A flat document has one top-level
 * field per binding. A nested one is what a page of blocks looks like: a few
 * top-level fields and a `layout` whose blocks hold rows, bound by path, with
 * one field per row the page does not show, and in every block the
 * `blockName` an admin posts for a block without a name, a member that is
 * `undefined`. There the diff names `layout` for every edit inside it, and
 * the runtime has to look into the group. The large page is measured a second
 * time with the edit in a top-level field beside `layout`: a group too long
 * for an identity counts as changed on every message, so the runtime looks
 * into it then too.
 */

class IO implements IntersectionObserver {
  readonly root: Element | Document | null = null;
  readonly rootMargin = '';
  readonly thresholds: readonly number[] = [];
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}
globalThis.IntersectionObserver = IO;
// The scheduler takes the frame function when the runtime is built. A
// microtask is a frame that arrives at once, and it arrives under an
// instrumented run too, where jsdom's timer-driven frame never does.
globalThis.requestAnimationFrame = (callback) => {
  queueMicrotask(() => {
    callback(performance.now());
  });
  return 0;
};
globalThis.cancelAnimationFrame = () => {};

const TRUSTED = 'https://admin.example.com';
const TOP_LEVEL_FIELDS = 12;
const ROWS = 24;

const textRenderer: FieldRenderer = {
  name: 'text',
  render(target, value) {
    target.element.textContent = typeof value === 'string' ? value : JSON.stringify(value);
  },
};

interface Page {
  readonly markup: string;
  /** Two documents that differ in one bound field; posted in turn. */
  readonly first: Record<string, unknown>;
  readonly second: Record<string, unknown>;
}

function flatPage(fields: number): Page {
  const items: string[] = [];
  for (let index = 0; index < fields; index += 1) {
    items.push(`<li><div data-payload-field="f${String(index)}">f${String(index)}</div></li>`);
  }
  const document = (edit: string): Record<string, unknown> => {
    const data: Record<string, unknown> = {};
    for (let index = 0; index < fields; index += 1) data[`f${String(index)}`] = `v${String(index)}`;
    data['f0'] = edit;
    return data;
  };
  return {
    markup: `<ol data-payload-owner="global:bench">${items.join('')}</ol>`,
    first: document('first'),
    second: document('second'),
  };
}

/**
 * Per block a heading, a body and `ROWS` rows of a title and a text; a row's
 * `href` is unbound. The edit is the first block's heading, or the first
 * top-level field beside the blocks.
 */
function nestedPage(blocks: number, edited: 'heading' | 'beside' = 'heading'): Page {
  const parts: string[] = [];
  for (let index = 0; index < TOP_LEVEL_FIELDS; index += 1) {
    parts.push(`<p data-payload-field="meta${String(index)}">meta</p>`);
  }
  for (let block = 0; block < blocks; block += 1) {
    const base = `layout.${String(block)}`;
    parts.push(
      `<section><h2 data-payload-field="${base}.heading">h</h2><p data-payload-field="${base}.body">b</p><ul>`,
    );
    for (let row = 0; row < ROWS; row += 1) {
      const path = `${base}.rows.${String(row)}`;
      parts.push(
        `<li><b data-payload-field="${path}.title">t</b><i data-payload-field="${path}.text">x</i></li>`,
      );
    }
    parts.push('</ul></section>');
  }
  const document = (edit: string): Record<string, unknown> => {
    const data: Record<string, unknown> = { id: 1, updatedAt: '2026-12-05T00:00:00.000Z' };
    for (let index = 0; index < TOP_LEVEL_FIELDS; index += 1) {
      data[`meta${String(index)}`] =
        index === 0 && edited === 'beside' ? edit : `meta ${String(index)}`;
    }
    const layout: Record<string, unknown>[] = [];
    for (let block = 0; block < blocks; block += 1) {
      const rows: Record<string, unknown>[] = [];
      for (let row = 0; row < ROWS; row += 1) {
        rows.push({
          id: `row-${String(block)}-${String(row)}`,
          title: `Title ${String(row)}`,
          text: `The text of row ${String(row)} in block ${String(block)}`,
          href: `/block-${String(block)}/row-${String(row)}`,
        });
      }
      layout.push({
        id: `block-${String(block)}`,
        blockType: 'list',
        blockName: undefined,
        heading: block === 0 && edited === 'heading' ? edit : `Heading ${String(block)}`,
        body: `The body of block ${String(block)}`,
        rows,
      });
    }
    data['layout'] = layout;
    return data;
  };
  return {
    markup: `<main data-payload-owner="global:bench">${parts.join('')}</main>`,
    first: document('first'),
    second: document('second'),
  };
}

let emitter = new EventEmitter();

function createRuntime(): LivePreviewRuntime {
  emitter = new EventEmitter();
  return new LivePreviewRuntime({
    eventSourcePolicy: 'any',
    renderers: { text: textRenderer },
    originMatcher: (origin) => origin === TRUSTED,
    readyTargets: [TRUSTED],
    emitter,
    debounceMs: 0,
    heartbeatMs: 10 * 60_000,
    enableVisibilityGate: false,
    enableA11y: false,
    warn: () => {},
  });
}

function post(data: Record<string, unknown>): Promise<void> {
  const applied = new Promise<void>((resolve) => {
    emitter.once('afterUpdate', () => {
      resolve();
    });
  });
  window.dispatchEvent(
    new MessageEvent('message', { data: { type: 'payload-live-preview', data }, origin: TRUSTED }),
  );
  return applied;
}

// A static table, not a loop: the test policy forbids registering benches
// under a loop or a condition.
describe.each([
  { page: 'a flat document: 5,000 fields, each bound', build: () => flatPage(5_000) },
  { page: 'a nested document: 6 blocks, 312 bindings', build: () => nestedPage(6) },
  { page: 'a nested document: 100 blocks, 5,012 bindings', build: () => nestedPage(100) },
  {
    page: 'a nested document: 100 blocks, 5,012 bindings, the edit beside the blocks',
    build: () => nestedPage(100, 'beside'),
  },
] as const satisfies readonly { page: string; build: () => Page }[])('$page', ({ build }) => {
  let runtime: LivePreviewRuntime;
  let page: Page;
  let second = false;

  bench(
    'one message, one changed field',
    async () => {
      second = !second;
      await post(second ? page.second : page.first);
    },
    {
      setup: async () => {
        page = build();
        document.body.innerHTML = page.markup;
        runtime = createRuntime();
        runtime.start();
        second = false;
        // Prime: the first message applies everything and names what the page leaves out.
        await post(page.first);
      },
      teardown: () => {
        runtime.destroy();
      },
      iterations: 200,
      warmupIterations: 20,
    },
  );
});
