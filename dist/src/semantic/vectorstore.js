import { LocalIndex } from "vectra";
export class VectorStore {
    dim;
    index;
    persistDebounceMs;
    inUpdate = false;
    persistTimer = null;
    constructor(dir, dim, persistDebounceMs = 5000) {
        this.dim = dim;
        this.persistDebounceMs = persistDebounceMs;
        this.index = new LocalIndex(dir);
    }
    async load() {
        if (!(await this.index.isIndexCreated())) {
            await this.index.createIndex({ version: 1 });
        }
    }
    async add(id, vector, metadata) {
        if (vector.length !== this.dim) {
            throw new Error(`Vector dim ${vector.length} != store dim ${this.dim}`);
        }
        await this.ensureUpdate();
        await this.index.upsertItem({
            id,
            vector: Array.from(vector),
            metadata: metadata,
        });
        this.schedulePersist();
    }
    async remove(id) {
        await this.ensureUpdate();
        try {
            await this.index.deleteItem(id);
        }
        catch {
            // not found — vectra throws; we tolerate idempotent remove
        }
        this.schedulePersist();
    }
    async search(query, k) {
        if (query.length !== this.dim) {
            throw new Error(`Query dim ${query.length} != store dim ${this.dim}`);
        }
        // Flush any pending update before reading so newly added items are visible
        await this.flush();
        const items = await this.index.listItems();
        if (items.length === 0)
            return [];
        // Pass empty string as query (pure cosine similarity, no BM25)
        const results = await this.index.queryItems(Array.from(query), "", k);
        return results.map((r) => ({
            id: r.item.id,
            score: r.score,
            metadata: r.item.metadata,
        }));
    }
    async saveNow() {
        if (this.persistTimer) {
            clearTimeout(this.persistTimer);
            this.persistTimer = null;
        }
        await this.flush();
    }
    async ensureUpdate() {
        if (!this.inUpdate) {
            await this.index.beginUpdate();
            this.inUpdate = true;
        }
    }
    async flush() {
        if (this.inUpdate) {
            await this.index.endUpdate();
            this.inUpdate = false;
        }
    }
    schedulePersist() {
        if (this.persistTimer)
            clearTimeout(this.persistTimer);
        this.persistTimer = setTimeout(() => {
            this.flush().catch(() => { });
        }, this.persistDebounceMs);
    }
}
