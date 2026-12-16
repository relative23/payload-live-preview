---
'payload-live-preview': patch
---

A nested array stays in view when a custom element around its slot changes its classes. Since 3.0.1 the siblings of an array item pair by what they have in common, and two custom elements of an item whose classes changed from `a b` to `c a` paired the first live one with the second rendered one: a custom element is kept whole, so the one that held the nested slot was removed and the slot's items went into markup that was dropped. The element that holds a nested slot now pairs with the rendered one that holds the same slot, the first with the first where two hold a slot of the same key.

A custom element, or another element the update keeps whole, is now kept whole only where it holds the same slots as the rendered one. Where the page's markup had the slot in another element than the template does, or an element of the page held a slot the template no longer has, the items an update added went into markup that was dropped, before 3.0.1 as well.
