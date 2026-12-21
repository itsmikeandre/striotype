/**
 * Checks that the version, changelog and any release tag agree. Run in CI on every build, and
 * before tagging a release. It reads files and environment variables only; it publishes nothing.
 *
 *   node scripts/check-release.ts            checks the working tree
 *   GITHUB_REF_TYPE=tag GITHUB_REF_NAME=v0.1.0 node scripts/check-release.ts
 *                                            also checks that the tag matches a dated release
 */
import { readFileSync } from 'node:fs';
import { env, exit } from 'node:process';

const SEMVER =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const HEADING = /^## \[([^\]]+)\](?: - (\S+))?\s*$/gm;

const errors: string[] = [];
const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version?: unknown };
const changelog = readFileSync('CHANGELOG.md', 'utf8');
const version = typeof pkg.version === 'string' ? pkg.version : '';

if (!SEMVER.test(version))
  errors.push(`package.json version "${version}" isn't Semantic Versioning.`);

const headings = [...changelog.matchAll(HEADING)].map(([, name = '', date]) => ({ name, date }));
if (headings[0]?.name !== 'Unreleased') {
  errors.push('CHANGELOG.md must start with an [Unreleased] section.');
}
const seen = new Set<string>();
for (const { name, date } of headings.slice(1)) {
  if (!SEMVER.test(name)) errors.push(`Changelog heading [${name}] isn't a version.`);
  if (seen.has(name)) errors.push(`Changelog lists [${name}] twice.`);
  seen.add(name);
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    errors.push(`Changelog release [${name}] needs a date as YYYY-MM-DD.`);
  }
  if (!new RegExp(`^\\[${name.replace(/\./g, '\\.')}\\]: https://`, 'm').test(changelog)) {
    errors.push(`Changelog release [${name}] needs a link reference at the end of the file.`);
  }
}
const released = headings.slice(1).map(({ name }) => name);
const newest = released[0];
if (newest && newest !== version && !released.includes(version)) {
  // A version ahead of the newest release is fine while preparing the next one.
  const ahead = version.localeCompare(newest, undefined, { numeric: true }) > 0;
  if (!ahead) errors.push(`package.json version ${version} is older than released ${newest}.`);
}

if (env.GITHUB_REF_TYPE === 'tag') {
  const tag = env.GITHUB_REF_NAME ?? '';
  if (tag !== `v${version}`)
    errors.push(`Tag ${tag} doesn't match package.json version ${version}.`);
  if (!released.includes(version)) {
    errors.push(`Tag ${tag} has no dated [${version}] section in CHANGELOG.md.`);
  }
}

if (errors.length > 0) {
  for (const error of errors) console.error(`✗ ${error}`);
  exit(1);
}
console.log(
  `✓ Version ${version} and CHANGELOG.md agree${env.GITHUB_REF_TYPE === 'tag' ? `, and so does tag ${env.GITHUB_REF_NAME ?? ''}` : ''}.`,
);
