---
'payload-live-preview': minor
---

`pll init` writes the README's quick start into a site's project. It reads the framework off `package.json` (`--framework` names it), writes each file of that framework's guide the project lacks, and prints the block of every file the project already has (also under another module extension or as a folder's index, such as `astro.config.ts` for `astro.config.mjs`), of a file that imports a package `package.json` does not name or depends on a file or an environment name the project does not have in place, of a file whose folder links out of the project, and of the example page instead of writing them. It ends with the config plugin block for Payload, its site origin set to the framework's development server, and the environment variables the files read. `--dry-run` writes nothing. The files come from the README the package ships, the same blocks the quick start replay builds and runs.
