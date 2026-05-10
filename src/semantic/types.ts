// Shared types for the semantic subsystem.

export type Chunk = {
  notePath: string;       // path relative to vault root
  sectionTitle: string;   // h2 heading text, "" if fallback whole-note chunk
  chunkIndex: number;     // 0-based ordinal within the note
  content: string;        // text prefixed with note title + section title, ready to embed
  contentHash: string;    // MD5 of `content` (used for diff-on-save)
};

export type ChunkMetadata = Omit<Chunk, "content">;

export type SearchResult = {
  notePath: string;
  sectionTitle: string;
  excerpt: string;        // first 300 chars of the chunk's `content`
  score: number;          // cosine similarity, 0..1
  obsidianUri: string;    // obsidian:// URI to open the note
};

// Stable string id for a chunk in the vector store.
export function chunkId(notePath: string, chunkIndex: number): string {
  return `${notePath}#${chunkIndex}`;
}
