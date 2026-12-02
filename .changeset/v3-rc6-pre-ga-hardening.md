---
'payload-live-preview': patch
---

Pre-GA hardening, opt-in runtime preludes, CDN-safe `srcset` validation, and Vue SFC annotator support:

- **Opt-in runtime preludes:** Split `auto-bind` (`autoBind: 'unique'`) and all four framework hydration waiters (`hydration: 'react' | 'vue' | 'sveltekit' | 'manual'`) out of `RUNTIME_SOURCE` into opt-in preludes emitted only when configured, reducing the default inline runtime by ~5.8 KB raw (~2.0 KB gzip, under 40 KB Brotli).
- **Incremental `MergeNeed` & `ElementCache`:** Cache populated-binding flags and fragment presence per DOM revision on `ElementCache` and inspect only changed top-level fields in `rendersRichTextByShape()` (`O(changed)`), eliminating per-keystroke full-DOM `[data-payload-fragment]` queries and full-cache scans.
- **Root-only focus restoration in `morphElement()`:** Capture and restore DOM focus once at the root morph boundary instead of recursively on every child element.
- **Comment-safe head injection:** Skip `<!-- ... -->` HTML comments when locating `<head>`, `</head>`, and `<meta charset>` in `injectIntoHead()`.
- **React 19 / React Compiler compliance:** Replace render-time ref mutation in `useLivePreviewDocument()` with `useState`-backed derived state reset.
- **WHATWG `srcset` candidate validation:** Allow commas inside CDN transform URLs (e.g. Cloudinary/Cloudflare) while keeping unsafe candidate rejection fail-closed.
- **Vue SFC support in `pll-codegen annotate`:** Support `.vue` `<template>` files (`{{ expr }}`, `:data-payload-field`, `v-bind:data-payload-field`, `v-bind="preview.bind(...)"`, `v-for` loop refusals, opaque `v-bind` and `<template>` wrapper refusals).
- **Maintenance & docs:** Move historical budget ledgers out of `scripts/*-budgets.ts` into `quality/budget-history.md` and update Trusted Core line counts and benchmark notes in `docs/audit.md` and `docs/benchmarks.md`.
