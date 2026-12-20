# STRIOTYPE — Project instructions

## Project identity

- Product name: **Striotype** (working name; confirm before public branding).
- Repository: `itsmikeandre/striotype`.
- Positioning: **A modern, privacy-first design studio for barcodes and labels.**
- Maintainer: Michael André (@itsmikeandre). This is a personal open-source project, not an Altokoda commercial product.
- Mission: make creating, customising and exporting reliable barcode and label artwork exceptionally simple.
- Build an original product, not a visual clone of an existing barcode generator.
- Product language: clear English, British/South African spelling where applicable.

## Product principles

1. **Immediate utility:** the homepage is short and quiet, with one clear way into the studio. The studio at `/studio` is the working generator, with nothing in front of it.
2. **Visual simplicity:** a live preview and a small number of essential controls; advanced settings appear only when requested.
3. **Technical correctness:** barcode integrity takes priority over decorative freedom.
4. **Privacy:** input is processed locally; no account or API is required to create a barcode.
5. **Extensibility:** isolate encoding, validation, rendering and export so they can become reusable packages later.
6. **Quality:** readable, tested code, accessible interfaces, predictable behaviour and careful details.

## Website and routes

One static site holds the website and the studio. They share components, design tokens and domain logic.

- `/` — a minimal, centred homepage: the mark, a headline, one button to the studio, a framed picture of the real studio and a few short facts. No interactive demo, no long marketing sections.
- `/studio` — the complete studio: a canvas for barcodes, text, shapes and pictures. Free, with no account. `/studio#ean13` opens a format and `/studio#shipping-label` a template; only those names may appear in the address, never data.
- `/formats` — what each format is for and what it accepts. Limits come from `formats.ts`; editorial text is in `src/lib/format-guide.ts`.
- `/docs` — using the studio, exporting, installing, self-hosting and contributing.

Never add fabricated testimonials, statistics or customer logos. After changing how the studio looks, run `pnpm capture` to refresh its image.

## Version 0.1 — scope

Build a complete workflow for one design at a time before adding more features.

- Support Code 128, Code 39, EAN-13, UPC-A and QR Code. Add other symbologies in a later release.
- Open on a single Code 128 barcode with an editable demonstration value such as `ITEM-001`, on a page that follows its size. Making one barcode must stay as quick as it was without a canvas.
- Provide a free canvas: place, drag, snap, resize, rotate, layer, duplicate and undo, all possible from the keyboard.
- Offer templates, including a shipping label, address label and product label. Never imitate a carrier's label or imply that one is accepted by a carrier. Every template must decode in tests.
- Let people save a design to a file and open it again. Treat files as untrusted and check every value.
- Provide a compact format selector, barcode data field and automatically updated artwork.
- Validate the selected format's allowed characters, data length and checksum rules. Explain invalid input inline.
- Support optional human-readable text where the symbology permits it, bar height, module scale, compliant padding, foreground/background colour and a small set of practical presets.
- Put less common settings behind an **Advanced** disclosure. Reset to sensible defaults in one action.
- Show actual generated dimensions. Make a clear distinction between display pixels, export pixels and physical dimensions.
- Let people choose the font of the readable text from a short built-in list, or use a TTF or OTF file of their own. Font files are read locally, kept in memory only and never sent or stored. Refuse a font that lacks a needed character or whose text touches the bars.
- Print at true size through the browser's print dialog, on paper or on a label printer. Never shrink a design to fit a page.
- Download SVG and high-resolution PNG. Both must represent the same validated configuration. Include a useful, sanitised filename.
- Show an empty state, actionable validation errors, successful export feedback and graceful rendering failures.
- Keep the editor functional on desktop, tablet and mobile and operable with a keyboard.
- Do not add sign-in, a database, cloud storage, payments, analytics, bulk generation, sheets of labels or PDF export to v0.1.
- Do not build a separate backend or implement a barcode encoding algorithm from scratch.

## Technical stack

Use the existing repository conventions if present; otherwise initialise a lean project with:

- Astro (static output), React islands for the interactive editor, and strict TypeScript.
- Tailwind CSS with central design tokens; use accessible shadcn/ui primitives selectively where they genuinely help.
- pnpm and a committed lockfile. Use a supported Node.js LTS release, recorded in project configuration.
- The maintained `@bwip-js/generic` package for local, platform-independent SVG encoding; verify installed exports and API against official documentation. If a browser-specific adapter is necessary, use `@bwip-js/browser`.
- Rasterise the same validated SVG to PNG in the browser at an explicitly chosen export resolution. Do not stretch the artwork.
- Vitest for pure logic and component tests; Playwright for critical end-to-end user flows.
- ESLint, Prettier and Astro's type-checking tooling.
- Cloudflare Workers static assets as the intended hosting target. Keep the initial application static and self-hostable; do not introduce a server adapter, Workers API, D1 or R2 without a demonstrated need.
- GitHub Actions for CI.

