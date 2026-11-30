# European regulation

What the Cyber Resilience Act asks of a product with digital elements, answered
for this package point by point, and what three other European laws mean for a
site that uses it. The page is for a manufacturer who builds the package into
a product and has to show due diligence for its components, and for anyone who
wants to know where a requirement is met. It is not legal advice.

## Where the package stands

`payload-live-preview` is free and open-source software under the MIT licence.
It is published free of charge, has no paid edition, and collects no data from
the projects that install it.

The Cyber Resilience Act, Regulation (EU) 2024/2847, applies to products _made
available on the market_, which Article 3(22) defines as supplied in the
course of a commercial activity. Recital 18 says that free and open-source
software its makers do not monetise is not supplied in that way, and that a
component meant for integration counts as made available only if its original
maker monetises it. On that reading the regulation's duties do not fall on
this package. They fall on the manufacturer who integrates it: Article 13(5)
asks that manufacturer for due diligence on every component, open-source
components included, and Article 13(6) asks them to report a vulnerability
they find to whoever maintains the component.

The package carries no CE marking and no declaration of conformity. Both are
for a manufacturer that places a product on the market (Article 13(12)), and
neither is open to a project outside that position.

The regulation applies from 11 December 2027; a manufacturer's duty to report
actively exploited vulnerabilities has applied since 11 September 2026.

## Information for the user (Annex II)

