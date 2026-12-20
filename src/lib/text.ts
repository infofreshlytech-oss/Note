import type { JSONContent } from '@tiptap/react';
import type { Note } from './types';

export const UNTITLED = 'Untitled Note';
export const EMPTY_DOC: JSONContent = { type: 'doc', content: [{ type: 'paragraph' }] };

/** Returns a display-ready title, falling back to "Untitled Note". */
export function displayTitle(title: string | null | undefined): string {
  const trimmed = (title ?? '').trim();
  return trimmed || UNTITLED;
}

export function isValidDoc(value: unknown): value is JSONContent {
  if (!value || typeof value !== 'object') return false;
  const node = value as JSONContent;
  return node.type === 'doc' && (node.content === undefined || Array.isArray(node.content));
}

/** Deep-clones a TipTap document (documents are plain JSON). */
export function cloneDoc(doc: JSONContent): JSONContent {
  return JSON.parse(JSON.stringify(doc)) as JSONContent;
}

/* -------------------------------------------------------------------------- */
/*                              Plain-text output                             */
/* -------------------------------------------------------------------------- */

function inlineText(nodes: JSONContent[] | undefined): string {
  if (!nodes) return '';
  let out = '';
  for (const node of nodes) {
    if (node.type === 'hardBreak') out += '\n';
    else if (node.type === 'text') out += node.text ?? '';
    else out += inlineText(node.content);
  }
  return out;
}

function blockText(node: JSONContent): string {
  switch (node.type) {
    case 'paragraph':
    case 'heading':
    case 'codeBlock':
      return inlineText(node.content);
    case 'horizontalRule':
      return '';
    default:
      return blocksText(node.content);
  }
}

function blocksText(nodes: JSONContent[] | undefined): string {
  if (!nodes?.length) return '';
  return nodes.map(blockText).join('\n');
}

