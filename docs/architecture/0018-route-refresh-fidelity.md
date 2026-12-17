# Snapshot-free route refreshes report partial fidelity

**Status:** Accepted • **Date:** 2026-09-24

This record supplements ADR 0011's route strategy and ADR 0004's local
reapply rule. It does not add a snapshot transport or change route ownership.

## Context

`createRouteStrategy()` has two successful paths. It either fetches the current
URL with a same-origin GET and morphs that HTML, or awaits a refresh function
registered by the host framework. Neither call receives the accepted live
preview document. A server may render a saved draft, published data, or data
made current through an independent preview session, but this strategy cannot
tell which one it received.

The runtime does know the accepted document in its own process. After a route
render it rebuilds the binding cache and reapplies that document. This restores
reachable scalar and structural bindings, but it cannot recreate conditional
markup, derived server values, an unbound section, or other output whose server
renderer never saw the unsaved revision. Calling the whole result current would
therefore be a fidelity claim the built-in strategy cannot prove.

## Options considered

1. **Report the existing route render as partial.** Keep the GET and host
   refresh, then expose that their data source was not proven to contain the
   current unsaved revision. This is bounded and requires no new credential or
   server state.
2. **Send the accepted snapshot to a route renderer.** This could produce the
   missing conditional and derived output, but only with request authorization,
   revision identity, byte and entry limits, expiry, cleanup, and a defined
   multi-instance story. A bodyless route GET is not that protocol.
3. **Use an authorized preview session.** The page renderer could read current
   server-side preview state without carrying fields in every request. That
   needs a separate lifecycle for entry proof, session scope, expiry, replay,
   and revocation.

The second and third options can provide full unsaved fidelity, but both depend
on authorization and capacity decisions outside this change. For 2.1 the first
option is the smallest truthful contract.

## Decision

`RouteOutcome` gains `partial`. The built-in `createRouteStrategy()` returns it
after both successful snapshot-free paths: GET plus morph, and an awaited host
refresh. A custom `RouteStrategy` may return `partial` for the same limitation.

`refreshed` remains valid and keeps its existing runtime behavior. It is now an
explicit assertion by a custom strategy that its renderer knew the current
unsaved revision. Existing custom strategies need no source change.

The runtime treats `partial` as a successful route render. It resets applied
value identities, restores auto-binding guesses, rebuilds the cache, reapplies
the accepted document, and emits the existing route and patch batches. It also
increments `inspect().route.partial`; that counter is a subset of
`inspect().route.refreshes`. A route batch reports work completed, not that
every server-derived part of the document is current.

## Consequences

- Bound unsaved values still return after the route render. The local reapply
  path does not change.
- Conditional, derived, unbound, and server-owned output may remain saved-only
  after a built-in refresh. Inspection now says so.
- Existing custom strategies that return `refreshed` keep working and report no
  partial refreshes. Authors should return `partial` when their renderer cannot
  prove it used the current unsaved revision.
- Consumers with an exhaustive `RouteOutcome` switch must handle the new
  `partial` member when upgrading to 2.1.
- A future bounded snapshot transport or preview session remains additive. It
  must not silently turn this partial contract into a full-current claim.

## Owner-scoped route planning (2026-09-28)

Under `scopeBindingsByOwner` an update reaches only what the document it names
owns, but the route planner still received the whole page: a
`data-payload-strategy="route"` marker or a route binding another document
owns asked for a refresh of this document's edit, one more request of the
route for nothing the editor could see (PHD-02). `RouteStrategy.plan` now
receives a third argument, a `RoutePlanContext` whose `inScope(element)` says
whether an element belongs to the update; it is `true` everywhere while
scoping is off. `createRouteStrategy()` skips markers outside the scope, and
the runtime's own route-binding check applies the same owner rule. A planner
with two parameters keeps working and plans for markers of every document, as
before. The late-binding path already checked owners.
`tests/unit/core/route-owner-scope.test.ts` and
`tests/e2e/specs/route-owner-scope.spec.ts` pin it; the native case asked for
one route request on the previous source in three browsers and none now.

## Addendum (2026-10-25): a saved-only render renders again on the save

