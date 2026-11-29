---
'payload-live-preview': patch
---

`pll doctor --help` says what `--v2` reports on a page of 3.0: which of the four runtime defaults that 2.0 changed the page still runs with its 1.x value. The finding for a preview response without the runtime no longer calls a preview behind `authorizePreview` "the strict 2.0 default"; on 3.0 it is the only way an adapter that decides per request starts.
