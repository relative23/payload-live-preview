---
'payload-live-preview': patch
---

A message does less work per binding on a page of nested content. An edit inside a group such as `layout` makes the runtime read every binding below it: the value along the binding's path, the rows on that path, and the identity that says whether the write would repeat the last one. The first two split the path into its segments again on every message, and the identity serialised the binding's format and locale each time. The segments of a path are now kept from one message to the next (for up to 20,000 paths), and the text of a format and locale is kept for the last pair, which most bindings of a message share. No answer changes.

With it: the set of paths above the bound names, which 3.0.0-rc.9 built together with the page's coverage, is built when a message first asks what lies below a path. A page that binds every field it shows whole never asks.

Measured in jsdom with one changed field per message, from the post to `afterUpdate` (`tests/benchmarks/one-message.bench.ts`), three runs each: a document of six blocks with 312 bindings 0.54 to 0.55 ms before and 0.40 to 0.43 ms now, one of 100 blocks with 5,012 bindings 7.6 to 8.1 ms and 5.7 to 6.3 ms; a flat document of 5,000 bound fields is unchanged. The default inline script grows by 186 bytes (97 in gzip). `docs/benchmarks.md` has the figures beside those of 2.5.1.
