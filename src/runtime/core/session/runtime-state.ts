/**
 * What the runtime owns for its lifetime (`RuntimeDeps`) and what changes as it
 * runs (`RuntimeState`). Both are shared by the pipeline collaborators.
 */

import type {
  PayloadLivePreviewData,
  PayloadLivePreviewMessage,
} from '@/runtime/types/payload-protocol';
import type { EventEmitter } from '@events/emitter';
import type { SanitizerPolicyMode } from '@security/sanitizer';
import type { A11yAnnouncer } from '../bindings/a11y';
import type { AutoBindMode, KeptGuesses } from '../bindings/auto-bind';
import type { ElementCache } from '../bindings/cache';
import type { DataMerger } from '../merge/data-merger';
import type { UnfaithfulPatchMode, UnfaithfulReport } from '../update/fidelity';
import type { HydrationMode, HydrationState } from '../hydration/hydration';
import { FieldChangeTracker } from '../update/field-changes';
import { MergeNeed } from '../merge/merge-need';
import type { MessageBus, MessageRevision } from '../protocol/message-bus';
import type { ObserverManager } from '../bindings/observers';
import { ProtocolTracker } from '../protocol/protocol-tracker';
import { RelationshipTracker } from '../protocol/relationship-tracker';
import { FieldRevealer } from '../bindings/reveal';
import { RevealLedger } from '../bindings/reveal-ledger';
import { RevisionDisplayLedger } from '../update/revision-display';
import type { RuntimeOptions } from './runtime-options';
import type { ConnectionState, HeartbeatTimer } from './state';
import type { SubfieldCoverage } from '../update/subfield-coverage';
import type { StrategyHandlers } from '../strategies/strategies';
import type { CachedElement, FieldRenderer, RichTextRenderer } from '../types';
import type { FlushStats, UpdateScheduler } from '../update/update-scheduler';

/** One accepted message on its way to the DOM. See ADR 0004. */
export interface UpdateTransaction {
  readonly revision: MessageRevision;
  readonly message: PayloadLivePreviewMessage;
  /** Raw fields captured once when the data-bearing update or replay was accepted. */
  readonly rawData: Record<string, unknown>;
  readonly locale: string | undefined;
  readonly receivedAt: number;
  /** A save in another document may change populated values only, so render everything. */
  readonly forceRender: boolean;
  /** Whether this transaction came from a newly accepted remote message and contributes to revision counters. */
  readonly countsAsUpdate: boolean;
  /** Latest raw or populated data this revision rendered, retained for late streamed bindings. */
  renderData: PayloadLivePreviewData | undefined;
  /** Fragment boundaries already handed to the strategy for this revision. */
  readonly fragmentBoundariesRun: WeakSet<Element>;
  /** Top-level fields whose value changed since the previous message, plus their dependents. */
  touched: ReadonlySet<string>;
  /** Changed and invalidated fields for binding scheduling, kept on refined merges too. */
  changedFields: ReadonlySet<string>;
  /** The connection's first message, where every field counts as changed. */
  baseline: boolean;
  /** The first message after a router commit or a restore: every field counts as changed, on markup the server just rendered. */
  navigated: boolean;
  /** Dependents of changed fields; re-applied even when their own value is unchanged. */
  invalidated: ReadonlySet<string>;
  /**
   * First binding whose value changed; revealed once its write landed. The
   * binding itself, not its field name: several documents on one page share
   * field names, and only this one belongs to the edited document.
   */
  revealTarget: CachedElement | undefined;
  /**
   * Identities the reveal ledger will record once this revision reaches its
   * reveal point — not before. A revision superseded on the way there never
   * revealed, so the ledger must still show the previous value: the message
   * that supersedes it is then the one that owes the reveal.
   */
  revealIdentities: [key: string, identity: string][];
  pendingFragments: number;
  routeRefreshed: boolean;
  cancelled: boolean;
  /** Terminal: the scheduled writes reached the DOM (or there were none). */
  completed: boolean;
}

