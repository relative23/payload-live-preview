/**
 * Plans the strategies of a revision and runs its fragments; the route's own
 * run is in `./route-run`. A strategy that throws or rejects is treated as
 * failed, never left to reject the runtime.
 */

import type { PayloadLivePreviewData } from '@/runtime/types/payload-protocol';
import { trustedHtml } from '@security/trusted-types';
import { isBindingInScope } from '../bindings/binding-owner';
import { resolveBindingOwner } from '../bindings/cache';
import { revealPending } from '../update/after-flush';
import { reportUnboundChange } from '../update/fidelity';
import { bindingValue } from '../update/field-value';
import {
  astroIslandsIn,
  isMorphBoundary,
  islandStartBlocker,
  releaseDisconnectedIslands,
  retainIslandBoundary,
} from '../bindings/islands';
import { morphElement } from '../bindings/morph';
import type { RuntimeDeps, RuntimeState, UpdateTransaction } from '../session/runtime-state';
import { thrownFragment } from '../update/revision-display';
import {
  liveBoundary,
  planBoundaries,
  type FragmentContext,
  type FragmentPlan,
  type RouteStrategy,
} from './strategies';
import { refreshAfterSave, refreshRoute } from './route-run';
import { KEY_ATTRIBUTE } from '../bindings/structural-applier';
import {
  warnEscalationUnavailable,
  warnFragmentFallback,
  warnIslandStart,
  warnUnsupportedStrategy,
} from './strategy-warnings';
import {
  declaredSubfields,
  routeTouched,
  unboundChangedFields,
  type OwnerScope,
  type SubfieldValues,
} from '../update/unbound-fields';
import type { CachedElement } from '../types';

/** What the pipeline lends the runner. */
export interface StrategyHost {
  readonly reapply: (transaction: UpdateTransaction, data: PayloadLivePreviewData) => void;
  readonly transform: (
    target: CachedElement,
    value: unknown,
    allFields: Record<string, unknown>,
    isCurrent: () => boolean,
  ) => unknown;
  readonly rebuildCache: () => void;
  /** A server render — the route, or a fragment boundary — dropped the stamps a guess lives by; look for the baseline's guesses again (ADR 0014). */
  readonly restoreGuesses: (transaction: UpdateTransaction, data: PayloadLivePreviewData) => void;
}

export class StrategyRunner {
  constructor(
    readonly deps: RuntimeDeps,
    readonly state: RuntimeState,
    readonly host: StrategyHost,
  ) {}

  /**
   * The boundaries this revision renders: those its diff touches, and those a
   * newer revision cut short before they settled that are still on the page.
   * A debt is settled when a render of its boundary starts, so a late-binding
   * pass, which renders only what streamed in, leaves the rest owed.
   */
  planFragments(touched: ReadonlySet<string>, ownerKeys: OwnerScope): FragmentPlan | null {
    const { deps, state } = this;
    const strategy = deps.strategies.fragment;
    if (strategy === undefined) return null;
    const planned = new Set(strategy.plan(deps.root, touched));
    for (const boundary of state.fragmentsOwed) {
      if (deps.root.contains(boundary)) planned.add(boundary);
      else state.fragmentsOwed.delete(boundary);
    }
    const boundaries = [...planned].filter((boundary) => inOwnerScope(boundary, ownerKeys));
    return planBoundaries(strategy, boundaries, ownerKeys);
  }

  /**
   * Hand the bindings this revision could not patch faithfully to a server:
   * the fragment strategy when a boundary covers every one of them, the route
   * otherwise. All of them or none — a boundary renders its own region, so a
   * finding outside every boundary is only answered by the whole route.
   *
   * A revision that already refreshed the route is left alone: the second
   * request would fetch the bytes the first one just brought.
   */
  escalateUnfaithful(
    transaction: UpdateTransaction,
    data: PayloadLivePreviewData,
    targets: readonly CachedElement[],
    ownerKeys: OwnerScope,
  ): void {
    if (transaction.routeRefreshed) {
      this.kept(transaction, targets);
      return;
    }
    const { fragment, route } = this.deps.strategies;
    const covered = fragment === undefined ? undefined : coveringBoundaries(targets);
    const boundaries =
      covered === undefined || covered.every((boundary) => inOwnerScope(boundary, ownerKeys))
        ? covered
        : undefined;
    if (fragment !== undefined && boundaries !== undefined) {
      this.state.escalatedCount += targets.length;
      transaction.pendingFragments += boundaries.length;
      void this.runFragments(transaction, data, planBoundaries(fragment, boundaries, ownerKeys));
      return;
    }
    if (route === undefined) {
      // Only 'escalate' queues a patch for this method (fidelity.ts), so the
      // page that reaches here with no strategy is the one the line is for.
      warnEscalationUnavailable(this.deps, this.state, targets.length);
      this.kept(transaction, targets);
      return;
    }
    this.state.escalatedCount += targets.length;
    void refreshRoute(this, transaction, data, route);
  }

