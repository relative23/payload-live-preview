/**
 * From an accepted message to scheduled writes: merge, diff, plan the
 * strategies, schedule each binding, and finish the revision on flush.
 */

import type {
  PayloadLivePreviewData,
  PayloadLivePreviewMessage,
} from '@/runtime/types/payload-protocol';
import { afterFlush, notifyIslands, revealPending } from './after-flush';
import { adoptUniqueBindings, restoreUniqueBindings } from '../bindings/auto-bind';
import { isBindingInScope } from '../bindings/binding-owner';
import type { MergeResult } from '../merge/data-merger';
import { mergeDependencyMaps } from './dependencies';
import { bindingIdentity, bindingValue } from './field-value';
import type { MessageRevision } from '../protocol/message-bus';
import { reportMovedRow } from './moved-rows';
import { NavigationReplay } from '../strategies/navigation-replay';
import { diagnoseOrphanFields } from './orphan-diagnostics';
import { observeCapabilities } from '../protocol/protocol-version';
import { owesForceRender } from '../protocol/relationship-tracker';
import { revealBinding } from '../bindings/reveal';
import { runtimeDisplayHost } from './revision-display';
import {
  type RuntimeDeps,
  type RuntimeState,
  type UpdateTransaction,
} from '../session/runtime-state';
import { refreshAfterSave, refreshRoute } from '../strategies/route-run';
import { resolveStrategy } from '../strategies/strategies';
import { StrategyRunner } from '../strategies/strategy-runner';
import { transformForBinding } from './transform-value';
import { ownerKeysForUpdate } from './update-owner';
import type { FlushStats, ScheduledUpdate } from './update-scheduler';

/** A refinement moved no field: it completes values the revision already applied. */
const NOTHING_CHANGED: ReadonlySet<string> = new Set();
/** The populated re-fetch failed; the message's own values stand in (ADR 0023). */
const MERGE_FAILED = { kind: 'merge' } as const;

/** Replaced with `true` by `scripts/build-runtime.ts`; drops `auto-bind.ts` from `RUNTIME_SOURCE`. */
declare const __INLINE_BUILD__: boolean | undefined;

/** Left by `src/runtime/core/bindings/auto-bind-inline.ts` when `autoBind: 'unique'` is configured. */
declare const __LIVE_PREVIEW_AUTO_BIND__:
  | {
      adoptUniqueBindings: typeof adoptUniqueBindings;
      restoreUniqueBindings: typeof restoreUniqueBindings;
    }
  | undefined;

function autoBinder():
  | {
      readonly adoptUniqueBindings: typeof adoptUniqueBindings;
      readonly restoreUniqueBindings: typeof restoreUniqueBindings;
    }
  | undefined {
  if (typeof __INLINE_BUILD__ !== 'undefined' && __INLINE_BUILD__) {
    return typeof __LIVE_PREVIEW_AUTO_BIND__ !== 'undefined'
      ? __LIVE_PREVIEW_AUTO_BIND__
      : undefined;
  }
  return { adoptUniqueBindings, restoreUniqueBindings };
}

export class UpdatePipeline {
  private readonly strategies: StrategyRunner;
  private readonly navigationReplay: NavigationReplay;

  constructor(
    private readonly deps: RuntimeDeps,
    private readonly state: RuntimeState,
    rebuildCache: () => void,
  ) {
    state.changes.keepValues = deps.subfieldCoverage === 'declared';
    state.display.host = runtimeDisplayHost(deps, state);
    this.strategies = new StrategyRunner(deps, state, {
      reapply: (transaction, data) => {
        this.scheduleAllFields(transaction, data);
      },
      transform: (target, value, allFields, isCurrent) =>
        transformForBinding(deps, target, value, allFields, isCurrent),
      rebuildCache,
      restoreGuesses: (transaction, data) => {
        this.restoreGuesses(transaction, data);
      },
    });
    this.navigationReplay = new NavigationReplay(deps, state, {
      schedule: (transaction, data, elements) => {
        this.scheduleAllFields(transaction, data, elements);
      },
    });
  }

  handleUpdate(
    message: PayloadLivePreviewMessage,
    origin: string,
    revision: MessageRevision | undefined,
  ): void {
    const { deps, state } = this;
    deps.heartbeat.kick();
    state.protocol.observe(observeCapabilities(message), deps.log, deps.warn);
    const rawData = message.data;
    if (rawData === undefined) {
      if (message.protocolVersion !== undefined) {
        state.protocol.applyVersion(message.protocolVersion, deps.log);
      }
      return;
    }
    if (revision === undefined) return;
    this.acceptDataUpdate(message, rawData, origin, revision, true);
  }

