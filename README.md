<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/striotype-logo-light.svg">
    <img src="public/brand/striotype-logo.svg" alt="Striotype" width="285" height="48">
  </picture>

  <h1>Barcodes, drawn to the millimetre.</h1>

  <p>A modern, privacy-first design studio for barcodes, QR codes and labels.</p>
  <p>Design visually. Export precisely. Keep your data on your device.</p>

  <p>
    <a href="#quick-start"><strong>Get started</strong></a> ·
    <a href="#supported-formats">Formats</a> ·
    <a href="#self-hosting">Self-hosting</a> ·
    <a href="#contributing">Contribute</a>
  </p>

  <p><sub>MIT licensed · Browser-based · v0.1.0 in development · <a href="https://striotype.com">striotype.com</a></sub></p>
</div>

![Striotype's design studio with a shipping label on the canvas, templates on the left and barcode settings on the right](public/images/studio.png)

## Design beyond the barcode

Striotype brings barcode generation and visual label composition into a single browser-based workspace. Generate a standalone symbol in seconds, or create a complete design using barcodes, text, shapes and images.

There are no accounts, no generation API and no uploads. Create locally, save your work and export it when you are ready.

- **A visual canvas.** Drag, resize, rotate and arrange elements with layers, snapping, undo and keyboard controls.
- **Ready-to-use templates.** Start with a product, shelf, shipping, address, carton (ITF-14), pallet (SSCC), food or bin label, a price tag, an asset tag, a business card, a Wi-Fi sign or a standalone barcode.
- **Precision as a default.** Work with physical dimensions, module widths and protected quiet zones, measured in millimetres.
- **Intentional customisation.** Adjust colours, typography, padding and barcode settings without distorting the encoded symbol. Choose a built-in font or load your own TTF or OTF locally.
- **Helpful validation.** Check input length, allowed characters and check digits, with explicit corrections and warnings about potentially unreliable settings.
- **Portable designs.** Save a design file to your device, reopen it later and continue editing.

## Supported formats

33 formats are supported and validated: each is checked before it's drawn, and its output is read back by an independent decoder in the tests.

| Group                          | Formats                                                                                       |
| ------------------------------ | --------------------------------------------------------------------------------------------- |
| Retail                         | EAN-13, EAN-8, UPC-A, UPC-E                                                                   |
| Stock and industry             | Code 128, Code 39, Code 39 Extended, Code 93, Codabar, Interleaved 2 of 5, Telepen            |
| GS1 logistics and traceability | GS1-128, ITF-14, GS1 DataMatrix, GS1 QR Code, GS1 Digital Link QR and Data Matrix             |
| 2D                             | QR Code, Micro QR Code, Data Matrix (square and rectangular), Aztec Code, PDF417, MicroPDF417 |
| GS1 DataBar                    | Omnidirectional, Stacked, Stacked Omnidirectional, Limited, Expanded, Expanded Stacked        |
| Publishing                     | ISBN, ISSN, ISMN                                                                              |

Builders help write GS1 Application Identifier data, GS1 Digital Links and common QR content such as web addresses, Wi-Fi details and contact cards.

See [barcode coverage](docs/barcode-coverage.md) for the encoder, standard, tests and status of each format, including those not supported yet, and the [barcode rules](docs/barcode-rules.md) for input, size limits and quiet zones.

## Batch printing

Print copies of one label, or one label for each row of a CSV file or pasted table. Map columns to barcodes and text, add a quantity column, check every row with exact reasons, then print on A4 sheets with your own margins and spacing, or one label per page on a label roll. Values keep their leading zeros, labels are never scaled to fit, and the data never leaves your browser.

## Made for real-world output

| Output      | Detail                                                                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| SVG         | Scalable vector artwork with physical dimensions in millimetres.                                                                           |
| PNG         | Raster export with selectable target resolutions of 203, 300, 600 or 1200 dpi, whole-pixel bar rendering and embedded resolution metadata. |
| Print       | Single designs and batches at their intended physical size using the browser's print dialog; use 100% scaling.                             |
| Design file | Save your editable design locally and return to it later.                                                                                  |

Prefer SVG when exact vector geometry matters. PNG resolution may be adjusted to align modules with whole pixels, and the studio reports compromises when several bar widths cannot fit the selected resolution.

### Know before printing

Striotype validates data and settings, and its automated tests independently decode generated artwork. It is not a certified barcode verifier and does not guarantee scan reliability or GS1 compliance. Print and scan a sample using the intended material, printer and scanner before production.

Retail identifiers such as EAN-13 and UPC-A must be obtained through the appropriate allocation process, such as [GS1](https://www.gs1.org/). A correct check digit does not establish ownership of a product identifier.

Shipping templates are intended for your own labels; they do not replace labels or tracking barcodes issued by a carrier.

## Private by design

Barcode generation, design editing and export happen in your browser. Striotype does not require an account or a backend, and does not include analytics, automatic design storage or external barcode-generation requests.

The application's content security policy uses `connect-src 'none'` to restrict browser-initiated data connections. Fonts and other application assets are served locally; designs are saved only when you explicitly request a file.

## Quick start

Install [pnpm](https://pnpm.io/installation) 10.14 or newer. The project pins its pnpm version and configures the Node.js runtime in [package.json](package.json).

```sh
git clone https://github.com/itsmikeandre/striotype.git
cd striotype
pnpm install
pnpm dev
```

Open [localhost:4321/studio](http://localhost:4321/studio) once the development server is running.

The application also includes:

- `/` — Product homepage
- `/formats` — Searchable catalogue of formats and their support status
- `/docs` — Usage, batch printing, installation and hosting documentation
- `/changelog` — Release history, built from [CHANGELOG.md](CHANGELOG.md)
- `/version.json` — The build's version, commit and release or preview status

## Self-hosting

Striotype builds to a static website, so it does not need an application server or database.

```sh
pnpm build
pnpm preview
```

Deploy the contents of `dist/` to a static web host at the root of a domain. Configure the security and caching headers from [public/_headers](public/_headers), and serve the custom `404.html` for missing pages.

The official build at [striotype.com](https://striotype.com) uses `SITE_URL=https://striotype.com`. To include canonical URLs, share previews and a sitemap in your own build, set `SITE_URL` to your own domain:

```sh
SITE_URL=https://barcodes.example.com pnpm build
```

### Cloudflare

The repository includes a [Cloudflare Workers static assets configuration](wrangler.jsonc). To deploy to your own Cloudflare account:

```sh
pnpm build
pnpm dlx wrangler deploy
```

## Engineering

Built with [Astro](https://astro.build/), [React](https://react.dev/), [TypeScript](https://www.typescriptlang.org/) and [Tailwind CSS](https://tailwindcss.com/). Barcode encoding uses [bwip-js](https://github.com/metafloor/bwip-js), with independent decoding in tests using [ZXing-C++](https://github.com/zxing-cpp/zxing-cpp).

The barcode and design domains are separated from the interface so that validation, rendering and document logic can be tested independently and potentially reused in future tools.

```text
src/
├── lib/barcode/       Barcode formats, validation and generation
├── lib/design/        Documents, layout, templates and exports
├── components/editor/ Visual studio and editor state
├── components/ui/     Reusable interface controls
├── pages/             Static website and studio routes
└── styles/            Design system and interface styling
```

### Quality checks

GitHub Actions is configured to run formatting, linting, type checks, unit tests, the production build and browser tests across Chromium, Firefox and WebKit.

To run the primary checks locally:

```sh
pnpm format:check
pnpm lint
pnpm check
pnpm test
pnpm build
```

To run the browser tests after building:

```sh
pnpm exec playwright install
pnpm test:e2e
```

See the [contribution guide](CONTRIBUTING.md) for architecture details and testing expectations.

## Roadmap

Potential future milestones, none of which are available today:

- More formats from the [coverage list](docs/barcode-coverage.md), once each can be drawn exactly and independently tested.
- GS1 Composite symbols and EAN add-ons.
- Saved batch layouts for common label sheets.

Follow the [changelog](CHANGELOG.md) for development progress. Roadmap items are proposals, not commitments.

## Contributing

Striotype welcomes bug reports, thoughtful feature proposals and contributions.

- [Report a bug or suggest an improvement](https://github.com/itsmikeandre/striotype/issues).
- [Read the contribution guide](CONTRIBUTING.md) before submitting a change.
- [Report a vulnerability privately](SECURITY.md).

Please discuss larger changes in an issue first. Barcode integrity, accessibility and privacy are foundational requirements, not optional enhancements.

## Licence

Striotype is released under the [MIT Licence](LICENSE). Third-party software and font notices are provided in [public/licences.txt](public/licences.txt).

The [Striotype brand assets](public/brand) include colour and monochrome SVG variants. The logomark is decorative artwork, not a scannable barcode.

---

<div align="center">
  <sub>Created and maintained by <a href="https://github.com/itsmikeandre">Michael André</a> · © 2026</sub>
</div>
