# STRIOTYPE — Project instructions

These are the standing, repository-wide instructions for Claude Code. Read them at the start of each task. Use the current maintainer-approved release brief for milestone-specific requirements; for the next milestone, that is `STRIOTYPE-NEXT-RELEASE.md`. If a brief is not in the repository, the maintainer may provide it with the task. Do not treat a roadmap entry as permission to implement unrelated work.

## Project identity

- Product name: **Striotype**.
- Official domain: **https://striotype.com**.
- Repository: `itsmikeandre/striotype`.
- Maintainer: Michael André (@itsmikeandre). This is a personal open-source project, not an Altokoda commercial product.
- Positioning: **A modern, privacy-first design and printing studio for barcodes, QR codes and labels.**
- Brand headline: **Barcodes, drawn to the millimetre.**
- Licence: MIT. Preserve the existing `LICENSE` file and all required third-party notices.
- Mission: make creating, customising, validating, exporting and printing reliable barcode and label artwork exceptionally simple, including in batches.
- Build an original product useful to businesses and individuals globally, with particular attention to South African retail, manufacturing, logistics, food, inventory and small-business workflows.
- Product language: clear English, British/South African spelling, metric measurements.

## Product principles

1. **Immediate utility:** the website makes the product easy to understand and the studio at `/studio` is available immediately, without sign-in or a paywall.
2. **Visual simplicity:** give the user a real live preview, essential controls and progressively disclosed advanced settings.
3. **Technical integrity:** barcode correctness takes priority over decorative freedom. A generated symbol is not automatically a valid identifier or a certified compliant label.
4. **Privacy:** all user data, including batch data, is processed locally in the browser. No account or remote generation API is required.
5. **Quality:** readable, tested code; accessible interfaces; predictable behaviour; transparent limitations; precise physical output.
6. **Extensibility:** isolate format schemas, encoding, validation, geometry, rendering and export so they can be reused later.
7. **Meaningful openness:** Community is genuinely useful without commercial restrictions, artificial rate limits, watermarks or withheld essential features.

## Product scope and edition policy

Maintain and improve the existing application. Never restart the project simply because a prior architecture is inconvenient.

### Community — free and open source

All core functionality remains free, including for commercial users under the MIT licence:

- Single barcode and QR code generation, including advanced supported symbology settings.
- An editable, millimetre-based design canvas for barcode, text, shape and image elements: placing, dragging, snapping, safe resizing, rotation, layering, duplication and undo. Retain keyboard operation and existing templates.
- Local design-file save/open, with compatibility for existing saved documents and rigorous validation of untrusted files.
- SVG and high-resolution PNG export from validated artwork, plus individual true-size printing.
- **Free batch printing:** repeated labels, local CSV import and pasted data, field mapping, quantities, row validation, preview, A4 sheet layouts and individual thermal/label-roll pages.
- A growing catalogue of validated barcode standards and structured payload presets, including South African business priorities.
- Supported fonts, local custom fonts, accurate sizing, clear errors, useful export feedback and documentation.

Keep the default single-code experience quick. Opening the studio should provide an immediately editable demonstration design, such as the existing Code 128 example. Do not add extra setup steps to simple generation.

The former five-format, one-design-at-a-time and no-glass restrictions are superseded. Free batch functionality and broader format coverage are approved directions; never advertise an incomplete feature as implemented.

### Out of scope unless separately approved

- A Pro application, paid accounts, subscriptions, payment processing, proprietary services, hosted API, cloud workspaces, cloud storage and commercial licence changes.
- Backend services, database, additional Workers APIs, D1, R2 or any server-side encoding pipeline.
- Native PDF/ZIP downloads or XLSX import, unless a future milestone explicitly requests them. Browser print-to-PDF may be available via the user's print dialog; describe it accurately.
- CLI, SDK publishing, external service integrations, specialised regulated or carrier/payment schemes that have not passed verification.

A possible future paid offering must be separately scoped and authorised. Do not restrict existing MIT functionality or introduce artificial limitations to incentivise upgrading. Do not imply that Pro exists or that commercial use of Community requires payment.

## Website, domain and routes

Keep one static Astro website and studio in the existing repository. Share components, design tokens, metadata and domain logic.

