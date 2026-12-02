/**
 * When the runtime may start: after the document has parsed, and on a page
 * that declares hydration after the framework's first commit — React's, Vue's
 * mount, SvelteKit's root mounting, or the page's own `markHydrated()` — or the
 * cap (ADR 0015).
 *
 * `lifecycle.ts` owns the resources a start acquires and how a failed one is
 * rolled back; this module owns only the waiting. It moved out when the
 * second wait pushed the lifecycle past its 500 lines, and it stays a chain of
 * plain functions over a small host so that a stage running after `start()`
 * has returned still rolls back and reports the way a synchronous failure
 * throws — the host's `later` is that seam, and `defer` is how `release()`
 * abandons whichever wait is in progress.
 */

import {
  HYDRATION_WAIT_CAP_MS,
  armReactCommitSignal,
  whenReactCommitted,
  type HydrationMode,
  type HydrationOutcome,
  type HydrationState,
} from '../hydration/hydration';
import { armVueMountSignal, whenVueMounted } from '../hydration/hydration-vue';
import { whenSvelteKitMounted } from '../hydration/hydration-sveltekit';
import { whenMarkedHydrated } from '../hydration/hydration-manual';

/** Replaced with `true` by `scripts/build-runtime.ts`; drops all four waiters from `RUNTIME_SOURCE`. */
declare const __INLINE_BUILD__: boolean | undefined;

interface HydrationWaiter {
  readonly arm?: () => void;
  readonly wait: (
    root: Document | Element,
    onSettled: (outcome: HydrationOutcome) => void,
  ) => (() => void) | null;
}

/** Left by `src/runtime/core/hydration/*-inline.ts` or `loader-react.generated.ts` when hydration is configured. */
declare const __LIVE_PREVIEW_HYDRATION__: HydrationWaiter | undefined;

/** What the startup chain needs from the runtime. */
export interface StartupHost {
  readonly root: Document | Element;
  readonly hydration: HydrationMode | undefined;
  /** Whether the runtime is still meant to start; a stop in between abandons the chain. */
  isRunning(): boolean;
  /** Keeps the way to abandon the wait in progress, for `release()`. */
  defer(cancel: () => void): void;
  /** Runs a stage after `start()` has returned: a throw is rolled back and reported, not lost. */
  later(step: () => void): void;
  /** Records how far the wait for hydration got, for `inspect()`. */
  hydrated(state: HydrationState): void;
  warn(message: string): void;
  /** Acquires the resources; throws into the caller when synchronous. */
  startNow(): void;
}

/**
 * Synchronous when nothing is pending. Otherwise the host is handed a cancel
 * and the chain continues through `later` once the wait ends.
 */
export function startWhenReady(host: StartupHost): void {
  // Armed before anything defers: the framework may evaluate before DOMContentLoaded.
  if (host.hydration !== undefined) waiterFor(host.hydration)?.arm?.();
  const { root } = host;
  if (!isDocumentRoot(root) || root.readyState !== 'loading') {
    startAfterParse(host);
    return;
  }
  const onReady = (): void => {
    if (!host.isRunning()) return;
    host.later(() => {
      startAfterParse(host);
    });
  };
  root.addEventListener('DOMContentLoaded', onReady, { once: true });
  host.defer(() => {
    root.removeEventListener('DOMContentLoaded', onReady);
  });
}

/** A page a framework hydrates is not final until the framework has committed. */
function startAfterParse(host: StartupHost): void {
  const mode = host.hydration;
  if (mode === undefined) {
    host.startNow();
    return;
  }
  const waiter = waiterFor(mode);
  if (waiter === undefined) {
    host.startNow();
    return;
  }
  const onSettled = (outcome: HydrationOutcome): void => {
    host.later(() => {
      startHydrated(host, mode, outcome);
    });
  };
  const pending = waiter.wait(host.root, onSettled);
  // Already committed — a bfcache restore does not wait again.
  if (pending === null) {
    startHydrated(host, mode, 'committed');
    return;
  }
  host.defer(pending);
  host.hydrated('waiting');
}

function waiterFor(mode: HydrationMode): HydrationWaiter | undefined {
  if (typeof __INLINE_BUILD__ !== 'undefined' && __INLINE_BUILD__) {
    return typeof __LIVE_PREVIEW_HYDRATION__ !== 'undefined'
      ? __LIVE_PREVIEW_HYDRATION__
      : undefined;
  }
  return BUILTIN_WAITERS[mode];
}

/** One wait per framework; each returns `null` when there is nothing left to wait for. */
const BUILTIN_WAITERS: Record<HydrationMode, HydrationWaiter> = {
  react: {
    arm: armReactCommitSignal,
    wait: (_root, onSettled) => whenReactCommitted(onSettled),
  },
  vue: { arm: armVueMountSignal, wait: whenVueMounted },
  sveltekit: { wait: whenSvelteKitMounted },
  manual: { wait: whenMarkedHydrated },
};

/** What LP0607 says the runtime waited for. */
const AWAITED: Record<HydrationMode, string> = {
  react: 'React commit',
  vue: 'Vue mount',
  sveltekit: 'SvelteKit mount',
  manual: 'markHydrated() call',
};

function startHydrated(host: StartupHost, mode: HydrationMode, outcome: HydrationOutcome): void {
  host.hydrated(outcome);
  if (outcome === 'timed-out') {
    host.warn(
      `[live-preview] LP0607: no ${AWAITED[mode]} in ${String(HYDRATION_WAIT_CAP_MS)} ms; started without waiting for hydration.`,
    );
  }
  host.startNow();
}

/** Node types are stable across realms; global constructors are not. */
export function isDocumentRoot(root: Document | Element): root is Document {
  return root.nodeType === 9;
}

/** Unlike lib.dom's declaration, a document running in `<head>` may not have a body yet. */
export function readDocumentBody(root: Document): HTMLElement | null {
  return root.body;
}
