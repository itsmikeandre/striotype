<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/striotype-logo-light.svg">
    <img src="public/brand/striotype-logo.svg" alt="Striotype" width="285" height="48">
  </picture>

  <h1>Design it once. Print it exactly.</h1>

  <p><strong>Striotype Community</strong> — a free, privacy-first design and printing studio for barcodes, QR codes and labels.</p>
  <p>Design visually. Print at real dimensions. Keep your data on your device.</p>

  <p>
    <a href="https://striotype.com/studio"><strong>Open studio</strong></a> ·
    <a href="#supported-formats">Barcode formats</a> ·
    <a href="#batch-printing">Batch printing</a> ·
    <a href="#quick-start">Run locally</a> ·
    <a href="CHANGELOG.md">Changelog</a>
  </p>

  <p>
    <a href="https://github.com/itsmikeandre/striotype/actions/workflows/ci.yml"><img src="https://github.com/itsmikeandre/striotype/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-5555d9" alt="MIT licence"></a>
  </p>

  <p><sub>33 supported formats · Free batch printing · Browser-based · <a href="https://striotype.com">striotype.com</a></sub></p>
</div>

![The Striotype studio editing a shipping label with QR and Code 128 barcodes, physical measurements, template thumbnails and adjustable barcode settings](public/images/studio.png)

## What is Striotype?

Striotype brings barcode generation, visual label design and batch printing into one browser-based workspace. It is built for independent retailers, manufacturers, warehouses, print shops, developers and anyone who needs reliable, precisely sized images of barcodes or labels.

Unlike a generator that only returns an image of a single symbol, Striotype lets you build an entire label, combine multiple elements, reuse the design and turn spreadsheet data into a batch of individual labels.

**Community is free and MIT-licensed, including for commercial use.** There are no accounts, subscriptions, watermarks or paid-only limits on its supported design, export and batch-printing workflows. Documented technical limits keep browser processing responsive.

### Design and print

- **Visual editor:** compose barcodes, text, shapes and pictures on a millimetre-based canvas, with snapping, layers, rotation, duplication, undo and keyboard controls.
- **Practical templates:** start with product and shelf labels, carton and pallet labels, food labels, shipping and address labels, bin and asset tags, business cards, or a standalone barcode.
- **Precision:** configure bar and module widths, height, colours, text, quiet zones and other format-specific settings without stretching the encoded symbol.
- **Structured data:** use builders for GS1 Application Identifiers, GS1 Digital Links and common QR payloads.
- **Flexible output:** download SVG or PNG, print an individual design or an entire batch, and save editable design files locally.
- **Private by design:** generate, validate, edit, import and export data on your device, with no generation server or account.

## Supported formats

Striotype currently supports **33 format entries**, including linear, matrix and stacked codes and structured GS1 variants. Every enabled format is represented in an independently decoded automated test. Payload builders are conveniences, not additional symbologies.

| Family                         | Supported formats                                                                             |
| ------------------------------ | --------------------------------------------------------------------------------------------- |
| Retail                         | EAN-13, EAN-8, UPC-A, UPC-E                                                                   |
| Stock, assets and industry     | Code 128, Code 39, Code 39 Extended, Code 93, Codabar, Interleaved 2 of 5, Telepen            |
| GS1 logistics and traceability | GS1-128, ITF-14, GS1 DataMatrix, GS1 QR Code, GS1 Digital Link QR and Data Matrix             |
| 2D and stacked                 | QR Code, Micro QR Code, Data Matrix (square and rectangular), Aztec Code, PDF417, MicroPDF417 |
| GS1 DataBar                    | Omnidirectional, Stacked, Stacked Omnidirectional, Limited, Expanded, Expanded Stacked        |
| Publishing                     | ISBN, ISSN, ISMN                                                                              |

The searchable format catalogue explains what each format accepts and where it is typically used. See [barcode coverage](docs/barcode-coverage.md) for supported and planned formats, encoder names, standards and verification methods, and [barcode rules](docs/barcode-rules.md) for detailed data and sizing constraints.

QR payload builders include web addresses, Wi-Fi, contact cards (vCard), phone numbers, text messages, emails and calendar events. Phone support for particular payloads can vary.

### Built with South African businesses in mind

Striotype is designed to work internationally, with practical South African use cases at its core.