A partial render shows the saved document, and nothing asked for the route
again once the document was saved: an unbound field kept its old value in the
preview until the next change in the form. Payload posts
`payload-document-event` after every save, the autosave included, and only once
the save has landed. When the route was last rendered `partial` for a revision,
the runtime now runs the route strategy once more on that event and reapplies the
current revision onto the fresh markup. The render the save asked for does not
arm the next one, so a second save with nothing new in between asks nothing; a
full (`refreshed`) render or a new route starts clean. The render is still
reported as `partial`: the strategy cannot prove that the save held the newest
revision. Payload 2 posts no document event, so nothing changes there.
`tests/unit/core/route-after-save.test.ts` pins the runtime and
`tests/e2e/specs/unbound-route-fallback.spec.ts` the browser path, in Chromium,
Firefox and WebKit.

## Addendum (2026-10-28): what a route-bound path and a navigation ask for

A route-bound element on a path inside a field never asked for a refresh:
`data-payload-strategy="route"` on `layout.1.note`, or a `<head>` binding of
`meta.title`. Both planners compared the element's path with the top-level
names the diff produces. They now receive the touched fields together with the
paths inside them that route-bound elements name and that changed. A path
changes with its field; under `subfieldCoverage: 'declared'`, which keeps the
previous message, only when the value at the path changed. A custom planner
that reads top-level names sees them as before.

The replay after `refreshAfterNavigation()` asked for a refresh that could
bring nothing. It counts every field as changed, so on a route that binds little
of the document every field was an unbound change, and the route the
navigation had just rendered was fetched again: measured on a site about 35 ms
after the swap, replacing what the host had added since. The replay is now
answered like a partial render: no refresh, and the next save renders the
route. A route marker still refreshes after a navigation.
`tests/unit/core/route-nested-paths.test.ts` and
`tests/unit/core/route-after-save.test.ts` pin both.

## Addendum (2026-11-30): what a page loaded in the middle of a session asks for

