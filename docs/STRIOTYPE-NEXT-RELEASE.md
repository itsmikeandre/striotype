# Striotype — Next release implementation brief

**Maintainer:** Michael André (@itsmikeandre)  
**Repository:** https://github.com/itsmikeandre/striotype  
**Official domain:** https://striotype.com  
**Edition:** Striotype Community — free, open source, MIT  
**Status:** Development brief; publication and deployment require maintainer approval

## 1. Objective

Continue developing the existing Striotype application into a refined, genuinely useful barcode and label design workspace for small businesses, independent retailers, manufacturers, print shops and individuals.

The next release must introduce **free batch printing**, expand barcode and data-format coverage with South African business needs first, modernise the visual identity with authentic frosted glass and an original enterprise-grade design, prepare the production website for the newly acquired domain `striotype.com`, and establish a reliable, transparent versioning and release process.

Read `CLAUDE.md`, `README.md`, `CHANGELOG.md`, `LICENSE`, project configuration and the existing implementation before changing anything. Inspect the current branch, local changes, release history and CI status. Do not rebuild the application from scratch or replace working architecture without a demonstrated need.

This brief supersedes the previous instruction limiting the Community edition to one design at a time and prohibiting glass effects, as well as the previous five-format limitation. Update the relevant sections of `CLAUDE.md` so the repository's long-term instructions no longer contradict the approved direction. All other established engineering, privacy, barcode integrity, accessibility and repository practices remain in force.

## 2. Product direction

Position Striotype as:

> A modern, privacy-first design and printing studio for barcodes, QR codes and labels.

Retain the existing headline, **Barcodes, drawn to the millimetre**, where it fits naturally.

Community is a complete, genuinely useful free product, including for commercial users. Newly supported formats and payload presets are part of Community, not a paid tier. Its existing MIT licence remains unchanged. Single generation, label editing, local save/open, standard exports, individual printing and the new batch printing must all remain freely available with no account, paywall, watermark or licence key.

Do not build a Pro application, pricing page, subscriptions, authentication, payment flows, hosted API or cloud workspace in this milestone. Those are possible independently licensed future products, subject to validated demand. Do not promise their launch. Existing open-source functionality must not be removed or artificially restricted to manufacture a reason to upgrade.

## 3. Free batch printing

### Core workflow

Add a discoverable **Batch print** action within the existing studio, without complicating the single-label workflow. Prefer a focused workflow or panel integrated into the current editor rather than a separate dashboard or duplicate editor.

A user must be able to:

1. Create or open one label design.
2. Choose to repeat that design a specified number of times, or import a CSV containing multiple records.
3. Map spreadsheet columns to selected barcode and text fields in the existing design, with an optional positive-integer quantity column.
4. Validate the records and preview representative labels before printing.
5. Choose an appropriate print layout, inspect pagination and label placement, and print the batch at its intended physical dimensions.

Support repeated copies of a single barcode or label even when no CSV is supplied. For CSV-driven batches, support multiple distinct barcode values and accompanying text such as product name, SKU or price. Allow mapping more than one eligible element where the existing design model supports it. Preserve all unmapped design properties and static elements. Do not mutate the original design.

### Import and mapping

- Start with local CSV file import and pasted tabular data; provide a small downloadable example CSV using fictional product data.
- Use a robust, tested parser rather than naive comma or newline splitting. Support quoted values and escaped quotes, CRLF/LF, a UTF-8 BOM and ordinary CSV delimiters. Allow users to inspect/select a delimiter when automatic detection is ambiguous.
- Treat barcode values and identifier fields as strings, preserving leading zeros, deliberate whitespace and case. Never coerce identifiers into numbers or silently alter the data.
- Provide a clear field-mapping step and a preview table with row numbers, mapped values, quantities and validation status.
- Default an absent quantity column to one copy per record. Reject invalid, zero, negative, fractional or excessive quantities with understandable feedback; document the actual technical safety limits.
- Clearly distinguish repeated legitimate values from accidental duplicate records. Never silently remove duplicates.
- Reject malformed files and unsafe input gracefully. Treat all imported content as untrusted text; never execute formulas, HTML, scripts or remote references. Do not send uploaded spreadsheets, local fonts, images or design data anywhere.
- Native Excel workbook import is not required in this release; CSV is the supported spreadsheet interchange format. Do not claim XLSX compatibility until implemented and tested.

### Print layouts

- Provide two practical layout modes:
  - **Label roll / thermal printer:** one label per print page, using the declared physical dimensions.
  - **Sheet printing:** A4 (210 × 297 mm) as the default for South Africa and international users, with configurable label dimensions, page margins, spacing and sheet grid. Include other paper sizes only if fully tested.
