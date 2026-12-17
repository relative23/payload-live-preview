/**
 * `routeStrategy: 'after-save'`: the route answers for what is saved, so a GET
 * before the save shows nothing the editor typed and only costs a server render.
 * With this setting the runtime asks once Payload reports the save.
 */

import { describe, expect, it, vi } from 'vitest';
import { buildBuiltinRenderers } from '@field-types/index';
import type { RouteContext, RouteStrategy } from '@core/strategies';
import type { LivePreviewRuntime } from '@core/lifecycle';
import { flushMicrotasks } from './lifecycle-harness';
import { deferred, jsonResponse } from './data-merger-harness';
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

/** Holds back a refresh inside `minIntervalMs` of the last one and hands it back, as the built-in strategy does. */
function pacedRoute(minIntervalMs: number): RouteStrategy & { refreshes: number; refused: number } {
  let last = -Infinity;
  const strategy = {
    refreshes: 0,
    refused: 0,
    plan: (): boolean => false,
    refresh: (context: RouteContext): Promise<'partial' | 'refused'> => {
      const waitMs = minIntervalMs - (Date.now() - last);
      if (waitMs > 0) {
        strategy.refused += 1;
        context.retryAfter?.(waitMs);
        return Promise.resolve('refused');
      }
      last = Date.now();
      strategy.refreshes += 1;
      return Promise.resolve('partial');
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
    await save();
    expect(route.refreshes).toBe(0);
    await type('b');
    await save();
    // The edit may have come while Payload saved: its next save holds it.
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

  it('renders the route at the save after that as well, for an edit that came while Payload saved', async () => {
    const route = fakeRoute();
    const runtime = start(route, true);
    // An edit and its save's render: a 2.x page renders nothing for the first save without one.
    await type('a', 'z');
    await save();
    // Payload saves 'b' while 'c' comes in; its event names no revision, and its next save holds 'c'.
    await type('b', 'c');
    await save();
    expect(route.refreshes).toBe(2);
    await save();
    expect(route.refreshes).toBe(3);
    await save();
    expect(route.refreshes).toBe(3);
    runtime.destroy();
  });

  it('keeps waiting for the save of an edit that came while the route rendered for a save', async () => {
    let release: (outcome: 'partial') => void = () => {};
    const held = new Promise<'partial'>((resolve) => {
      release = resolve;
    });
    const route = fakeRoute(held);
    const runtime = start(route, true);
    // An edit and its save's render, held until the edit below has come in.
    await type('a', 'z');
    await save();
    await type('b');
    release('partial');
    await vi.advanceTimersByTimeAsync(100);
    expect(route.refreshes).toBe(1);
    await save();
    expect(route.refreshes).toBe(2);
    runtime.destroy();
  });

  it('renders for a save its window held back, though a newer revision came before the window closed', async () => {
    const route = pacedRoute(1_000);
    const runtime = start(route, true);
    // An edit and its save's render, which opens the window.
    await type('a', 'z');
    await save();
    fireMessage({ type: 'payload-live-preview', data: { title: 'Title', subtitle: 'b' } });
    await vi.advanceTimersByTimeAsync(50);
    await save();
    expect(route.refused).toBe(1);
    // Payload posts the form again once the save landed; the page patches the title.
    fireMessage({ type: 'payload-live-preview', data: { title: 'Saved title', subtitle: 'b' } });
    await vi.advanceTimersByTimeAsync(50);
    expect(route.refreshes).toBe(1);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(route.refreshes).toBe(2);
    expect(document.querySelector('h1')?.textContent).toBe('Saved title');
    runtime.destroy();
  });

  it('runs a save’s render its window held back for the revision current when the window closes', async () => {
    const asked: number[] = [];
    const paced = pacedRoute(1_000);
    const route: RouteStrategy = {
      plan: paced.plan,
      refresh: (context) => {
        asked.push(context.revision);
        return paced.refresh(context);
      },
    };
    const runtime = start(route, true);
    await type('a', 'z');
    await save();
    fireMessage({ type: 'payload-live-preview', data: { title: 'Title', subtitle: 'b' } });
    await vi.advanceTimersByTimeAsync(50);
    await save();
    expect(paced.refused).toBe(1);
    const heldBack = asked[asked.length - 1];
    fireMessage({ type: 'payload-live-preview', data: { title: 'Saved title', subtitle: 'b' } });
    await vi.advanceTimersByTimeAsync(1_050);
    expect(paced.refreshes).toBe(2);
    // The revision the window held back is no longer current: the render runs for the one that is.
    expect(asked[asked.length - 1]).toBe(heldBack! + 1);
    runtime.destroy();
  });

  it('lets the render of a later save replace a save’s render its window still holds back', async () => {
    const asked: number[] = [];
    const route: RouteStrategy = {
      plan: () => false,
      refresh: (context) => {
        asked.push(context.revision);
        if (asked.length > 1) return new Promise<'partial'>(() => {});
        context.retryAfter?.(1_000);
        return Promise.resolve('refused');
      },
    };
    const runtime = start(route, true);
    await type('a', 'z');
    await save();
    fireMessage({ type: 'payload-live-preview', data: { title: 'Title', subtitle: 'b' } });
    await vi.advanceTimersByTimeAsync(50);
    // The later save's render is still running when the earlier one's window closes.
    await save();
    expect(asked).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(asked).toHaveLength(2);
    runtime.destroy();
  });

  it('ignores a retry a strategy asks for after the page navigated away from its render', async () => {
    let decide = (): void => {};
    const asked: number[] = [];
    const route: RouteStrategy = {
      plan: () => false,
      refresh: (context) => {
        asked.push(context.revision);
        if (asked.length > 1) return Promise.resolve('partial');
        return new Promise<'refused'>((resolve) => {
          decide = () => {
            context.retryAfter?.(1_000);
            resolve('refused');
          };
        });
      },
    };
    const runtime = start(route, true);
    await type('a', 'z');
    await save();
    expect(asked).toHaveLength(1);
    runtime.navigationCommit();
    await vi.advanceTimersByTimeAsync(50);
    fireMessage({ type: 'payload-live-preview', data: { title: 'Title', subtitle: 'b' } });
    await vi.advanceTimersByTimeAsync(50);
    // The strategy decides only now, on the next page, and asks to be run again.
    decide();
    await vi.advanceTimersByTimeAsync(1_200);
    expect(asked).toHaveLength(1);
    runtime.destroy();
  });

  it('ignores a retry a strategy asks for after its refresh settled', async () => {
    const asked: number[] = [];
    const route: RouteStrategy = {
      plan: () => false,
      refresh: (context) => {
        asked.push(context.revision);
        if (asked.length > 1) return Promise.resolve('partial');
        // It refuses at once and asks for its trailing run only later.
        setTimeout(() => context.retryAfter?.(1_000), 500);
        return Promise.resolve('refused');
      },
    };
    const runtime = start(route, true);
    await type('a', 'z');
    await save();
    expect(asked).toHaveLength(1);
    runtime.navigationCommit();
    await vi.advanceTimersByTimeAsync(50);
    fireMessage({ type: 'payload-live-preview', data: { title: 'Title', subtitle: 'b' } });
    await vi.advanceTimersByTimeAsync(1_600);
    expect(asked).toHaveLength(1);
    runtime.destroy();
  });

  it('ignores a retry a strategy asks for while its refresh is being aborted', async () => {
    const asked: number[] = [];
    const route: RouteStrategy = {
      plan: () => false,
      refresh: (context) => {
        asked.push(context.revision);
        // The save's render asks to be run again from its abort listener.
        if (asked.length === 1) {
          context.signal.addEventListener('abort', () => context.retryAfter?.(1));
        }
        return new Promise<'partial'>(() => {});
      },
    };
    const runtime = start(route, true);
    await type('a', 'z');
    await save();
    await type('b');
    // The next save's render replaces the first one, which hears of it on its signal.
    await save();
    expect(asked).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(100);
    expect(asked).toHaveLength(2);
    runtime.destroy();
  });

  it('lets the render of a newer edit replace a save’s render its window still holds back', async () => {
    const asked: number[] = [];
    const route: RouteStrategy = {
      plan: () => false,
      refresh: (context) => {
        asked.push(context.revision);
        if (asked.length === 1) return Promise.resolve('partial');
        if (asked.length === 2) {
          context.retryAfter?.(1_000);
          return Promise.resolve('refused');
        }
        return new Promise<'partial'>(() => {});
      },
    };
    const runtime = start(route, false);
    await type('a', 'b');
    await save();
    expect(asked).toHaveLength(2);
    // A newer edit renders the route at once; its render is still running when the save's window closes.
    fireMessage({ type: 'payload-live-preview', data: { title: 'Title', subtitle: 'c' } });
    await vi.advanceTimersByTimeAsync(50);
    expect(asked).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(asked).toHaveLength(3);
    runtime.destroy();
  });

  it('drops a save’s render its window held back when the page navigates before the window closes', async () => {
    const route = pacedRoute(1_000);
    const runtime = start(route, true);
    await type('a', 'z');
    await save();
    fireMessage({ type: 'payload-live-preview', data: { title: 'Title', subtitle: 'b' } });
    await vi.advanceTimersByTimeAsync(50);
    await save();
    expect(route.refused).toBe(1);
    runtime.navigationCommit();
    await vi.advanceTimersByTimeAsync(50);
    fireMessage({ type: 'payload-live-preview', data: { title: 'Title', subtitle: 'b' } });
    await vi.advanceTimersByTimeAsync(1_200);
    expect(route.refreshes).toBe(1);
    runtime.destroy();
  });

  it('renders nothing for a save after Astro swapped the next route in, for an edit made on the route being left', async () => {
    const route = fakeRoute();
    const runtime = start(route, true);
    await type('a', 'z');
    runtime.leaveRoute();
    await save();
    expect(route.refreshes).toBe(0);
    runtime.destroy();
  });

  it('renders nothing for a save after Astro swapped the next route in, though an edit came while Payload saved', async () => {
    const route = fakeRoute();
    const runtime = start(route, true);
    await type('a', 'z');
    await save();
    await type('b', 'c');
    await save();
    expect(route.refreshes).toBe(2);
    // The swap comes before the next route's commit: the save the edit armed was the route being left's.
    runtime.leaveRoute();
    await save();
    expect(route.refreshes).toBe(2);
    runtime.destroy();
  });

  it('renders nothing for a save after Astro swapped the next route in and a message came, for an edit made on the route being left', async () => {
    const route = fakeRoute();
    const runtime = start(route, true);
    await type('a', 'z');
    runtime.leaveRoute();
    // A message after the swap changes only a bound field: it arms no save of its own.
    fireMessage({ type: 'payload-live-preview', data: { title: 'Next title', subtitle: 'z' } });
    await vi.advanceTimersByTimeAsync(50);
    await save();
    expect(route.refreshes).toBe(0);
    runtime.destroy();
  });

  it('aborts a save’s render still in flight when Astro swaps the next route in', async () => {
    let signal: AbortSignal | undefined;
    const route: RouteStrategy = {
      plan: () => false,
      refresh: (context: RouteContext) => {
        signal = context.signal;
        return new Promise<'partial'>(() => {});
      },
    };
    const runtime = start(route, true);
    await type('a', 'z');
    await save();
    expect(signal?.aborted).toBe(false);
    runtime.leaveRoute();
    expect(signal?.aborted).toBe(true);
    runtime.destroy();
  });

  it('drops a save’s render its window held back when Astro swaps the next route in before the window closes', async () => {
    const route = pacedRoute(1_000);
    const runtime = start(route, true);
    await type('a', 'z');
    await save();
    fireMessage({ type: 'payload-live-preview', data: { title: 'Title', subtitle: 'b' } });
    await vi.advanceTimersByTimeAsync(50);
    await save();
    expect(route.refused).toBe(1);
    runtime.leaveRoute();
    await vi.advanceTimersByTimeAsync(1_200);
    expect(route.refreshes).toBe(1);
    runtime.destroy();
  });

  it('drops a save’s render its window held back when Astro swaps the next route in and a message comes before the window closes', async () => {
    const route = pacedRoute(1_000);
    const runtime = start(route, true);
    await type('a', 'z');
    await save();
    fireMessage({ type: 'payload-live-preview', data: { title: 'Title', subtitle: 'b' } });
    await vi.advanceTimersByTimeAsync(50);
    await save();
    expect(route.refused).toBe(1);
    runtime.leaveRoute();
    fireMessage({ type: 'payload-live-preview', data: { title: 'Next title', subtitle: 'b' } });
    await vi.advanceTimersByTimeAsync(1_200);
    expect(route.refreshes).toBe(1);
    runtime.destroy();
  });

  it('renders nothing for a save after Astro swapped the next route in, for an edit that waited for its population when the swap came', async () => {
    const route = fakeRoute();
    const population = deferred<Response>();
    const fetchFn = vi.fn<typeof fetch>((): Promise<Response> => {
      if (fetchFn.mock.calls.length === 1) {
        return Promise.resolve(
          jsonResponse({ id: '1', title: 'Title', author: { id: 7, name: 'Ada' }, subtitle: 'a' }),
        );
      }
      return population.promise;
    });
    document.body.innerHTML =
      '<h1 data-payload-field="title">Title</h1>' +
      '<span data-payload-field="author" data-payload-type="relationship">Ada</span>';
    const runtime = makeRuntime({
      renderers: buildBuiltinRenderers(),
      strategies: { route },
      warn: () => {},
      routeAfterSave: true,
      dataMerge: { serverURL: 'https://cms.example.com', fetchFn },
    });
    runtime.start();
    fireMessage({
      type: 'payload-live-preview',
      collectionSlug: 'pages',
      data: { id: '1', title: 'Title', author: 7, subtitle: 'a' },
    });
    await vi.advanceTimersByTimeAsync(1_200);
    fireMessage({
      type: 'payload-live-preview',
      collectionSlug: 'pages',
      data: { id: '1', title: 'Title', author: 8, subtitle: 'z' },
    });
    await vi.advanceTimersByTimeAsync(50);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(runtime.inspect().revisions).toMatchObject({ superseded: 0, completed: 1 });
    runtime.leaveRoute();
    // The edit that waited is the route being left's: it counts as superseded, and nothing is active.
    expect(runtime.inspect().revisions).toMatchObject({ active: undefined, superseded: 1 });
    population.resolve(
      jsonResponse({ id: '1', title: 'Title', author: { id: 8, name: 'Bo' }, subtitle: 'z' }),
    );
    await vi.advanceTimersByTimeAsync(1_200);
    await save();
    expect(route.refreshes).toBe(0);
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
