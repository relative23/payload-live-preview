---
'payload-live-preview': patch
---

An adapter that is handed a context of another copy of the package says so. A context counts only in the copy that verified it (ADR 0006), so where the `authorizePreview` hook reaches `authorizePreviewRequest()` through a second copy, the request is refused as `'invalid'`, the outcome of a credential that failed, and until now nothing told the two apart. In development the adapter now warns once per process that the context is another copy's and that `authorizePreviewRequest()` belongs in a module the app bundles itself. The refusal is unchanged, and so is what authorizes.

Nuxt's dev server is where this was found: it bundles the package and loads a workspace package beside the bundle, so an `authorizePreviewModule` that takes the call through such a package got its context from a second copy. `docs/authorization.md` has the two ways out.
