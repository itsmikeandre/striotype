<img src="public/brand/striotype-logo.svg" alt="Striotype" width="285" height="48">

A modern, privacy-first design studio for barcodes, QR codes and labels. Start from a template, drag things into place, then print or download a precise SVG or PNG. Everything happens in your browser.

![The Striotype studio with a shipping label open and its barcode selected](public/images/studio.png)

## What it does

- **Five formats:** Code 128, Code 39, EAN-13, UPC-A and QR Code.
- **A design canvas:** place barcodes, text, shapes and pictures by dragging or with the keyboard, with snapping, layers and undo.
- **Templates:** shipping, address, product and shelf labels, asset tags, or just one barcode.
- **Real measurements:** see the true width, height and quiet zones in millimetres as you work.
- **Careful validation:** characters, lengths and check digits are checked, and problems are explained. Your data is never changed without asking.
- **Safe customisation:** change size, colours, text and padding. Bar proportions and quiet zones stay protected, and you're warned about colours scanners struggle with or anything covering a barcode.
- **Your choice of font:** pick one from the list, or use your own TTF or OTF file.
- **True-size printing:** print on paper or a label printer, in real millimetres.
- **Design files:** save a design to your device and carry on later.
- **Precise exports:** SVG in real millimetres, or PNG with every bar a whole number of pixels wide.
- **Private by design:** no account, uploads, analytics or storage. The page's security policy blocks it from making connections at all.

## Before you print

The shipping label template is for your own parcels and stock. Carriers issue labels with their own barcodes, and a label made here doesn't replace one.

Striotype checks your data and settings. It can't check the printed result, which depends on the printer, material, size and scanner. It isn't a barcode verifier and doesn't certify GS1 compliance. Print a sample and scan it before a production run.

For EAN-13 and UPC-A, Striotype draws the number you enter. Numbers for retail products are issued by [GS1](https://www.gs1.org/), and a valid check digit doesn't mean a number is yours to use.

[Barcode rules](docs/barcode-rules.md) explains the limits for each format, where they come from and what has been tested.

## Run it yourself

You need [pnpm](https://pnpm.io/installation) 10.14 or newer. It installs the right Node.js for the project.

```sh
git clone https://github.com/itsmikeandre/striotype.git
cd striotype
pnpm install
pnpm dev
```

The site opens at `http://localhost:4321`:

| Route      | What it is                                  |
| ---------- | ------------------------------------------- |
| `/`        | Homepage                                    |
| `/studio`  | The barcode and label studio                |
| `/formats` | Guide to the supported formats              |
| `/docs`    | Using, installing, hosting and contributing |

[CONTRIBUTING.md](CONTRIBUTING.md) explains the code and the checks to run.

### Host it

`pnpm build` writes a static site to `dist/`, which any web host can serve from the root of a domain. There is no server to run.

Set `SITE_URL` when you build, such as `SITE_URL=https://barcodes.example.com pnpm build`, to include share previews and canonical links. The build works without it.

The repository is set up for Cloudflare Workers static assets. To deploy to your own account:

```sh
pnpm build
pnpm dlx wrangler deploy
```

Security and caching headers are in `public/_headers`, which Cloudflare reads. On another host, set the same headers there and serve `404.html` for missing pages.

## Built with

[Astro](https://astro.build/), [React](https://react.dev/), [TypeScript](https://www.typescriptlang.org/) and [Tailwind CSS](https://tailwindcss.com/). Encoding is by [bwip-js](https://github.com/metafloor/bwip-js), and tests read the results back with [ZXing-C++](https://github.com/zxing-cpp/zxing-cpp).

## Logo

The logo is in [`public/brand`](public/brand) as SVG: the horizontal logo and the mark, each in colour, dark and light. It is artwork, not a scannable barcode.

## Roadmap

Version 0.1 covers one design at a time, done well. Possible later milestones, each separate:

- More formats, such as Data Matrix and GS1-128
- Batch generation from CSV
- Sheets of labels and print-ready PDF
- A command-line tool and a reusable package

## Contributing

Bug reports and ideas are welcome in [issues](https://github.com/itsmikeandre/striotype/issues). See [CONTRIBUTING.md](CONTRIBUTING.md) to work on the code, and [SECURITY.md](SECURITY.md) to report a vulnerability.

## Licence

[MIT](LICENSE) © 2026 Michael André. Licences for the software and fonts included in the site are in [`public/licences.txt`](public/licences.txt).
