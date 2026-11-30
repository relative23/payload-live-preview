/**
 * Reads `externallyUpdatedRelationship` as an edge, not as a level. Payload's
 * panel fills the field from `useDocumentEvents().mostRecentUpdate`, a state
 * that every save of the previewed document raises and that nothing ever
 * clears, so the same event repeats in every message for the rest of the
 * session. Two questions make it news again: has the event changed since the
 * last one, and does it name a document other than the one on this page. The
 * same edge says whether a `payload-document-event` reports a save or only
 * the panel becoming ready.
 */

import type {
  PayloadDocumentEventDetail,
  PayloadLivePreviewMessage,
} from '@/runtime/types/payload-protocol';
import { readDocumentId } from '../bindings/binding-owner';

/**
 * Whether the event names a document other than the one this message previews.
 * A message that says which document that is settles it in both directions;
 * one that does not is taken at the event's word, because the repeat is
 * already handled by the identity and one re-render costs less than a drawer
 * edit the page never shows.
 */
function namesAnotherDocument(
  event: PayloadDocumentEventDetail,
  message: PayloadLivePreviewMessage,
): boolean {
  const previewedSlug = message.globalSlug ?? message.collectionSlug;
  if (typeof previewedSlug !== 'string' || event.entitySlug !== previewedSlug) return true;
  // The same entity. A global holds one document, so the event is its own
  // save; a collection is proven different only when both ids are known and
  // differ.
  const id = readDocumentId(event);
  const previewedId = readDocumentId(message.data ?? {});
  return id !== undefined && previewedId !== undefined && id !== previewedId;
}

/**
 * Whether the revision a new one supersedes still owes the page a drawer edit.
 *
 * The edit is news on exactly one message, and the panel posts the repeat in
 * the same burst: it supersedes the revision that carried the edit before the
 * server's populated answer arrives, so that answer is dropped, and the repeat
 * asks for nothing itself. The obligation passes to whoever supersedes it and
 * stops at the revision that completes.
 */
export function owesForceRender(
  previous: { readonly forceRender: boolean; readonly completed: boolean } | null,
): boolean {
  return previous !== null && previous.forceRender && !previous.completed;
}

/** A fully read candidate whose identity can be committed after the revision gate. */
export interface RelationshipInspection {
  /** `undefined` where the message names no event yet: the panel's `null`. */
  readonly identity: string | undefined;
  readonly edit: PayloadDocumentEventDetail | null;
  /** The event is the previewed document's own save. */
  readonly own: boolean;
}

/** Remembers the last document event the panel sent, so its repeats are one event. */
export class RelationshipTracker {
  /**
   * Identity of the last event seen. Not `id` alone: a global's save carries
   * none, and an identity that required one would read every global save as a
   * new document.
   */
  private lastIdentity: string | undefined = undefined;
  /**
   * The identity a `payload-document-event` last stood for as a save; `false`
   * while the sender has named none of its saves. Payload's panel names them
   * from its first message on, with `null` until one is reported in that
   * admin session.
   */
  private saved: string | undefined | false = false;

  /**
   * The edit this message brings that the page has not acted on yet: a changed
   * event about another document. `null` for the repeat, for the previewed
   * document's own save and for a message that names none; no inspection at
   * all for a message without the field.
   */
  inspect(message: PayloadLivePreviewMessage): RelationshipInspection | null {
    const event = message.externallyUpdatedRelationship;
    if (event === undefined) return null;
    if (typeof event !== 'object' || event === null) {
      return { identity: undefined, edit: null, own: false };
    }
    const identity = JSON.stringify([event.entitySlug, readDocumentId(event), event.updatedAt]);
    const isNew = identity !== this.lastIdentity;
    const own = !namesAnotherDocument(event, message);
    return { identity, edit: isNew && !own ? event : null, own };
  }

  /**
   * Claim an inspection only after its revision is still current. Reading the
   * candidate may run synthetic accessors, so mutating in `inspect` would let
   * a stale outer message overwrite the identity a reentrant message set.
   */
  commit(inspection: RelationshipInspection): PayloadDocumentEventDetail | null {
    const { identity } = inspection;
    // What the first message names is old news, unless it is the previewed
    // document's own save: the page may have been rendered before that one.
    if (this.saved === false) this.saved = inspection.own ? undefined : identity;
    if (identity === undefined) return null;
    const isNew = identity !== this.lastIdentity;
    this.lastIdentity = identity;
    return isNew ? inspection.edit : null;
  }

  /**
   * Whether the `payload-document-event` that arrived reports a save. Payload's
   * panel posts one whenever it becomes ready as well, a moment after its
   * first message on every load, and a save alone moves the event its
   * messages name. A sender that names none is taken at its word.
   */
  reportsSave(): boolean {
    const { saved } = this;
    if (saved === false) return true;
    this.saved = this.lastIdentity;
    return saved !== this.lastIdentity;
  }
}
