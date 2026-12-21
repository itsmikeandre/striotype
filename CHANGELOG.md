# Changelog

Notable changes to Striotype. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.1] - 2026-12-22

### Added

- A `RELEASE` build variable for hosts that build a branch rather than a tag, such as Cloudflare. A build counts as a release only while the changelog has a dated section for that version and nothing listed under Unreleased.

### Fixed

- CI failed on release tags because a browser test expected every build to be a preview.
- Cloudflare's pull-request preview builds failed because the Wrangler configuration had no `previews` block.

## [0.1.0] - 2026-12-21

The first release.

### Added

- A website with a homepage, the studio at `/studio`, a format guide and documentation.
- The Striotype logo, as reusable SVG files and icons.
- Code 128, Code 39, EAN-13, UPC-A and QR Code barcodes, measured in millimetres.
- A design canvas for barcodes, text, shapes and pictures, with snapping, layers, undo and full keyboard control.
- Sixteen templates, including carton labels with ITF-14, pallet labels with an SSCC on GS1-128, food labels with best-before and batch in GS1 DataMatrix, price tags, bin labels, business cards with a contact QR code and a Wi-Fi sign. Their example numbers are placeholders.
- Validation for characters, length and check digits, with corrections offered but never applied automatically.
- Size presets, bar size or magnification, bar height, colours, readable text, error correction, extra padding and transparent backgrounds.
- A choice of fonts, including your own TTF or OTF file, which never leaves the browser.
- Protected quiet zones for each format, and advice about colours, sizes and overlaps that may scan poorly.
- SVG export in millimetres, and PNG export at 203, 300, 600 or 1200 dpi with whole-pixel bars and embedded resolution.
- Printing at true size, on paper or a label printer.
- Design files that you can save and open again.
- 28 more formats, for 33 in all: EAN-8, UPC-E, Code 39 Extended, Code 93, Codabar, Interleaved 2 of 5, Telepen, GS1-128, ITF-14, GS1 DataMatrix, GS1 QR Code, GS1 Digital Link QR and Data Matrix, Micro QR Code, Data Matrix (square and rectangular), Aztec Code, PDF417, MicroPDF417, six GS1 DataBar formats, ISBN, ISSN and ISMN. Each is decoded by an independent decoder in the tests.
- Validation of GS1 Application Identifier data and GS1 Digital Links, including lengths, check digits and dates.
- Builders for GS1 element strings, Digital Links and QR content: web addresses, Wi-Fi, contact cards, phone numbers, text messages, emails and calendar events.
- Free batch printing: copies of one label, or one label per row of a CSV file or pasted table, with column mapping, quantities, row-by-row checks with exact reasons, explicit exclusion of invalid rows, A4 sheets with margins and spacing, label rolls, a first-page test print and large batches printed in parts.
- An example CSV file with fictional data.
- A format catalogue: a searchable grid of real symbols, filtered by group, where each format opens a details panel with its own address, such as `/formats#ean13`. It also lists the formats not supported yet.
- A coverage matrix in `docs/barcode-coverage.md`.
- A changelog page, the version in the footer, and `/version.json` with the version, commit and release status.
- A sitemap and canonical links when the build is given `SITE_URL`, and a `robots.txt`.
- A CI check that the version, changelog and release tags agree.

### Changed

- A lighter look for toolbars and menus, with fewer outlines, shadows and blurs.
- The interface font is now Inter, self-hosted, with Geist Mono for data. Geist remains one of the fonts for text on labels.
- A new homepage that tells the story in short screens. It opens with an interactive 3D hero made with three.js: fine points in the brand colours gather into the Striotype mark, then flow in turn into the outlines of a linear, a matrix, a stacked and a bullseye barcode (decorative, encoding nothing). They part around the pointer and settle back, pulse when tapped, turn towards the pointer and loosen as you scroll. It is still for people who prefer reduced motion and left out where WebGL 2 isn't available. Pictures of GS1 data, templates and batch rows draw as you scroll, and a strip of real symbols names each format on hover.
- One full-width header on every page, including the studio, and a footer with only the essential links.
- The docs menu stays below the header as you scroll, and folds into an "On this page" panel on phones.
- On phones and tablets, the studio keeps the canvas pinned under the header while you edit, with the panel tabs in a bar along the bottom and larger touch targets.
- The header slides away as you scroll down a page and returns when you scroll up.

### Fixed

- On a desktop screen the studio fitted the window but the page still scrolled into empty space below the footer.
- Clearer studio settings: each group is a titled card, with labels and hints set apart.
- Format selection in the studio is grouped and searchable.

[unreleased]: https://github.com/itsmikeandre/striotype/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/itsmikeandre/striotype/releases/tag/v0.1.1
[0.1.0]: https://github.com/itsmikeandre/striotype/releases/tag/v0.1.0