export interface RuntimeDeps {
  readonly emitter: EventEmitter;
  readonly cache: ElementCache;
  readonly observers: ObserverManager;
  readonly scheduler: UpdateScheduler;
  readonly bus: MessageBus;
  readonly connection: ConnectionState;
  readonly heartbeat: HeartbeatTimer;
  readonly renderers: Readonly<Record<string, FieldRenderer>>;
  readonly resolveRenderer: NonNullable<RuntimeOptions['resolveRenderer']>;
  readonly transformValue: RuntimeOptions['transformValue'];
  readonly renderRichText: RichTextRenderer | undefined;
  readonly internalLinkPattern: string | undefined;
  readonly routeAfterSave: boolean;
  readonly routeLentOnly: boolean;
  readonly sanitizerPolicy: SanitizerPolicyMode | undefined;
  readonly root: Document | Element;
  readonly readyTargets: () => readonly string[];
  readonly sendReady: (origins: readonly string[]) => void;
  readonly onHeartbeatTimeout: RuntimeOptions['onHeartbeatTimeout'];
  readonly log: (...args: unknown[]) => void;
  readonly warn: (...args: unknown[]) => void;
  readonly a11y: A11yAnnouncer | null;
  readonly merger: DataMerger | null;
  /** The server the merger reads from: where a media path in a populated document points. */
  readonly serverURL: string | undefined;
  /** How long a burst of messages may share one merge; the scheduler's debounce window. */
  readonly mergeWindowMs: number;
  readonly scopeBindingsByOwner: boolean;
  /** ADR 0022: whether one bound descendant covers a group, or each changed path needs its own. */
  readonly subfieldCoverage: SubfieldCoverage;
  readonly lockedOrigin: () => string | undefined;
  readonly skipUnchanged: boolean;
  readonly dependencies: Readonly<Record<string, readonly string[]>>;
  readonly strategies: StrategyHandlers;
  readonly revealEditedField: boolean;
  /** What to do about a patch the runtime knows cannot match the server's render. */
  readonly onUnfaithfulPatch: UnfaithfulPatchMode;
  /** Whether the first message is searched for bindings by value (ADR 0014). */
  readonly autoBind: AutoBindMode;
  /** The framework whose first commit the start waits for (ADR 0015); `undefined` on a page that declared none. */
  readonly hydration: HydrationMode | undefined;
}

export class RuntimeState {
  started = false;
  /** Set by `suspend()`; lets `destroy()` finish a suspended instance. */
  suspended = false;
  /** Cancels a startup still waiting — for `DOMContentLoaded`, or for the framework's first commit (ADR 0015). */
  deferredStart: (() => void) | null = null;
  /** How far the wait for hydration got; `idle` on a page that declared none. */
  hydration: HydrationState = 'idle';
  activeUpdate: UpdateTransaction | null = null;
  locale: string | undefined = undefined;
  updateCount = 0;
  supersededCount = 0;
  completedCount = 0;
  skippedUnchangedCount = 0;
  lastFlush: FlushStats | null = null;
  readonly absentFields = new Set<string>();
  readonly warnedOrphanFields = new Set<string>();
  readonly warnedStrategy = new WeakSet<Element>();
  warnedUnattributableMessage = false;
  warnedVisibilityGate = false;
  warnedFragmentFallback = false;
  /** LP0809 is reported once: every later island would fail for the same page-level reason. */
  warnedIslandStart = false;
  /** LP0808 is said once: escalation was asked for and nothing on the page can do it. */
  warnedEscalationUnavailable = false;
  /** LP0503 is reported once: a drifting sender repeats the same shape on every keystroke. */
  warnedProtocolShape = false;
  /** The value each element that fell short was last reported or handed over with, and when (`fidelity.ts`). */
  readonly reportedUnfaithful = new WeakMap<Element, UnfaithfulReport>();
  /** Bindings whose first write has already been held against what the template printed (LP0412). */
  readonly checkedServerFormat = new WeakSet<Element>();
  /** The rows each binding on an index path last stood in (`moved-rows.ts`). */
  readonly rowsOfBinding = new WeakMap<Element, string>();
  /** Bindings this revision could not patch faithfully, drained by the flush that escalates them. */
  unfaithfulPatches: CachedElement[] = [];
  /** Every binding ever reported unfaithful, and how many of them a strategy was handed; `inspect().fidelity`. */
  unfaithfulCount = 0;
  escalatedCount = 0;
  readonly unfaithfulFields = new Set<string>();
  /** What the one auto-binding search cost, for `inspect()`; `undefined` until it ran. */
  autoBindSearchMs: number | undefined = undefined;
  /** What that search bound, looked for again after a route refresh (ADR 0014); `null` until it ran. */
  autoBindGuesses: KeptGuesses | null = null;

