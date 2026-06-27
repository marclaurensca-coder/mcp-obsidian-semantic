// MCP-tool-shaped functions exposed to the LLM:
//   - semanticSearch: top-K chunks across the vault for a free-text query
//   - findSimilarNotes: top-K notes most similar to a given note (averaged chunk vectors)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Embedder } from "./embedder.js";
import type { VectorStore } from "./vectorstore.js";
import type { ChunkMetadata, SearchResult } from "./types.js";
import { chunkNote } from "./chunker.js";

const EXCERPT_LEN = 300;

export async function semanticSearch(
  embedder: Embedder,
  store: VectorStore,
  vaultPath: string,
  query: string,
  k: number,
  folderFilter?: string
): Promise<SearchResult[]> {
  const qv = await embedder.embed(`query: ${query}`);
  const fetchK = folderFilter ? k * 20 : k;
  const raw = await store.search(qv, fetchK);

  const filtered = folderFilter
    ? raw.filter((r) => r.metadata.notePath.startsWith(stripLeadingSlash(folderFilter)))
    : raw;

  const top = filtered.slice(0, k);
  return top.map((r) => toSearchResult(r.metadata, r.score, vaultPath));
}

export async function findSimilarNotes(
  embedder: Embedder,
  store: VectorStore,
  vaultPath: string,
  notePath: string,
  k: number
): Promise<SearchResult[]> {
  const abs = join(vaultPath, notePath);
  const raw = readFileSync(abs, "utf-8");
  const title = deriveTitle(notePath, raw);
  const chunks = chunkNote(notePath, title, raw);
  if (chunks.length === 0) return [];

  const vecs = await embedder.embedBatch(chunks.map((c) => `passage: ${c.content}`));
  const dim = vecs[0]!.length;
  const mean = new Float32Array(dim);
  for (const v of vecs) {
    for (let i = 0; i < dim; i++) mean[i]! += v[i]!;
  }
  for (let i = 0; i < dim; i++) mean[i]! /= vecs.length;
  // Re-normalize.
  let norm = 0;
  for (let i = 0; i < dim; i++) norm += mean[i]! * mean[i]!;
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < dim; i++) mean[i]! /= norm;

  const raw2 = await store.search(mean, k * 10);

  const seenNotes = new Set<string>([notePath]);
  const out: SearchResult[] = [];
  for (const r of raw2) {
    if (seenNotes.has(r.metadata.notePath)) continue;
    seenNotes.add(r.metadata.notePath);
    out.push(toSearchResult(r.metadata, r.score, vaultPath));
    if (out.length >= k) break;
  }
  return out;
}

function toSearchResult(
  meta: ChunkMetadata,
  score: number,
  vaultPath: string
): SearchResult {
  // Re-read the file to extract the chunk's body for excerpt.
  // Cheap because notes are small markdown files; alternative would be to store
  // the body in the index but that would inflate disk usage.
  const abs = join(vaultPath, meta.notePath);
  let raw = "";
  try {
    raw = readFileSync(abs, "utf-8");
  } catch {
    // file may have been deleted between index and query — return empty excerpt
  }
  const title = deriveTitle(meta.notePath, raw);
  const chunks = chunkNote(meta.notePath, title, raw);
  const matched = chunks.find((c) => c.chunkIndex === meta.chunkIndex);
  const body = matched ? matched.content : "";
  const excerpt = body.length > EXCERPT_LEN ? body.slice(0, EXCERPT_LEN) + "…" : body;

  return {
    notePath: meta.notePath,
    sectionTitle: meta.sectionTitle,
    excerpt,
    score,
    obsidianUri: buildObsidianUri(vaultPath, meta.notePath),
  };
}

function buildObsidianUri(vaultPath: string, notePath: string): string {
  const segs = vaultPath.split(/[\\/]/).filter(Boolean);
  const vaultName = segs[segs.length - 1] ?? "vault";
  const file = encodeURIComponent(notePath.replace(/\.md$/, ""));
  return `obsidian://open?vault=${encodeURIComponent(vaultName)}&file=${file}`;
}

function deriveTitle(relPath: string, raw: string): string {
  const m = raw.match(/^#\s+(.+?)\s*$/m);
  if (m && m[1]) return m[1];
  return (relPath.split("/").pop() ?? relPath).replace(/\.md$/, "");
}

function stripLeadingSlash(p: string): string {
  return p.replace(/^[\\/]+/, "");
}