| Business workflow          | Typical use                                                        |
| -------------------------- | ------------------------------------------------------------------ |
| Retail and small shops     | EAN-13 or EAN-8 product labels, price tags and shelf labels        |
| Stock and warehousing      | Code 128 and Code 39 stock identifiers, bin and asset labels       |
| Distribution and logistics | ITF-14 carton labels and GS1-128 pallet labels with supplied SSCCs |
| Food and manufacturing     | GS1-128 or GS1 DataMatrix with lot, expiry and serial information  |
| Publishing                 | ISBN, ISSN and ISMN supplied by the publisher                      |
| Customer information       | QR codes, GS1 Digital Link, contact cards and Wi-Fi signs          |

Product and logistics identifiers must be allocated legitimately; [GS1 South Africa](https://gs1za.org/) provides local guidance. Striotype renders supplied identifiers and validates their structure. It does not issue GTINs or SSCCs, certify GS1 compliance or produce official carrier labels. Country- or retailer-specific variable-measure schemes and dedicated payment QR schemes are not currently supported.

## Batch printing

Turn one design into a complete print job, for free.

1. Create a label or choose a template.
2. Open **Print → Batch print**.
3. Enter a number of copies, upload a local CSV file or paste spreadsheet rows.
4. Map columns to your barcode and text fields, including an optional quantity column.
5. Check every row, resolve invalid values and review the print layout.
6. Print a test page, then print the batch on A4 sheets or a label roll.

Column mapping preserves unmapped elements, leading zeros, spaces and case. Duplicate rows are identified but not silently removed, and invalid rows must be corrected or explicitly excluded.

A4 sheets support configurable margins, spacing and rows/columns; label rolls produce one label per page at its declared size. Larger jobs print in parts to keep the browser responsive.

**Current technical limits:** up to 10,000 CSV data rows, 100 columns, 5 MB per import, 1,000 copies per row or repetition, and 10,000 labels per batch. Print jobs exceeding 1,000 labels are divided into parts of whole pages. These are browser-safety limits, not paid-plan quotas.

[Download the example CSV](public/examples/striotype-batch-example.csv) to try the workflow with fictional South African product data.

## Output and print accuracy

| Output      | Detail                                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------------------------- |
| SVG         | Vector artwork sized in millimetres, with text converted to outlines.                                         |
| PNG         | Target resolutions of 203, 300, 600 or 1200 dpi, with whole-pixel rendering and embedded resolution metadata. |
| Print       | Single labels or batches at their intended physical dimensions, through the browser's print dialog.           |
| Design file | Editable local document that can be reopened in the studio.                                                   |

Prefer SVG when exact vector geometry matters. PNG resolution may be adjusted to align modules with whole pixels; the studio reports when different bar widths cannot share the target resolution. The PNG export limit is 8,192 pixels per side and 16 million pixels in total.

### Barcode integrity matters

Striotype validates input length, allowed characters, check digits, common GS1 Application Identifiers and format-specific settings. Quiet zones and native symbol proportions are protected, invalid or stale artwork cannot be exported, and potentially unreliable colours or layouts are flagged.

Automated decoding tests verify the data in generated symbols. These are not physical print-and-scan tests, and Striotype is not a certified barcode verifier. Use 100% / actual-size scaling, disable fit-to-page, and verify a sample on your intended material, printer and scanner before a production run.

## Privacy

The Community studio is a static, client-side application.

- Barcode payloads, label content, designs, CSV files and custom fonts are not uploaded to a generation service.
- There are no accounts, analytics or automatic persistent design storage.
- A restrictive content security policy includes `connect-src 'none'` to restrict browser-initiated fetch, XHR and similar connections.
- Fonts and application assets are served locally. Design files are saved only when requested.

The security policy explains how to [report a vulnerability privately](SECURITY.md).

## Quick start

Use Git, [pnpm](https://pnpm.io/installation) (the project pins its version in [package.json](package.json)) and a compatible Node.js runtime as declared in the same configuration.

```sh
git clone https://github.com/itsmikeandre/striotype.git
cd striotype
pnpm install --frozen-lockfile
pnpm dev
```

Open [http://localhost:4321/studio](http://localhost:4321/studio) once the development server is running.

The static website includes:

- `/` — product homepage
- `/studio` — visual design studio and batch printing
- `/formats` — searchable barcode catalogue
- `/docs` — usage, printing, installation and hosting
- `/changelog` — release notes from [CHANGELOG.md](CHANGELOG.md)
- `/version.json` — build version, source commit when available, and release or preview status

## Self-hosting

Build the application as a static site. There is no application server or database to operate.

```sh
pnpm build
pnpm preview
```

Deploy the generated `dist/` directory at the root of your domain. Configure the security and caching headers in [public/_headers](public/_headers), and serve the custom `404.html` for missing pages.

Set `SITE_URL` to your own domain for canonical URLs, social sharing and a sitemap. The intended official production domain is `striotype.com`.

```sh
SITE_URL=https://barcodes.example.com pnpm build
```

### Cloudflare

The repository includes a [Cloudflare Workers static assets configuration](wrangler.jsonc). After building, deploy to your own authenticated Cloudflare account:

```sh
pnpm dlx wrangler deploy
```

## Engineering

Built with [Astro](https://astro.build/), [React](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [Tailwind CSS](https://tailwindcss.com/) and [Three.js](https://threejs.org/) for the homepage motion. Barcode encoding uses [bwip-js](https://github.com/metafloor/bwip-js); automated independent decoding uses ZXing-C++ through [zxing-wasm](https://github.com/Sec-ant/zxing-wasm).

The core barcode, design and batch-processing domains are deliberately separated from the editor so the logic can be tested independently and reused in future tools.

```text
src/
├── lib/barcode/       Format registry, validation and encoding
├── lib/design/        Design documents, geometry, templates and exports
├── lib/batch/         CSV parsing, row validation and print pagination
├── lib/release/       Build version and changelog
├── components/editor/ Visual studio and editor state
├── components/ui/     Reusable interface controls
├── pages/             Static website and studio routes
└── styles/            Design system and interface styling
```

### Quality checks

GitHub Actions runs formatting, linting, type checks, unit tests, the production build, release checks and browser tests across Chromium, Firefox and WebKit, including mobile browser projects.

```sh
pnpm check:release
pnpm format:check
pnpm lint
pnpm check
pnpm test
pnpm build
pnpm exec playwright install
pnpm test:e2e
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for architecture details, test requirements and contribution conventions.

## Releases

Versions follow [Semantic Versioning](https://semver.org/), and release notes follow [Keep a Changelog](https://keepachangelog.com/). The application version is defined in [package.json](package.json); the website footer and build metadata derive their version from it.

Follow [CHANGELOG.md](CHANGELOG.md) and [GitHub releases](https://github.com/itsmikeandre/striotype/releases) for the latest changes. Builds not produced from a matching release tag identify themselves as previews. A host that builds a branch can set `RELEASE` to the released version; those builds count as a release only while nothing is listed under `[Unreleased]` in the changelog.

## Roadmap

Community remains the independent, free, open-source project. Potential next milestones include additional validated formats, GS1 Composite symbols, EAN supplements and reusable batch sheet settings.

There are also two longer-term directions to explore:

| Offering                | Direction                                                                           | Status                   |
| ----------------------- | ----------------------------------------------------------------------------------- | ------------------------ |
| **Striotype Community** | Free barcode and label design, generation, exports and batch printing               | Implemented in this repo |
| **Striotype Integrate** | Custom business software integration, workflow automation and professional delivery | Proposed                 |
| **Striotype Secure**    | Product serialisation, signed codes and verification workflows                      | Proposed                 |

Integrate and Secure are future commercial possibilities, not existing features, services, pricing plans or release commitments. They do not change Community's MIT licence or free core functionality.

## Contributing

Thoughtful contributions, bug reports and feature suggestions are welcome.

- [Open an issue](https://github.com/itsmikeandre/striotype/issues) for a bug or proposal.
- Read the [contribution guide](CONTRIBUTING.md) before contributing.
- [Report security issues privately](SECURITY.md).

Discuss larger changes before implementation. Barcode integrity, accessibility, privacy and independently tested output are core requirements.

## Licence

Striotype Community is licensed under the [MIT Licence](LICENSE). Third-party software and font notices are available in [public/licences.txt](public/licences.txt).

The [Striotype brand assets](public/brand) include colour and monochrome SVG variants. The logomark is decorative graphics, not a scannable barcode.

---

<div align="center">
  <sub>Created and maintained by <a href="https://github.com/itsmikeandre">Michael André</a> · South Africa</sub>
</div>
