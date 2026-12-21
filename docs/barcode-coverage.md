# Barcode coverage

What Striotype can make, how each format is tested, and what isn't supported yet. The studio, the `/formats` page and this file come from the same registry (`src/lib/barcode/formats.ts` and `src/lib/barcode/coverage.ts`); `tests/unit/coverage.test.ts` fails if this file falls out of step with it.

## Statuses

- **Supported and validated**: enabled in the studio and batch printing. Every input is validated before drawing, and automated tests decode the output with an independent decoder (ZXing-C++, through `zxing-wasm`) and compare the exact data. Linear outputs are also checked for whole-module geometry and quiet zones.
- **Experimental**: enabled with known gaps in testing. None at present.
- **Planned**: not enabled yet; work is possible once an independent check exists.
- **Not supported** (blocked): not enabled, because of geometry Striotype can't draw exactly, scheme rules that need verification, or a scheme Striotype won't imitate.

Software tests show that the artwork encodes the data. They aren't print-and-scan tests. No physical print-and-scan testing on specific printers, media or scanners has been done for this release, and nothing here is a certification of GS1 or other compliance.

## Encoder

All formats are drawn by `@bwip-js/generic` 4.11.4 (MIT), a JavaScript build of Barcode Writer in Pure PostScript. Striotype calls only the named encoders below, with typed options, and keeps the encoder's own geometry.

## Supported and validated

| Format                              | Group                          | bwip-js encoder          | Geometry | Standard                                    | Notes                                                                           |
| ----------------------------------- | ------------------------------ | ------------------------ | -------- | ------------------------------------------- | ------------------------------------------------------------------------------- |
| EAN-13                              | Retail                         | `ean13`                  | linear   | ISO/IEC 15420, GS1 General Specifications   |                                                                                 |
| EAN-8                               | Retail                         | `ean8`                   | linear   | ISO/IEC 15420, GS1 General Specifications   |                                                                                 |
| UPC-A                               | Retail                         | `upca`                   | linear   | ISO/IEC 15420, GS1 General Specifications   | Decoders report it as a 13-digit EAN-13 with a leading 0.                       |
| UPC-E                               | Retail                         | `upce`                   | linear   | ISO/IEC 15420, GS1 General Specifications   | Number system 0 or 1 only. Decoders report the expanded 13-digit number.        |
| Code 128                            | Stock and industry             | `code128`                | linear   | ISO/IEC 15417                               |                                                                                 |
| Code 39                             | Stock and industry             | `code39`                 | linear   | ISO/IEC 16388                               |                                                                                 |
| Code 39 Extended                    | Stock and industry             | `code39ext`              | linear   | ISO/IEC 16388, full ASCII                   |                                                                                 |
| Code 93                             | Stock and industry             | `code93ext`              | linear   | ANSI/AIM BC5, full ASCII                    | Full ASCII; both check characters always included.                              |
| Codabar                             | Stock and industry             | `rationalizedCodabar`    | linear   | ANSI/AIM BC3                                | Start and stop characters A–D are required.                                     |
| Interleaved 2 of 5                  | Stock and industry             | `interleaved2of5`        | linear   | ISO/IEC 16390                               | Even number of digits; no check digit is added.                                 |
| Telepen                             | Stock and industry             | `telepen`                | linear   | Telepen, published by SB Electronic Systems | ASCII mode only; numeric mode is not offered.                                   |
| GS1-128                             | GS1 logistics and traceability | `gs1_128`                | linear   | ISO/IEC 15417, GS1 General Specifications   | AI table covers the common AIs listed in docs; other AIs are refused.           |
| ITF-14                              | GS1 logistics and traceability | `itf14`                  | linear   | ISO/IEC 16390, GS1 General Specifications   | Bearer bars always drawn; the right outer edge falls on a fraction of a module. |
| GS1 DataMatrix                      | GS1 logistics and traceability | `gs1datamatrix`          | matrix   | ISO/IEC 16022, GS1 General Specifications   |                                                                                 |
| GS1 QR Code                         | GS1 logistics and traceability | `gs1qrcode`              | matrix   | ISO/IEC 18004, GS1 General Specifications   |                                                                                 |
| GS1 Digital Link QR                 | GS1 logistics and traceability | `gs1dlqrcode`            | matrix   | GS1 Digital Link, ISO/IEC 18004             | Keys 01 with optional 22, 10, 21. https or http only.                           |
| GS1 Digital Link Data Matrix        | GS1 logistics and traceability | `gs1dldatamatrix`        | matrix   | GS1 Digital Link, ISO/IEC 16022             | Keys 01 with optional 22, 10, 21. https or http only.                           |
| QR Code                             | 2D                             | `qrcode`                 | matrix   | ISO/IEC 18004                               |                                                                                 |
| Micro QR Code                       | 2D                             | `microqrcode`            | matrix   | ISO/IEC 18004                               | Error correction is chosen by the encoder.                                      |
| Data Matrix                         | 2D                             | `datamatrix`             | matrix   | ISO/IEC 16022, ECC 200                      |                                                                                 |
| Data Matrix, rectangular            | 2D                             | `datamatrixrectangular`  | matrix   | ISO/IEC 16022, ECC 200                      |                                                                                 |
| Aztec Code                          | 2D                             | `azteccode`              | matrix   | ISO/IEC 24778                               |                                                                                 |
| PDF417                              | 2D                             | `pdf417`                 | stacked  | ISO/IEC 15438                               |                                                                                 |
| MicroPDF417                         | 2D                             | `micropdf417`            | stacked  | ISO/IEC 24728                               |                                                                                 |
| GS1 DataBar Omnidirectional         | GS1 DataBar                    | `databaromni`            | linear   | ISO/IEC 24724, GS1 General Specifications   |                                                                                 |
| GS1 DataBar Stacked                 | GS1 DataBar                    | `databarstacked`         | stacked  | ISO/IEC 24724, GS1 General Specifications   |                                                                                 |
| GS1 DataBar Stacked Omnidirectional | GS1 DataBar                    | `databarstackedomni`     | stacked  | ISO/IEC 24724, GS1 General Specifications   |                                                                                 |
| GS1 DataBar Limited                 | GS1 DataBar                    | `databarlimited`         | linear   | ISO/IEC 24724, GS1 General Specifications   | Indicator digit 0 or 1 only.                                                    |
| GS1 DataBar Expanded                | GS1 DataBar                    | `databarexpanded`        | linear   | ISO/IEC 24724, GS1 General Specifications   | No readable text is drawn by the encoder.                                       |
| GS1 DataBar Expanded Stacked        | GS1 DataBar                    | `databarexpandedstacked` | stacked  | ISO/IEC 24724, GS1 General Specifications   |                                                                                 |
| ISBN                                | Publishing                     | `isbn`                   | linear   | ISO 2108, drawn as EAN-13                   | ISBN-13 only, hyphenated as assigned.                                           |
| ISSN                                | Publishing                     | `issn`                   | linear   | ISO 3297, drawn as EAN-13                   | Drawn as an EAN-13 with prefix 977.                                             |
| ISMN                                | Publishing                     | `ismn`                   | linear   | ISO 10957, drawn as EAN-13                  | Hyphenated input with prefix 979-0.                                             |

