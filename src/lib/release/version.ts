/**
 * Build-time facts about this copy of Striotype. Only read while building: nothing here is sent
 * to browsers except through the pages and /version.json it produces.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { env } from 'node:process';
import pkg from '../../../package.json' with { type: 'json' };
import { parseChangelog } from './changelog';

export type BuildStatus = 'release' | 'preview';

export interface BuildInfo {
  version: string;
  /** Seven-character commit, or null when the build can't tell. */
  commit: string | null;
  /** A release or a preview, as `releaseStatus` decides. */
  status: BuildStatus;
}

export interface ReleaseFacts {
  version: string;
  /** The tag CI is building, if it is building one. */
  tag?: string | undefined;
  /** The RELEASE build variable, for hosts that build a branch rather than a tag. */
  release?: string | undefined;
  /** The repository's CHANGELOG.md. */
  changelog: string;
}

/**
 * A build is a release when either:
 *
 * - CI is building the tag that matches the version, such as v0.1.0; or
 * - the RELEASE build variable names the version (0.1.0 or v0.1.0), the changelog has a dated
 *   section for it, and nothing is waiting under Unreleased.
 *
 * The last condition keeps the label honest: once changes are merged and listed under Unreleased,
 * builds go back to being previews, even though RELEASE is still set, until the next release.
 * Every other build, including local ones, is a preview.
 */
export function releaseStatus({ version, tag, release, changelog }: ReleaseFacts): BuildStatus {
  if (tag === `v${version}`) return 'release';
  if (release?.replace(/^v/, '') !== version) return 'preview';
  const { releases } = parseChangelog(changelog);
  const unreleased = releases.find(({ name }) => name === 'Unreleased');
  const dated = releases.some(({ name, date }) => name === version && Boolean(date));
  return dated && (unreleased?.blocks.length ?? 0) === 0 ? 'release' : 'preview';
}

function changelog(): string {
  try {
    return readFileSync('CHANGELOG.md', 'utf8');
  } catch {
    return '';
  }
}

const COMMIT = /^[0-9a-f]{7,40}$/;

function commit(): string | null {
  // CI services say which commit they build. Locally, ask git, and do without if it's missing.
  const given = env.GITHUB_SHA ?? env.WORKERS_CI_COMMIT_SHA ?? env.CF_PAGES_COMMIT_SHA;
  if (given) return COMMIT.test(given) ? given.slice(0, 7) : null;
  try {
    const head = execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5_000,
    }).trim();
    return COMMIT.test(head) ? head : null;
  } catch {
    return null;
  }
}

export function buildInfo(): BuildInfo {
  const { version } = pkg;
  const tag = env.GITHUB_REF_TYPE === 'tag' ? env.GITHUB_REF_NAME : undefined;
  return {
    version,
    commit: commit(),
    status: releaseStatus({ version, tag, release: env.RELEASE?.trim(), changelog: changelog() }),
  };
}

/** For people: "0.1.0" for a release, "0.1.0 preview (abc1234)" otherwise. */
export function versionLabel({ version, commit: hash, status }: BuildInfo): string {
  if (status === 'release') return version;
  return hash ? `${version} preview (${hash})` : `${version} preview`;
}