  handleReplay(
    message: PayloadLivePreviewMessage,
    origin: string,
    revision: MessageRevision,
  ): void {
    const rawData = message.data;
    if (rawData === undefined) return;
    this.acceptDataUpdate(message, rawData, origin, revision, false);
  }

  reapplyNavigationBindings(elements: ReadonlySet<Element>): void {
    this.navigationReplay.reapplyBindings(elements);
  }

  /** Hand a streamed island only the retained document it has not seen yet. */
  reapplyNavigationIslands(islands: readonly Element[], hydrationCompleted = false): void {
    this.navigationReplay.reapplyIslands(islands, hydrationCompleted);
  }

  private acceptDataUpdate(
    message: PayloadLivePreviewMessage,
    rawData: Record<string, unknown>,
    origin: string,
    revision: MessageRevision,
    countsAsUpdate: boolean,
  ): void {
    const { deps, state } = this;
    // Payload 2 is not served (LP0504): once its schema showed, nothing of the peer is applied.
    if (state.protocol.unsupported) return;
    // A level, not an edge: the panel repeats its last document event in every
    // message and never clears it, so only a changed event about a document
    // other than this one is news (LP-1).
    const relationshipInspection = countsAsUpdate ? state.relationships.inspect(message) : null;
    const locale = typeof message.locale === 'string' ? message.locale : state.locale;
    // Synthetic message accessors are a trust boundary. A newer accepted
    // revision that reentered there already owns the runtime.
    const incumbent = state.activeUpdate;
    if (
      !state.isRunning() ||
      (incumbent !== null && incumbent.revision.revision > revision.revision)
    ) {
      return;
    }
    const relationshipEdit =
      relationshipInspection === null ? null : state.relationships.commit(relationshipInspection);
    const previous = incumbent;
    const transaction: UpdateTransaction = {
      revision,
      message,
      rawData,
      locale,
      receivedAt: Date.now(),
      forceRender: relationshipEdit !== null || owesForceRender(previous),
      countsAsUpdate,
      renderData: undefined,
      fragmentBoundariesRun: new WeakSet(),
      touched: new Set(),
      changedFields: new Set(),
      baseline: false,
      navigated: false,
      invalidated: new Set(),
      revealTarget: undefined,
      revealIdentities: [],
      pendingFragments: 0,
      routeRefreshed: false,
      cancelled: false,
      completed: false,
    };
    // Acceptance is the single supersession point. Only a revision that never
    // reached its terminal state counts as superseded. Publish the new owner
    // before aborting: an AbortSignal listener may accept a newer revision.
    state.locale = locale;
    if (previous !== null && !previous.completed && previous.countsAsUpdate) {
      state.supersededCount += 1;
    }
    state.activeUpdate = transaction;
    if (countsAsUpdate) state.updateCount += 1;
    state.display.begin(transaction, revision.revision);
    if (!state.isCurrent(transaction)) return;
    deps.scheduler.acceptRevision(revision);
    if (!state.isCurrent(transaction)) return;
    state.supersedeStrategies();
    if (!state.isCurrent(transaction)) return;
    if (relationshipEdit !== null) {
      void deps.emitter.emitWhile(
        'relationshipUpdate',
        { detail: relationshipEdit, timestamp: Date.now() },
        () => state.isCurrent(transaction),
      );
      if (!state.isCurrent(transaction)) return;
    }
    if (countsAsUpdate && message.protocolVersion !== undefined) {
      state.protocol.applyVersion(message.protocolVersion, deps.log);
      if (!state.isCurrent(transaction)) return;
    }
    if (countsAsUpdate && deps.connection.markConnected()) {
      deps.a11y?.announceConnected();
      void deps.emitter.emit('connect', { origin, timestamp: Date.now() });
      if (!state.isCurrent(transaction)) return;
      deps.log('connection', 'disconnected', '→', 'connected');
      if (!state.isCurrent(transaction)) return;
    }
    // Nothing awaits this, so an unexpected throw would leave the page as an
    // unhandled rejection — a console error the host cannot attribute, and a
    // process exit under `--unhandled-rejections=strict`.
    void this.processUpdate(transaction).catch((error: unknown) => {
      deps.log('update failed:', error);
    });
  }

