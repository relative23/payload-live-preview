---
'payload-live-preview': patch
---

`pll doctor --v3 <path>` names two more things besides the calls 3.0 changes. It lists the files `pll migrate` rewrites, with the codemods that have work there, and it lists the option names 3.0 refuses at startup (`disableVisibilityGate`, `disableReferrerDetection`, `disableLocalhostMatching`, `onUnboundChange`) wherever they are still written once the codemods have run, in a file that does not import the package too. A project that builds its options in an object of its own and spreads it into the call passed every check before: no call changed, no codemod had work, and the type check let the spread through, so the first sign was a preview that did not start. The exit code is `3` for either list. The help of `pll migrate` no longer says it rewrites 1.x names to 2.0 only, the upgrade guide says when to install 3.0 (the codemods for 3.0 are in the `pll` of 3.0), and a missing `ts-morph` is reported without Node's require stack.