Each format's accepted data, size range and quiet zone are listed on `/formats` and in [barcode rules](barcode-rules.md).

### Payload builders

These help write data for formats above. They are not separate barcode formats.

| Builder                                                                             | For                                                        | Output                                            |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------- |
| GS1 Application Identifiers                                                         | GS1-128, GS1 DataMatrix, GS1 QR Code, GS1 DataBar Expanded | Bracketed element string, validated per AI        |
| GS1 Digital Link                                                                    | Digital Link QR and Data Matrix                            | `https://…/01/{GTIN-14}` with optional 22, 10, 21 |
| Web address, Wi-Fi, contact (vCard 3.0), phone, text message, email, calendar event | QR Code                                                    | Text in the commonly recognised form              |

## Not supported yet

| Format                                                       | Family                    | Status        | Reason                                                                                                                       |
| ------------------------------------------------------------ | ------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| EAN-2 and EAN-5 add-ons                                      | Retail                    | Planned       | Needs drawing beside a main symbol, and an independent decoder to test against.                                              |
| GS1 Composite (CC-A, CC-B, CC-C)                             | GS1 DataBar and composite | Planned       | Two linked symbols with separator patterns. Needs its own geometry checks.                                                   |
| Code 11                                                      | Industrial                | Planned       | No independent decoder available for automated testing yet.                                                                  |
| MSI Plessey and Plessey                                      | Industrial                | Planned       | Several check-digit variants. Needs an independent decoder to test against.                                                  |
| Codablock F, Code 16K and Code 49                            | Stacked                   | Planned       | No independent decoder available for automated testing yet.                                                                  |
| Rectangular Micro QR (rMQR)                                  | 2D                        | Planned       | Waiting for independent decoder support to verify output.                                                                    |
| Han Xin and DotCode                                          | 2D                        | Planned       | DotCode is drawn with dots, which needs new geometry. Both need decoder tests.                                               |
| MaxiCode                                                     | 2D                        | Not supported | Drawn with hexagons and a bullseye, which the current geometry can’t represent exactly. Carrier use also needs scheme rules. |
| Postal 4-state codes (such as RM4SCC, KIX, Intelligent Mail) | Postal                    | Not supported | Operator-specific. Striotype doesn’t make postal or carrier labels for operators.                                            |
| Pharmacode, PZN, Code 32 and HIBC                            | Healthcare                | Not supported | Regulated schemes. Needs verified documentation and conformance tests.                                                       |
| GS1 variable-measure numbers (prefixes 20–29)                | Retail                    | Not supported | Rules differ between countries and retailers. Use the EAN-13 your retailer gives you.                                        |
| Payment schemes (such as QR+, EPC QR, Swiss QR-bill)         | Payments                  | Not supported | Need scheme rules and permission. A plain QR code with a payment link from your provider works today.                        |
| UPU S10 item numbers                                         | Postal                    | Not supported | Issued by postal operators. Striotype doesn’t make postal labels for operators.                                              |

## South African notes

- Ordinary EAN-13 and EAN-8 validation doesn't require a 600 or 601 prefix. A GS1 prefix shows which GS1 organisation allocated a number, not where a product was made.
- Variable-measure numbers (prefixes 20–29) are blocked because their rules differ between countries and retailers.
- Payment QR schemes are blocked pending scheme documentation, rights and maintainer approval. A plain QR code holding a merchant-provided payment link is ordinary QR content.
- Striotype doesn't make carrier or postal operator labels.
