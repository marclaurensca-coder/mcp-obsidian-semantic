import { describe, it, expect, beforeAll } from "vitest";
import { Embedder } from "../../src/semantic/embedder";

describe("Embedder", () => {
  let embedder: Embedder;
  const MODEL = "Xenova/multilingual-e5-small";

  beforeAll(async () => {
    embedder = new Embedder(MODEL);
    await embedder.ready();
  }, 120_000);

  it("embeds a single text into a Float32Array of consistent dimension", async () => {
    const v = await embedder.embed("hello world");
    expect(v).toBeInstanceOf(Float32Array);
    expect(v.length).toBeGreaterThan(0);
  });

  it("returns the same dimension across calls", async () => {
    const a = await embedder.embed("first");
    const b = await embedder.embed("second");
    expect(a.length).toBe(b.length);
  });

  it("embedBatch returns one vector per input, all of same dimension", async () => {
    const vs = await embedder.embedBatch(["a", "b", "c"]);
    expect(vs).toHaveLength(3);
    expect(vs[0].length).toBe(vs[1].length);
    expect(vs[1].length).toBe(vs[2].length);
  });

  it("embedBatch result for [x] equals single embed(x)", async () => {
    const single = await embedder.embed("test");
    const [batched] = await embedder.embedBatch(["test"]);
    for (let i = 0; i < single.length; i++) {
      expect(Math.abs(single[i] - batched[i])).toBeLessThan(1e-4);
    }
  });
});
