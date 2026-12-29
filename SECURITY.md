# Security Policy

## Node.js security update, December 2026

If you run Node.js 26, upgrade to **26.15.1 or later**. Rebuild container images
and restart all Node.js processes, including preview servers. Check the version
inside each running service.

[CVE-2026-143945](https://nodejs.org/en/blog/vulnerability/december-2026-json-parse-vulnerability)
affects the JSON parser in Node.js 26 through 26.15.0. The optional fragment
endpoint uses that parser to read request bodies before it checks preview
authorization. Updating `payload-live-preview` alone leaves the runtime unchanged.

Node.js 22 and 24 are unaffected by this issue. The
[December 9 security updates](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases)
address separate issues on those lines.

## Supported versions

| Version            | Supported                                             |
| ------------------ | ----------------------------------------------------- |
| 3.x                | Security fixes until at least the end of January 2032 |
| 2.x                | Fixes until 2027-06-30                                |
| 1.x                | Security fixes only, until 2026-12-31                 |
| < 1.0 (alpha/beta) | No                                                    |

3.x receives security fixes until at least the end of January 2032, more than five years from
3.0.0, and keeps receiving them until then when a later major is out. 2.x is the line for
Payload 2 and for Node 20 and 22, and receives fixes until 2027-06-30. 1.x receives
security fixes until 2026-12-31 and none after that day; 1.8.3 is its last planned release.
A site on 1.x moves to 3.x, or to 2.x where it needs Payload 2 or Node 20 or 22
([migration guide](docs/migration.md)).

A security fix is a patch release on npm, free of charge. No published version is taken off
the registry. A version outside these lines receives no fixes, and when a line ends its
versions are marked deprecated on npm with a pointer to the line that follows, so an install
says so.

**Continuity.** The project has one maintainer, who stands by the dates above. Should
maintenance pass to someone else, that is announced in this repository at least 90 days ahead,
and the dates stand. The package has no runtime dependency, a trusted core of about 1 650 lines
in eight modules ([docs/audit.md](docs/audit.md)) and a record of its architecture decisions
([docs/architecture/overview.md](docs/architecture/overview.md)), so an integrator can audit
the security boundary independently.

The package does not look for updates by itself. From 3.0 on, `npx pll doctor --updates` asks
the npm registry when you want to know, and says whether the installed version is behind.

## Verifying a release

Every version since 1.0.1 is built and published by the release workflow of this repository
([docs/architecture/0013-release-pipeline.md](docs/architecture/0013-release-pipeline.md)), and
carries two things npm can check:

- **The registry signature.** npm signs each archive it publishes. A verified signature says the
  archive you installed is the one npm holds under this name and version, whichever mirror or
  proxy it came through.
- **The provenance attestation.** A statement in the SLSA format, signed through Sigstore and
  entered in its public transparency log. It names this repository, the workflow file and the
  commit that built the archive, and the archive's digest. A verified attestation says the archive
  was built by that workflow from that commit, and not on someone's machine.

In a project that has the package installed, one command checks both:

```bash
npm audit signatures
```

The package's page on npmjs.com shows the commit and the workflow file under "Provenance", and the
tag `v<version>` in this repository points at the same commit. Neither check says the code is free
of defects: they tie an archive to its source and to the pipeline that built it.

From 3.0 on each archive holds a software bill of materials, `dist/sbom.cdx.json`, in the
CycloneDX format. The archive holds this package alone; the bill names the optional peers and
the framework packages an adapter is loaded by.

## Reporting a vulnerability

Please report vulnerabilities privately — do not open a public issue.

- Preferred: [GitHub private vulnerability reporting](https://github.com/relative23/payload-live-preview/security/advisories/new) on this repository.
- Alternatively: email dev@relative23.com.

Include the affected version, a proof of concept or reproduction steps, and the impact as you understand it. Write in English or German. Both channels are read by the maintainer, relative23, in person.

## How a report is handled

The project has one maintainer, and this is what a reporter can expect:

1. An acknowledgement within seven days.
2. An assessment: whether the report is confirmed, which versions it affects, and how severe it is. The reporter hears the result and the plan.
3. A confirmed vulnerability is fixed in every supported line it affects, in a patch release that does not wait for other work. Where a fix cannot come at once, a mitigation is named.
4. With the fix, a GitHub Security Advisory is published on this repository: what was wrong, the affected versions, the severity, the version that fixes it and what to do. It credits the reporter unless they ask otherwise. `npm audit` reports a published advisory to every project that has an affected version installed.
5. Until the fix is published the details stay private. Please keep them private as well: for 90 days from the report at most, unless another date is agreed.
6. A vulnerability that turns out to lie in Payload, in a framework or in another project is passed on to its maintainers.

## Scope

This library renders CMS-controlled content into consumer pages and decides on the server which requests get a preview, so the rendering, message-handling and authorization paths are security boundaries. In scope:

- Bypasses of the HTML sanitizer (`src/runtime/security/sanitizer.ts`)
- Bypasses of URL validation (`src/runtime/security/url-validator.ts`)
- Bypasses of postMessage origin detection/allow-listing
- Anything that lets a malicious parent window or CMS payload execute script in the preview page
- Bypasses of the authorization boundary: a forged, expired, replayed or wrongly scoped preview token or session that `authorizePreviewRequest()` accepts, draft content read without credentials, or the fragment endpoint (`createFragmentEndpoint()`) rendering for a request it should refuse

Out of scope: vulnerabilities in Payload CMS itself, in consumer application code, or in dependencies (report those upstream).

## Threat model summary

The primary adversaries are an unauthenticated HTTP requester and a malicious parent
window. Preview-intent signals are not authorization; applications must verify a
server session or short-lived scoped signature before privileged draft reads, cache
bypass, CSP changes, or runtime injection. The adapters that
decide per request (`createLivePreviewMiddleware()`, `livePreviewHandle()`,
`livePreviewNitroPlugin()`, `defineLivePreviewServerHandler()`) refuse to start
without `authorizePreview`; Astro's `inline` and `loader` modes inject at build time
and check nothing. Browser defenses are layered:

- **postMessage origin policy** — inbound messages must come from an explicit
  `allowedOrigins` entry. `document.referrer` counts only with
  `enableReferrerDetection: true` and no explicit origin, and localhost origins are accepted only in
  development, which the inline runtime reads from the page's own hostname
  (`localhost` or `127.0.0.1`). Under the default
  `eventSourcePolicy: 'parent-or-opener'`, a message must also come from the window
  that framed or opened the page. The inline runtime, `LivePreviewClient`, and
  `useLivePreviewDocument()` then lock to the first origin that sent an accepted
  update. Production
  deployments should configure explicit origins and an appropriate `frame-ancestors`
  CSP.
- **Escape-by-default rendering** — field values are escaped unless a field is explicitly typed as HTML, in which case it is sanitized. Rich text is written as sanitized HTML too: a Lexical value is detected automatically, and a project's `renderRichText` output passes the same sanitizer.
- **CSP helpers** — utilities for generating Content-Security-Policy headers compatible with the inline runtime.

The full security model is documented in [docs/security.md](docs/security.md), and
[docs/threat-model.md](docs/threat-model.md) has every asset, adversary and control on one page.
What the European Cyber Resilience Act asks of a product is answered point by point in
[docs/regulation.md](docs/regulation.md).
