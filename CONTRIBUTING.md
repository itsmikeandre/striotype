# Contributing

Thanks for your interest in Striotype. For anything larger than a small fix, please [open an issue](https://github.com/itsmikeandre/striotype/issues) first so the approach can be agreed before you spend time on it.

Version 0.1 is deliberately limited to one design at a time and five barcode formats. The [README](README.md#roadmap) lists what is planned for later.

## Set up

You need [pnpm](https://pnpm.io/installation) 10.14 or newer. It switches to the version this project pins, and installs the right Node.js for the project without changing the one on your system.

```sh
git clone https://github.com/itsmikeandre/striotype.git
cd striotype
pnpm install
pnpm dev
```

The browser tests need browsers, once:

```sh
pnpm exec playwright install
```

## Check your change

| Command         | What it does                                             |
| --------------- | -------------------------------------------------------- |
| `pnpm check`    | Astro and TypeScript checks                              |
| `pnpm lint`     | ESLint, including accessibility rules                    |
| `pnpm format`   | Formats every file (`pnpm format:check` only reports)    |
| `pnpm test`     | Unit and component tests, including independent decoding |
| `pnpm build`    | Production build in `dist/`                              |
| `pnpm test:e2e` | Browser tests against the production build; build first  |

Add `--project=chromium` to `pnpm test:e2e` to use one browser while you work. CI runs everything on every pull request.

## How the code is organised

- `src/lib/barcode` is the barcode domain: formats, validation and rendering.
- `src/lib/design` is everything around it: pages, text, shapes, pictures, templates, design files and downloads.
- Neither depends on React, and only `design/export.ts` may use the DOM. ESLint enforces this.
- `src/pages` has one file for each route, all using `src/layouts/Site.astro`.
- `src/components/editor` is the studio. `state.ts` holds all of its logic as a pure reducer.
- `src/components/ui` has the form controls.
- `src/styles/global.css` has the design tokens and studio styles, and `site.css` has the layout of the other pages.
- `src/lib/brand.ts` is the logo. After changing it, run `pnpm brand` to rebuild the files in `public/`.
- `scripts/build-font-data.py` makes the bundled text fonts and the test fonts. You only need it, and Python, to change those fonts.

If you change how the studio looks, refresh its picture: run `pnpm build` and `pnpm preview`, then `pnpm capture` in another terminal.

Some rules matter more than others here:

- **Barcode integrity comes first.** Never alter data silently, adjust individual bars or reduce a quiet zone. [Barcode rules](docs/barcode-rules.md) has the details and sources.
- **Data stays in the browser.** Don't send, log or store what the user types, and don't add third-party requests. The content security policy blocks connections.
- **Exports come only from a valid design.** Out-of-date artwork must never be downloadable.
- **Templates must scan.** Tests decode every code on every template at label-printer resolution.
- **A new or changed format needs a decoding test**, using the helpers in `tests/support/decode.ts`.

## Pull requests

Keep each one to a single change, and use [Conventional Commits](https://www.conventionalcommits.org/) for messages, such as `fix: reject line breaks in Code 128`. Add an entry to [CHANGELOG.md](CHANGELOG.md) if users will notice the difference, and a screenshot if the interface changes.

By contributing, you agree that your work is released under the project's [MIT licence](LICENSE).
