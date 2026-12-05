---
'payload-live-preview': patch
---

A message costs less on a page of nested content. Under `subfieldCoverage: 'declared'`, the default since 3.0, the runtime looks into a group the page binds in part on every message, to tell an edit the page shows from one it does not. That look serialised every value it passed to learn that no earlier value stood there, asked for each group whether anything is bound below it by a pass over all bound names, and read what the page covers from the binding cache two or three times per message. It now answers the first without serialising and the second from a set, and it keeps what it read until the page's bindings, the owner scope or the configured strategies change. What is reported and what is rendered is the same.

Measured in jsdom with one changed field per message, from the post to `afterUpdate` (`tests/benchmarks/one-message.bench.ts`): a document of six blocks with 312 bindings 1.3 ms before and 0.56 ms now, one of 100 blocks with 5,012 bindings 10.5 ms and 8.0 ms, a flat one of 5,000 bound fields 4.8 ms and 3.9 ms. The default inline script grows by 350 bytes (139 in gzip). `docs/benchmarks.md` has the figures beside those of 2.5.1.