- `/` — concise, professional product homepage with immediate studio access, real product visuals, clear benefits and a small number of useful business-use examples.
- `/studio` — complete free studio, including batch printing. Preserve supported format/template deep links such as `/studio#ean13` and `/studio#shipping-label`. Only safe format/template identifiers may appear in the address; never user payloads.
- `/formats` — searchable/browsable catalogue of supported barcode symbologies and payload presets, data requirements, use cases, limitations and verified support status. Keep validation rules sourced from the typed format registry, and editorial descriptions in the existing format-guide boundary.
- `/docs` — studio, batch printing, sizing, exports, installation, self-hosting, identifier guidance and contributing.
- `/changelog` — public release history generated from `CHANGELOG.md` at build time.

Use `SITE_URL=https://striotype.com` for the official production build. Preserve configurable origins for local and self-hosted builds; do not falsely canonicalise them to the official domain. Verify canonical URLs, internal links, Open Graph metadata, icons/manifest and static route handling. Keep the official domain, GitHub repository URL and README links consistent. Do not claim production deployment or domain availability unless verified.

Retain Cloudflare Workers static assets compatibility and document HTTPS/custom-domain setup. Do not configure a live domain, alter DNS, publish or deploy without explicit approval.

Never fabricate testimonials, customer logos, partners, adoption figures, awards, certifications or production readiness. After a studio visual change, refresh the real screenshot with the existing capture workflow.

## Barcode standards and South African priorities

Use the current release brief for the detailed coverage matrix and implementation phases. The target is a broad, independently implemented standards catalogue, not a clone of a competitor's navigation or service.

### Prioritise real South African business workflows

- Retail product and shelf labels: EAN-13, EAN-8, UPC-A/E for assigned identifiers; GS1 DataBar where appropriate.
- Stock and asset labels: Code 128, Code 39 and other validated conventional linear symbologies.
- Cartons and pallets: ITF-14, GS1-128, GS1 AI (01) for GTIN-14 and AI (00) for SSCC.
- Food and traceability: GS1-128, GS1 DataMatrix, GS1 QR Code, verified Application Identifiers (GTIN, lot, expiry, serial, etc.) and verified local variable-measure/28 or 29 prefix schemes where applicable.
- Consumer information: QR Code, Data Matrix, GS1 Digital Link, valid contact, URL and other supported mobile payloads.
- Publishing: ISBN, ISSN and ISMN using legitimate supplied identifiers.
- Logistics, shipping and postal identifiers: standard symbols and operator-issued data only; never simulate official carrier labels or suggest carrier acceptance.
- Payment links: ordinary QR encoding of a legitimate merchant-provided URL; QR+ and other dedicated payment schemes require separate technical, scheme and rights verification and maintainer approval. No payment processing.

Use GS1 South Africa, GS1 global specifications, independent official scheme sources and correctly licensed upstream libraries. Do not require a 600/601 prefix in ordinary EAN validation, imply any GS1 prefix proves a product's origin, or issue official GTINs/SSCCs. Variable-measure numbering and carrier/payment rules can be local or trading-partner-specific; verify applicable rules before supporting a preset.

### Expand the catalogue responsibly

- Broaden linear, stacked, matrix, GS1 DataBar/composite, 4-state, publishing, postal, contact/mobile, healthcare and other relevant families in measured milestones, including the distinct standards-based formats and legitimate payload types inventoried in the release brief.
- A symbology is different from a payload preset: a QR URL, Wi-Fi or vCard is not a different barcode geometry. Keep aliases and variants clear; do not inflate a marketing count.
- Prefer maintained bwip-js/BWIPP implementations, checked against the installed version and official encoder documentation. Do not write a new encoding algorithm merely to avoid using a maintained dependency.
- Maintain a coverage matrix in the repository (for example `docs/barcode-coverage.md`) with encoder/version, standard/owner, geometry, payload constraints, independent verification, tested outputs, known limitations and status: **supported and validated**, **experimental**, **planned**, or **blocked/unsupported**. Keep the website, README and changelog consistent with actual support.
- An enabled format must work through the same validation, rendering, save/open, PNG/SVG, print and batch pipeline. No placeholder formats or silently approximated geometry.
- Gate specialised pharmaceutical, postal, payment, government, regulated or scheme-specific payloads on verified documentation, lawful use, actual encoding rules and independent conformance tests. Do not create fake official documents, authorisations or credentials. Never present experimental or planned capabilities as production-supported.

## Independent implementation and IP