Choose current compatible stable dependency versions and verify installation commands against official documentation. Do not add a package when the platform or an existing dependency can do the job cleanly. Review licences of dependencies and bundled fonts; the proposed project licence is MIT, subject to the maintainer's approval.

## Architecture

Start with one application. Do not create a monorepo or publish packages before the boundaries are proven.

```text
src/
  pages/
    index.astro
    studio.astro
    formats.astro
    docs.astro
    404.astro
  layouts/
    Site.astro
  components/
    site/
    editor/
      Studio.tsx
      Toolbar.tsx
      SidePanel.tsx
      Canvas.tsx
      Inspector.tsx
      state.ts
    ui/
  lib/
    barcode/
      types.ts
      formats.ts
      defaults.ts
      validate.ts
      render.ts
    design/
      types.ts
      render.ts
      templates.ts
      file.ts
      export.ts
    brand.ts
    format-guide.ts
    site.ts
  styles/
    global.css
    site.css
scripts/
tests/
  unit/
  e2e/
public/
```

Treat this as a suggested starting structure, not a requirement to create empty files.

- Keep the barcode domain, validation and SVG rendering independent of React, Astro and the DOM.
- Define a typed, versioned `BarcodeDocument` model containing the symbology, data and validated settings. Use a discriminated union or format-specific capabilities where it prevents invalid combinations.
- Centralise format capabilities, constraints and documented minimum clear-space rules. Avoid duplicated constants or validation in components.
- Use a small pure render API that returns valid SVG or a typed error instead of exposing unstructured library exceptions.
- Keep browser-only PNG conversion and file downloads in the export boundary. Use object URLs responsibly and revoke them.
- Keep editor state simple and local; a reducer or hooks are sufficient. Derive preview state from the same validated document used by exports.
- If the visible preview retains the previous valid image during editing, clearly label it as stale and disable export until the current data is valid. Never export stale artwork.
- Later, extract stable, well-tested domain APIs into reusable packages or SDKs. Design for that direction without prematurely adding infrastructure.

## Barcode correctness and trust

- Resizing a barcode on the canvas only ever picks a valid module width or bar height. Never scale or stretch its artwork.
- Use the maintained encoder's actual geometry; never manipulate individual bars or modules for aesthetics.
- Preserve required quiet zones and module proportions according to the selected symbology and use case. Do not assume one rule applies to every format.
- Constrain colour and scaling controls to sensible defaults. Clearly flag low contrast or unsupported combinations; do not claim a colour check proves scan reliability.
- Never silently truncate or alter encoded data. If a format allows a check digit to be computed from a valid base value, show the completed value explicitly; reject a supplied incorrect checksum.
- A syntactically valid EAN/UPC does not establish that its product identifier is allocated to the user. Explain that Striotype renders supplied identifiers, not officially issued GTINs.
- Keep physical-size calculations explicit about output resolution and units. Prefer SVG for vector output; never claim a PNG is print-ready based solely on its pixel count.
- Use an independent decoder or deterministic test fixtures to test exported symbols; include actual print-and-scan checks before making production-suitability claims.
- Do not present software checks as certified verification, GS1 compliance certification or guaranteed scannability. Actual print material, device and use case matter.

## Design and UX direction

Aim for the restraint and precision of a professional design tool, with the simplicity of a single-purpose utility.

- Light-first identity: near-white background `#F8F9FC`, white surfaces, secondary surface `#EEF1F8`, text `#172033` and `#64748B`, borders `#E2E8F0`, primary action `#5555D9`, fine borders and generous whitespace. Tokens live in `src/styles/global.css`.
- Brand gradient: `linear-gradient(120deg, #20C9B5 0%, #6187F5 48%, #A578EA 100%)`. Use it only for the mark, subtle highlights and selected states, never behind text.
- Logo: seven centred bars on a 16-unit square, suggesting both a barcode and a waveform, with one continuous brand gradient, beside a lowercase `striotype` wordmark. No containers, outlines or effects. It is decorative and encodes nothing, so keep it separate from barcode rendering. The source is `src/lib/brand.ts`; run `pnpm brand` to rebuild the files in `public/`.
- Typefaces: Geist and Geist Mono, self-hosted. Interface colours never affect barcode artwork, which defaults to black on white.
- Use a system sans-serif or a properly licensed, self-hosted font. Establish typography, spacing, colour, radius and focus tokens instead of one-off styling.
- Desktop studio: slim site header and toolbar with print and download; tools on the left, a generous canvas in the middle, and settings for the selected item on the right.
- Mobile: toolbar and canvas first, then one panel at a time; natural scroll, a first touch selects and the next drags; no horizontal overflow or tiny controls.
- Preview: show the real barcode on a clean artboard, with appropriate clear space. Zoom is a viewing aid only and must not change exported geometry.
- Prefer compact labelled controls, segmented choices where genuinely useful, logical tab order, accessible disclosure and explicit input errors. Add small tooltips only when useful.
- Keep common settings visible and secondary ones collapsed. The user should be able to generate and download their first barcode without reading a guide.
- No excessive shadows, glass effects, decorative gradients, oversized hero sections, pointless badges, filler copy or gratuitous animation.
- Motion is short and purposeful: the mark draws itself in, the homepage picture settles, and selections and page changes are eased. Never hide text while it waits to animate, and switch all of it off for `prefers-reduced-motion`.
- Respect keyboard navigation, reduced motion, screen reader labels, touch targets and sufficient text contrast. Never indicate validity by colour alone.
- Export feedback should be immediate but unobtrusive. Use honest status text; no fake validation badges or scan animations.

