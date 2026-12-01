---
'payload-live-preview': patch
---

Fixes and hot-path improvements from the 3.0.0-rc.4 review:

- **Keyed and unkeyed morph ordering:** When a reordered keyed child (or an unkeyed child) is incompatible with its live match — because its tag or boundary state changed — `morphElement` now detaches the replaced node and places the rendered node at the cursor instead of replacing in place at the old slot.
- **Fragment route hardening and `allowedOrigins` contract:** `parseFragmentRequest` now rejects protocol-relative routes (`//`), embedded query/hash/backslash or ASCII control characters, and `.`/`..` traversal segments; `createFragmentEndpoint` forwards the normalized `pageUrl.pathname` as `route` and documents the TLS-termination contract of `allowedOrigins`.
- **Sanitizer hardening and zero-allocation default policy:** `sanitizeHtml` caches its default attribute allow-list lazily (avoiding per-call `Map`/`Set` allocations when called without options), preserves benign `rel` tokens (such as `nofollow` or `sponsored`) on external anchors while stripping `opener` and guaranteeing `noopener noreferrer`, and walks parsed DOM trees iteratively with a fail-closed 256-level depth ceiling to prevent call-stack overflows on deeply nested SSR markup.
- **Incremental binding scheduling and single-pass cache rebuild:** `ElementCache` maintains a lazy top-level field and sibling index so keystrokes under `skipUnchanged: true` visit only bindings affected by changed fields or unsettled elements, and `buildFromRoot` now traverses the DOM in a single top-down pass inheriting `owner`, `fragment`, and `<head>` context instead of running five separate `querySelectorAll` scans and per-binding `closest()` lookups.
- **Session cleanup and HTML injection:** `payload-session` aborts its controller on non-OK `/me` responses so refused error bodies close promptly, `injectIntoHead` matches `</head` case-insensitively, and `definePreview` trims trailing slashes on `serverURL` in a linear loop.