- TEC-IT's public website and generator are references for broad professional presentation and market coverage only. Likewise, other design tools may inspire general design principles, not proprietary interfaces.
- Do not copy competitors' source code, SDK, API, service output, documentation, examples, assets, imagery, screenshots, logo, distinctive brand elements, interface layouts, marketing language or proprietary templates. Do not scrape or embed an external generator.
- Implement standard symbologies independently using properly licensed dependencies and authoritative specifications. Use factual standard names accurately, with original descriptions and a distinct taxonomy.
- Review dependency, font, image and specification terms, relevant trademark treatment and any restricted or specialised scheme before use. Preserve required attribution and notices. Raise uncertain rights, patent or legal questions rather than assuming a public standard grants unlimited use.
- Never imply endorsement, affiliation, partnership or certification by TEC-IT, GS1, a carrier, a bank or another organisation. Striotype is an independent project.

## Free batch processing and print

Batch output must be built from the same validated design model and rendering pipeline as individual designs.

- Support repeated copies of one label with no CSV, or import local CSV/pasted tabular data for distinct values.
- Parse robustly; support normal delimiters, quoted values, UTF-8 BOM and regular line endings. Preserve identifiers as strings, including leading zeros, intentional whitespace and case. Never execute imported formulas or scripts.
- Map columns to eligible barcode and text elements, optionally including a positive-integer quantity. Preserve unmapped elements and the original design.
- Provide preview, row-level validation, explicit reasons for invalid data and accurate label/page counts. Block invalid batches by default; any explicitly authorised exclusion must show exactly what was excluded. Never silently truncate, duplicate, alter or skip records.
- Provide A4 (210 × 297 mm) sheet layout by default, with configurable margins and spacing, and one-label-per-page thermal/roll printing. Calculate fit, positions and page counts in physical millimetres without stretching, clipping or shrinking artwork.
- Warn about browser/printer scaling, page headers/footers and paper settings. Keep output free of UI chrome and decorative styling; preview before printing.
- Use measured, documented technical limits, bounded processing, sensible chunking and clear errors/progress. Do not introduce artificial quotas or paid-only limits.

## Technical stack

Use the existing repository and actual package configuration. Inspect before changing dependencies or running scripts.

- Astro static output, React islands, strict TypeScript.
- Tailwind CSS with central design tokens; accessible shadcn/ui primitives selectively where helpful.
- pnpm, committed lockfile and supported Node.js LTS consistent with project configuration.
- Existing maintained bwip-js/BWIPP implementation for client-side barcode encoding; verify the actual installed package, APIs, exports and rendering adapters against current upstream documentation. Preserve the existing raw geometry pipeline when possible; adapt correctly for new shapes.
- Rasterise the same validated vector artwork to PNG locally at an explicitly chosen resolution. No artwork stretching.
- Vitest and Playwright; ESLint, Prettier and Astro type checking.
- GitHub Actions CI, Cloudflare Workers static assets and portable static self-hosting.

Use existing versions and a frozen lockfile unless a change is necessary; choose compatible maintained stable versions. Review dependency licences, security, maintenance, bundle cost and official docs. Preserve documented security overrides (including the css-what compatibility override if still present) until a verified safe change. Do not add a package when an existing dependency or the browser can do the job.

## Architecture

Maintain one application. Follow the actual directory layout; this is a map of boundaries, not a requirement to create empty files.

```text
src/
  pages/         # homepage, studio, formats, docs, changelog, 404
  layouts/       # shared site shell and metadata
  components/    # site, editor and reusable UI
  lib/
    barcode/     # typed formats, defaults, validation, geometry, rendering
    design/      # design model, rendering, templates, saved files, export
    brand.ts
    format-guide.ts
    site.ts
  styles/        # shared tokens and site/editor styling
scripts/         # established brand, capture and build tooling
tests/           # unit and end-to-end
public/          # owned or appropriately licensed static assets
```

Keep barcode validation, encoder adaptation and geometry independent of React, Astro and the DOM. Keep batch import/mapping, row validation, quantity expansion and pagination in small pure typed functions when possible.

- Maintain versioned barcode/design document types. Use discriminated unions, format-specific schemas and capability metadata to prevent invalid combinations.
- Centralise the format registry: encoder IDs, aliases, data requirements, check rules, FNC1/AI semantics, module geometry, human-readable text, quiet zones, settings and supported output methods. Do not assume every format fits a linear-or-square-matrix model.
- Extend adapters to handle stacked, 4-state, composite, hexagonal/nonrectangular and other supported geometry properly; do not approximate needed bars or proportions.
- Return validated artwork or typed errors, not raw library exceptions. Derive live preview and exports from the same validated source. If an old valid preview is retained while editing, visibly mark it stale and disable output.
- Keep local PNG conversion and downloads in the export boundary; use object URLs responsibly and revoke them.
- Keep editor state simple and local. Do not introduce another editor, duplicate encoding logic, a monorepo or new infrastructure without demonstrated need.
- Preserve saved design schema version compatibility independently of application SemVer; explicitly test and document any migrations.

