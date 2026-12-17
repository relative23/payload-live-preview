# ADR 0008 — Keyed morph: what it keeps, what it never crosses

**Status:** Accepted • **Date:** 2026-08-27 (written before the first morph commit)

## Context

Structural array updates (`data-payload-structural`) reconcile a container's
children against the array the admin sent: keyed by each item's `id`, with
nested slots transplanted into re-rendered items. Through 1.2.0 an item whose
value changed was re-rendered from its template and swapped in with
`replaceWith()`. That is correct for markup and wrong for everything the
markup had accumulated: focus and text selection inside the item, scroll
position of an overflowing item, a playing `<video>`, an open `<details>`,
form state, event listeners the site attached, and — worst — the internal
state of a custom element or a hydrated framework island that happened to
live inside the item.

The 1.3.0 plan asked for a conservative keyed morph that preserves node
identity where the old and new markup are compatible, and asked this record
to say, before the code existed, what the morph will **never** cross.

## Decision

### 1. Retain, never copy

The morph keeps live nodes and edits them toward the rendered markup. It
never copies listeners, state or properties from one node to another;
whatever a retained node carries — listeners, `value`, `scrollTop`,
playback, an open disclosure — survives because the node does. A node the
morph cannot retain is replaced, and its state is lost the way it always was.

Retention keeps a node's _state_, but a keyed **move** is still a remove and
re-insert, which blurs a focused element and drops its selection. The morph
therefore captures the active element inside the subtree before editing and
restores focus and selection afterwards if it was reinserted; editing in
place, the common case, never reaches that path.

### 2. Compatibility is structural, not semantic

