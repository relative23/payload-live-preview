---
'payload-live-preview': minor
---

`pll doctor --updates` asks the npm registry which versions the package has under its dist-tags and says whether the installed one is behind, with the command that installs the newer one and a pointer to the upgrade guide for a new major. It exits `4` when the installed version is behind; a pre-release ahead of an installed release is named and does not count. `--registry <url>` names a mirror. The request names the package and nothing of the project, and only this command makes it: no build, server or page of the package looks for updates.
