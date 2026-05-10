// Wrapper around @xenova/transformers feature-extraction pipeline.
// Loads the model once, exposes embed() and embedBatch() returning L2-normalized vectors.
import { pipeline, env } from "@xenova/transformers";
// Force local cache path under the user's home directory; avoids re-downloading per project.
// Only override if env var is set; otherwise keep the library default (avoids passing undefined).
if (process.env.TRANSFORMERS_CACHE) {
    env.cacheDir = process.env.TRANSFORMERS_CACHE;
}
export class Embedder {
    pipelinePromise;
    constructor(modelName) {
        this.pipelinePromise = pipeline("feature-extraction", modelName);
    }
    async ready() {
        await this.pipelinePromise;
    }
    async embed(text) {
        const [v] = await this.embedBatch([text]);
        return v;
    }
    async embedBatch(texts) {
        const pipe = await this.pipelinePromise;
        const out = await pipe(texts, { pooling: "mean", normalize: true });
        // out.data is a flat Float32Array of length N * dim.
        const [n, dim] = out.dims;
        const result = [];
        for (let i = 0; i < n; i++) {
            result.push(out.data.slice(i * dim, (i + 1) * dim));
        }
        return result;
    }
}
