---
'payload-live-preview': minor
---

`pll init` writes the README's quick start into a site's project. It reads the framework off `package.json` (`--framework` names it), writes each file of that framework's guide the project lacks, and prints the block of every file the project already has and of the example page instead of changing them. It ends with the config plugin block for Payload, its site origin set to the framework's development server, and the environment variables the files read. `--dry-run` writes nothing. The files come from the README the package ships, the same blocks the quick start replay builds and runs.