- Calculate fitting rows, columns, labels per page, page count and total quantity using the existing millimetre-based geometry. Never stretch, squeeze or clip barcode artwork to fit a grid.
- Show a clear preview of the actual sheet or label page, page count, overflow warnings, record order and blank slots. Provide meaningful errors when the chosen label or margins cannot fit.
- Support a small calibration/test print or first-page preview. Remind users to choose the appropriate paper or label size, actual size / 100% scaling, and disable browser headers/footers where necessary. Actual printer-driver settings still matter.
- Use browser print functionality and print-specific styles. Printing must include only the validated label artwork and intended layout, never the studio chrome, frosted glass, marketing background, menus or decorative UI.
- Browser “Save as PDF” may be available through the operating system's print dialog; describe it accurately. A dedicated native PDF or ZIP export is outside this milestone unless separately approved.
- Retain existing individual SVG and PNG exports and normal single-design printing without regression.

### Barcode correctness

Build the batch result from the same document validation, rendering and geometry pipeline used for individual designs. Do not create another encoder or a parallel validation implementation.

- Preserve barcode module proportions, quiet zones, font constraints and physical sizing.
- Apply the selected symbology's standards-based validation rules to every mapped record, including length, supported characters and check digits.
- Show invalid rows and their exact reasons before printing. Default to blocking a batch containing errors. If the user explicitly chooses to exclude invalid rows, show the excluded rows and exact number of labels remaining before confirmation; never silently skip records.
- Propagate existing overlap, contrast, size and print warnings to the relevant records. Avoid implying that software checks certify barcode scannability or GS1 compliance.
- Never silently substitute values or export a previous valid preview after the current batch becomes invalid.
- Maintain the explanation that EAN/UPC artwork encodes supplied identifiers, not newly allocated GTINs, and that carrier-issued shipping labels are not replaced by Striotype templates.
- Independent decoding tests and real-world print-and-scan checks are critical. Do not claim physical printer validation until actually performed.

### Privacy and responsiveness

All batch import, mapping, validation, previews, rendering and printing remain local in the visitor's browser. Preserve the existing restrictive content security policy and no-analytics posture. Do not add an external generation API, backend, database, storage or account.

Provide clear progress for lengthy processing, cancellation where practical, and a responsive interface. Avoid materialising thousands of fully rendered pages in interactive state unnecessarily. Use bounded queues, incremental rendering or other measured optimisations where appropriate.

Define and document defensible input, record, quantity, page and memory limits based on measured browser performance and the existing application safeguards. Limits must be technical safety measures, not artificial free-plan restrictions. For very large batches, provide an understandable path to print in manageable chunks without skipping or duplicating labels.

Keep the single-barcode workflow as fast and straightforward as it is today.

## 3A. Comprehensive barcode standards and South African workflows

### Scope and independent implementation

