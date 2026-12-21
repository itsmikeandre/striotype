import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseChangelog, parseInline } from '../../src/lib/release/changelog';
import { releaseStatus, versionLabel } from '../../src/lib/release/version';

describe('changelog', () => {
  it('reads releases, dates, groups and link references', () => {
    const { intro, releases } = parseChangelog(
      [
        '# Changelog',
        '',
        'Notes about the format.',
        '',
        '## [Unreleased]',
        '',
        '### Added',
        '',
        '- Batch printing from `CSV` files,',
        '  on A4 sheets.',
        '- **Bold** and [docs](/docs).',
        '',
        '## [0.1.0] - 2027-01-15',
        '',
        'The first release.',
        '',
        '[unreleased]: https://github.com/o/r/compare/v0.1.0...HEAD',
        '[0.1.0]: https://github.com/o/r/releases/tag/v0.1.0',
      ].join('\r\n'),
    );
    expect(intro).toEqual([
      { type: 'paragraph', content: [{ type: 'text', text: 'Notes about the format.' }] },
    ]);
    expect(releases.map(({ name, date, href }) => [name, date, href])).toEqual([
      ['Unreleased', null, 'https://github.com/o/r/compare/v0.1.0...HEAD'],
      ['0.1.0', '2027-01-15', 'https://github.com/o/r/releases/tag/v0.1.0'],
    ]);
    expect(releases[0]?.blocks).toEqual([
      { type: 'heading', content: [{ type: 'text', text: 'Added' }] },
      {
        type: 'list',
        items: [
          [
            { type: 'text', text: 'Batch printing from ' },
            { type: 'code', text: 'CSV' },
            { type: 'text', text: ' files, on A4 sheets.' },
          ],
          [
            { type: 'strong', text: 'Bold' },
            { type: 'text', text: ' and ' },
            { type: 'link', text: 'docs', href: '/docs' },
            { type: 'text', text: '.' },
          ],
        ],
      },
    ]);
  });

  it('keeps HTML as text and drops unsafe links', () => {
    expect(
      parseInline('<script>x</script> [a](javascript:alert) [b](//evil.example) [c](http://x)'),
    ).toEqual([
      { type: 'text', text: '<script>x</script> ' },
      { type: 'text', text: 'a' },
      { type: 'text', text: ' ' },
      { type: 'text', text: 'b' },
      { type: 'text', text: ' ' },
      { type: 'text', text: 'c' },
    ]);
  });

  it('reads the repository changelog', () => {
    const { releases } = parseChangelog(readFileSync('CHANGELOG.md', 'utf8'));
    expect(releases[0]?.name).toBe('Unreleased');
    // Every release has notes; Unreleased may be empty right after one.
    const published = releases.slice(1);
    expect(published.length).toBeGreaterThan(0);
    for (const release of published) expect(release.blocks.length).toBeGreaterThan(0);
  });
});

describe('version label', () => {
  it('marks anything but a tagged release as a preview', () => {
    expect(versionLabel({ version: '0.1.0', commit: 'abc1234', status: 'release' })).toBe('0.1.0');
    expect(versionLabel({ version: '0.1.0', commit: 'abc1234', status: 'preview' })).toBe(
      '0.1.0 preview (abc1234)',
    );
    expect(versionLabel({ version: '0.1.0', commit: null, status: 'preview' })).toBe(
      '0.1.0 preview',
    );
  });
});

describe('release status', () => {
  const released = (unreleased: string) =>
    [
      '# Changelog',
      '',
      '## [Unreleased]',
      '',
      unreleased,
      '',
      '## [0.1.0] - 2026-12-21',
      '',
      '- The first release.',
      '',
      '[unreleased]: https://example.com/compare',
      '[0.1.0]: https://example.com/v0.1.0',
    ].join('\n');
  const clean = released('');
  const pending = released('### Fixed\n\n- Something.');

  it('is a release when CI builds the matching tag', () => {
    expect(releaseStatus({ version: '0.1.0', tag: 'v0.1.0', changelog: pending })).toBe('release');
    expect(releaseStatus({ version: '0.1.0', tag: 'v0.0.9', changelog: clean })).toBe('preview');
  });

  it('is a release when RELEASE names the version and nothing is unreleased', () => {
    expect(releaseStatus({ version: '0.1.0', release: '0.1.0', changelog: clean })).toBe('release');
    expect(releaseStatus({ version: '0.1.0', release: 'v0.1.0', changelog: clean })).toBe(
      'release',
    );
  });

  it('goes back to a preview once changes wait under Unreleased', () => {
    expect(releaseStatus({ version: '0.1.0', release: '0.1.0', changelog: pending })).toBe(
      'preview',
    );
  });

  it('is a preview when RELEASE is missing or names another version', () => {
    expect(releaseStatus({ version: '0.1.0', changelog: clean })).toBe('preview');
    expect(releaseStatus({ version: '0.1.0', release: '', changelog: clean })).toBe('preview');
    expect(releaseStatus({ version: '0.2.0', release: '0.1.0', changelog: clean })).toBe('preview');
  });

  it('is a preview when the version has no dated changelog section', () => {
    expect(releaseStatus({ version: '0.2.0', release: '0.2.0', changelog: clean })).toBe('preview');
    expect(releaseStatus({ version: '0.1.0', release: '0.1.0', changelog: '' })).toBe('preview');
  });
});