## Barcode correctness and trust

- Resize by selecting valid native module widths, dimensions, aspect ratios or heights, never by distorting the artwork.
- Use the maintained encoder's actual geometry. Preserve required clear space/quiet zones, guard bars, bearer bars, error correction, composite components and module proportions for the selected standard and use case.
- Validate allowed characters, encoding, length, check digits, separators and structured payload fields. Use safe, typed options, not unrestricted raw encoder configuration.
- Never silently change, trim, truncate or substitute encoded data. When a valid base value permits check-digit calculation, explicitly show the resulting value. Reject an invalid supplied checksum.
- Optional human-readable text must comply with the selected symbology; refuse a custom font that lacks required glyphs or collides with the symbol. Read TTF/OTF files locally, keep them in memory only, and do not transmit or automatically persist them.
- Constrain colour and scale to sensible values. Clearly flag insufficient contrast and incompatible settings. Generated barcode artwork defaults to black on white.
- A syntactically valid GTIN or SSCC is not proof that an identifier has been properly allocated, belongs to the user, or is accepted by a retailer. Striotype renders supplied identifiers; it does not issue them.
- Keep display pixels, output pixels, resolution and physical dimensions distinct. Prefer SVG for exact vector output. Do not imply that pixel count alone makes PNG print-ready.
- Test with independent decoding or authoritative conformance fixtures and actual print-and-scan checks before making any specific production-suitability claim.
- Never claim guaranteed scannability, certified barcode verification, GS1 certification, trading-partner acceptance or regulatory compliance based only on software checks.

## Brand, design and UX

Create a distinct **light, frosted, professional and precise** industrial design tool. Take broad inspiration from the credibility of enterprise barcode/label software, including TEC-IT's clear typography, business-oriented imagery, restrained colour and decisive actions, and the gentle spectrum of modern design software. Do not replicate any proprietary interface or corporate visual identity.

### Identity and design tokens

- Base background: `#F8F9FC`; solid surface: `#FFFFFF`; secondary surface: `#EEF1F8`.
- Ink: `#172033`; secondary text: `#64748B` (darken if necessary for contrast); fine borders: `#E2E8F0`; primary action: `#5555D9`.
- Brand spectrum: turquoise `#20C9B5`, periwinkle `#6187F5`, violet `#A578EA`.
- Brand gradient: `linear-gradient(120deg, #20C9B5 0%, #6187F5 48%, #A578EA 100%)`.
- Preserve the seven centred-bar logomark on a 16-unit square, suggesting a barcode and waveform, with one continuous gradient and a lowercase `striotype` wordmark. The mark encodes nothing. Keep it separate from actual symbol generation. Use `src/lib/brand.ts` and `pnpm brand` for owned brand-asset generation.
- Preserve self-hosted Geist and Geist Mono; use licensed, self-hosted fonts or system fallbacks. Centralise typography, spacing, colour, radius, focus and material tokens in the existing styles.

### Frosted glass and visual direction

- Achieve real frost with translucent white surfaces over subtle, low-saturation spectrum washes, `backdrop-filter: blur(...) saturate(...)`, fine borders and restrained shadows; use readable solid fallbacks.
- Treat glass deliberately: navigation, selected toolbars, floating inspector surfaces and preview framing. Prefer solid surfaces for forms, content, critical status, high-density controls and artboards. Avoid excessive nested layers, heavy filters, overly bright gradients and costly full-screen/animated blurs.
- Use strong editorial typography, disciplined responsive grids, generous whitespace, modest radii, clear action hierarchy and original product imagery. The homepage is professional and business-focused, with a real studio screenshot, original practical print/label examples and independently sourced imagery only where useful and licensed.
- Do not imitate TEC-IT's logo, red accent, exact layout, navigation, customer logos, marketing copy, photos, or other distinctive identity. Maintain Striotype's own purpose and spectrum.

### Workspace controls and accessibility

