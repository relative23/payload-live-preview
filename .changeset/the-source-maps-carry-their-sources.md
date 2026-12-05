---
'payload-live-preview': patch
---

The source maps in the archive carry the text of the sources they name. The 79 maps named 250 TypeScript files under `src/`, which is not packed, and held no `sourcesContent`: Vite printed "Sourcemap for … points to missing source files" for every file of the package it loaded, and a debugger that followed a map found no source. The minifier dropped the text the bundler's maps had; it now keeps it, and the package gate reads every map of the archive it checks and fails on a source that is neither carried nor a file of the archive.

The archive grows by the text of those sources: about 2.9 MB unpacked where 3.0.0-rc.7 had 1.4 MB. No JavaScript file changes with it.