  /**
   * Whether the first message refused for coming from the wrong window has been
   * reported. `eventSourcePolicy` flipped from `'any'` to `'parent-or-opener'`
   * in 2.0, so a 1.x arrangement that posts from anywhere else stops working on
   * upgrade — silently, because a refusal only reaches the debug log.
   */
  warnedForeignSource = false;
  /** Identity of the value each element last applied; reset when the markup is re-rendered. */
  lastAppliedIdentity = new WeakMap<Element, string>();
  /** Scope signature of the last completed binding pass; `null` forces a full pass. */
  lastScheduledScope: string | null = null;
  /** Message locale of the last completed binding pass; a change forces a full pass. */
  lastScheduledLocale: string | undefined = undefined;
  /** Bound field names per owner whose elements do not all hold a current applied identity. */
  readonly unsettledByOwner = new Map<string | undefined, Set<string>>();
  /** The next full snapshot follows a router commit, not the initial server baseline. */
  navigationReplayPending = false;
  /** New bindings streamed into the current navigated document receive its latest accepted data. */
  navigationBindingReplay = false;
  /** What each owned field was last seen with, for the reveal decision only. */
  readonly revealLedger = new RevealLedger();
  /** How completely the page shows the latest accepted revision (ADR 0023). */
  readonly display = new RevisionDisplayLedger<UpdateTransaction>();
  readonly fragmentStats = { rendered: 0, failed: 0, superseded: 0 };
  readonly routeStats = { refreshes: 0, partial: 0, failed: 0, refused: 0, loopStopped: 0 };
  /**
   * Every fragment batch still rendering, with the boundaries it has not
   * settled yet; streamed bindings can start more than one per revision.
   */
  readonly fragmentControllers = new Map<AbortController, ReadonlySet<Element>>();
  routeController: AbortController | null = null;
  /** The trailing run a refused refresh asked for; at most one, and always the newest. */
  routeRetry: ReturnType<typeof setTimeout> | null = null;
  /**
   * The trailing run in `routeRetry` renders for a save. It shows what the
   * server saved, which is no revision's, so a newer revision leaves it be.
   */
  routeRetryForSave = false;
  /**
   * A trailing run a newer revision took over before it ran. That revision
   * plans from its own diff, which no longer names the field the older one
   * changed, so the debt is carried here until a refresh runs. A refresh
   * already running is not owed: it lands for the newer revision.
   */
  routeRefreshOwed = false;
  /**
   * The route was last rendered from the saved document for a revision holding
   * edits that render could not show (`partial`, ADR 0018): the next save, which
   * puts them on the server, renders it again.
   */
  routeAwaitsSave = false;
  /**
   * An unbound edit asked for the route since a save's render last landed.
   * Payload's event names no revision: an edit that came while Payload saved is
   * in its next save, so the render this save asked for waits for that one too.
   */
  routeEditedSinceSave = false;
  /**
   * Payload reported a save before the page's first message was rendered.
   * Nothing could say then whether the page has a field it does not bind, so
   * that message answers the save. It is read by a first message alone, and a
   * runtime renders one, so it is never taken back.
   */
  savedEarly = false;
  /**
   * Boundaries a newer revision cut short before they settled: the same debt,
   * per boundary, settled when a render of the boundary starts.
   */
  readonly fragmentsOwed = new Set<Element>();
  readonly readyTimers: ReturnType<typeof setTimeout>[] = [];
  readonly revealer = new FieldRevealer();
  readonly changes = new FieldChangeTracker();
  readonly merges = new MergeNeed();
  readonly protocol = new ProtocolTracker();
  readonly relationships = new RelationshipTracker();

