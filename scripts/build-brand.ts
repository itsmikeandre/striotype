/** Writes every logo and icon file in `public/` from `src/lib/brand.ts`. Run with `pnpm brand`. */
import { Resvg } from '@resvg/resvg-js';
import { mkdir, writeFile } from 'node:fs/promises';
import { brandFiles, rasterFiles } from './brand-files.ts';

await mkdir('public/brand', { recursive: true });

for (const [path, svg] of Object.entries(brandFiles)) await writeFile(`public/${path}`, svg);

for (const { path, svg, width } of rasterFiles) {
  const image = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { loadSystemFonts: false },
  }).render();
  await writeFile(`public/${path}`, image.asPng());
}