- Desktop: slim site header and toolbar with print/download, tools on the left, generous canvas, inspector on the right. Maintain the established editor architecture and usability.
- Mobile: toolbar and canvas first, then one panel at a time; natural scroll, useful touch targets, clear selection and no horizontal overflow.
- Use searchable/grouped format selection with common formats first, context-specific guidance and progressive disclosure. Keep the single-barcode workflow uncomplicated.
- Keep normal settings visible and secondary controls collapsed. Ensure first-time generation and download do not require a guide.
- Show real artwork on a clean artboard with appropriate clear space. Zoom is a viewing aid only; never alter export geometry. The artboard, preview content and print/export artwork are isolated from UI glass, gradients, shadows and filters.
- Provide clear input errors and honest status feedback, not fake validation badges or scan animations.
- Aim for WCAG 2.2 AA: contrast on the most colourful underlying surface, keyboard/focus states, screen reader labels, accessible error messages, sufficient touch targets, zoom and reduced-motion support. Never indicate validity by colour alone.
- Keep animation short and purposeful; turn it off for reduced motion. Do not hide content while waiting for animation. Use no decorative filler, fabricated claims, gratuitous motion or oversized marketing sections.

## Privacy, security and performance

- The studio, encoding, batch mapping, validation, preview, export and print work entirely client-side. No remote generation API, analytics, tracking, fingerprinting, external font requests or unapproved runtime network access.
- Never place barcode payloads, imported CSV data, local images or fonts into URLs, logs, telemetry or automatic persistent storage. Explicit user-requested local file save/open is permitted. Maintain existing privacy guarantees and restrictive CSP.
- Treat all imported data and files as untrusted. Validate at domain boundaries. Do not execute formula cells, scripts, HTML, unsafe SVG, arbitrary encoder options or remote references.
- Prefer safe rendering with generated Blob URLs and properly managed object URLs. Do not insert arbitrary SVG/HTML through unsafe raw HTML injection.
- Bound input lengths, image and canvas allocations, batch quantities, pages, file sizes and memory usage. Document actual measured limits. Use bounded processing, cancellation/progress where appropriate and graceful failure; avoid rendering thousands of pages simultaneously.
- Do not include secrets, personal data or customer data in source, screenshots, fixtures or Git history.
- Avoid unnecessary hydration, network requests, heavy libraries and processing on every render. Optimise based on measurements and preserve a useful static shell.

## Versioning, changelog and releases

Use Semantic Versioning and Keep a Changelog. Inspect actual tags, releases and CI status before deciding the next version. Never assume a version was published simply because it exists in `package.json`.

- Treat `package.json.version` as the authoritative application version. Generate common website/studio version links and safe build metadata (for example `/version.json`) at build time. Keep app version separate from saved-file schema version.
- Maintain significant changes under `[Unreleased]` in `CHANGELOG.md`, grouped sensibly. Preserve published version entries and actual dates. Never fabricate release history.
- Render `/changelog` directly from the repository changelog using safe static rendering; do not maintain duplicate release-note text. Link verified releases/tags only. Label preview/unreleased builds honestly; do not infer release status from the version alone.
- When applicable, align version metadata, lockfile, changelog, README, website and non-sensitive build metadata. Add a lightweight version/changelog and tag alignment check in CI.
- With explicit maintainer approval after full checks pass, decide the appropriate SemVer increment, finalise dated release notes, align metadata, create a matching immutable `vX.Y.Z` tag and GitHub Release. Do not automatically publish or tag on commits.
- Do not invent a previous release or retroactively publish an unapproved one; the first genuine release may still be v0.1.0. Only announce deployment to striotype.com after separately authorised deployment is verified.

## Tests and definition of done

Establish a working baseline before modifications. Do not disable checks or weaken existing tests to make CI green.

- Unit-test format validation, accepted/rejected values, check digits, FNC1/AI semantics, data preservation, defaults, native geometry, sizing, colour warnings and error mapping.
- For each enabled format, use independent decoding or authoritative fixtures with exact expected data; compare SVG, PNG, single and batch outputs. Verify quiet zones and specialised geometry, and test valid/invalid edge cases.
- Test file/schema compatibility, untrusted and malformed inputs, large files, malicious-looking text, unsupported characters, rapidly changing input and invalid/stale-output blocking.
- Batch tests: repeated copies, robust CSV quoting and leading zeros, row mapping, quantity, invalid rows, explicit exclusions, deterministic ordering, A4/thermal pagination, physical geometry, batch boundaries and graceful failure.
- End-to-end: open the studio, select a format, change values/settings, inspect preview, download both formats, print preview, reset, save/reopen, batch print, mobile and keyboard workflows.
- Confirm no outbound request contains user data, including bulk data. Preserve CSP and verify no new unapproved external requests.
- Review the actual production build on representative desktop, tablet and mobile viewports. Test glass fallback, text contrast, focus states, reduced motion, print-specific layout and absence of glass in output.
- Check version/changelog/domain alignment and verify real screenshot/brand assets after visual changes.
- Physical print-and-scan tests on appropriate media and scanner/driver combinations are required before claiming specific printer or production validation. If unavailable, report this limitation clearly.