  /** Patches that fell short and stay as they are: the revision does not show those fields. */
  private kept(transaction: UpdateTransaction, targets: readonly CachedElement[]): void {
    for (const target of targets) {
      this.state.display.shortfall(transaction, { kind: 'unfaithful', field: target.fieldName });
    }
  }

  /**
   * Whether this revision changed a field the page cannot patch — one with no
   * anchor anywhere, which is also how a section the template renders only
   * under a condition looks from here. The whole route is then the only honest
   * answer.
   *
   * Asked of every revision rather than only where a refresh could follow it,
   * because the finding is the same one under every mode and on a page with no
   * strategy — and that page is what `inspect().fidelity` is read on. What the
   * mode still decides is what is *done*: `'warn'` adds no line of its own
   * (LP0203, or LP0201 for an empty value, already names the field) and `'ignore'` keeps the stale value,
   * exactly as before; only the ledger sees them now.
   *
   * The baseline message is no edit: there every field counts as changed, so
   * nothing is reported and nothing is asked for at once — and neither is the
   * re-apply after a refresh, which would otherwise report it all twice. But
   * the runtime does not know which save its page was rendered from: a frame
   * that loads again in the middle of a session hears nothing from the admin
   * until the next edit, and that edit is its baseline. So a page with a field
   * it has nowhere to put is rendered once more by the next save, as it is
   * after a navigation's replay, which lands on the server's render of the
   * saved document too: a refresh now would fetch those bytes again. A save
   * Payload reported before the first message was rendered is that next save.
   */
  hasUnboundChange(transaction: UpdateTransaction, ownerKeys: OwnerScope): boolean {
    const { deps, state } = this;
    const { baseline } = transaction;
    const escalates = deps.onUnfaithfulPatch === 'escalate' && deps.strategies.route !== undefined;
    if (transaction.routeRefreshed || (baseline && !escalates)) return false;
    const unbound = unboundChangedFields(
      deps.cache,
      transaction.touched,
      transaction.locale,
      ownerKeys,
      // On the first message every path is new, there being no message before it.
      this.subfields(transaction, baseline ? {} : undefined),
      deps.strategies,
    );
    const [first] = unbound;
    if (first === undefined) return false;
    if (baseline) {
      state.routeAwaitsSave = true;
      // A save reported while the frame was loading found no revision to render for.
      if (state.savedEarly) {
        state.savedEarly = false;
        refreshAfterSave(this);
      }
      return false;
    }
    let answered = 0;
    for (const fieldName of unbound) if (reportUnboundChange(state, fieldName)) answered += 1;
    if (!escalates) {
      if (deps.onUnfaithfulPatch === 'escalate') {
        warnEscalationUnavailable(deps, state, unbound.length);
      }
      for (const field of unbound) state.display.shortfall(transaction, { kind: 'unbound', field });
      return false;
    }
    if (transaction.navigated) {
      state.routeAwaitsSave = true;
      state.display.shortfall(transaction, { kind: 'route-saved' });
      return false;
    }
    deps.log('route', 'LP0807', `field "${first}" has no binding; refreshing the route`);
    state.escalatedCount += answered;
    return true;
  }

  /** What the declared mode compares below the top level for this revision: its fields and, unless told otherwise, the message's before it. */
  private subfields(
    transaction: UpdateTransaction,
    previous = this.state.changes.previousFields,
  ): SubfieldValues | undefined {
    return declaredSubfields(this.deps.subfieldCoverage, previous, transaction.renderData?.fields);
  }