  private async processUpdate(transaction: UpdateTransaction): Promise<void> {
    const { deps, state } = this;
    const fields = await this.resolveIncomingFields(transaction);
    if (fields === null || !state.isCurrent(transaction)) return;
    const data = this.dataFor(transaction, fields);
    if (deps.emitter.listenerCount('beforeUpdate') > 0) {
      const completed = await deps.emitter.emitWhile(
        'beforeUpdate',
        {
          data,
          revision: transaction.revision.revision,
          receivedAt: transaction.receivedAt,
          source: 'patch',
          cancel: (): void => {
            transaction.cancelled = true;
            deps.scheduler.cancelRevision(transaction.revision);
          },
        },
        () => !transaction.cancelled && state.isCurrent(transaction),
      );
      if (!completed || transaction.cancelled || !state.isCurrent(transaction)) return;
    }
    this.applyFields(transaction, data, false);
  }

  private dataFor(
    transaction: UpdateTransaction,
    fields: Record<string, unknown>,
  ): PayloadLivePreviewData {
    const { message } = transaction;
    return {
      fields,
      ...(typeof message.globalSlug === 'string' ? { globalSlug: message.globalSlug } : {}),
      ...(typeof message.collectionSlug === 'string'
        ? { collectionSlug: message.collectionSlug }
        : {}),
      ...(transaction.locale !== undefined ? { locale: transaction.locale } : {}),
    };
  }

  /**
   * Diff against what the page last showed, then schedule. A refinement is the
   * populated answer to values this revision already applied: it keeps the diff
   * in step without letting population count as an edit, because no strategy
   * may be planned a second time for one message.
   */
  private applyFields(
    transaction: UpdateTransaction,
    data: PayloadLivePreviewData,
    refined: boolean,
  ): void {
    const { deps, state } = this;
    if (!state.isCurrent(transaction)) return;
    if (state.changes.isBaseline && !refined && deps.autoBind !== 'off') {
      // Once, on the message that describes what the server rendered (ADR 0014 §1).
      const binder = autoBinder();
      if (binder !== undefined) {
        const scope = ownerKeysForUpdate(deps, state, transaction, data.fields);
        binder.adoptUniqueBindings(deps, state, data.fields, transaction.locale, scope, () =>
          state.isCurrent(transaction),
        );
        if (!state.isCurrent(transaction)) return;
      }
    }
    const dependencies = mergeDependencyMaps(deps.dependencies, deps.cache.dependencyMap());
    if (!state.isCurrent(transaction)) return;
    const changes = state.changes.diff(data.fields, dependencies, () =>
      state.isCurrent(transaction),
    );
    if (changes === null) return;
    const navigationReplay = !refined && state.navigationReplayPending;
    if (navigationReplay) {
      state.navigationReplayPending = false;
      state.navigationBindingReplay = true;
    }
    // A navigation replay counts every field as changed but is not the baseline.
    transaction.baseline = changes.baseline && !navigationReplay;
    transaction.navigated = navigationReplay;
    const affected = new Set([...changes.changed, ...changes.invalidated]);
    transaction.invalidated = refined ? NOTHING_CHANGED : changes.invalidated;
    transaction.touched = refined ? NOTHING_CHANGED : affected;
    transaction.changedFields = affected;
    transaction.renderData = data;
    this.scheduleAllFields(transaction, data);
  }

  /** The document to render: merged when the server has something to add, else the message's own values; `null` when superseded. */
  private async resolveIncomingFields(
    transaction: UpdateTransaction,
  ): Promise<Record<string, unknown> | null> {
    const { deps, state } = this;
    const raw = transaction.rawData;
    if (deps.merger === null) return raw;
    const plan = state.merges.decide(deps, transaction);
    if (!plan.merge) return plan.fields;
    const { message } = transaction;
    const coalesced = state.merges.request(deps.merger, deps.mergeWindowMs, {
      collectionSlug: message.collectionSlug,
      globalSlug: message.globalSlug,
      data: raw,
      locale: transaction.locale,
    });
    // A request the burst shares is not one the page waits for: it renders what
    // it already has, and the answer refines it when the window closes.
    if (!coalesced.leading) {
      void this.applyMerged(transaction, coalesced.result).catch((error: unknown) => {
        deps.log('update failed:', error);
      });
      return plan.fields;
    }
    const result = await coalesced.result;
    if (!state.isCurrent(transaction)) return null;
    if (result.status === 'merged') {
      state.merges.recordMerged(result.doc, transaction.locale);
      return result.doc;
    }
    if (result.status === 'superseded') return null;
    state.display.shortfall(transaction, MERGE_FAILED);
    return plan.fields;
  }

  /** Whoever is still current when the shared merge lands gets the populated document. */
  private async applyMerged(
    transaction: UpdateTransaction,
    pending: Promise<MergeResult>,
  ): Promise<void> {
    const { state } = this;
    const result = await pending;
    if (result.status === 'unavailable') state.display.shortfall(transaction, MERGE_FAILED);
    if (result.status !== 'merged' || !state.isCurrent(transaction)) return;
    state.merges.recordMerged(result.doc, transaction.locale);
    this.applyFields(transaction, this.dataFor(transaction, result.doc), true);
  }

