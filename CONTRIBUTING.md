# Contributing

Thanks for your interest in Striotype. For anything larger than a small fix, please [open an issue](https://github.com/itsmikeandre/striotype/issues) first so the approach can be agreed before you spend time on it.

Supported formats, and those planned or not supported, are listed in [barcode coverage](docs/barcode-coverage.md). The [README](README.md#roadmap) lists ideas for later.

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

| Command              | What it does                                                 |
| -------------------- | ------------------------------------------------------------ |
| `pnpm check`         | Astro and TypeScript checks                                  |
| `pnpm lint`          | ESLint, including accessibility rules                        |
| `pnpm format`        | Formats every file (`pnpm format:check` only reports)        |
| `pnpm test`          | Unit and component tests, including independent decoding     |
| `pnpm build`         | Production build in `dist/`                                  |
| `pnpm test:e2e`      | Browser tests against the production build; build first      |
| `pnpm check:release` | Checks that the version, changelog and any release tag agree |

Add `--project=chromium` to `pnpm test:e2e` to use one browser while you work. CI runs everything on every pull request.

## How the code is organised

- `src/lib/barcode` is the barcode domain: formats, validation and rendering.
- `src/lib/barcode/formats.ts` is the format registry, and `coverage.ts` lists formats that aren't supported yet. Keep [barcode coverage](docs/barcode-coverage.md) in step; a test checks it.
- `src/lib/batch` is batch printing: CSV parsing, row checks and page layout, as pure functions.
- `src/lib/release` reads the version and changelog at build time.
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
- **A new or changed format needs a decoding test**, using the helpers in `tests/support/decode.ts`. A format without an independent decoder or official examples stays planned.
- **Batch rows are never altered, skipped or merged silently.** Invalid rows block printing unless the user leaves out exactly the rows listed.

## Pull requests

Keep each one to a single change, and use [Conventional Commits](https://www.conventionalcommits.org/) for messages, such as `fix: reject line breaks in Code 128`. Add an entry to [CHANGELOG.md](CHANGELOG.md) if users will notice the difference, and a screenshot if the interface changes.

By contributing, you agree that your work is released under the project's [MIT licence](LICENSE).

## Releases

Only the maintainer releases, after every check passes. Versions follow [Semantic Versioning](https://semver.org/), and `package.json` holds the version. The design file format has its own version, which changes only when files change.

1. Move the entries under `[Unreleased]` in [CHANGELOG.md](CHANGELOG.md) to a new `## [X.Y.Z] - YYYY-MM-DD` section, and add its link reference at the end of the file.
2. Set the same version in `package.json`.
3. Run `pnpm check:release` and the full checks.
4. Commit, then create the tag `vX.Y.Z` and a GitHub release with the same notes. CI checks that the tag, version and changelog agree.

Builds that aren't of a release tag show their version as a preview, with the commit they were built from. A host that builds a branch, such as Cloudflare, can set the build variable `RELEASE` to the released version (`0.1.0`). Its builds count as a release only while CHANGELOG.md has a dated section for that version and nothing under `[Unreleased]`; list new changes there and builds become previews again.
