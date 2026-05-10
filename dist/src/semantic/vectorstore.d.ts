import type { ChunkMetadata } from "./types.js";
export type StoreResult = {
    id: string;
    score: number;
    metadata: ChunkMetadata;
};
export declare class VectorStore {
    private dim;
    private index;
    private persistDebounceMs;
    private inUpdate;
    private persistTimer;
    constructor(dir: string, dim: number, persistDebounceMs?: number);
    load(): Promise<void>;
    add(id: string, vector: Float32Array, metadata: ChunkMetadata): Promise<void>;
    remove(id: string): Promise<void>;
    search(query: Float32Array, k: number): Promise<StoreResult[]>;
    saveNow(): Promise<void>;
    private ensureUpdate;
    private flush;
    private schedulePersist;
}
//# sourceMappingURL=vectorstore.d.ts.map