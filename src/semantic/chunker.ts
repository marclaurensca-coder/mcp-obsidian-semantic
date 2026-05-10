import { createHash } from "node:crypto";
import matter from "gray-matter";
import type { Chunk } from "./types.js";

// Splits a note into chunks bounded by h2 (`## `) headings.
// Falls back to a single whole-note chunk when no h2 is present.
// Each chunk's `content` is prefixed with the note title and section title
// so the embedding captures contextual signals beyond the section body.
export function chunkNote(
  notePath: string,
  noteTitle: string,
  rawContent: string
): Chunk[] {
  // Strip frontmatter — gray-matter is already a mcpvault dependency.
  const { content } = matter(rawContent);

  const sections = splitOnH2(content);

  if (sections.length === 0) {
    return [makeChunk(notePath, noteTitle, "", 0, content.trim())];
  }

  return sections.map((s, i) =>
    makeChunk(notePath, noteTitle, s.title, i, s.body)
  );
}

type Section = { title: string; body: string };

function splitOnH2(content: string): Section[] {
  const lines = content.split(/\r?\n/);
  const sections: Section[] = [];
  let current: Section | null = null;

  for (const line of lines) {
    const m = line.match(/^##\s+(.+?)\s*$/);
    if (m) {
      if (current) sections.push(current);
      current = { title: m[1]!, body: "" };
    } else if (current) {
      current.body += (current.body ? "\n" : "") + line;
    }
  }
  if (current) sections.push(current);

  // Trim each body, drop sections that are empty after trim.
  return sections
    .map(s => ({ title: s.title, body: s.body.trim() }))
    .filter(s => s.body.length > 0);
}

function makeChunk(
  notePath: string,
  noteTitle: string,
  sectionTitle: string,
  chunkIndex: number,
  body: string
): Chunk {
  const prefix = sectionTitle
    ? `${noteTitle} — ${sectionTitle}\n`
    : `${noteTitle}\n`;
  const content = prefix + body;
  const contentHash = createHash("md5").update(content).digest("hex");
  return { notePath, sectionTitle, chunkIndex, content, contentHash };
}
