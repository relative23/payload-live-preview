# Security Policy

## Supported versions

| Version            | Supported                             |
| ------------------ | ------------------------------------- |
| 3.x                | Yes                                   |
| 2.x                | Fixes until 3.1.0 is published        |
| 1.x                | Security fixes only, until 2026-12-13 |
| < 1.0 (alpha/beta) | No                                    |

2.x is the line for Payload 2 and for Node 20 and 22, and receives fixes until 3.1.0 is
published. 1.x receives security fixes for 90 days after 2.0.0, which was published on
2026-09-14.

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

## Reporting a vulnerability

Please report vulnerabilities privately — do not open a public issue.

- Preferred: [GitHub private vulnerability reporting](https://github.com/relative23/payload-live-preview/security/advisories/new) on this repository.
- Alternatively: email dev@relative23.com.

Include the affected version, a proof of concept or reproduction steps, and the impact as you understand it.

## Response expectations

This is a solo-maintained project. Reports are handled on a best-effort basis; you can expect an acknowledgement within a few days and a fix or mitigation as soon as practical. Please allow a reasonable disclosure window before publishing details.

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
  that framed or opened the page. The inline runtime and `LivePreviewClient` then
  lock to the first origin that sent an accepted update. Production
  deployments should configure explicit origins and an appropriate `frame-ancestors`
  CSP.
- **Escape-by-default rendering** — field values are escaped unless a field is explicitly typed as HTML, in which case it is sanitized. Rich text is written as sanitized HTML too: a Lexical value is detected automatically, and a project's `renderRichText` output passes the same sanitizer.
- **CSP helpers** — utilities for generating Content-Security-Policy headers compatible with the inline runtime.

The full security model is documented in [docs/security.md](docs/security.md), and
[docs/threat-model.md](docs/threat-model.md) has every asset, adversary and control on one page.
