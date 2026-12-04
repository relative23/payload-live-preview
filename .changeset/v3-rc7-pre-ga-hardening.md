---
'payload-live-preview': patch
---

Pre-GA surgical hardening and 3.0.0 surface freeze:

- **Bounded Lexical traversal & cycle guards:** Cap recursion depth at `256` levels (`MAX_LEXICAL_DEPTH`) with an active-ancestor cycle guard in `lexicalToHtml()`, `lexicalToPlainText()`, and `codeRenderer` (`extractText()`), preventing stack overflows on deeply nested or cyclic Lexical trees while preserving legitimate shared DAG nodes.
- **Skip unused replay snapshotting in `MessageBus`:** Avoid calling `structuredClone()` in `commitUpdate()` when no `onReplay` handler is registered (e.g. `LiveDocumentSession` for React and Vue hooks), while preserving defensive cloning for DOM runtime navigation replay.
- **Bounded morph depth:** Cap recursive in-place reconciliation in `morphElement()` at `256` levels (`MAX_MORPH_DEPTH`), falling back cleanly to direct subtree replacement beyond the ceiling.
- **Zero-allocation unchanged context in `ElementCache`:** Reuse the parent `AncestorContext` during `buildFromRoot()` when `owner`, `fragment`, and `inHead` are unchanged.
- **Linear `srcset` candidate slicing & stale route-prelude handover guard:** Slice each `srcset` candidate to its delimiter comma in `isSafeSrcset()` with a function-local regex, and ignore stale global strategy preludes on handover when `routeStrategy: false` is configured without a `fragmentEndpoint`.
- **Security policy & 3.0.0 freeze:** Say in `SECURITY.md` how continuity is handled (a change of maintainer is announced at least 90 days ahead, the support dates stand) and that an integrator can audit the security boundary independently, and freeze the 3.0.0 complexity budget (`quality/complexity-budget.frozen.json`, ADR 0013 §6).
