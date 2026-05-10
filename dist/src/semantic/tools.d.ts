import type { Embedder } from "./embedder";
import type { VectorStore } from "./vectorstore";
import type { SearchResult } from "./types";
export declare function semanticSearch(embedder: Embedder, store: VectorStore, vaultPath: string, query: string, k: number, folderFilter?: string): Promise<SearchResult[]>;
export declare function findSimilarNotes(embedder: Embedder, store: VectorStore, vaultPath: string, notePath: string, k: number): Promise<SearchResult[]>;
//# sourceMappingURL=tools.d.ts.map