  /**
   * Whether the route is asked for, by the strategy's planner or by a route
   * binding of a touched field, each only inside the update's owner scope: a
   * marker another document owns is that document's business (PHD-02). Both
   * see the paths inside the touched fields that route-bound elements name.
   */
  plansRoute(route: RouteStrategy, transaction: UpdateTransaction, ownerKeys: OwnerScope): boolean {
    const owned = (owner: string | undefined): boolean =>
      ownerKeys === false || isBindingInScope(owner, ownerKeys);
    const inScope = (element: Element): boolean => owned(resolveBindingOwner(element));
    const touched = routeTouched(this.deps.cache, transaction.touched, this.subfields(transaction));
    if (route.plan(this.deps.root, touched, { inScope })) return true;
    for (const [fieldName, bindings] of this.deps.cache.entries()) {
      if (!touched.has(fieldName)) continue;
      if (bindings.some((target) => target.strategyKind === 'route' && owned(target.owner))) {
        return true;
      }
    }
    return false;
  }

  async runFragments(
    transaction: UpdateTransaction,
    data: PayloadLivePreviewData,
    plan: FragmentPlan,
  ): Promise<void> {
    const { deps, state } = this;
    const controller = new AbortController();
    const unsettled = new Set(plan.boundaries);
    for (const boundary of unsettled) state.fragmentsOwed.delete(boundary);
    state.fragmentControllers.set(controller, unsettled);
    const settle = (boundary: Element): void => {
      if (unsettled.delete(boundary)) transaction.pendingFragments -= 1;
    };
    const isCurrent = (): boolean => state.isCurrent(transaction) && !controller.signal.aborted;
    const live = (boundary: Element): Element | undefined =>
      liveBoundary(deps.root, boundary, (candidate) => inOwnerScope(candidate, plan.ownerKeys));
    const { emitter } = deps;
    const { message } = transaction;
    const revision = transaction.revision.revision;
    const receivedAt = transaction.receivedAt;
    const context: FragmentContext = {
      root: deps.root,
      revision,
      receivedAt,
      fields: data.fields,
      locale: transaction.locale,
      collectionSlug:
        typeof message.collectionSlug === 'string' ? message.collectionSlug : undefined,
      globalSlug: typeof message.globalSlug === 'string' ? message.globalSlug : undefined,
      signal: controller.signal,
      isCurrent,
      log: (code, detail) => {
        deps.log('fragment', code, detail);
      },
      morph: (boundary, html) => {
        const target = isCurrent() ? live(boundary) : undefined;
        if (target === undefined) return;
        morphFragment(target, html, (island, blocker) => {
          warnIslandStart(this.deps, this.state, island, blocker);
        });
      },
      patch: (boundary) => {
        const target = live(boundary);
        if (target === undefined) return;
        // A copy's bindings reach the cache only after the structural debounce.
        if (target !== boundary) this.host.rebuildCache();
        this.patchFallback(transaction, data, target, plan.ownerKeys, isCurrent);
      },
      rendered: (planned, id, key) => {
        settle(planned);
        const element = live(planned) ?? planned;
        void emitter.emitWhile(
          'fragmentRender',
          { element, id, key, status: 'rendered', revision, receivedAt },
          isCurrent,
        );
      },
      failed: (planned, id, key, code, reason) => {
        settle(planned);
        const element = live(planned) ?? planned;
        state.display.shortfall(transaction, { kind: 'fragment', id, key, code });
        const detail = `fragment "${id}" fell back to patch: ${reason}`;
        // Logged where the failure is, not where an exception would have been:
        // the supplied strategy answers a timeout or a refusal with an outcome
        // and never throws, so the `catch` around `render()` below is not on
        // this path and its LP0801 reached no log sink at all.
        deps.log('fragment', code, detail);
        void emitter.emitWhile(
          'error',
          { error: new Error(detail), context: 'fragment', code },
          isCurrent,
        );
        void emitter.emitWhile(
          'fragmentRender',
          { element, id, key, status: 'failed', code, revision, receivedAt },
          isCurrent,
        );
      },
    };
    let report = { rendered: 0, failed: 0, superseded: 0 };
    try {
      report = await plan.strategy.render(context, plan.boundaries);
    } catch (error) {
      deps.log('fragment', 'LP0801', error);
      if (isCurrent()) {
        for (const boundary of plan.boundaries) {
          context.patch(boundary);
          state.display.shortfall(transaction, thrownFragment(boundary));
        }
        report = { rendered: 0, failed: plan.boundaries.length, superseded: 0 };
      }
    }
    state.fragmentStats.rendered += report.rendered;
    state.fragmentStats.failed += report.failed;
    state.fragmentStats.superseded += report.superseded;
    state.fragmentControllers.delete(controller);
    for (const boundary of unsettled) settle(boundary);
    if (!isCurrent()) return;
    // A rendered boundary holds the server's markup, which carries no stamp: the
    // guesses in it go back on, as after a refresh, before the revision counts
    // as complete. Without this a guess in a boundary did not outlive the first
    // message, which renders the boundary as well.
    if (report.rendered > 0) this.host.restoreGuesses(transaction, data);
    if (transaction.pendingFragments === 0 && deps.scheduler.pendingCount === 0) {
      state.complete(transaction);
    }
    // The edited field may be one the server just rendered: its element is only
    // in place now, so this is the earliest point it can be scrolled to.
    revealPending(deps, state, transaction);
    if (!isCurrent()) return;
    if (report.rendered === 0 || emitter.listenerCount('afterUpdate') === 0) return;
    void emitter.emitWhile(
      'afterUpdate',
      {
        data,
        updatedCount: report.rendered,
        durationMs: Date.now() - receivedAt,
        revision,
        receivedAt,
        source: 'fragment',
      },
      isCurrent,
    );
  }

