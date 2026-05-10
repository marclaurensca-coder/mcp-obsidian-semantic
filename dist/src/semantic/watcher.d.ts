import type { Embedder } from "./embedder.js";
import type { VectorStore } from "./vectorstore.js";
export declare class VaultWatcher {
    private vaultPath;
    private embedder;
    private store;
    private debounceMs;
    private fsWatcher;
    private pendingTimers;
    private notePathToChunkIds;
    private chunkIdToHash;
    constructor(vaultPath: string, embedder: Embedder, store: VectorStore, debounceMs?: number);
    start(): Promise<void>;
    stop(): Promise<void>;
    private walkMd;
    private isIgnored;
    private scheduleSync;
    private indexFile;
    private removeFile;
}
//# sourceMappingURL=watcher.d.ts.map