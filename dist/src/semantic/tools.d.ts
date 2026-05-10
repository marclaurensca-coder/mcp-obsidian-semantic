import type { Embedder } from "./embedder.js";
import type { VectorStore } from "./vectorstore.js";
import type { SearchResult } from "./types.js";
export declare function semanticSearch(embedder: Embedder, store: VectorStore, vaultPath: string, query: string, k: number, folderFilter?: string): Promise<SearchResult[]>;
export declare function findSimilarNotes(embedder: Embedder, store: VectorStore, vaultPath: string, notePath: string, k: number): Promise<SearchResult[]>;
//# sourceMappingURL=tools.d.ts.map