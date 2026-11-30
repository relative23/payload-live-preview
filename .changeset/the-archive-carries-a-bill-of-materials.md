---
'payload-live-preview': minor
---

The archive carries a software bill of materials, and the security policy says how long 3.x is supported.

- `dist/sbom.cdx.json`, CycloneDX 1.6 in JSON, is built with every release. The archive holds this package alone: it installs no dependency and bundles no third-party code. The bill names what a project brings, the optional peers with the range each is taken in and the framework packages an adapter is loaded by (`next`, `nuxt`, `h3`). A source that imports a package the bill does not name fails the checks, and the package gate reads the same off the built files.
- `SECURITY.md`: 3.x receives security fixes until at least the end of January 2032, as patch releases, free of charge. It says how a report is handled, from the acknowledgement within seven days to the advisory that is published with the fix.
- `docs/regulation.md` answers what the European Cyber Resilience Act (Regulation (EU) 2024/2847) asks of a product with digital elements, point by point: the information for the user (Annex II), the product's properties and the handling of vulnerabilities (Annex I). It says where the package stands as free and open-source software that is not monetised, and what the product liability directive, data protection and the accessibility directive mean for a site that uses it.
