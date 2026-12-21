import type { APIRoute, GetStaticPaths } from 'astro';
import { composeSvg, renderDesign } from '../../../lib/design/render';
import { TEMPLATES } from '../../../lib/design/templates';

/** The studio's own templates as pictures, drawn by the same renderer, for the homepage. */
export const getStaticPaths = (() =>
  TEMPLATES.map(({ id }) => ({ params: { id } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) => {
  const template = TEMPLATES.find(({ id }) => id === params.id);
  if (!template) return new Response(null, { status: 404 });
  const design = template.create();
  if (!renderDesign(design).ok) throw new Error(`The ${template.id} template is invalid.`);
  return new Response(composeSvg(design), { headers: { 'Content-Type': 'image/svg+xml' } });
};