## Privacy, security and performance

- The editor, encoding, preview and export must work entirely client-side. No barcode content is sent to a third-party API.
- Never put barcode payloads into logs, analytics, URL parameters or automatic persistent storage. An explicit user-requested save feature may be considered later.
- Prefer an image element with a generated Blob URL for preview; do not insert arbitrary user-supplied SVG/HTML or use unsafe raw HTML injection.
- Validate data and rendering parameters at the domain boundary. Apply conservative, documented input and output size limits to prevent unusable previews or excessive canvas allocations.
- Do not include secrets in source, screenshots, fixtures or public Git history. No tracking, fingerprinting or external font requests.
- Avoid unnecessary hydration, network requests, heavy UI libraries and work on every render. Debounce expensive preview updates only if measurements justify it.
- Keep the initial static shell useful and handle JavaScript or generation failures clearly.

## Tests and definition of done

- Unit-test format validation, accepted/rejected data, check-digit handling, defaults, dimension calculations, colour warnings and error mapping.
- Include round-trip or independent-decoder fixtures for each promised format; test SVG and PNG export consistency and filenames.
- Test malicious-looking text, empty input, boundary values, rapid type switching, oversized inputs and disabled exports for invalid/stale states.
- End-to-end: load editor, select a format, change data/settings, confirm preview, download both outputs, reset and verify mobile/keyboard behaviour.
- Confirm no outbound request contains the entered barcode data.
- Review a production build at representative mobile and desktop viewport widths. Fix layout, overflow, focus and accessibility issues.
- A feature is not done until relevant tests pass, type checks pass, production build succeeds and documentation remains accurate.
- Never report tests as passed unless they were actually run. Document missing coverage or limitations honestly.

## Commands and repository practices

Create and document scripts for these workflows; inspect actual package.json before running them.

- `pnpm dev` — local development.
- `pnpm check` — Astro/TypeScript checks.
- `pnpm lint` — linting.
- `pnpm format:check` — formatting.
- `pnpm test` — unit tests in non-watch CI mode.
- `pnpm test:e2e` — Playwright end-to-end tests.
- `pnpm build` — production output.
- `pnpm preview` — serve the production build locally.
- `pnpm brand` — rebuild the logo and icon files.
- `pnpm capture` — refresh the studio image, with `pnpm preview` running.

Use small, descriptive commits with Conventional Commits where requested. Do not commit, push, publish packages, create releases, deploy or change remote repository permissions without explicit maintainer direction. Preserve unrelated user changes.

Create a useful README, installation/contribution instructions, licence after approval, changelog, .gitignore and CI workflow. Do not add a CODE_OF_CONDUCT or templates solely to inflate the repository; add appropriate community files when contributions are opened.

## Implementation order and future roadmap

1. Inspect the workspace and existing files; initialise only if required.
2. Propose a concise build plan and establish a working baseline.
3. Implement domain model, format validation, rendering and tests first.
4. Build the live editor and accessible design system.
5. Implement SVG and PNG exports and verify outputs.
6. Add integration tests, responsive and accessibility checks, documentation and CI.
7. Identify genuine limitations and stop after the v0.1 acceptance criteria are satisfied.

Later: additional symbologies, batch CSV generation, sheets of labels, verified print layouts/PDF, CLI and a public SDK. Each is a separate milestone, not an excuse to enlarge the first release.

## Official references

Consult these before relying on specifics, and prefer maintained upstream documentation.

- Astro: https://docs.astro.build/
- Astro React integration: https://docs.astro.build/en/guides/integrations-guide/react/
- Astro deployment: https://docs.astro.build/en/guides/deploy/cloudflare/
- bwip-js: https://github.com/metafloor/bwip-js
- GS1 barcode quality guidance: https://support.gs1.org/support/solutions/articles/43000734141
- WCAG 2.2: https://www.w3.org/TR/WCAG22/

## Working style

Make small, coherent changes. Prioritise functional, maintainable solutions over cleverness. Ask the maintainer before consequential product, architecture or security decisions; otherwise proceed with sensible defaults. Preserve user decisions and adjust this file only when project conventions genuinely change.

## Attribution and repository branding

- Do not include "Made with Claude", "Generated with Claude Code" or similar AI attribution in the application, README, documentation or source code.
- Do not add Claude branding, badges, logos or promotional links.
- Do not add automated Claude co-author trailers to commit messages.
- Keep commit messages and pull request descriptions professional and focused on the actual changes.
- Preserve all required third-party copyright and licence notices.
