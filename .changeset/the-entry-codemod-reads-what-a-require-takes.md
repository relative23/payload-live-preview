---
'payload-live-preview': patch
---

`pll migrate` reads which names a file takes from `payload-live-preview/core` wherever they can be read, not off an `import { … }` alone. `move-core-entry` sent every `require()`, every `import()` and every namespace import to `payload-live-preview/client`, the destructured ones too: `const { bind } = require('payload-live-preview/core')` became a `require()` of `/client`, which does not export `bind`, and the run listed nothing.

- The pattern a `require()` or an `await import()` is destructured into, a member read off the call (`require('…').bind`), and the members a file reads off a namespace import or off a name that holds the module (`core.bind`, the type `core.FieldName`) decide as the names of an `import { … }` do: server names alone go to the root, browser names alone to `/client`, and a mix is listed with the name that goes where.
- A place where the names cannot be read is listed and left as it stands, where it was sent to `/client`: `export * from 'payload-live-preview/core'`, a default import, a pattern with a rest, a module that is handed on as a value or read by a computed key. A `require()` that stands alone and a name nothing reads still go to `/client`.
- `pll doctor --v3` counts such a place among those left by hand.
