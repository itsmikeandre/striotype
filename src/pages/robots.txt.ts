import type { APIRoute } from 'astro';

/** Everything may be indexed. The sitemap is listed only when the site's address is known. */
export const GET: APIRoute = ({ site }) =>
  new Response(
    [
      'User-agent: *',
      'Allow: /',
      ...(site ? ['', `Sitemap: ${new URL('/sitemap.xml', site).href}`] : []),
    ].join('\n') + '\n',
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
