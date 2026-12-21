/**
 * Reads CHANGELOG.md into plain data for the changelog page. Only the parts of Markdown the
 * changelog uses are understood: headings, paragraphs, lists, code, emphasis and links. Nothing is
 * passed through as HTML, and only web and same-site links are kept.
 */

export type Inline =
  | { type: 'text'; text: string }
  | { type: 'code'; text: string }
  | { type: 'strong'; text: string }
  | { type: 'link'; text: string; href: string };

export type Block =
  | { type: 'heading'; content: Inline[] }
  | { type: 'paragraph'; content: Inline[] }
  | { type: 'list'; items: Inline[][] };

export interface Release {
  /** "Unreleased" or a version such as "0.1.0". */
  name: string;
  /** ISO date for a release; null while unreleased. */
  date: string | null;
  /** A link to compare or browse the release, from the reference at the end of the file. */
  href: string | null;
  blocks: Block[];
}

export interface Changelog {
  intro: Block[];
  releases: Release[];
}

const SAFE_LINK = /^(https:\/\/|\/(?!\/)|#)/;

export function parseInline(source: string): Inline[] {
  const pattern = /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  const parts: Inline[] = [];
  let last = 0;
  for (const match of source.matchAll(pattern)) {
    if (match.index > last) parts.push({ type: 'text', text: source.slice(last, match.index) });
    const [whole, code, strong, label, href] = match;
    if (code !== undefined) parts.push({ type: 'code', text: code });
    else if (strong !== undefined) parts.push({ type: 'strong', text: strong });
    else if (label !== undefined && href !== undefined && SAFE_LINK.test(href)) {
      parts.push({ type: 'link', text: label, href });
    } else parts.push({ type: 'text', text: label ?? whole });
    last = match.index + whole.length;
  }
  if (last < source.length) parts.push({ type: 'text', text: source.slice(last) });
  return parts;
}

/** A version heading: `## [0.1.0] - 2027-01-15` or `## [Unreleased]`. */
const RELEASE = /^## \[([^\]]+)\](?: - (\d{4}-\d{2}-\d{2}))?\s*$/;
const REFERENCE = /^\[([^\]]+)\]:\s*(\S+)\s*$/;

export function parseChangelog(markdown: string): Changelog {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const references = new Map<string, string>();
  for (const line of lines) {
    const reference = REFERENCE.exec(line);
    if (reference?.[1] && reference[2] && SAFE_LINK.test(reference[2])) {
      references.set(reference[1].toLowerCase(), reference[2]);
    }
  }

  const intro: Block[] = [];
  const releases: Release[] = [];
  let blocks = intro;
  let paragraph: string[] = [];
  let list: string[] | null = null;

  const flush = () => {
    if (paragraph.length > 0) {
      blocks.push({ type: 'paragraph', content: parseInline(paragraph.join(' ')) });
      paragraph = [];
    }
    if (list) {
      blocks.push({ type: 'list', items: list.map(parseInline) });
      list = null;
    }
  };

  for (const line of lines) {
    if (REFERENCE.test(line) || line.startsWith('# ')) {
      flush();
      continue;
    }
    const release = RELEASE.exec(line);
    if (release?.[1]) {
      flush();
      const name = release[1];
      blocks = [];
      releases.push({
        name,
        date: release[2] ?? null,
        href: references.get(name.toLowerCase()) ?? null,
        blocks,
      });
      continue;
    }
    if (line.startsWith('### ')) {
      flush();
      blocks.push({ type: 'heading', content: parseInline(line.slice(4).trim()) });
      continue;
    }
    const item = /^[-*] (.*)$/.exec(line);
    if (item) {
      if (paragraph.length > 0) flush();
      list ??= [];
      list.push(item[1] ?? '');
      continue;
    }
    if (line.trim() === '') {
      flush();
      continue;
    }
    // A wrapped list item continues on an indented line.
    if (list && /^\s+\S/.test(line)) {
      list[list.length - 1] = `${list.at(-1) ?? ''} ${line.trim()}`;
      continue;
    }
    if (list) flush();
    paragraph.push(line.trim());
  }
  flush();
  return { intro, releases };
}