  scheduleAllFields(
    transaction: UpdateTransaction,
    data: PayloadLivePreviewData,
    onlyElements?: ReadonlySet<Element>,
  ): void {
    const { deps, state } = this;
    if (!state.isCurrent(transaction)) return;
    const lateBindings = onlyElements !== undefined;
    const isCurrent = (): boolean => state.isCurrent(transaction);
    const ownerKeys = ownerKeysForUpdate(deps, state, transaction, data.fields);
    if (!isCurrent()) return;
    const scopeKey = ownerKeys === false ? '*' : ownerKeys === null ? null : ownerKeys.join('\0');
    const previousScope = state.lastScheduledScope;
    // Any early return (route short-circuit, mid-pass supersession) invalidates the cursor
    // because `state.changes` has already moved past this message.
    if (!lateBindings) state.lastScheduledScope = null;
    const { touched } = transaction;
    // A revision that touches the route refreshes it first; the re-apply lands on the fresh markup.
    // A route held until the save brings none: what the page binds is patched now, or it would
    // wait for the next message.
    const route = deps.strategies.route;
    const held = deps.routeAfterSave;
    if (
      lateBindings &&
      route !== undefined &&
      !transaction.routeRefreshed &&
      this.navigationReplay.hasLateRouteBinding(onlyElements, ownerKeys, transaction, data)
    ) {
      if (isCurrent()) void refreshRoute(this.strategies, transaction, data, route);
      if (!held) return;
    }
    const unbound = !lateBindings && this.strategies.hasUnboundChange(transaction, ownerKeys);
    // A revision inherits a refused refresh; a baseline cannot owe one.
    const owed = state.routeRefreshOwed;
    if (
      !lateBindings &&
      route !== undefined &&
      !transaction.routeRefreshed &&
      (unbound || owed || this.strategies.plansRoute(route, transaction, ownerKeys)) &&
      isCurrent()
    ) {
      state.routeRefreshOwed = false;
      void refreshRoute(this.strategies, transaction, data, route);
      if (!held) return;
    }
    const fragmentTouched = lateBindings
      ? this.navigationReplay.fieldsForElements(onlyElements, touched)
      : touched;
    const plan = this.navigationReplay.unrunFragmentPlan(
      transaction,
      this.strategies.planFragments(fragmentTouched, ownerKeys),
      onlyElements,
    );
    if (!isCurrent()) return;
    const trackIdentity = deps.skipUnchanged;
    const indexed =
      !lateBindings &&
      !transaction.forceRender &&
      plan === null &&
      scopeKey !== null &&
      previousScope === scopeKey &&
      state.lastScheduledLocale === transaction.locale;
    let scheduled = 0;
    let visitedInScope = 0;
    let buckets: Iterable<
      [string, readonly (typeof deps.cache extends { values(): Iterable<infer E> } ? E : never)[]]
    >;
    if (ownerKeys === null) {
      buckets = [];
    } else if (indexed) {
      const candidates = deps.cache.fieldNamesForChanged(
        transaction.changedFields,
        transaction.locale,
      );
      state.addUnsettledInScope(ownerKeys, candidates);
      const selected: [string, NonNullable<ReturnType<typeof deps.cache.get>>][] = [];
      for (const fieldName of candidates) {
        const bindings = deps.cache.get(fieldName);
        if (bindings !== undefined) selected.push([fieldName, bindings]);
      }
      buckets = selected;
    } else {
      buckets = deps.cache.entries();
    }
    for (const [fieldName, bindings] of buckets) {
      if (!isCurrent()) return;
      for (const target of bindings) {
        if (onlyElements !== undefined && !onlyElements.has(target.element)) continue;
        if (ownerKeys !== false && !isBindingInScope(target.owner, ownerKeys)) continue;
        visitedInScope += 1;
        // A binding inside a boundary the server renders is patched only as the
        // fallback — but it can still be the field being edited, so the reveal
        // has to notice it here, before the boundary is re-rendered.
        if (plan?.covers(target) === true) {
          state.markUnsettled(target);
          // Resolving the value is only worth it when something reveals.
          if (deps.revealEditedField) {
            const raw = bindingValue(data.fields, target, fieldName, transaction.locale);
            state.revealLedger.note(transaction, target, raw);
          }
          continue;
        }
        const kind = target.strategyKind ?? resolveStrategy(target.element) ?? 'unknown';
        if (kind === 'unknown') {
          state.markUnsettled(target);
          this.strategies.warnUnsupportedStrategy(target);
          continue;
        }
        if (kind === 'fragment' && plan === null) this.strategies.warnFragmentFallback(target);
        const value = bindingValue(data.fields, target, fieldName, transaction.locale);
        if (value === undefined) {
          state.markUnsettled(target);
          state.absentFields.add(fieldName);
          continue;
        }
        reportMovedRow(deps, state, target, data.fields, transaction.navigated);
        // Before `skipUnchanged` can skip the write: a binding unchanged since the
        // last write that landed may still be the field whose reveal was superseded.
        if (!lateBindings && deps.revealEditedField) {
          state.revealLedger.note(transaction, target, value);
        }
        if (!isCurrent()) return;
        const transformed = transformForBinding(deps, target, value, data.fields, isCurrent);
        if (!isCurrent()) return;
        // A binding renders its own value *and* the sibling fields bound to
        // href/src/alt, so its identity must cover them: otherwise an edit to
        // the sibling alone looks unchanged and the link or image stays stale.
        const identity = trackIdentity
          ? bindingIdentity(target, transformed, data.fields, transaction.locale)
          : undefined;
        const last = state.lastAppliedIdentity.get(target.element);
        if (
          !transaction.forceRender &&
          deps.skipUnchanged &&
          identity !== undefined &&
          last === identity &&
          !transaction.invalidated.has(fieldName)
        ) {
          state.skippedUnchangedCount += 1;
          continue;
        }
        state.markUnsettled(target);
        const update: ScheduledUpdate = {
          target,
          value: transformed,
          allFields: data.fields,
          revision: transaction.revision,
          ...(lateBindings ? {} : { data }),
          valueIdentity: identity,
        };
        deps.scheduler.schedule(update);
        scheduled += 1;
      }
    }
    if (indexed && ownerKeys !== null) {
      const skipped = deps.cache.countInScope(ownerKeys) - visitedInScope;
      if (skipped > 0) state.skippedUnchangedCount += skipped;
    }
    if (!lateBindings && trackIdentity && deps.transformValue === undefined) {
      state.lastScheduledScope = scopeKey;
      state.lastScheduledLocale = transaction.locale;
    }
    if (!lateBindings) {
      diagnoseOrphanFields(
        deps,
        state.warnedOrphanFields,
        transaction.rawData,
        transaction.locale,
        ownerKeys,
      );
    }
    if (!isCurrent()) return;
    if (plan !== null && plan.boundaries.length > 0) {
      for (const boundary of plan.boundaries) transaction.fragmentBoundariesRun.add(boundary);
      transaction.pendingFragments += plan.boundaries.length;
      void this.strategies.runFragments(transaction, data, plan);
    }
    if (lateBindings || !isCurrent()) return;
    // Islands consume the snapshot, not fragment markup. Only completion and
    // reveal wait for pending requests or a synchronously scheduled fallback.
    if (scheduled === 0) {
      if (transaction.pendingFragments === 0 && deps.scheduler.pendingCount === 0) {
        state.complete(transaction);
        revealPending(deps, state, transaction);
      }
      notifyIslands(deps, this.navigationReplay, transaction, data);
    }
  }