/** Plain text of a document without any markup, suitable for search and previews. */
export function plainTextFromDoc(doc: JSONContent | null | undefined): string {
  if (!doc || typeof doc !== 'object') return '';
  if (doc.type === 'doc') {
    return (doc.content ?? [])
      .map(blockText)
      .filter((part) => part.trim().length > 0)
      .join('\n\n')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  return blockText(doc).trim();
}

/* -------------------------------------------------------------------------- */
/*                             Plain text (TXT) export                        */
/* -------------------------------------------------------------------------- */

function txtInline(nodes: JSONContent[] | undefined): string {
  if (!nodes) return '';
  let out = '';
  for (const node of nodes) {
    if (node.type === 'hardBreak') out += '\n';
    else if (node.type === 'text') out += node.text ?? '';
    else out += txtInline(node.content);
  }
  return out;
}

function txtList(node: JSONContent, kind: 'bullet' | 'ordered' | 'task'): string {
  const items = node.content ?? [];
  const start = Number(node.attrs?.start ?? 1) || 1;
  return items
    .map((item, index) => {
      const marker =
        kind === 'bullet' ? '•' : kind === 'ordered' ? `${start + index}.` : item.attrs?.checked ? '[x]' : '[ ]';
      const inner = txtBlocks(item.content);
      const indent = ' '.repeat(marker.length + 1);
      return inner
        .split('\n')
        .map((line, lineIndex) => {
          if (lineIndex === 0) return `${marker} ${line}`.trimEnd();
          return line === '' ? '' : indent + line;
        })
        .join('\n');
    })
    .join('\n');
}

function txtBlock(node: JSONContent): string {
  switch (node.type) {
    case 'paragraph':
    case 'heading':
    case 'codeBlock':
      return txtInline(node.content);
    case 'horizontalRule':
      return '----------';
    case 'bulletList':
      return txtList(node, 'bullet');
    case 'orderedList':
      return txtList(node, 'ordered');
    case 'taskList':
      return txtList(node, 'task');
    case 'blockquote':
      return txtBlocks(node.content);
    default:
      return node.content ? txtBlocks(node.content) : (node.text ?? '');
  }
}

function txtBlocks(nodes: JSONContent[] | undefined): string {
  if (!nodes?.length) return '';
  return nodes
    .map(txtBlock)
    .filter((part) => part !== '')
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n');
}

export function docToText(doc: JSONContent | null | undefined): string {
  if (!doc) return '';
  const body = txtBlocks(doc.content).trim();
  return body ? `${body}\n` : '';
}

export function noteToTxt(note: Note): string {
  const body = docToText(note.content).trim();
  return `${displayTitle(note.title)}\n\n${body}\n`;
}

/* -------------------------------------------------------------------------- */
/*                              Markdown export                               */
/* -------------------------------------------------------------------------- */

function mdInline(nodes: JSONContent[] | undefined): string {
  if (!nodes) return '';
  return nodes
    .map((node) => {
      if (node.type === 'hardBreak') return '  \n';
      if (node.type !== 'text') return mdInline(node.content);
      let out = node.text ?? '';
      if (!out) return '';
      const marks = node.marks ?? [];
      const has = (name: string) => marks.some((mark) => mark.type === name);
      if (has('code')) out = `\`${out}\``;
      if (has('strike')) out = `~~${out}~~`;
      if (has('italic')) out = `*${out}*`;
      if (has('bold')) out = `**${out}**`;
      if (has('underline')) out = `<u>${out}</u>`;
      const link = marks.find((mark) => mark.type === 'link');
      const href = typeof link?.attrs?.href === 'string' ? link.attrs.href : '';
      if (href) out = `[${out}](${href})`;
      return out;
    })
    .join('');
}

function mdList(node: JSONContent, kind: 'bullet' | 'ordered' | 'task'): string {
  const items = node.content ?? [];
  const start = Number(node.attrs?.start ?? 1) || 1;
  return items
    .map((item, index) => {
      const marker =
        kind === 'bullet'
          ? '-'
          : kind === 'ordered'
            ? `${start + index}.`
            : item.attrs?.checked
              ? '- [x]'
              : '- [ ]';
      const inner = mdBlocks(item.content);
      const indent = ' '.repeat(marker.length + 1);
      return inner
        .split('\n')
        .map((line, lineIndex) => {
          if (lineIndex === 0) return `${marker} ${line}`;
          return line === '' ? '' : indent + line;
        })
        .join('\n');
    })
    .join('\n');
}

function rawText(node: JSONContent): string {
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'hardBreak') return '\n';
  return (node.content ?? []).map(rawText).join('');
}

function mdBlock(node: JSONContent): string {
  switch (node.type) {
    case 'paragraph':
      return mdInline(node.content);
    case 'heading': {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level) || 1));
      return `${'#'.repeat(level)} ${mdInline(node.content)}`;
    }
    case 'codeBlock': {
      const language = typeof node.attrs?.language === 'string' ? node.attrs.language : '';
      return `\`\`\`${language}\n${rawText(node)}\n\`\`\``;
    }
    case 'horizontalRule':
      return '---';
    case 'blockquote': {
      const inner = mdBlocks(node.content);
      return inner
        .split('\n')
        .map((line) => (line ? `> ${line}` : '>'))
        .join('\n');
    }
    case 'bulletList':
      return mdList(node, 'bullet');
    case 'orderedList':
      return mdList(node, 'ordered');
    case 'taskList':
      return mdList(node, 'task');
    default:
      return node.content ? mdBlocks(node.content) : (node.text ?? '');
  }
}

function mdBlocks(nodes: JSONContent[] | undefined): string {
  if (!nodes?.length) return '';
  return nodes
    .map(mdBlock)
    .filter((part) => part.trim() !== '')
    .join('\n\n');
}

export function docToMarkdown(doc: JSONContent | null | undefined): string {
  if (!doc) return '';
  const body = mdBlocks(doc.content).replace(/\n{3,}/g, '\n\n').trim();
  return body ? `${body}\n` : '';
}

