# Barcode rules

The rules Striotype applies, and where they come from. The code for them is in [`src/lib/barcode`](../src/lib/barcode), with every format's limits in [`formats.ts`](../src/lib/barcode/formats.ts).

A **module** is the width of the narrowest bar, also called the X-dimension. Most barcode rules are stated in modules, so they scale with the symbol.

## Limits by format

|                           | Code 128              | Code 39                               | EAN-13                         | UPC-A                          |
| ------------------------- | --------------------- | ------------------------------------- | ------------------------------ | ------------------------------ |
| Characters                | Printable ASCII       | `A–Z`, `0–9`, space and `- . $ / + %` | Digits                         | Digits                         |
| Length                    | 1 to 80 \*            | 1 to 40 \*                            | 12, or 13 with the check digit | 11, or 12 with the check digit |
| Check digit               | Built in, never shown | Optional modulo 43                    | Required modulo 10             | Required modulo 10             |
| Quiet zone, left / right  | 10 / 10 modules       | 10 / 10 modules                       | 11 / 7 modules                 | 9 / 9 modules                  |
| Module width              | 0.15 to 1 mm \*       | 0.15 to 1 mm \*                       | 0.264 to 0.66 mm               | 0.264 to 0.66 mm               |
| Bar height                | 5 to 60 mm \*         | 5 to 60 mm \*                         | 8 to 46 mm \*                  | 8 to 46 mm \*                  |
| Default module and height | 0.33 × 15 mm \*       | 0.33 × 15 mm \*                       | 0.33 × 22.85 mm                | 0.33 × 22.85 mm                |

### QR Code

| Rule             | Value                                                                                |
| ---------------- | ------------------------------------------------------------------------------------ |
| Characters       | Any text, stored as UTF-8 where needed                                               |
| Length           | 1 to 1,000 bytes \*. Letters outside ASCII take two to four bytes each               |
| Quiet zone       | 4 modules on every side                                                              |
| Module width     | 0.2 to 3 mm \*, 0.5 mm by default. Below 0.33 mm raises a caution, for phone cameras |
| Error correction | Low, medium, high or highest. Medium by default                                      |
| Version and mask | Chosen by the encoder, which uses the smallest version that fits                     |

\* A Striotype limit, chosen to keep barcodes usable and browsers responsive. It is not part of the symbology's standard.

## What is never changed

- **Data.** It is not trimmed, re-cased or shortened. A correction is only ever a button the user can choose.
- **Bars and squares.** They come from the encoder and are moved as one block. Nothing resizes or restyles an individual one. Dragging a handle on the canvas picks a new module width or bar height, and the barcode is drawn again.
- **Quiet zones.** Extra padding adds to them. No setting reduces them.

A design can place other things over a barcode or its quiet zone, or push it off the page. Striotype warns about both, but doesn't prevent them.

## Readable text

Text under the bars is for people, and scanners ignore it. OCR-B is the default because it is the font traditionally used for EAN and UPC. Other fonts are scaled so that their digits take no more room than OCR-B's, which keeps them inside the gaps that retail formats leave between the bars.

Striotype refuses a font if it has no shape for a character in the data, or if any part of the text would touch a bar. Automated tests confirm that bars are identical whichever font is chosen.

## Printing

The Print menu sends the design to the browser's print dialog in millimetres. On paper it goes on a portrait or landscape sheet with 10 mm margins, and is never reduced to fit, so a design over 257 mm long needs a larger printer or a file. For a label printer, the page is the size of the design. The dialog's own scale setting still applies and has to stay at 100%.

The templates use bar widths that are whole numbers of dots on common label printers, which have 8 or about 12 dots per millimetre.

## Retail sizes

EAN-13 and UPC-A sizes are a magnification of the GS1 nominal symbol, from 80% to 200%. Changing the magnification changes bar height in proportion. Bar height can also be reduced on its own, which raises a caution because shorter bars are less reliable at checkouts.

A correct check digit shows only that a number was probably typed correctly. It does not show that the number has been issued, or to whom.

## PNG resolution

A bar edge that falls part-way through a pixel is blurred or rounded, which changes the bar's width. Striotype therefore uses a whole number of pixels per module. A 0.33 mm module at 300 dpi would be 3.9 pixels, so it becomes 4, and the file is 307.9 dpi. Each barcode is also moved to the nearest whole pixel.

A design with several bar widths needs a resolution that suits them all. If there isn't one within 10% of the choice, bars are rounded to whole pixels and the studio says so.

The exact resolution is stored in the PNG (the `pHYs` chunk), so layout software that reads it places the image at its physical size. Scaling the PNG afterwards loses the exact edges. Use the SVG where possible.

A PNG is limited to 8,192 pixels a side and 16 million pixels overall, so that mobile browsers can create it.

## Colour advice

Most laser and LED scanners use red light, under which a red bar on white looks blank. Advice is based on an estimate from the chosen screen colours:

- **Likely to fail:** bars lighter than the background, or a difference in red reflectance below 40%.
- **Caution:** a difference in red reflectance below 70%, or a brightness ratio below 3:1, which affects cameras.

These thresholds are Striotype's own, loosely based on the contrast grades used in print verification. Inks, paper and lighting all change the result, so they are advice and not a verification grade.

## What has and has not been tested

Automated tests decode exported SVG and PNG files with ZXing-C++, which shares no code with the encoder. They cover every format, every size preset, every template and awkward data.

Barcodes have **not** yet been printed and scanned as part of the project's testing. Striotype does not verify barcodes to ISO/IEC 15416 or certify GS1 compliance. Print a sample on the real material and scan it with the real equipment before a production run.

## Sources

- [GS1 Sweden size guide](https://gs1.se/en/guides/how-to-guides/size-guide/): EAN-13 and UPC-A quiet zones, and bar heights.
- [GS1 UK, what is a quiet zone?](https://www.gs1uk.org/knowledge-hub/barcodes/what-is-a-quiet-zone)
- [GS1 Canada EAN/UPC symbol reference](https://www.gs1ca.org/gs1ca-components/documents/EAN-UPC-Symbol-Reference.pdf): magnification range.
- [GS1 guidance on barcode quality](https://support.gs1.org/support/solutions/articles/43000734141)
- [TEC-IT quiet zone reference](https://www.tec-it.com/Download/PDF/Barcode_Quiet_Zones.pdf): Code 128.
- [Seagull Scientific Code 39 guide](https://barcodeguide.seagullscientific.com/Content/Symbologies/Code_39_Regular.htm): Code 39 quiet zone, and height for hand-held scanning.
- [DENSO WAVE, how to design a QR code](https://www.qrcode.com/en/howto/code.html): QR Code quiet zone.
- [bwip-js](https://github.com/metafloor/bwip-js), the encoder.
