// Semantic search types — do not modify (source of truth for the semantic module)

export interface ChunkMetadata {
  notePath: string;
  sectionTitle: string;
  chunkIndex: number;
}

export interface Chunk extends ChunkMetadata {
  content: string;      // prefixed text sent to the embedder
  contentHash: string;  // MD5 hex digest — used for diff-on-save
}

export interface SearchResult {
  notePath: string;
  sectionTitle: string;
  chunkIndex: number;
  score: number;
  excerpt: string;
}

/** Stable string key that uniquely identifies a chunk within a vault. */
export function chunkId(notePath: string, chunkIndex: number): string {
  return `${notePath}::${chunkIndex}`;
}
