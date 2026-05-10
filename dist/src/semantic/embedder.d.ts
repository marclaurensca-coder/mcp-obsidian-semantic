export declare class Embedder {
    private pipelinePromise;
    constructor(modelName: string);
    ready(): Promise<void>;
    embed(text: string): Promise<Float32Array>;
    embedBatch(texts: string[]): Promise<Float32Array[]>;
}
//# sourceMappingURL=embedder.d.ts.map