---
'payload-live-preview': patch
---

An element that comes or goes costs the elements after it nothing. A fragment render and the page refresh after a save edit the open page toward the one the server rendered, and they paired siblings without a key by position. When a conditional element went away, the next one met the wrong partner: of another tag it was replaced, with every sibling after it; of the same tag it was rewritten into its neighbour. A text typed into a search field was lost, and so was what a script had put into a `data-payload-owned` container, unless each sibling had a `data-payload-key`. Siblings without a key now pair in order: first those that still have the rendered one's tag, `id`, classes and attribute names, then those of the same tag, and where that leaves a choice, as in a list, the one whose attribute values and text are the same. A key is still what tells items apart that look the same, or that are reordered or replaced in one save ([ADR 0008 §11](https://github.com/relative23/payload-live-preview/blob/release/2.x/docs/architecture/0008-keyed-morph-ownership.md#11-siblings-without-a-key-pair-in-order-2026-12-14)).

A retained element also keeps its place in the tree when one before it is removed, keyed items included. Until now the ones after it were moved, which reloads a frame, restarts an animation and runs a custom element's callbacks.

An array item keeps the items of a nested array where the element around its slot is replaced, and hands them to the new slot where the slot itself is replaced, because its tag changed in the template or only one side opts in with `data-payload-morph`. There the list stayed empty.

A custom element, or another element the update keeps whole, around the slot of a nested array is kept whole only where it holds the same slots as the rendered one. Where the page's markup had the slot in another element than the template does, or an element of the page held a slot the template no longer has, the items an update added went into markup that was dropped.
