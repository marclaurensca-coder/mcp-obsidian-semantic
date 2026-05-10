import { LocalIndex } from "vectra";
import type { ChunkMetadata } from "./types.js";

export type StoreResult = {
  id: string;
  score: number;
  metadata: ChunkMetadata;
};

export class VectorStore {
  private dim: number;
  private index: LocalIndex;
  private persistDebounceMs: number;
  private inUpdate = false;
  private persistTimer: NodeJS.Timeout | null = null;

  constructor(dir: string, dim: number, persistDebounceMs = 5000) {
    this.dim = dim;
    this.persistDebounceMs = persistDebounceMs;
    this.index = new LocalIndex(dir);
  }

  async load(): Promise<void> {
    if (!(await this.index.isIndexCreated())) {
      await this.index.createIndex({ version: 1 });
    }
  }

  async add(id: string, vector: Float32Array, metadata: ChunkMetadata): Promise<void> {
    if (vector.length !== this.dim) {
      throw new Error(`Vector dim ${vector.length} != store dim ${this.dim}`);
    }
    await this.ensureUpdate();
    await this.index.upsertItem({
      id,
      vector: Array.from(vector),
      metadata: metadata as unknown as Record<string, any>,
    });
    this.schedulePersist();
  }

  async remove(id: string): Promise<void> {
    await this.ensureUpdate();
    try {
      await this.index.deleteItem(id);
    } catch {
      // not found — vectra throws; we tolerate idempotent remove
    }
    this.schedulePersist();
  }

  async search(query: Float32Array, k: number): Promise<StoreResult[]> {
    if (query.length !== this.dim) {
      throw new Error(`Query dim ${query.length} != store dim ${this.dim}`);
    }
    // Flush any pending update before reading so newly added items are visible
    await this.flush();
    const items = await this.index.listItems();
    if (items.length === 0) return [];
    // Pass empty string as query (pure cosine similarity, no BM25)
    const results = await this.index.queryItems(Array.from(query), "", k);
    return results.map((r: any) => ({
      id: r.item.id,
      score: r.score,
      metadata: r.item.metadata as unknown as ChunkMetadata,
    }));
  }

  async saveNow(): Promise<void> {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    await this.flush();
  }

  private async ensureUpdate(): Promise<void> {
    if (!this.inUpdate) {
      await this.index.beginUpdate();
      this.inUpdate = true;
    }
  }

  private async flush(): Promise<void> {
    if (this.inUpdate) {
      await this.index.endUpdate();
      this.inUpdate = false;
    }
  }

  private schedulePersist(): void {
    if (this.persistTimer) clearTimeout(this.persistTimer);
    this.persistTimer = setTimeout(() => {
      this.flush().catch(() => {});
    }, this.persistDebounceMs);
  }
}
