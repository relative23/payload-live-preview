---
'payload-live-preview': patch
---

`pll doctor --v3` names a `<RichText>` of `payload-live-preview/astro/RichText.astro` that passes neither `document` nor `requireDocument`. On 3.0 that element throws `SanitizerEnvironmentError` in a server render and in a static build (ledger row 18), and the check read calls in scripts only: a site whose type check and tests were green failed in its production build on the first page with rich text. An element whose attributes come from a name (`{...props}`) is listed as not read.
