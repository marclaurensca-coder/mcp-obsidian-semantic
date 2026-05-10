import { type SemanticConfig } from "./config.js";
import { Embedder } from "./embedder.js";
import { VectorStore } from "./vectorstore.js";
import { VaultWatcher } from "./watcher.js";
import type { ExtraTool } from "../createServer.js";
export type SemanticHandle = {
    config: SemanticConfig;
    embedder: Embedder;
    store: VectorStore;
    watcher: VaultWatcher;
};
export declare function bootSemantic(vaultPath: string): Promise<SemanticHandle>;
export declare function getSemanticTools(h: SemanticHandle): ExtraTool[];
//# sourceMappingURL=index.d.ts.map