Grow Striotype from its original five symbologies (Code 128, Code 39, EAN-13, UPC-A and QR Code) into a genuinely useful general-purpose barcode studio. The breadth of the public [TEC-IT online generator](https://barcode.tec-it.com/en) is a **functional coverage benchmark only**, not a design, code, or content specification. Aim to cover every distinct standards-based format and legitimate payload family represented there, plus locally relevant workflows and additional maintained upstream encoders where justified. Do not promise that the entire target is available on day one.

Use the installed bwip-js/BWIPP encoder independently. Consult the actual package version and supported encoders, the primary standards or scheme owners, and independently sourced conformance fixtures. Do not use TEC-IT's SDK, generator endpoint, output files, source code, API, documentation text, sample data, graphics, logo, distinctive interface or proprietary templates. Do not scrape or embed its service. General symbology names and technical standards terminology may be used factually; write Striotype's own descriptions, examples, taxonomy, UI and validation code. Preserve all required copyright and licence notices for bwip-js, BWIPP, fonts and other dependencies, and review the terms applying to official specifications, trademarks and specialised schemes. Do not claim affiliation, certification or endorsement. A standard or public-facing reference alone is not a blanket permission to reuse copyrighted implementations or a guarantee against an IP dispute; obtain specialist legal advice for uncertain rights, patents, brand use or regulated integrations.

### Priority 1 — South African retail, logistics, food, inventory and everyday QR

Prioritise the following in the next milestone, subject to implementation and validation gates. Source requirements from GS1 South Africa and the relevant GS1 global specifications rather than treating a generator's example as normative.

| Workflow                                    | Formats and features                                                                                                                                                                                                                                  |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Retail products and shelf labels            | EAN-13, EAN-8, UPC-A and UPC-E for legitimate assigned identifiers, including export-oriented labels; size and check-digit validation; human-readable data                                                                                            |
| Small packages and fresh produce            | GS1 DataBar Omnidirectional, Stacked, Stacked Omnidirectional, Limited, Expanded and Expanded Stacked as appropriate to the application; clearly document scanner/retailer suitability                                                                |
| Cases, cartons and stock distribution       | ITF-14 (including standards-appropriate bearer bars and quiet zones); Interleaved 2 of 5; GS1-128, including GTIN-14 through AI (01)                                                                                                                  |
| Pallets/logistics units                     | SSCC using GS1-128 AI (00); support a user-supplied valid SSCC, never allocate a shipping identity; clearly distinguish cartons from logistics units                                                                                                  |
| Traceability and expiry                     | GS1-128, GS1 DataMatrix, GS1 QR Code; a structured GS1 Application Identifier editor for verified AIs such as (01) GTIN, (10) lot, (17) expiry, (21) serial, (00) SSCC; enforce data and separator rules; add other AIs only with verified validation |
| Variable-measure retail                     | Research and validate locally relevant 28/29 prefix schemes and GS1 variable-measure AIs with GS1 South Africa and the relevant retailer; make a scheme-specific preset only when the actual rules and valid supplied numbers are known               |
| Internal inventory and asset labels         | Code 128, Code 39, extended Code 39, Code 93, Codabar and other validated conventional formats; CSV-driven stock and asset labels                                                                                                                     |
| Product information and consumer engagement | QR Code, Data Matrix ECC 200, GS1 Digital Link in QR or Data Matrix; ordinary HTTPS links, product URLs, contact and Wi-Fi presets where compatible                                                                                                   |
| Publishing                                  | Assigned ISBN-13, ISBN-13 with EAN-5 supplement, ISSN with optional EAN-2 supplement, ISMN; validate the relevant identifier and correct EAN encoding                                                                                                 |
| Mail and delivery                           | Generic internal tracking codes; UPU S10 only using properly supplied operator-issued identifiers and verified encoding/check rules; no fake carrier labels                                                                                           |
| Local payments                              | Static QR encoding of a legitimate merchant-supplied payment URL only; investigate South Africa's QR+ framework separately, with current SARB guidance and provider-authorised documentation before supporting a scheme-specific payment payload      |

Use South African examples and workflows meaningfully: independent shops and point-of-sale labels; warehouse stock, cartons, pallets and produce batches; local manufacturers needing lot and expiry labels; A4 adhesive sheets and thermal printer rolls; metric dimensions, ZAR prices (R), and international-format +27 contact examples with fictional demonstration data. Keep the studio equally usable internationally, with no enforced country prefix or country-specific defaults that invalidate other users' data.

Explain that a GTIN or SSCC is an assigned identifier, not simply any number with a valid check digit. Striotype produces the symbol for the data supplied by its user; it is not a GS1 numbering authority. Never imply that 600/601 or any other GS1 prefix proves a product was manufactured in South Africa. Do not generate arbitrary globally assigned retail numbers, claim a check digit proves ownership or retailer acceptance, or label every GS1-related output "GS1 certified". A valid encoding is not the same as a compliant packaging or trading-partner implementation. Direct users to GS1 South Africa when they need genuine identifiers and specifications.

### Priority 2 — wider standards catalogue

Implement the general-use formats that can pass the same validation gates in this milestone, and track the remaining target explicitly in the roadmap. This is an independent coverage inventory, grouped by what a user needs to do rather than reproducing another generator's navigation.

| Family                              | Target coverage                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| General linear and industrial       | Code 128, Code 39 and full ASCII/extended, Code 93 and extended, Code 11, Interleaved and standard 2 of 5, Codabar, MSI variants with explicitly selected check-digit rules, Telepen Alpha and numeric; Flattermarken and one-/two-track Pharmacode where verified                                                                |
| Product identification              | EAN-8, EAN-13, UPC-A, UPC-E, EAN-2/EAN-5 supplements; EAN-14 as a GTIN-14 representation using verified GS1-128 AI (01), plus ITF-14; ISBN, ISSN and ISMN presets                                                                                                                                                                 |
| GS1 DataBar and composites          | All six DataBar families in Priority 1; corresponding DataBar composite variants; GS1-128 Composite and EAN-8, EAN-13, UPC-A, UPC-E composite variants with verified linkage, component geometry and structured data                                                                                                              |
| Matrix and stacked symbols          | QR Code, Micro QR, Data Matrix (including rectangular variants where supported), Aztec, Codablock F, PDF417, MicroPDF417, MaxiCode, Han Xin and DotCode; optionally other verified upstream symbologies such as Code 16K, Code 49 and Code One                                                                                    |
| Structured GS1 2D                   | GS1 DataMatrix, GS1 QR, Digital Link URI in QR Code or Data Matrix; distinguish element-string format from a Digital Link URI                                                                                                                                                                                                     |
| Mobile and web payloads             | Plain text, URLs, telephone, SMS, contact/social-profile and sharing links (including X, Facebook, LinkedIn and app-store links as appropriate); use user-supplied URLs or current documented platform link formats, not platform SDKs or copied assets                                                                           |
| Contacts, events and connectivity   | vCard, MeCard, calendar events and Wi-Fi payloads for QR; Data Matrix or Aztec alternatives where meaningful and tested. Distinguish valid encoding from phone-camera app support; warn that Wi-Fi contents are readable by anyone scanning                                                                                       |
| Postal and shipping                 | UPU S10, Australia Post customer code, Japanese postal customer code, KIX, Korean postal code, Royal Mail 4-state and Mailmark 4-state/2D, USPS POSTNET 5/9/11, PLANET, Intelligent Mail package; DAFT as a bar-state encoding tool and DPD parcel identifier only where authorised rules are verified                            |
| Healthcare and pharmaceutical       | HIBC LIC and PAS on Code 128, Code 39, Aztec, Codablock F, Data Matrix, MicroPDF417, PDF417 and QR; NTIN and PPN in Data Matrix, PZN7/8, Code 32, Pharmacode and Flattermarken; treat these as specialised schemes, not healthcare certification                                                                                  |
| International banking and invoicing | Research-only initially: EPC QR v2, Swiss QR-bill v2.2/v2.3 and legacy v1.0 (supported reference variants only), ZATCA invoice QR and South African QR+. Some requirements may be out of scope, obsolete, rights-restricted or require authorised integration; do not enable or market them until properly validated and approved |

Deduplicate format aliases and payload presets. QR with a web address, a social profile or a contact is not three different symbologies. Provide a clear format/preset selection within the existing editor instead of creating multiple near-identical encoders or a vast hard-coded menu. Prefer a searchable picker with sensible groups and common South African business formats first; preserve a fast path for ordinary users. Add context-specific guidance, useful fictitious examples, and a short explanation of the required data and constraints for each available option.

### Technical implementation and coverage verification

A new dropdown entry is not enough. Inspect the existing narrow `Symbology` union, the `linear | matrix` assumptions, raw geometry adapter, print geometry and design schema before extending them. Introduce a typed format registry and testable adapter boundaries that describe each encoder ID, aliases, payload schema, supported characters/lengths, check-digit handling, FNC1/GS1 semantics, quiet zones, module aspect ratios, sizing, human-readable text, supported styling and output capabilities. Represent linear, matrix, stacked, four-state and non-rectangular/composite geometry correctly; never approximate a specialty symbol using ordinary square pixels, uniform bars or an arbitrary aspect ratio. Do not silently change existing (v1) documents, and implement migrations only if needed.

- Use exact standards-based validation, supported encoder options, official specifications and test vectors. Keep input data as strings; distinguish check-digit calculation from externally assigned identifier allocation. FNC1, group separators, AIs, escapes and encodings must be structured and unambiguous; do not pass unrestricted raw encoder options from untrusted CSV entries.
- Respect native module geometry, guard bars, bearer bars, mandatory margins, contrast, fixed proportions, error correction, composite components and specialised quiet zones. Enforce or warn about format-specific design restrictions and prevent unsafe export where necessary.
- Make each supported format work through the same design, preview, local save/reopen, SVG/PNG export, single-print and batch-print paths. Keep the existing privacy and static-browser architecture.
- Validate generated symbols using independent decoding libraries or verified independent test fixtures, not merely encoder success. Test valid, invalid and boundary values, exact payload/identifier preservation, physical sizes and representative scan results. A standards-based fixture may be necessary for formats that ordinary camera decoders cannot read.
- Add a committed format coverage matrix (for example, `docs/barcode-coverage.md`) containing standard/owner, actual upstream encoder and version, schema, fixtures, independent decoding or verification method, implementation/release status, tested outputs and known limits. Statuses: **supported and validated**, **experimental**, **planned**, **blocked/unsupported** (with concrete reason). Maintain it alongside the public /formats page and changelog. Count distinct supported symbologies separately from payload presets.
- Enable and advertise production support only when the format passes its applicable tests. Experimental formats must be clearly marked, opt-in or unavailable for production export as appropriate. Gate or omit any incomplete specialised scheme rather than generating plausible-looking, invalid output. Never present planned coverage as delivered.
- For healthcare, carrier or payment schemes, verify actual scheme rights, assigned identifiers, approved payload rules, standards versions and representative conformance fixtures before enabling. Do not simulate official credentials, carrier authorisations, government or identity documents, or payment acceptance. This release does not process payments, connect to bank rails, issue transport identifiers or certify regulatory compliance.
- If a format is unsupported by the installed library or requires a new dependency, investigate compatible maintained open-source implementations and document their licence, testability and bundle cost. Do not import proprietary encoder code, bypass rights restrictions or weaken checks to achieve a marketing count.

### Implementation milestones and primary references

1. Implement the typed registry and geometry changes without breaking existing formats. Deliver the validated high-priority South African formats and free batch workflow.
2. Extend broad linear, stacked, matrix and publishing/mobile payload coverage; move verified entries to supported, with format-specific tests and documentation. Add composite/four-state types only when the renderer and validation genuinely handle them.
3. Investigate adjacent and specialised postal, healthcare, payment and regulated variants; track each one even if blocked, and only enable it following standards/rights/engineering verification and maintainer approval. Do not hold back the useful first release indefinitely for niche schemes.

Use the following sources as starting points, verifying the current standards and versions during implementation:

- [GS1 South Africa — barcode types and identifier guidance](https://gs1za.org/barcodes/)
- [GS1 global standards](https://www.gs1.org/standards) and [GS1 specifications registry](https://ref.gs1.org/)
- [GS1 Digital Link](https://ref.gs1.org/standards/digital-link/) and [GS1 prefix guidance](https://support.gs1.org/support/solutions/articles/43000734188)
- [bwip-js source and documentation](https://github.com/metafloor/bwip-js), [BWIPP encoder mapping](https://github.com/metafloor/bwip-js/wiki/BWIPP-Barcode-Types), [BWIPP source and licence](https://github.com/bwipp/postscriptbarcode)
- [Universal Postal Union standards](https://www.upu.int/en/Postal-Solutions/Programmes-Services/Standards)
- [South African Reserve Bank](https://www.resbank.co.za/) (verify current QR+ publications and applicable scheme documentation)
- [CIPC](https://www.cipc.co.za/) (intellectual property guidance; seek qualified advice when needed)

## 4. Brand modernisation — light, frosted, precise

Refine the existing Striotype identity into a light-first professional design workspace with the visual credibility of serious industrial software. Take high-level inspiration from the [TEC-IT corporate website](https://www.tec-it.com/en): crisp typography, white space, clear business-oriented positioning, disciplined navigation, restrained accent colour, prominent actions and practical industry photography. Combine that enterprise character with the soft spectrum and authentic frosted-glass material of Striotype. This is a reference for quality and atmosphere, not an instruction to reproduce the site's visual identity or individual pages.

### Creative direction — a distinct industrial design language

- Keep the interface predominantly light white/very pale neutral, with dark ink/slate type, a strong editorial headline and clear, compact action hierarchy. Use the existing Striotype violet action colour and turquoise/periwinkle/violet spectrum, not TEC-IT's red brand accent, logo, fonts, copy, or exact colour combinations.
- Prefer a disciplined responsive grid, balanced margins, simple rules, finely drawn icons, restrained corner radii and consistent controls. The marketing pages should feel reliable, technical, modern and professional rather than like an animated consumer landing page.
- Make the homepage independently composed around **Barcodes, drawn to the millimetre**, a short original explanatory subheading and a prominent **Open studio** action. Provide a secondary **View supported formats** or GitHub link; avoid a copied announcement strip, WEB/APP switch, mega-menu or sales/contact CTA. Keep navigation compact and appropriate to Striotype's actual scope (Studio, Formats, Docs and Changelog).
- Use a real studio screenshot or a locally generated product demonstration, with close-ups of original labels and print sheet previews rather than invented functionality. If broader business-use imagery helps, use independently licensed or original photography of labelled stock, South African retail, packaging, warehousing, food production or an actual label printer, and document its source/licence. Do not reuse TEC-IT photos, renderings, screenshots, client logos or layouts.
- Explain real capabilities through a small set of practical use cases: design a retail label, prepare stock/asset labels, and batch print a sheet or roll. Do not copy the competitor's section order, slogans, graphics, visual arrangements or number of cards. Use only content that helps visitors understand or operate Striotype.
- Build trust through demonstrable product artefacts: open-source link, MIT licence, local-processing/privacy explanation, tested format catalogue, actual release notes and print guidance. Do not borrow client logos, prominent partner marks, adoption figures, certifications, testimonials or enterprise claims.
- Keep genuine glass selective: frosted navigation, floating toolbars, inspector panels and selected preview framing with a soft spectrum beneath. Use solid foundations for editorial reading, forms, precise editing and printable content. The result should feel like an original professional Striotype product, not a TEC-IT reskin or a decorative glass showcase.

Draw inspiration from the broad material qualities of modern design software, but create an original visual language rather than copying TEC-IT, Gemini, Canva or any other proprietary interface.

Preserve the recognisable seven-bar barcode/waveform logomark, lowercase wordmark and self-hosted Geist/Geist Mono typography. Improve optical balance and consistency if needed; do not replace the established concept without a reason. Regenerate the existing colour, monochrome, favicon, application and social-image assets through the existing brand tooling if changed.

### Palette and materials

Use the established spectrum as the brand anchor:

- Turquoise: `#20C9B5`
- Periwinkle: `#6187F5`
- Violet: `#A578EA`
- Ink: `#172033`
- Secondary text: `#64748B` (darken when needed for contrast)
- Primary action: `#5555D9`
- Base background: `#F8F9FC`
- Solid surface: `#FFFFFF`

Use the existing brand gradient:

```css
linear-gradient(120deg, #20c9b5 0%, #6187f5 48%, #a578ea 100%);
```

Introduce a restrained, genuinely frosted-glass material over soft, low-saturation spectrum washes. A white card over an opaque flat background is not sufficient: translucency and backdrop blur should be visible where appropriate.

Suggested starting tokens (refine after visual and accessibility testing rather than applying blindly):

```css
--surface-glass: rgb(255 255 255 / 0.76);
--surface-glass-strong: rgb(255 255 255 / 0.9);
--glass-border: rgb(255 255 255 / 0.85);
--glass-blur: 18px;
--glass-saturation: 135%;
--glass-shadow: 0 12px 40px rgb(23 32 51 / 0.07);
```

Use a solid or near-solid fallback for unsupported backdrop filters, then enhance with native `backdrop-filter: blur(...) saturate(...)` where supported. Keep boundaries, focus indications and text legible against the most colourful possible underlying background. Glass should visually communicate distinct interface surfaces, not obscure information.

### Apply deliberately

- **Homepage:** a subtle spectrum atmosphere on a white/light background, a refined header, direct product headline and studio entry button, and a real, updated studio screenshot in a frosted frame.
- **Studio:** selective frost on navigation, toolbar, inspector or floating controls. Keep input controls and critical status/error surfaces sufficiently opaque and predictable. Maintain the desktop and mobile editor workflows.
- **Batch print:** focused, calm transaction-like steps with useful mapping/validation controls and a clear print preview.
- **Documentation, formats and changelog:** readable, predominantly solid text surfaces with restrained glass navigation and highlights.
- **Logo:** use the brand gradient as a continuous accent, never alter actual barcode artwork to match the brand.

Do not introduce excessive nested translucent surfaces, giant gradients, heavy shadows, decorative badges, fake statistics, generic SaaS sections or animation that distracts from the editor. Prefer natural spacing, deliberate visual hierarchy and fine geometric detail.

The actual artboard, barcode preview and printed/exported artwork must remain isolated from decorative glass, gradients, shadows and layout filters. Default generated barcode artwork remains black on white. Print styles must turn off all application decoration.

Ensure WCAG 2.2 AA contrast targets, keyboard operation, touch targets, screen reader names, reduced-motion support and readable mobile layouts. Check both supported backdrop-filter environments and solid fallbacks. Avoid multiple expensive full-screen blurs or continuously animated filters; test rendering and scroll performance on representative mobile devices.

## 5. Official website and domain

The approved official domain is **https://striotype.com**.

Keep the existing static Astro website and free Community studio in the same repository. Maintain the established routes:

- `/` — concise product homepage with immediate access to the studio.
- `/studio` — complete free visual studio, including batch printing.
- `/formats` — validated symbologies and structured payload presets, South African use cases, data requirements and documented coverage status.
- `/docs` — how to use, print, self-host, and contribute.
- `/changelog` — public-facing version history and release notes, derived from the repository changelog.

Update product descriptions, keywords, documentation, social-preview assets and the studio screenshot to reflect the new release. Include original, accurate guidance for South African retail, GS1 and batch-printing workflows; never imply an official GS1 or carrier partnership. Use the real product; do not invent screenshots, customers, usage numbers, awards or testimonials.

Configure the **official production build** with `SITE_URL=https://striotype.com` using the existing Astro site configuration. Keep local development and self-hosting portable: a different host must remain able to set its own origin, and local builds must not falsely canonicalise themselves to the official domain.

Verify canonical URLs, internal links, Open Graph metadata, manifest/icons and static route handling. Add a sitemap/robots configuration if justified and compatible with self-hosting. Do not add unapproved external scripts or analytics.

Add accurate official website and Launch Studio links to the README and package metadata when appropriate; keep repository links intact. Do not claim the domain is live until its deployment is verified. Record the repository About website field as a maintainer action if it cannot be safely updated from the working environment.

Retain Cloudflare Workers static assets compatibility. Prepare clear official deployment and custom-domain instructions, including HTTPS and optional www-to-apex redirect setup. Do not modify DNS, connect Cloudflare, publish the site or change repository visibility without express approval.

## 6. One authoritative version and release history

Striotype must maintain a consistent, traceable version history across the source repository, website and distribution artifacts.

### Versioning policy

- Use Semantic Versioning and the existing Keep a Changelog conventions.
- Treat `package.json.version` as the authoritative application version. Read it at build time rather than manually duplicating version strings in components, documentation or assets.
- At the time this brief was prepared, the repository declared `0.1.0` and had no published GitHub releases. Inspect actual tags and releases again before choosing the release number. If the initial version has not been released, keep these changes under `[Unreleased]` and prepare the first real `v0.1.0` release. Do not fabricate an earlier release or retroactively tag an unapproved version.
- If `v0.1.0` has genuinely been released by the time work begins, the new backward-compatible feature milestone should be `v0.2.0` (or the next appropriate minor version). Use patch increments for fixes and document any breaking changes explicitly.
- Use pre-release identifiers only when deliberately preparing a named prerelease. A pull request or merged commit is not automatically a released version.
- Keep the application version separate from saved design-file schema versions. Preserve compatibility with existing `version: 1` design files; do not increment their schema simply because the application version changes. If a schema change becomes necessary, document and test migrations.

### Changelog

Keep `CHANGELOG.md` as the source of truth for release notes:

- Record significant user-facing changes as they are implemented under `[Unreleased]`, grouped by Added, Changed, Fixed, Security, Deprecated or Removed when applicable.
- Preserve every published release entry and its actual release date. Never overwrite or fabricate history.
- When a release is explicitly approved, move its entries into a dated version section, update version metadata, and add an appropriate GitHub tag/compare link based on actual tags.
- Keep the new `[Unreleased]` section available for subsequent work. Maintain meaningful, concise notes rather than copying every commit message.

### Website version and changelog

- Add a small visible version link in the common footer and compact studio footer, derived from the build's application version. Link to `/changelog`.
- Create `/changelog` using the committed `CHANGELOG.md` at build time. Render headings, dates, notes and valid links through a safe static rendering approach. Do not require a second manually maintained changelog or a runtime GitHub API call.
- List current and previous versions, their real release dates and user-facing changes. Label unreleased work clearly as **Unreleased**, **In development** or **Preview**. Do not display an unreleased version as already published.
- Derive the README's version display from the release process or omit a manually maintained version badge; prevent contradictory version claims.
- Provide links to the actual GitHub Releases page and specific verified releases/tags where available. Preserve usability if a self-hosted copy cannot access GitHub or release information is not public yet.
- Include a static, non-sensitive build/version metadata file (for example, `/version.json`) containing the version and, when supplied by CI, a short source commit identifier and release/preview status. Generate it at build time and use safe defaults locally. Do not expose secrets or private environment variables. Do not rely on fetching this endpoint from the editor; the existing restrictive CSP remains in force.
- If identifying a deployed version, derive release status from the verified build/tag provenance, not from a guess based on the version number alone.

### Repository release workflow

Document and establish a small, reliable release process using existing tooling:

1. Keep feature development and fixes documented in `[Unreleased]`.
2. Run the full checks, tests and production build; require an honest pass before release.
3. With maintainer approval, determine the appropriate next version, update application/package metadata and changelog release notes, and ensure generated artifacts/lockfile are consistent.
4. Verify version alignment in CI. Add a lightweight version/changelog consistency check and a release-tag validation check if appropriate; a tag such as `vX.Y.Z` must match `package.json.version`. Do not introduce automatic release publishing.
5. With explicit approval, create a matching Git tag and GitHub Release using the confirmed changelog notes.
6. Deploy the verified release commit to the official domain only when separately authorised. Verify the displayed production version, changelog, build metadata and functionality against that release.
7. Subsequent patches or feature releases repeat this process.

Use a clean, descriptive release PR or commit, consistent Conventional Commits, and immutable tags for published releases. Document the steps in `CONTRIBUTING.md`, or a short dedicated release guide linked from it. Do not automatically bump versions on every commit, automatically publish releases, or commit generated temporary files.

## 7. Engineering and implementation boundaries

Keep the existing stack and static architecture: Astro, React islands, TypeScript, Tailwind, pnpm, bwip-js and the established Vitest/Playwright setup. Inspect the real code and use the existing dependency versions and lockfile unless a justified change is necessary.

- Isolate mapping, row validation, quantity expansion, pagination and physical print geometry into typed, testable domain functions independent of React and, wherever practical, the DOM.
- Reuse the existing design documents, templates, validation, rendering, export and editor-state boundaries.
- Integrate the smallest necessary UI changes with existing accessible components and styles.
- Avoid introducing a second editing application, monorepo, backend, duplicate encoding logic or unnecessary dependencies.
- Preserve existing security configuration, dependency overrides (including the documented css-what compatibility override until it can safely be removed), local font handling, input restrictions and content security policy.
- Review any new dependencies for licence compatibility, maintained status, supported APIs, security and bundle impact. Consult official documentation where required.
- Keep British/South African English spelling and metric measurements consistent.

## 8. Testing and definition of done

Begin with a baseline check of existing functionality and tests, then add focused tests for the new workflow.

### Required batch tests

- Repeated copies, multi-row mapping, text bindings, per-record quantities and deterministic order.
- Quoted CSV, leading-zero identifiers, empty cells, bad headers, malformed rows, special characters and Unicode input where the chosen format permits it.
- Invalid identifiers/check digits, excessive quantities, invalid mappings, dimensions and layout conflicts.
- Explicit exclusion of invalid rows; no silent truncation, alteration, duplication or skipped records.
- A4/custom sheet pagination, margins and spacing; thermal label page sizing; no clipping and no unexpected scaling.
- Independent decoding of representative batch-generated symbols for each supported format.
- The current single-design print, save, reopen, SVG and PNG workflows continue to work.
- Privacy tests confirm that bulk data remains local and that the restrictive CSP is not weakened.
- Performance and graceful failure at documented batch boundaries.

### Required format tests

- Audit every format tagged supported against the committed coverage matrix; verify valid/invalid/boundary inputs, assigned identifier guidance, applicable check digits, special character encoding, structured GS1 AIs, FNC1 and separator placement.
- Verify native geometry for linear, matrix, stacked, composite, four-state or other shapes as enabled; ensure quiet zones, module dimensions, human-readable text, and correct print/export scaling.
- Use independent decoding or authoritative test vectors with exact expected data for each enabled format; test multiple payloads and sizes. Add explicit tests for local priority workflows, including EAN-8/13, ITF-14, GS1-128 and SSCC, GS1 DataBar/2D, Digital Link, and variable-measure presets only when properly verified.
- Verify save/reopen compatibility for existing documents, single and batch output, validation warnings and refusal of unsupported or malformed data.
- Review source provenance and dependency licence notices; verify no third-party generator/API calls, copied competitor assets or unsupported claims. Publish a coverage status for every planned speciality format, including blocked or experimental cases.

### Required visual and release tests

- Review the homepage, studio, batch workflow, formats, docs and changelog on desktop, tablet and mobile.
- Check readable text on all translucent backgrounds, focus states, accessible error feedback, zoom, reduced motion, and fallback styling.
- Inspect production preview and print-specific output; verify that glass cannot contaminate the actual label.
- Confirm the visible version, changelog, version metadata and release state agree with the authoritative source.
- Confirm the official production-origin build uses the correct canonical and social URLs while ordinary self-hosted builds remain portable.
- Rebuild brand assets with the existing brand script if changed; refresh the real studio screenshot using the current capture workflow and verify the README image.

Run the actual repository checks using its installed dependencies and configuration, including:

```sh
pnpm install --frozen-lockfile
pnpm format:check
pnpm lint
pnpm check
pnpm test
pnpm build
pnpm test:e2e
```

Run Prettier on all changed files where required, including Markdown tables. If browser binaries are missing, follow existing Playwright setup instructions.

Exercise a production build and document any warnings and limitations. Physically test an A4 sheet and a thermal label printer with real scanners before making claims about those specific devices or materials. If physical testing is unavailable, clearly state that it remains outstanding.

Do not report tests as passed unless they were run successfully. Do not suppress, weaken or rewrite failing checks simply to make CI green.

## 9. Documentation and completion report

Update `CLAUDE.md`, `README.md`, `CHANGELOG.md`, website documentation and contributor/release instructions to reflect actual implementation.

The README must explain the actual supported format families and the difference between symbologies and payload presets, link to the maintained coverage matrix and GS1 South Africa guidance, explain free batch printing, how to use the live website once verified, installation, static self-hosting, privacy and technical limitations. Remove the outdated roadmap statement implying that all batch printing is still a future milestone once the feature is implemented.

At completion, report:

- What functionality was implemented and what remains deliberately out of scope, including the supported/experimental/planned/blocked format coverage matrix and any outstanding South African scheme verification.
- The final version and whether it is unreleased, preview or released.
- Files changed and any new dependencies, with reasons.
- Actual test and build outcomes, plus any unresolved security, accessibility, printer validation or performance issues.
- Whether the changelog, website version and repository metadata agree.
- The exact remaining actions for Cloudflare deployment, domain configuration, public visibility, tagging and release publication.

Keep the repository free of AI branding, promotional attribution and automated Claude co-author trailers. Preserve required third-party copyright and licence notices.

**Do not commit, push, create a GitHub release or tag, change repository visibility, modify DNS or deploy without my explicit approval.**