| Annex II                                  | Where it is                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Who makes it, and a contact            | The maintainer is relative23, <https://github.com/relative23>. The contact is in [SECURITY.md](../SECURITY.md#reporting-a-vulnerability).                                                                                                                                                                                                                               |
| 2. Where a vulnerability is reported      | GitHub's private vulnerability reporting on the repository, or the address in [SECURITY.md](../SECURITY.md#reporting-a-vulnerability), which also holds the disclosure policy. A person reads both.                                                                                                                                                                     |
| 3. Identification                         | The npm package `payload-live-preview` and its version. Each version is a tag `v<version>` in the repository and carries a registry signature and a provenance attestation ([SECURITY.md](../SECURITY.md#verifying-a-release)).                                                                                                                                         |
| 4. Intended purpose, security environment | Showing an editor's unsaved changes from the Payload admin on the site's own pages, in the frame or window the admin opens. The page takes messages from the admin origins it names and changes a response only for a request it has authorized ([threat-model.md](threat-model.md)).                                                                                   |
| 5. Circumstances that lead to risk        | [What stays with the deployment](threat-model.md#what-stays-with-the-deployment), and the options that take a protection away: `enableReferrerDetection: true`, `eventSourcePolicy: 'any'`, `sanitizerPolicy: 'compat'`, a static delivery mode on a page that holds private content ([security.md](security.md)). A version outside the supported lines gets no fixes. |
| 6. Declaration of conformity              | None: see above.                                                                                                                                                                                                                                                                                                                                                        |
| 7. Support and its end date               | Security fixes for the 3.x line until at least December 2031, free of charge, as patch releases on npm ([SECURITY.md](../SECURITY.md#supported-versions)).                                                                                                                                                                                                              |
| 8a. Secure setup and use                  | [authorization.md](authorization.md), [security.md](security.md) and [deployment.md](deployment.md); `npx pll doctor` audits what a deployment serves ([troubleshooting.md](troubleshooting.md#auditing-a-deployment-pll-doctor)).                                                                                                                                      |
| 8b. Changes that affect security          | Every option with its default in [options.md](options.md); the ones that lower a protection are named in row 5.                                                                                                                                                                                                                                                         |
| 8c. Installing a security update          | `npm install payload-live-preview@latest`, or the package manager's equivalent. `npm audit` reports a published advisory, and `npx pll doctor --updates` says whether the installed version is behind.                                                                                                                                                                  |
| 8d. Decommissioning                       | Remove the adapter or integration from the configuration and uninstall the package. It keeps no data of its own (see [Personal data](#personal-data)); a signing secret a project gave to the `signed-token` strategy is the project's to revoke.                                                                                                                       |
| 8e. Turning automatic updates off         | Not applicable: the package is a library a project pins, and it installs nothing by itself.                                                                                                                                                                                                                                                                             |
| 8f. Information for an integrator         | This page, [threat-model.md](threat-model.md), [audit.md](audit.md) for the modules a page's owner has to trust, and the bill of materials.                                                                                                                                                                                                                             |
| 9. Software bill of materials             | `dist/sbom.cdx.json` in the package, CycloneDX 1.6 in JSON.                                                                                                                                                                                                                                                                                                             |

## The product's properties (Annex I, Part I)

| Requirement                                              | How the package meets it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (1) Security appropriate to the risks                    | [threat-model.md](threat-model.md) names the assets, the adversaries and each control; [audit.md](audit.md) names the nine modules that hold a capability and the gates that keep every other module away from one.                                                                                                                                                                                                                                                                                                           |
| (2)(a) No known exploitable vulnerability                | A release is cut only from a commit whose checks passed: the dependency audit, static analysis, the security tests the release gate reads by name, and mutation tests on the trusted core ([ADR 0013](architecture/0013-release-pipeline.md), [testing.md](testing.md)). A reported vulnerability is handled as [SECURITY.md](../SECURITY.md) says.                                                                                                                                                                           |
| (2)(b) Secure by default, and a way back to the defaults | An adapter does not start without `authorizePreview` and a non-empty `allowedOrigins`, and takes an `http:` admin origin only where `NODE_ENV` is `development` or `test`. Without an option being set: messages count only from the framing or opening window, the referrer is not trusted, rich text passes the strict sanitizer, a request's intent alone changes no response, and Astro delivers a loader that fetches the runtime in a preview only ([options.md](options.md)). Removing an option restores its default. |
| (2)(c) Security updates                                  | Fixes are patch releases on npm. A published advisory reaches a project through `npm audit`; `npx pll doctor --updates` reports a newer version on request. Automatic installation is not applicable to a library a project pins.                                                                                                                                                                                                                                                                                             |
| (2)(d) Protection from unauthorised access               | `authorizePreview` decides each request with one of three strategies, a session, a signed token or a verifier, and its outcome says why a request was refused ([authorization.md](authorization.md)). A page takes messages only from `allowedOrigins`, and locks to the first origin whose update it accepted.                                                                                                                                                                                                               |
| (2)(e) Confidentiality                                   | Admin origins are `https:` outside development. An authorized preview response is `private, no-store` with `Vary: Cookie`. The editor's session cookie goes to Payload alone and is left out when a context is logged or serialised ([authorization.md](authorization.md), [deployment.md](deployment.md#preview-responses-and-caches)). The package stores no document.                                                                                                                                                      |
| (2)(f) Integrity                                         | A message is checked for its shape before it is read, a field value is escaped unless its type is HTML, HTML and rich text pass the sanitizer, URLs are validated, and every write of markup goes through one Trusted Types policy ([security.md](security.md)).                                                                                                                                                                                                                                                              |
| (2)(g) Data minimisation                                 | The package processes the document the admin sends for the page being previewed and nothing else; see [Personal data](#personal-data).                                                                                                                                                                                                                                                                                                                                                                                        |
| (2)(h) Availability                                      | A request that is not an authorized preview gets the page as the application rendered it, so a failure of the preview does not reach visitors. A merge request has a deadline, and the fragment endpoint has limits on body size, field depth and time ([hybrid.md](hybrid.md)). Rate limits belong to the deployment ([threat-model.md](threat-model.md#what-stays-with-the-deployment)).                                                                                                                                    |
| (2)(i) Impact on other services                          | The runtime asks the site's own origin and the Payload server the project names, in answer to an editor's change.                                                                                                                                                                                                                                                                                                                                                                                                             |
| (2)(j) Limited attack surface                            | No runtime dependency and no install script. Where an adapter decides per request, a public page carries no runtime: it is injected for an authorized preview alone. A static build carries a bootstrap that fetches the runtime in a preview context, or the runtime itself under `mode: 'inline'`. The architecture gate holds each module to the capabilities written down for it ([audit.md](audit.md)).                                                                                                                  |
| (2)(k) Mitigation of exploitation                        | Escaping by default, the sanitizer, the Trusted Types policy, CSP helpers that add a nonce and `frame-ancestors`, and the guard against prototype pollution ([security.md](security.md)).                                                                                                                                                                                                                                                                                                                                     |
| (2)(l) Security-related records, with an opt-out         | `debug` prints what the runtime refused, each with a stable code ([troubleshooting.md](troubleshooting.md#diagnostic-codes)). The inline script and the adapters leave it off until it is set; `LivePreviewClient` turns it on in development alone. `inspect()` reads the state of a running preview, `definePreview()` hands its diagnostics to `onDiagnostic`, and the adapters publish the outcome of each authorization for the application to record.                                                                   |
| (2)(m) Removal of data and settings                      | The package keeps no data beyond the page's lifetime except one `sessionStorage` entry (see [Personal data](#personal-data)), which the browser drops with the tab. Its settings are the project's own configuration.                                                                                                                                                                                                                                                                                                         |

## Handling vulnerabilities (Annex I, Part II)

| Requirement                                          | How it is met                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| (1) Components documented, a bill of materials       | `dist/sbom.cdx.json` is built with every release. The archive holds this package alone; the bill names the optional peers and the framework packages an adapter is loaded by, none of which is in the archive. A source that imports a package the bill does not name fails the checks, and the package gate reads the same off the built files. |
| (2) Remediation without delay, fixes apart           | A fix is released as a patch version of each supported line. A line in maintenance receives fixes only, so its patch releases carry no features.                                                                                                                                                                                                 |
| (3) Regular tests and reviews                        | Every change runs the unit, integration and browser suites and the security tests; the trusted core is mutation-tested on every change to it and nightly ([testing.md](testing.md)).                                                                                                                                                             |
| (4) Fixed vulnerabilities are disclosed              | As a GitHub Security Advisory on the repository once the fix is published: what was wrong, the affected versions, the severity, and the version that fixes it. The changelog names the fix.                                                                                                                                                      |
| (5) A coordinated disclosure policy                  | [SECURITY.md](../SECURITY.md#how-a-report-is-handled).                                                                                                                                                                                                                                                                                           |
| (6) A contact, and sharing of information            | [SECURITY.md](../SECURITY.md#reporting-a-vulnerability). A vulnerability found in Payload or in a framework is reported to its maintainers.                                                                                                                                                                                                      |
| (7) Secure distribution of updates                   | npm, with a registry signature and a provenance attestation that ties each archive to the commit and the workflow that built it; `npm audit signatures` checks both ([SECURITY.md](../SECURITY.md#verifying-a-release)).                                                                                                                         |
| (8) Updates without delay, free of charge, explained | Security releases are free. The advisory and the changelog say what to do; where a fix changes behaviour, [migration.md](migration.md) says what to write.                                                                                                                                                                                       |

## Product liability

Directive (EU) 2024/2853 makes software a product for liability without fault,
for products placed on the market after 9 December 2026. It does not apply to
free and open-source software developed or supplied outside a commercial
activity (Article 2(2)). Where a manufacturer integrates such software into a
product it places on the market, that manufacturer answers for the product,
this component included (recital 15).

What the directive weighs when it asks whether a product is defective is what
this page and the guides give an integrator: the instructions for installation,
use and maintenance, the cybersecurity requirements that apply, and whether
updates needed for safety were provided (Articles 7 and 11).

## Personal data

The site that uses the package decides what personal data it processes; the
package adds no recipient and no purpose of its own.

- **What it processes.** The document the Payload admin posts to the page
  while an editor works, and the credential that authorizes the preview: the
  editor's Payload session cookie under `payload-session`, a signed token
  under `signed-token`.
- **Where it sends anything.** To the site's own origin and to the Payload
  server the project names in `serverURL`. The session cookie is forwarded to
  that Payload server to verify it and to read the draft. Nothing goes to the
  maintainer or to a third party, and there is no telemetry.
- **What it stores.** No cookie. One `sessionStorage` entry, the scroll
  position, written by the `document-save` plugin before the reload it asks
  for and removed when read after it.
- **The one outside request.** `npx pll doctor --updates` asks the npm
  registry which versions exist. It names the package and nothing of the
  project, and only that command makes it.

## Accessibility

Directive (EU) 2019/882 sets accessibility requirements for consumer products
and for services such as e-commerce. It applies to the site, not to a library.
The package renders no interface of its own on a visitor's page. In a preview
it patches the page's existing elements in place, so the markup a visitor gets
is the markup the application rendered; the browser suite includes
accessibility assertions ([testing.md](testing.md)).
