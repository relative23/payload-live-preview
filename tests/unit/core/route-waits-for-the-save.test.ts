/**
 * `routeStrategy: 'after-save'`: the route answers for what is saved, so a GET
 * before the save shows nothing the editor typed and only costs a server render.
 * With this setting the runtime asks once Payload reports the save.
 */

import { describe, expect, it, vi } from 'vitest';
import { buildBuiltinRenderers } from '@field-types/index';
import type { RouteStrategy } from '@core/strategies/strategies';
import type { LivePreviewRuntime } from '@core/session/lifecycle';
import { flushMicrotasks } from './lifecycle-harness';
import { fireMessage, makeRuntime } from './lifecycle-startup-harness';

function fakeRoute(
  answer: Promise<'partial'> = Promise.resolve('partial'),
): RouteStrategy & { refreshes: number } {
  const strategy = {
    refreshes: 0,
    plan: (): boolean => false,
    refresh: (): Promise<'partial'> => {
      strategy.refreshes += 1;
      return answer;
    },
  };
  return strategy;
}

function start(route: RouteStrategy, routeAfterSave: boolean): LivePreviewRuntime {
  document.body.innerHTML = '<h1 data-payload-field="title">Title</h1>';
  const runtime = makeRuntime({
    renderers: buildBuiltinRenderers(),
    strategies: { route },
    warn: () => {},
    ...(routeAfterSave ? { routeAfterSave } : {}),
  });
  runtime.start();
  return runtime;
}

async function type(...subtitles: string[]): Promise<void> {
  for (const subtitle of subtitles) {
    fireMessage({ type: 'payload-live-preview', data: { title: 'Title', subtitle } });
    await vi.advanceTimersByTimeAsync(1_200);
  }
}

/** After a navigation, an element bound to the route and a plain one stream in. */
async function streamIn(runtime: LivePreviewRuntime): Promise<void> {
  fireMessage({
    type: 'payload-live-preview',
    data: { title: 'Typed title', lead: 'Typed lead' },
  });
  await vi.advanceTimersByTimeAsync(1_200);
  runtime.navigationCommit();
  await vi.advanceTimersByTimeAsync(50);
  document.body.innerHTML =
    '<h1 data-payload-field="title" data-payload-strategy="route">Saved title</h1>' +
    '<p data-payload-field="lead">Saved lead</p>';
  await flushMicrotasks();
  await vi.advanceTimersByTimeAsync(150);
}

async function save(): Promise<void> {
  fireMessage({ type: 'payload-document-event', action: 'updated' });
  await vi.advanceTimersByTimeAsync(100);
}

describe("routeStrategy: 'after-save'", () => {
  it('renders the route once after the save, and not for each edit before it', async () => {
    const route = fakeRoute();
    const runtime = start(route, true);
    await type('a', 'b', 'c');
    expect(route.refreshes).toBe(0);
    await save();
    expect(route.refreshes).toBe(1);
    runtime.destroy();
  });

  it('renders nothing for a save with no such edit before it', async () => {
    const route = fakeRoute();
    const runtime = start(route, true);
    await type('a');
    // The loaded page's one render: its first message is no edit, and it was rendered before this save.
    await save();
    expect(route.refreshes).toBe(1);
    await save();
    expect(route.refreshes).toBe(1);
    await type('b');
    await save();
    await save();
    expect(route.refreshes).toBe(2);
    runtime.destroy();
  });

  it('asks again for the edits after that save', async () => {
    const route = fakeRoute();
    const runtime = start(route, true);
    await type('a', 'b');
    await save();
    await type('c');
    expect(route.refreshes).toBe(1);
    await save();
    expect(route.refreshes).toBe(2);
    runtime.destroy();
  });

  it('says the revision waits for the save', async () => {
    const route = fakeRoute();
    const runtime = start(route, true);
    await type('a', 'b');
    expect(runtime.inspect().route.refreshes).toBe(0);
    expect(runtime.inspect().revisions.display?.shortfalls).toEqual([{ kind: 'route-saved' }]);
    runtime.destroy();
  });

  it('patches a bound field at once when the same edit changes a field no element shows', async () => {
    const route = fakeRoute();
    const runtime = start(route, true);
    await type('a');
    fireMessage({ type: 'payload-live-preview', data: { title: 'Typed title', subtitle: 'b' } });
    await vi.advanceTimersByTimeAsync(1_200);
    expect(route.refreshes).toBe(0);
    expect(document.querySelector('h1')?.textContent).toBe('Typed title');
    runtime.destroy();
  });

  it('patches what streams in after a navigation at once, an element bound to the route too', async () => {
    const route = fakeRoute();
    const runtime = start(route, true);
    await streamIn(runtime);
    expect(route.refreshes).toBe(0);
    expect(document.querySelector('h1')?.textContent).toBe('Typed title');
    expect(document.querySelector('p')?.textContent).toBe('Typed lead');
    await save();
    expect(route.refreshes).toBe(1);
    runtime.destroy();
  });

  it('without it, what streams in waits for the route it asked for', async () => {
    const route = fakeRoute(new Promise<'partial'>(() => {}));
    const runtime = start(route, false);
    await streamIn(runtime);
    expect(route.refreshes).toBe(1);
    expect(document.querySelector('h1')?.textContent).toBe('Saved title');
    expect(document.querySelector('p')?.textContent).toBe('Saved lead');
    runtime.destroy();
  });

  it('without it, an edit still renders the route at once', async () => {
    const route = fakeRoute();
    const runtime = start(route, false);
    await type('a', 'b');
    expect(route.refreshes).toBe(1);
    runtime.destroy();
  });
});