The connection's first message is the baseline: every field counts as changed
on it, so an unbound field in it was no edit, and a save that followed asked
for nothing. That holds for a preview the admin has just opened, whose first
message is the document the page was rendered from. It does not hold for a
frame that loads again while the editor works. Payload's admin posts the
document when its form changes and not when the frame loads a second time, so
the new document's first message is the editor's next edit. Measured against
the admin of Payload 3.92.1 in a Next.js application, in development and in
production mode, in Chromium, Firefox and WebKit: after the frame loaded
itself again, a select the page does not bind kept its saved value on the page
through the autosave, until the change after it. A router that answers a
failed refresh by loading the document (Next.js: "Falling back to browser
navigation") leaves the same page behind, and so does a full-page navigation
inside the frame.

The runtime cannot tell the two first messages apart: neither carries which
save the page was rendered from. So the first message is now answered like the
replay after a navigation. It reports nothing and refreshes nothing, and where
the page has a field it does not bind, under `subfieldCoverage: 'declared'` a
path inside a group as well, the next save renders the route once. The price
is one render after the first save of every load, also where the page was
current; a page that binds every field of the document asks for none, and so
does one under `onUnfaithfulPatch: 'warn'` or `'ignore'`.

The load of a frame and the autosave of the edit before it race. Replayed with
a clock against a development server, in one run of three the save's event and
the frame's first message arrived in the same task: the event found no revision
to render for. A save reported before the first message is rendered is
therefore kept, and the first message of a page that has a field it does not
bind renders the route for it at once. A save reported before the new
document's runtime listens is heard by neither document; that page follows
with the next save.

Payload's panel posts the same event when it becomes ready, a save or not: a
moment after its first message on every load in the admin, the second message
of each session in `tests/fixtures/wire-corpus`. Taken for a save, it fired the
render the first message had just armed. Measured on 2026-11-30 with the
published 3.0.0-rc.2 against the admin of Payload 3.92.1: three loads with
nothing edited rendered the route three times, and the first save after each
rendered nothing. The panel names the last save of its admin session in every
message (`externallyUpdatedRelationship`, `null` until there is one), and a
save alone moves that name. So a document event is a save where the name has
moved since the last event that was one. What the first message names is where
the count starts, unless it is the previewed document's own save: the frame
may have loaded before that save landed, which is the race above. The price of
that exception: a preview opened again in an admin session that has saved the
document renders the route once at the load. A sender that names no saves in
its messages is taken at its word, as before.

The render a save asks for now counts as the refresh of the revision it lands
on. Without that the re-apply of a first message or of a navigation's replay
armed the next save again: after a navigation every later save rendered the
route until the next edit, which the paragraph above this addendum's
predecessor ("does not arm the next one") had promised for an edit alone.
`tests/unit/core/route-after-save.test.ts` pins both.

## Addendum (2026-12-15): an edit that comes while Payload saves

Payload's autosave waits until the form has been still for its interval, saves
what the form holds then, and saves again when the form changed while the
request ran. Its `payload-document-event` names no revision. A rich-text field
hands its last keys to the form a moment late, so the end of a typed sentence
can reach the form after the save has started. The route then rendered the
first save, and the render that save asked for did not arm the next one: the
second save, which held the end of the sentence, rendered nothing, and the
preview kept the older text until the next edit. Measured on 2026-12-15 with
Payload 3.94.2, Astro 7.5.1 and an autosave interval of 375 ms, a sentence typed
at the end of a rich-text field: the end stayed out in 2 of 6 runs of 3.0.1
without auto-binding, and in 3 of 8 runs with it (1 of 3 on 3.0.0, 2 of 5 on
3.0.1). Every failed run that logged its requests had taken two saves in that
step.

The runtime cannot tell whether an edit is in the save that was reported. So
the render a save asks for now arms the next save where an unbound edit asked
for the route since the last save's render landed, this render's time in
flight included. The save after that renders the route once more, and a third
save with nothing new in between renders nothing. The price is one server
render at the next save after such an edit, also where that save holds only
bound fields or nothing new.

A save's render that the strategy's minimum interval holds back (LP0805) runs
when the window closes. A newer revision used to take it over as a debt, and
under `routeStrategy: 'after-save'` that debt waited for a save that had
already been reported. Payload posts its form once more after a save, so a save
that landed less than a second after the last render met this. The render a
save asks for shows what the server saved, which belongs to no revision, so a
newer revision now leaves it to run, and it runs for the revision current when
the window closes, which the strategy's context then names. Any later refresh
replaces it, a save's or an edit's, and a strategy that asks for its trailing
run only after the runtime took its refresh's outcome, or once the refresh
was aborted (by a newer refresh, a navigation or a stop), its abort listeners
included, is not run again. A request made in the turn its promise settles,
before the runtime resumes, still counts as the refresh's own: the runtime
cannot observe the settlement earlier, and such a request is the refusal
with its trailing run that the strategy would otherwise make before
returning.

With both changes the end of the sentence was shown in 12 of 12 runs with
auto-binding and in 4 of 4 without it. Eight of those runs took two saves in
that step and showed the end 1705 to 1730 ms after the last key.
`tests/unit/core/route-waits-for-the-save.test.ts` and
`tests/unit/core/route-after-save.test.ts` pin both, and
`tests/e2e/specs/unbound-route-fallback.spec.ts` the three renders in Chromium,
Firefox and WebKit.

## Addendum (2026-12-17): Astro's swap ends the route's work

Astro swaps the next route's content in (`astro:after-swap`) before it commits
it (`astro:page-load`), and the runtime forgot the work of the route being left
only at the commit (ADR 0004 §10). A save the admin reported in between found
the next save still armed, by an edit made on the page that was left or, since
the addendum of 2026-12-15, by an edit made while Payload saved, and started
the render that page had asked for against the next page's markup before the
commit read it; a save's render the strategy's window held back ran there as
well, and a first message still waiting for its population could, once it
came, start the render an earlier save had asked for. The swap now drops that
work: the save it armed, a save's render a window holds back, a refresh in
flight and the update still under way, which counts as superseded. The commit
then rescans and replays the last accepted message as before.
`tests/unit/core/route-waits-for-the-save.test.ts` pins the seven cases, two
of them with a message after the swap,
and `tests/unit/core/navigation-lifecycle.test.ts` that
the swap reaches the runtime before the commit, and
`tests/integration/runtime-preview-context.test.ts` that the inline bootstrap
hands it on.