  /** Read through a method: TypeScript keeps a narrowed `started` across the calls that can flip it. */
  isRunning(): boolean {
    return this.started;
  }

  /** Whether `transaction` may still touch the DOM; re-checked after every reentrant callback. */
  isCurrent(transaction: UpdateTransaction): boolean {
    return this.started && this.activeUpdate === transaction;
  }

  complete(transaction: UpdateTransaction): void {
    // Asked again after a refresh re-applies it: only then is a refused route settled.
    this.display.requestSettle(transaction);
    if (transaction.completed) return;
    transaction.completed = true;
    if (transaction.countsAsUpdate) this.completedCount += 1;
  }

  /** Reset applied identities and incremental-index bookkeeping (navigation, route refresh, release). */
  resetAppliedIdentities(): void {
    this.lastAppliedIdentity = new WeakMap();
    this.lastScheduledScope = null;
    this.lastScheduledLocale = undefined;
    this.unsettledByOwner.clear();
  }

  markUnsettled(target: Pick<CachedElement, 'owner' | 'fieldName'>): void {
    let fields = this.unsettledByOwner.get(target.owner);
    if (fields === undefined) {
      fields = new Set();
      this.unsettledByOwner.set(target.owner, fields);
    }
    fields.add(target.fieldName);
  }

  settleElement(cache: ElementCache, target: CachedElement): void {
    const fields = this.unsettledByOwner.get(target.owner);
    if (fields === undefined) return;
    for (const entry of cache.get(target.fieldName) ?? []) {
      if (entry.owner === target.owner && !this.lastAppliedIdentity.has(entry.element)) return;
    }
    fields.delete(target.fieldName);
    if (fields.size === 0) this.unsettledByOwner.delete(target.owner);
  }

  syncUnsettled(cache: ElementCache): void {
    this.unsettledByOwner.clear();
    for (const entry of cache.values()) {
      if (!this.lastAppliedIdentity.has(entry.element)) this.markUnsettled(entry);
    }
  }

  addUnsettledInScope(ownerKeys: readonly string[] | false, out: Set<string>): void {
    if (ownerKeys === false) {
      for (const fields of this.unsettledByOwner.values()) {
        for (const field of fields) out.add(field);
      }
      return;
    }
    for (const owner of ownerKeys) {
      const fields = this.unsettledByOwner.get(owner);
      if (fields === undefined) continue;
      for (const field of fields) out.add(field);
    }
  }

  /** A new route or session starts clean: no refresh or boundary render is owed to it. */
  forgetOwedWork(): void {
    this.routeRefreshOwed = false;
    this.routeAwaitsSave = false;
    this.routeEditedSinceSave = false;
    this.fragmentsOwed.clear();
  }

  /**
   * A newer revision supersedes the older one's revision-bound work: boundary
   * renders carry its fields, and a trailing refresh runs for the revision that
   * asked. Both become debts the newer revision settles, because its message
   * carries the older one's values too while its own diff no longer names them
   * (PHD-07). The route refresh in flight is not revision-bound — it renders
   * the server's view of the route — so it runs on and lands for whichever
   * revision is current then; only a refresh of that revision's own replaces it.
   */
  supersedeStrategies(): void {
    if (this.routeRetry !== null && !this.routeRetryForSave) {
      clearTimeout(this.routeRetry);
      this.routeRetry = null;
      this.routeRefreshOwed = true;
    }
    for (const [controller, unsettled] of this.fragmentControllers) {
      for (const boundary of unsettled) this.fragmentsOwed.add(boundary);
      controller.abort();
    }
    this.fragmentControllers.clear();
  }

  /** The route being left owes nothing more and has nothing under way, its route refresh included. */
  leaveRoute(): void {
    this.abortStrategies();
    this.forgetOwedWork();
  }

  /** Abort all strategy work, the route refresh included: a navigation, a lost connection or a stop. */
  abortStrategies(): void {
    this.routeRetryForSave = false;
    this.supersedeStrategies();
    const route = this.routeController;
    this.routeController = null;
    route?.abort();
  }
}