export function noteToMarkdown(note: Note): string {
  const body = docToMarkdown(note.content).trim();
  return `# ${displayTitle(note.title)}\n\n${body}\n`;
}

/* -------------------------------------------------------------------------- */
/*                              Counts and stats                              */
/* -------------------------------------------------------------------------- */

const CJK_PATTERN = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/g;

export interface TextStats {
  words: number;
  characters: number;
}

export function getTextStats(text: string): TextStats {
  // Line breaks are layout, not content — excluding them keeps the count
  // identical whether the text comes from the live editor or from storage.
  const characters = Array.from(text.replace(/[\r\n]/g, '')).length;
  const cjkCount = (text.match(CJK_PATTERN) ?? []).length;
  const rest = text.replace(CJK_PATTERN, ' ').trim();
  const words = (rest ? rest.split(/\s+/).filter(Boolean).length : 0) + cjkCount;
  return { words, characters };
}

export function formatNumber(value: number): string {
  try {
    return new Intl.NumberFormat().format(value);
  } catch {
    return String(value);
  }
}

/* -------------------------------------------------------------------------- */
/*                            Dates and timestamps                            */
/* -------------------------------------------------------------------------- */

const timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const dayMonthFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const dayMonthYearFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const fullFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'short' });

function dayStart(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function relativeDay(ts: number, now: number): 'today' | 'yesterday' | 'other' {
  const d = new Date(ts);
  const n = new Date(now);
  const day = dayStart(d);
  if (day === dayStart(n)) return 'today';
  const yesterday = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1).getTime();
  if (day === yesterday) return 'yesterday';
  return 'other';
}

/** Compact date used in note lists: time today, "Yesterday", or a short date. */
export function formatListDate(ts: number, now: number = Date.now()): string {
  const d = new Date(ts);
  const n = new Date(now);
  const rel = relativeDay(ts, now);
  if (rel === 'today') return timeFmt.format(d);
  if (rel === 'yesterday') return 'Yesterday';
  if (d.getFullYear() === n.getFullYear()) return dayMonthFmt.format(d);
  return dayMonthYearFmt.format(d);
}

/** e.g. "Today, 14:32" or "Mar 12, 2026, 09:15". */
export function formatEdited(ts: number, now: number = Date.now()): string {
  const d = new Date(ts);
  const rel = relativeDay(ts, now);
  if (rel === 'today') return `Today, ${timeFmt.format(d)}`;
  if (rel === 'yesterday') return `Yesterday, ${timeFmt.format(d)}`;
  return `${dayMonthYearFmt.format(d)}, ${timeFmt.format(d)}`;
}

export function formatFullDate(ts: number): string {
  return fullFmt.format(new Date(ts));
}

/* -------------------------------------------------------------------------- */
/*                              Search helpers                                */
/* -------------------------------------------------------------------------- */

export function getSearchTerms(query: string): string[] {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return Array.from(new Set(terms));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface HighlightPart {
  text: string;
  match: boolean;
}

/** Splits text into matched / unmatched parts for rendering search highlights. */
export function splitHighlight(text: string, terms: string[]): HighlightPart[] {
  if (!text) return [];
  if (!terms.length) return [{ text, match: false }];
  const ordered = [...terms].sort((a, b) => b.length - a.length);
  const lookup = new Set(ordered);
  const re = new RegExp(`(${ordered.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(re).filter((part) => part !== '');
  return parts.map((part) => ({ text: part, match: lookup.has(part.toLowerCase()) }));
}

/** Collapses all whitespace to single spaces for single-paragraph previews. */
export function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/* -------------------------------------------------------------------------- */
/*                                 Formatting                                 */
/* -------------------------------------------------------------------------- */

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .trim()
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^\.+/, '')
    .slice(0, 80)
    .trim();
  return cleaned || 'untitled-note';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
}

/** Rough size of the user's data in bytes, used for the storage readout. */
export function estimateDataSize(data: unknown): number {
  try {
    return new Blob([JSON.stringify(data)]).size;
  } catch {
    return JSON.stringify(data).length;
  }
}
