export type Chunk = {
    notePath: string;
    sectionTitle: string;
    chunkIndex: number;
    content: string;
    contentHash: string;
};
export type ChunkMetadata = Omit<Chunk, "content">;
export type SearchResult = {
    notePath: string;
    sectionTitle: string;
    excerpt: string;
    score: number;
    obsidianUri: string;
};
export declare function chunkId(notePath: string, chunkIndex: number): string;
//# sourceMappingURL=types.d.ts.map