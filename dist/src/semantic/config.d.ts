export type SemanticConfig = {
    vaultPath: string;
    embeddingModel: string;
    indexDir: string;
    watcherDebounceMs: number;
    persistDebounceMs: number;
    topKDefault: number;
};
export declare function loadConfig(): SemanticConfig;
//# sourceMappingURL=config.d.ts.map