// Live synchronization of a vault directory with the vector store.
// On start: scans existing .md files and indexes them (with hash-based diff).
// During run: chokidar watches add/change/unlink and re-syncs the affected note,
// re-embedding only the chunks whose contentHash changed.
import chokidar, { type FSWatcher } from "chokidar";
import { readFileSync, readdirSync } from "node:fs";
import { relative, join, sep } from "node:path";
import { chunkNote } from "./chunker.js";
import type { Embedder } from "./embedder.js";
import type { VectorStore } from "./vectorstore.js";
import { chunkId, type Chunk, type ChunkMetadata } from "./types.js";

const IGNORED_DIRS = new Set([
  ".mcp-obsidian-index",
  ".obsidian",
  ".git",
  "node_modules",
  // Extra dirs from env var EXCLUDE_DIRS (comma-separated), e.g. "Conversations,docs,Templates"
  ...(process.env.EXCLUDE_DIRS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
]);

export class VaultWatcher {
  private vaultPath: string;
  private embedder: Embedder;
  private store: VectorStore;
  private debounceMs: number;
  private fsWatcher: FSWatcher | null = null;
  private pendingTimers: Map<string, NodeJS.Timeout> = new Map();
  private notePathToChunkIds: Map<string, Set<string>> = new Map();
  private chunkIdToHash: Map<string, string> = new Map();

  constructor(vaultPath: string, embedder: Embedder, store: VectorStore, debounceMs = 500) {
    this.vaultPath = vaultPath;
    this.embedder = embedder;
    this.store = store;
    this.debounceMs = debounceMs;
  }

  async start(): Promise<void> {
    // Initial recursive scan.
    for (const abs of this.walkMd(this.vaultPath)) {
      await this.indexFile(abs);
    }

    // Live watch — await chokidar's ready event before returning so callers
    // know the watcher is fully set up and won't miss events written immediately after start().
    await new Promise<void>((resolve) => {
      this.fsWatcher = chokidar.watch(this.vaultPath, {
        ignored: (p: string) => this.isIgnored(p),
        ignoreInitial: true,
        awaitWriteFinish: { stabilityThreshold: this.debounceMs, pollInterval: 100 },
      });

      this.fsWatcher.on("add", (p) => this.scheduleSync(p, "upsert"));
      this.fsWatcher.on("change", (p) => this.scheduleSync(p, "upsert"));
      this.fsWatcher.on("unlink", (p) => this.scheduleSync(p, "remove"));
      this.fsWatcher.on("ready", () => resolve());
    });
  }

  async stop(): Promise<void> {
    for (const t of this.pendingTimers.values()) clearTimeout(t);
    this.pendingTimers.clear();
    if (this.fsWatcher) await this.fsWatcher.close();
    this.fsWatcher = null;
    await this.store.saveNow();
  }

  private *walkMd(dir: string): Generator<string> {
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); }
    catch { return; }
    for (const e of entries) {
      const abs = join(dir, e.name);
      if (e.isDirectory()) {
        if (IGNORED_DIRS.has(e.name)) continue;
        yield* this.walkMd(abs);
      } else if (e.isFile() && e.name.endsWith(".md")) {
        yield abs;
      }
    }
  }

  private isIgnored(p: string): boolean {
    const rel = relative(this.vaultPath, p);
    if (!rel || rel.startsWith("..")) return false;
    const parts = rel.split(/[\\/]/);
    for (const part of parts) {
      if (IGNORED_DIRS.has(part)) return true;
    }
    return false;
  }

  private scheduleSync(absPath: string, kind: "upsert" | "remove"): void {
    // chokidar's awaitWriteFinish already stabilises the event; we fire immediately.
    // A pending timer guard prevents duplicate concurrent calls for the same path.
    const existing = this.pendingTimers.get(absPath);
    if (existing) {
      clearTimeout(existing);
      this.pendingTimers.delete(absPath);
    }
    // Use a 0-delay timer so the call is async but not delayed, allowing the
    // event loop to flush any remaining chokidar state before we read the file.
    const t = setTimeout(async () => {
      this.pendingTimers.delete(absPath);
      try {
        if (kind === "remove") {
          await this.removeFile(absPath);
        } else {
          await this.indexFile(absPath);
        }
      } catch (e) {
        console.error(`[watcher] failed to sync ${absPath}:`, e);
      }
    }, 0);
    this.pendingTimers.set(absPath, t);
  }

  private async indexFile(absPath: string): Promise<void> {
    if (!absPath.endsWith(".md")) return;
    const rel = relative(this.vaultPath, absPath).split(sep).join("/");
    let raw: string;
    try { raw = readFileSync(absPath, "utf-8"); } catch { return; }

    const noteTitle = deriveTitle(rel, raw);
    const newChunks = chunkNote(rel, noteTitle, raw);

    const oldIds = this.notePathToChunkIds.get(rel) ?? new Set<string>();
    const newIds = new Set<string>();
    const toEmbed: Chunk[] = [];

    for (const c of newChunks) {
      const id = chunkId(rel, c.chunkIndex);
      newIds.add(id);
      const prevHash = this.chunkIdToHash.get(id);
      if (prevHash !== c.contentHash) toEmbed.push(c);
    }

    // Remove disappeared chunks.
    for (const id of oldIds) {
      if (!newIds.has(id)) {
        await this.store.remove(id);
        this.chunkIdToHash.delete(id);
      }
    }

    // Embed and add changed chunks.
    if (toEmbed.length > 0) {
      const vectors = await this.embedder.embedBatch(toEmbed.map((c) => `passage: ${c.content}`));
      for (let i = 0; i < toEmbed.length; i++) {
        const c = toEmbed[i]!;
        const id = chunkId(rel, c.chunkIndex);
        const meta: ChunkMetadata = {
          notePath: c.notePath,
          sectionTitle: c.sectionTitle,
          chunkIndex: c.chunkIndex,
          contentHash: c.contentHash,
        };
        await this.store.add(id, vectors[i]!, meta);
        this.chunkIdToHash.set(id, c.contentHash);
      }
    }

    this.notePathToChunkIds.set(rel, newIds);
  }

  private async removeFile(absPath: string): Promise<void> {
    const rel = relative(this.vaultPath, absPath).split(sep).join("/");
    const ids = this.notePathToChunkIds.get(rel);
    if (!ids) return;
    for (const id of ids) {
      await this.store.remove(id);
      this.chunkIdToHash.delete(id);
    }
    this.notePathToChunkIds.delete(rel);
  }
}

// Best-effort note title: first H1 of the file if present, otherwise the basename.
function deriveTitle(relPath: string, raw: string): string {
  const m = raw.match(/^#\s+(.+?)\s*$/m);
  if (m && m[1]) return m[1];
  const base = relPath.split("/").pop() ?? relPath;
  return base.replace(/\.md$/, "");
}
