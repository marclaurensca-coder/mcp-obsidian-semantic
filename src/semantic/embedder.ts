// Wrapper around @xenova/transformers feature-extraction pipeline.
// Loads the model once, exposes embed() and embedBatch() returning L2-normalized vectors.
import { pipeline, env } from "@xenova/transformers";

// Force local cache path under the user's home directory; avoids re-downloading per project.
// Only override if env var is set; otherwise keep the library default (avoids passing undefined).
if (process.env.TRANSFORMERS_CACHE) {
  env.cacheDir = process.env.TRANSFORMERS_CACHE;
}

type Pipeline = (
  input: string | string[],
  opts: { pooling: "mean"; normalize: true }
) => Promise<{ data: Float32Array; dims: number[] }>;

export class Embedder {
  private modelName: string;
  private pipelinePromise: Promise<Pipeline>;

  constructor(modelName: string) {
    this.modelName = modelName;
    this.pipelinePromise = pipeline("feature-extraction", modelName) as unknown as Promise<Pipeline>;
  }

  async ready(): Promise<void> {
    await this.pipelinePromise;
  }

  async embed(text: string): Promise<Float32Array> {
    const [v] = await this.embedBatch([text]);
    return v;
  }

  async embedBatch(texts: string[]): Promise<Float32Array[]> {
    const pipe = await this.pipelinePromise;
    const out = await pipe(texts, { pooling: "mean", normalize: true });
    // out.data is a flat Float32Array of length N * dim.
    const [n, dim] = out.dims as [number, number];
    const result: Float32Array[] = [];
    for (let i = 0; i < n; i++) {
      result.push(out.data.slice(i * dim, (i + 1) * dim));
    }
    return result;
  }
}