A feature is done only when applicable tests and type checks pass, production build succeeds, security/privacy remain intact, coverage status is accurate and documentation reflects what is actually working. Never report a check as passing unless it was run successfully.

## Commands and repository practices

Inspect actual `package.json` before running commands; use the established scripts and tooling.

- `pnpm install --frozen-lockfile` — install the committed dependency tree.
- `pnpm dev` — local development.
- `pnpm check` — Astro/TypeScript checks.
- `pnpm lint` — lint.
- `pnpm format:check` — formatting.
- `pnpm test` — unit tests in non-watch CI mode.
- `pnpm test:e2e` — Playwright end-to-end tests.
- `pnpm build` — production output.
- `pnpm preview` — serve the production build locally.
- `pnpm brand` — rebuild logo and icon files.
- `pnpm capture` — refresh the real studio image (follow the existing preview/capture setup).

Maintain README, contributor/install/self-host instructions, `LICENSE`, `CHANGELOG.md`, format coverage matrix and CI. Keep README, formats page and roadmap accurate. Do not add community files merely to inflate the repository. Preserve unrelated local changes and user decisions.

Use small, descriptive Conventional Commits when authorised. Do not commit, push, publish packages, create tags/releases, modify repository visibility or permissions, change DNS, connect/modify Cloudflare, or deploy without explicit maintainer approval. Passing CI alone does not authorise publishing.

## Implementation workflow

1. Read these instructions, the supplied current release brief, repository docs, project config and existing source; inspect branch/status, tests and release metadata.
2. Establish the baseline and outline a concise implementation plan, including any conflicting requirements or risky decisions.
3. Implement domain registry, validation, rendering and geometry changes as necessary, with tests and backwards compatibility.
4. Integrate accessible studio controls and the free batch workflow in measured steps; implement expanded format families only where validation is sound.
5. Refine original visual design and homepage, preserving actual artboard/export/print isolation.
6. Update docs, format coverage, changelog, version provenance and domain-ready configuration. Refresh real screenshots and brand assets as necessary.
7. Run applicable full checks, production build and end-to-end tests. Review output and disclose concrete unresolved limitations, including physical testing if unavailable.
8. Report delivered scope, actual support statuses, changed files/dependencies, test results, release state and remaining maintainer actions. Stop before publishing, committing or deploying unless authorised.

Future ideas require their own approval and brief. Do not expand the current milestone simply because an idea is listed.

## Official references

Prefer official current documentation and maintained upstream sources. Verify exact versions, applicable standards, licence terms and scheme rules before relying on details.

- Astro: https://docs.astro.build/
- Astro React integration: https://docs.astro.build/en/guides/integrations-guide/react/
- Astro deployment: https://docs.astro.build/en/guides/deploy/cloudflare/
- bwip-js: https://github.com/metafloor/bwip-js
- BWIPP encoder mapping: https://github.com/metafloor/bwip-js/wiki/BWIPP-Barcode-Types
- BWIPP: https://github.com/bwipp/postscriptbarcode
- GS1 South Africa barcode guidance: https://gs1za.org/barcodes/
- GS1 standards: https://www.gs1.org/standards
- GS1 reference specifications: https://ref.gs1.org/
- GS1 Digital Link: https://ref.gs1.org/standards/digital-link/
- GS1 barcode quality guidance: https://support.gs1.org/support/solutions/articles/43000734141
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- Semantic Versioning: https://semver.org/
- Keep a Changelog: https://keepachangelog.com/

## Working style and repository branding

Make small, coherent changes. Prioritise maintainable, functional solutions over cleverness. Ask the maintainer before consequential product, architecture, security, licensing or publishing decisions; otherwise proceed with sensible defaults. Follow the most recent explicit maintainer direction while preserving standing safeguards. Update this file when long-term conventions genuinely change, not on every feature.

- Do not include "Made with Claude", "Generated with Claude Code" or similar promotional AI attribution in the application, README, documentation or code.
- Do not add Claude branding, badges, logos or promotional links.
- Do not add automated Claude co-author trailers to commits.
- Keep commit messages and pull request descriptions professional and focused on actual changes.
- Preserve all legally required third-party copyright and licence notices.