Two elements are compatible when they have the same tag name and namespace
and neither is a boundary (§4). Keys decide the pairing of children:
`data-payload-key` on item roots and `data-payload-nested-key` on nested
slots; unkeyed children pair positionally within their parent, since
2026-12-14 in the way [section 11](#11-siblings-without-a-key-pair-in-order-2026-12-14)
describes. A keyed child never pairs with an unkeyed one.

An attribute counts as a key only when it carries a **non-empty value**. A
boolean marker such as `data-payload-island` is present on every sibling with
the same (empty) value, so treating it as a key made every sibling share one
key and all but the first lose their identity on each update. Such markers
therefore pair positionally, like any other unkeyed child.

Text and comment nodes pair positionally within their kind and are updated in
place when their data differs; a text node is never rewritten into a comment
or the reverse.

Positional pairing **never consumes a live node of another kind**. When the
rendered markup begins with a comment or an indentation text node that the
live tree does not have — the ordinary case when one side is compact and the
other is not, or when SSR hydration markers exist on one side only — the
rendered node is inserted and the live elements keep their identity. The same
holds when a rendered element is an insertion: if the _following_ rendered
node pairs with the live candidate, the live one is kept for it rather than
replaced. A tag change replaces exactly the one live element it applies to.

### 3. Attributes: the CMS controls only what the template names

Attribute synchronisation sets and removes attributes so the live element
matches the rendered one — with one exception. State-bearing attributes
(`open`, `value`, `checked`, `selected`) are touched only when the rendered
element carries them: a template that writes `open` on `<details>` controls
that state from the CMS; a template that does not leaves the visitor's
choice alone. Live properties (`.value`, `.checked`, `.scrollTop`, playback
position) are never written by the morph.

### 4. Boundaries the morph never crosses

The morph retains a boundary element as a whole and does not descend into
it. Boundaries are:

- **Custom elements** — any element whose tag name contains a hyphen,
  protected by default. Add `data-payload-morph` in the template to opt into
  live-preview updates to attributes and server-rendered light DOM; see
  [section 10](#10-custom-element-light-dom-opt-in-2026-10-10) for the
  contract. Their subtree is theirs by default; the morph has no way to know
  what a shadow root or an upgrade callback did with it.
- **Hydrated islands** — `astro-island`, and any element marked
  `data-payload-island`. A framework owns that subtree; patching into it
  corrupts the framework's view of its own DOM. The island bridge
  (the 1.3.0 "island interoperability" item) is the explicit adapter for
  handing data in.
- **`contenteditable`** — a subtree the visitor is editing.
- **Consumer-owned subtrees** — `data-payload-owned`, the opt-out for
  anything the site scripts and the morph cannot see; listeners it cannot
  see are the reason the morph retains rather than copies (§1).

When the rendered markup has a boundary element where the live tree has a
compatible boundary element, the live one stays untouched. When the rendered
markup has a boundary element where the live tree has something else — or
nothing — the rendered boundary is inserted fresh, exactly as a first render
would.

### 5. Keys: missing, duplicate, unstable

- **Missing** — an item without an `id` pairs positionally. This is the 1.x
  behaviour and stays; it is announced once per container (`LP0404`) because
  positional pairing is what makes an insert at the top re-render every row.
- **Duplicate** — two items with the same key: the second and later ones
  pair positionally, and the container warns once (`LP0405`). The morph does
  not guess which duplicate the author meant, and it does not mutate the live
  DOM to disambiguate: the duplicates keep their key attributes and are simply
  not in the key index. (Stripping the attribute from later duplicates, as an
  earlier implementation did, removed markers the page itself relies on.)
- **Unstable** — every key changed while the length did not: the update is
  treated as a full replacement (every item re-rendered), and the container
  warns once (`LP0406`) that the source generates keys per message. Unstable
  keys defeat the morph; they do not break it.

### 6. Measured before it replaces `replaceWith()`

`tests/benchmarks/hot-paths.bench.ts` gains a structural-update case
(100-item list, one item changed; 100 items reordered) measured with
`replaceWith()` and with the morph, on pre-seeded containers so the sample
is the update alone.

Measured 2026-08-27 (jsdom, this machine): one changed item — replace
0.425 ms, morph 0.455 ms (+7 %, about 30 µs); 100 items reordered — replace
0.357 ms, morph 0.361 ms (within noise). The reorder path does not render,
so the morph costs nothing there; the changed-item path pays one attribute
diff and one child walk on top of rendering. That 30 µs is accepted: it is
what keeping focus, selection, playback and listeners costs, and it is an
order of magnitude under the 50 ms debounce that precedes every update.
The rule this record set — "not slower within noise" — was therefore not
met literally and is replaced by the measured budget above; the bench stays
as the trend that keeps it honest. The 300 / 1,000 scenario budgets from
1.5.0 are unaffected (scalar bindings do not go through the morph).

### 7. Proven in browsers

The acceptance gates are browser E2E, not unit tests: node identity across
a keyed move, focus and selection across a structural edit, and a custom
element with internal state across updates — in Chromium, Firefox and
WebKit, on the Astro fixture's `/structural` page.

## Consequences

- Items keep what they accumulated; the surprising loss of focus on every
  keystroke in a structural list is gone.
- Templates that want CMS-controlled `open`/`checked` must say so in the
  template. Templates that relied on `replaceWith()` resetting form state
  no longer get that reset.
- Custom elements and islands inside items are protected by default.
  Custom elements can opt into light DOM morphing (section 10); islands
  receive data through the island bridge.
- Diagnostics `LP0404`–`LP0406` join the code table; `pll doctor` reports
  missing keys on structural containers.

2026-09-17 (2.0.2): `pll doctor` does not report missing keys. Its findings are
`LP0701`–`LP0710` (`src/runtime/core/diagnostic-codes.ts`), and nothing in `src/tools/doctor`
reads `data-payload-key`. A missing, duplicate or unstable key is reported by
the runtime when an update reaches the list, once per container, as `LP0404`,
`LP0405` or `LP0406` (`src/runtime/field-types/structural-array.ts`).

### 8. The contract, pinned (2026-09-19)

Sections 1–5 are now a suite rather than a description. A change to the
engine that moves one of these lines is a change to this record.

- `tests/unit/core/morph-contract.test.ts` — one case per promise, in jsdom,
  where the DOM rules are the browser's: focus and caret through an edit
  beside the focused control, with no blur, and back after a keyed move
  (an input; a textarea with its selection direction); listeners and
  expandos on a retained element; the visitor's form state against a
  template that does not name it (checkbox, radio, select, textarea, a typed
  value under a changed `value` attribute) and the template's `checked`
  reaching the property only while the visitor has not touched the control;
  SVG attributes edited in place with `xlink:href` keeping its namespace, no
  pairing of an element with its namesake in another namespace, HTML inside
  `foreignObject` retained; React and Vue hydration markers on one side only;
  a keyed reorder with inserts and removals; an upgraded custom element kept
  whole (shadow root, private field, attributes, no second
  `connectedCallback`), `astro-island` and `data-payload-island`, every
  `contenteditable` spelling but `"false"`, `data-payload-owned`, and a nested
  fragment whose attributes follow the render while its children stay.
- `tests/unit/property/morph-keyed.property.test.ts` — for any two keyed
  lists, the live container ends up equal to the rendered markup, every key
  that survives keeps its element, and a second morph toward the same markup
  moves nothing; unkeyed lists get the markup and the idempotence; the
  focused input of a surviving key keeps focus and caret.
- `tests/e2e/specs/structural-morph.spec.ts` (§7, extended) — in Chromium,
  Firefox and WebKit: a textarea's typed text and caret across an edit and
  across a keyed move; a chosen option and a ticked checkbox across both,
  with the attributes still the visitor's.

One thing the suite found and this change fixes: the applier that commits a
structural update places retained items itself, and that placement is the
same remove-and-insert a keyed move inside the morph is — but it ran outside
the morph's focus capture, so an editor typing into a control inside an item
the update moved lost focus and caret, in every browser. The applier now
captures the focused element before its commit and restores it afterwards,
with the morph's own pair (`captureFocus`/`restoreFocus`, internal). §1's
promise holds for the move whoever makes it.

Two facts the suite made explicit:

- **A text selection across an edited text node collapses.** The node is
  retained, so the selection still points into the live paragraph, but
  writing `nodeValue` is the DOM's "replace data" over the whole node, and
  that algorithm moves every range boundary inside the replaced span to its
  start. A selection over a sibling the edit did not touch is untouched. This
  is what §1 means by retaining the node and not the offsets; a text diff
  that kept offsets would be an engine change, not a contract change.
- **The CMS can open a `<details>` and cannot close one by leaving `open`
  out.** §3 touches a state attribute only when the rendered element carries
  it, and an omission carries nothing. A template that needs both states
  under CMS control has no way to say so today; that is a 2.1 question
  (a declared state marker), recorded in the private register, not changed
  here.

One thing the suite could not carry into the browser: the strict sanitizer
removes `<svg>` and strips `contenteditable` from an author template, so a
structural item that had either on the server is a drawing or a boundary
live and neither once re-rendered — the morph replaces it under §4's
one-sided rule. That is the sanitizer's policy, not the morph's, and belongs
with the sanitizer corpus (2.1 plan, M3); the fixture page carries neither
and says why.

### 9. Engine and coordinator (2026-09-19)

The 2.1 plan asked for the line between the morph and the rules it obeys to
be drawn, not for a second engine. It runs here:

- **The engine** (`src/runtime/core/bindings/morph.ts`) pairs children by key or by position
  and kind (§2, §11), synchronises attributes with the state exception (§3) and
  keeps focus across a move (§1). It does not know what an island, a custom
  element or a `contenteditable` region is: the subtrees it never enters come
  in as `MorphOptions.boundary`, a predicate.
- **The coordinators** own the rules. `isMorphBoundary` (§4) lives in
  `src/runtime/core/bindings/islands.ts` beside the island attribute it reads and is the
  default the engine falls back to; it is exported as Experimental from
  `/structural` so another coordinator can compose the package rule with its
  own. A supplied `boundary` replaces the default. The structural applier, the
  fragment strategy and the route strategy hand the package predicate in
  explicitly, together with the keys (`data-payload-key`,
  `data-payload-nested-key`) and, for the applier, the nested slots whose
  children stay (`retainChildrenOf`). Which element to morph toward what, and
  when to replace instead, is theirs too.

The contract suite runs the engine under a rule of its own (§8, "the
ownership rule is the coordinator's"): with a rule that owns nothing a custom
element is edited like any element, with the package rule it is left whole,
and a coordinator may own more than the package does. `boundary` is `@beta`
with the rest of `MorphOptions`; `isMorphBoundary` has the same Experimental
class (`/structural`). No path or default changes; a second engine would
implement `morphElement` and be handed the same rule.

The same compatibility rule applies at the engine's root and below it: two
owned elements are retained only when their tag and namespace match. A
one-sided boundary or an incompatible keyed pair yields the rendered element.
Before this option exposed the seam, the direct root and keyed-child paths
disagreed on those two cases; the contract suite now holds both to §4.

### Boundary pairs (2026-09-28)

ADR 0021 adds one decision to the coordinator's side of this line. When a live
and a rendered element are both boundaries, the engine asks
`MorphOptions.retainBoundary` whether to keep the live one or replace it; it
still never enters either, and without a callback keeps the pair whole as
before. The coordinators hand in `retainIslandBoundary` from `islands.ts`,
which keeps every boundary whole except an `<astro-island>`: one that
still renders the same component takes the rendered props through Astro's own
handoff, one that does not is replaced. Both are `@beta` from `/structural`.
The fragment and route strategies release islands a morph disconnects.
`tests/unit/core/island-handoff.test.ts` fences the pair decision; the existing
contract case for an island without identity or props still holds.

### 10. Custom-element light DOM opt-in (2026-10-10)

`data-payload-morph` is an opt-in attribute for custom elements whose
attributes and server-rendered light DOM should update with live preview. It
came from an external contribution (PR 125) and is part of the package's
ownership rule (`isMorphBoundary`, §9): the engine changes nothing, and a
coordinator that supplies its own `boundary` decides for itself.

Add it to the custom element in your template. It must be present on both the
element currently on the preview page and the updated element generated by the
template; using the same template normally covers both. The attribute opts in
when present; its value is ignored. Ordinary elements are unchanged. Hosts
must share a tag and namespace to retain identity, instance properties and
listeners, as for any pair (§2). A host with the attribute on one side only is
a one-sided boundary and keeps the existing replacement (§9); unmarked
compatible custom elements stay untouched. Fragment, route and structural
morphs use the same engine and the same rule. The sanitizer keeps the
attribute in item templates (`templateMode`) and strips it from CMS content.

Shadow roots are never traversed or modified. The marker cannot override
`astro-island`, `data-payload-island`, `data-payload-owned` or
`contenteditable` protection, including nested protected descendants. The
island bridge's separate `data-payload-island="patch"` contract is unchanged.

The morph makes the host's attributes and light DOM match the rendered
element, so an attribute that the component set on its own host, or children it
built in its light DOM, are removed or replaced on the next update; the state
attributes `open`, `value`, `checked` and `selected` follow §3. Components must
react to child changes, refresh cached references, preserve UI state, and clean
up listeners or observers for removed children. `connectedCallback` does not
rerun merely because children change; keyed moves can still disconnect and
reconnect retained hosts through DOM movement. Consumers may emit the marker
only in preview mode on initial and subsequent renders; preview detection
belongs to the consumer, not the package.

### 11. Siblings without a key pair in order (2026-12-14)

Pairing by position looked one element ahead, and only for one that had come.
When a conditional element went away, the sibling after it met the wrong
partner: of another tag it was replaced, and every sibling after it as well; of
the same tag it was rewritten into its neighbour, and the last one was removed.
A text typed into a search field was lost that way on a page that refreshes
after a save, and so was what a script had put into a `data-payload-owned`
container. Two elements that came together had the same effect.

Siblings without a key now pair as two lists in one order, so that an element
that came or went costs no other its pair:

- **Alike first.** A live sibling is alike when it still has the rendered one's
  tag, `id`, classes and attribute names, and both or neither are a boundary
  (§4). A script may have added to them. As many alike siblings pair as their
  order allows.
- **Then the same tag.** What is left between them pairs with a sibling of the
  same tag, as many as their order allows. Ids and classes that are new in every
  render therefore cost nothing: no sibling is alike, and they pair as before.
- **The same attribute values and the same text** where that leaves a choice, as
  it does among the items of a list, between two inputs that differ in their
  `name` alone, or between a `card` and the `card notice` before it: a class more
  can be another element's as well as a script's. A save leaves most siblings as
  they were, so the one that went is the one whose values and text are gone. The
  text in a `contenteditable` element and in a `data-payload-owned` container does
  not count, also where the sibling only holds one: the visitor or a script wrote it.
- **The earlier live one** where these do not tell them apart either, which is the
  pairing by position from before.

Only a key is certain (§5). Siblings that look the same pair by position where one
went and another came in the same save, or where what tells them apart changed as
well; of two that nothing tells apart the earlier stays, whichever was meant. A
sibling that changes its place among the others has no pair on one side of the
move, so a reorder needs keys too.

What has no pair is removed before anything is placed. A retained element then
stays where it is in the tree when one before it goes. Until now the ones after
it were moved, keyed items included, and a move reloads a frame, restarts an
animation and runs a custom element's callbacks. The applier that commits an array
update follows the same order since 2026-12-15: an item no value of the new array
pairs with is removed first, so the items after it stay where they are. Before, it
placed the items in their order and removed what was left over afterwards, which
moved every item after a removed one.

An array item is edited the same way, and an element around the slot of a nested
array can lose its pair there, where a template writes a field into its classes.
The slot then goes into the new element with the items it holds. A slot that is
replaced itself, because its tag changed or only one side opts in (§10), hands its
items to the new one.

Where nothing came or went, all of them pair by index: each sibling is alike there,
and no text is read, or an update changed its id or its classes and its text is
what it was. Two siblings without a text of which one takes the class the other
had in the same save still pair by class, and one of them is new then.

The comparison is bounded. Where something came or went, the first ones that did
not change pair at once, and the rest is compared. Where that would be more than
10,000 pairs, the last ones pair at once as well, and if it is still more, the
rest pairs by index. Measured in Chromium against the engine before it (median
of 25): 30 cards with the first removed 1.2 ms and 0.5 ms, 300 cards 14.7 ms and
5.1 ms, an article of 400 sections with 1 MB of text and nothing changed 17.4 ms
and 16.0 ms, 1,000 keyed items reversed 7.2 ms and 8.1 ms, and 100 siblings
against 100 others with nothing alike, the most it compares, 7.7 ms and 0.5 ms.
`tests/unit/core/morph-siblings.test.ts` holds the cases and
`tests/unit/property/morph-keyed.property.test.ts` the promise for any list.

### 12. The element around a nested slot (2026-12-16)

The pairing of §11 let the element around the slot of a nested array meet
another partner than the one that held the slot. That costs nothing where the
element is edited: the rendered slot comes into the page with it, and the live
slot hands it its items. A protected element (§4) is not edited but kept whole,
and the rendered element is dropped with the slot inside it. Two custom elements
of an item, the second holding the slot, whose classes change from `a b` to
`c a`, paired the first live one with the second rendered one: the live one with
the slot was removed, the slot went into the dropped markup, and the items were
out of view, while the applier counted the update as applied. Pairing by
position had kept the second one and its slot, as it was before 3.0.1.

Names keep every slot in view and its items in the slot they belong to. In an
item, each nested slot is named by its key, the keys of the slot and of the
elements around it, and its place among the item's slots under the same keys, as
the applier pairs the live and the rendered slots, and each
element around slots, the item included, by its own key and the names of the
slots it holds, in order and not counting the slots inside a slot's items; a name is written so
that no key, whatever characters it has, reads as two, and a slot's own name,
which starts with its own key as well, is not that of an element around it,
which may share its tag. A `data-payload-key` with an empty value counts as
none here, as everywhere in the morph. A named element pairs
only with the rendered element of the same name, before its key attributes are
read; one without its partner goes and the rendered one comes in, as a keyed
element does (§5). The rest is aligned as in §11. A slot the morph keeps is
therefore the one the applier fills, where the template has it: the element that
held the slot is kept, whole where it is protected, and two copies of one list,
as a page that writes a list for a wide and a narrow screen has, keep their own
rows where the page orders the elements around them otherwise than the template,
and a copy that carries a key of its own, or lies inside an element with one,
stays with its rows where the template reverses such copies or elements. The
applier pairs a rendered slot first with a live one of its key under the same
keys, its own included, then with one of its key left over, in order, so a copy whose keyed element changed its key gives its
rows to the copy rendered there.
A name stands for one slot of the item, so copies side by side are no duplicate
key (§5), as they were while the morph keyed a slot by its key alone. A
protected element, a protected item included, is kept whole only around the
slots the rendered one holds; where a page's markup put a slot elsewhere than
its template does, or holds a slot the template no longer has, the rendered
element replaces it and the slots go there. A slot inside a protected element
the morph kept, or one that is itself protected, takes from the applier only its
nested template, which its rows come from; what else it carries stays as the
page has it, as everything inside a protected element does, also where the
applier moves it into a rendered element. Another slot the applier moves there
takes the rendered attributes by the rule of §3 for the visitor's state, as a
slot the morph edits does. A slot whose own key changed is not moved: its rows
go into the rendered slot, as the morph replaces an element whose key changed. The morph reads a slot
whose nested template is empty as the applier's plan does: as static content
the rendered item decides (ADR 0004).

An island the update takes out of the page, with an item it removes or an
element it replaces, receives `astro:unmount` once, as one a fragment morph
removes does (ADR 0021): the applier releases the islands that were connected
before the update and are no longer once every item and slot is placed. A list
the page holds out of the document for a moment releases none.

The morph takes the names as an option, `anchorOf`, which only the applier
hands in; the morph of a fragment or a page has no slots and pairs as in §11.
`tests/unit/core/structural-applier-slot-holders.test.ts` and, for copies of one
list, `structural-applier-copies.test.ts` hold the cases.
