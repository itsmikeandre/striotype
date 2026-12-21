/** The official address. Self-hosted copies set their own with SITE_URL when building. */
export const OFFICIAL_SITE = 'https://striotype.com';
export const REPOSITORY = 'https://github.com/itsmikeandre/striotype';
export const ISSUES = `${REPOSITORY}/issues`;

/** A file on the repository's main branch. */
export const repositoryFile = (path: string) => `${REPOSITORY}/blob/main/${path}`;

export const ROUTES = [
  { href: '/studio', label: 'Studio' },
  { href: '/formats', label: 'Formats' },
  { href: '/docs', label: 'Docs' },
] as const;

/** Every public page, for the sitemap. */
export const PAGES = ['/', '/studio', '/formats', '/docs', '/changelog'] as const;
