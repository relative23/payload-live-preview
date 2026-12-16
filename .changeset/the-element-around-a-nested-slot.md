---
'payload-live-preview': patch
---

A nested array stays in view when a custom element around its slot changes its classes. Since 3.0.1 the siblings of an array item pair by what they have in common, and two custom elements of an item whose classes changed from `a b` to `c a` paired the first live one with the second rendered one: a custom element is kept whole, so the one that held the nested slot was removed and the slot's items went into markup that was dropped. In an item, each nested slot is now named by its key and its place among the slots of that key, and each element around slots by the slots it holds; such an element pairs only with the rendered one of the same name, so the slot an update keeps is the one it fills, and copies of one list side by side, as a page that writes a list for a wide and a narrow screen has, are no longer reported as a duplicate key.

Where the page's markup had a slot in another element than the template does, or an element of the page held a slot the template no longer has, a custom element around it was kept whole and the items an update added went into markup that was dropped, before 3.0.1 as well; the rendered element now replaces it. An Astro island in an array item that an update removes or replaces now receives `astro:unmount`, as one a fragment morph removes does, so its framework releases its root.
