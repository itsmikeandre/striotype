import type { APIRoute } from 'astro';
import { buildInfo } from '../lib/release/version';
import { DESIGN_FILE_VERSION } from '../lib/design/file';

/** What this copy of Striotype is. It holds nothing about whoever is using it. */
export const GET: APIRoute = () => {
  const { version, commit, status } = buildInfo();
  return Response.json({
    name: 'Striotype',
    version,
    commit,
    status,
    designFileVersion: DESIGN_FILE_VERSION,
  });
};
