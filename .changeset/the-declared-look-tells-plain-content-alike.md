---
'payload-live-preview': patch
---

The look into a group compares plain content without writing it out. Under `subfieldCoverage: 'declared'`, the default since 3.0, the runtime looks into a group the page binds in part on every message, and at each step it asks whether a value is the one of the message before. It answered by writing both values out as JSON and comparing the text: the changed group once whole, then every block beside the edit. Two values that are plain JSON on both sides (strings, finite numbers, booleans, `null`, lists and object literals) are now compared member by member, which tells the blocks beside an edit alike, and the edit apart, without writing either out. Whatever JSON writes as something else (a member that is `undefined`, `NaN`, `-0`, a `toJSON`, a value whose text may pass the 64 KiB an identity holds) is still compared by its text, so no answer changes.

Measured in jsdom with one changed field per message, from the post to `afterUpdate` (`tests/benchmarks/one-message.bench.ts`), three runs each: a document of six blocks with 312 bindings 0.41 to 0.42 ms before and 0.37 to 0.39 ms now, one of 100 blocks with 5,012 bindings 5.6 to 6.1 ms and 4.9 to 5.4 ms; a flat document of 5,000 bound fields is unchanged. The default inline script grows by 936 bytes (283 in gzip). `docs/benchmarks.md` has the figures beside those of 2.5.1.