  /**
   * A server render — the route, or a fragment boundary — replaced markup
   * without the stamps a guess lives by; look for the baseline's guesses
   * again, and for nothing else (ADR 0014).
   */
  private restoreGuesses(transaction: UpdateTransaction, data: PayloadLivePreviewData): void {
    const { deps, state } = this;
    if (deps.autoBind === 'off' || state.autoBindGuesses === null) return;
    const binder = autoBinder();
    if (binder === undefined) return;
    const scope = ownerKeysForUpdate(deps, state, transaction, data.fields);
    binder.restoreUniqueBindings(deps, state, data.fields, transaction.locale, scope, () =>
      state.isCurrent(transaction),
    );
  }

  /** Scheduler callback after every flush, including one that applied nothing. */
  onFlush(stats: FlushStats): void {
    afterFlush(this.deps, this.state, this.strategies, this.navigationReplay, stats);
  }

  /**
   * Scroll one field's bound element into view; the admin-focus path (tier 2)
   * names a field, so it takes the first binding — a focus message carries no
   * document identity to choose between several.
   */
  revealField(fieldName: string): ReturnType<typeof revealBinding> {
    const target = this.deps.cache.get(fieldName)?.[0];
    return target === undefined ? 'no-element' : revealBinding(this.state.revealer, target);
  }

  /** Payload saved the document; a route rendered from the older save may render again. */
  documentSaved(): void {
    refreshAfterSave(this.strategies);
  }
}