  /** LP0806, once: a fragment boundary with no handler is patched instead. */
  warnFragmentFallback(target: CachedElement): void {
    warnFragmentFallback(this.deps, this.state, target);
  }

  /** LP0407, once per element: an unknown strategy is left alone, not guessed at. */
  warnUnsupportedStrategy(target: CachedElement): void {
    warnUnsupportedStrategy(this.deps, this.state, target);
  }

  /** The deterministic fallback: patch the boundary's own bindings from the same revision. */
  private patchFallback(
    transaction: UpdateTransaction,
    data: PayloadLivePreviewData,
    boundary: Element,
    ownerKeys: OwnerScope,
    isCurrent: () => boolean,
  ): void {
    if (!isCurrent()) return;
    for (const [fieldName, bindings] of this.deps.cache.entries()) {
      for (const target of bindings) {
        if (target.fragmentBoundary !== boundary) continue;
        if (ownerKeys !== false && !isBindingInScope(target.owner, ownerKeys)) continue;
        const value = bindingValue(data.fields, target, fieldName, transaction.locale);
        if (value === undefined || !isCurrent()) continue;
        this.deps.scheduler.schedule({
          target,
          value: this.host.transform(target, value, data.fields, isCurrent),
          allFields: data.fields,
          revision: transaction.revision,
          data,
        });
      }
    }
  }
}

/** The distinct boundaries around `targets`, or `undefined` when one sits outside them all. */
function coveringBoundaries(targets: readonly CachedElement[]): Element[] | undefined {
  const boundaries: Element[] = [];
  for (const target of targets) {
    const boundary = target.fragmentBoundary;
    if (boundary === undefined) return undefined;
    if (!boundaries.includes(boundary)) boundaries.push(boundary);
  }
  return boundaries;
}

/** Whether the document that owns `element` is inside the update's owner scope. */
function inOwnerScope(element: Element, ownerKeys: OwnerScope): boolean {
  return ownerKeys === false || isBindingInScope(resolveBindingOwner(element), ownerKeys);
}

/**
 * Morph server-rendered HTML into the boundary; compatible retained nodes keep
 * live state. Islands follow ADR 0021: removed ones are released, and an
 * inserted one the page cannot start is reported rather than scripted.
 */
function morphFragment(
  boundary: Element,
  html: string,
  blocked: (island: Element, blocker: 'element' | 'directive') => void,
): void {
  const template = boundary.ownerDocument.createElement('template');
  template.innerHTML = trustedHtml(html);
  const rendered = boundary.cloneNode(false) as Element;
  rendered.append(template.content);
  const before = astroIslandsIn(boundary);
  morphElement(boundary, rendered, {
    keyAttributes: [KEY_ATTRIBUTE],
    boundary: isMorphBoundary,
    retainBoundary: retainIslandBoundary,
  });
  releaseDisconnectedIslands(before);
  const known = new Set(before);
  for (const island of astroIslandsIn(boundary)) {
    const blocker = known.has(island) ? undefined : islandStartBlocker(island);
    if (blocker !== undefined) blocked(island, blocker);
  }
}
