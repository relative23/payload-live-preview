---
'payload-live-preview': patch
---

An array item that is removed no longer moves the items after it. The applier that commits an array update placed the items in their new order first and removed what was left over afterwards, so every item after a removed one was taken out of the page and put back: a frame inside it loaded again, an animation started over and a custom element ran its callbacks. An item without a value in the new array is now removed first, and the items after it stay where they are. Items that change their order are still moved.
