import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { VectorStore } from "../../src/semantic/vectorstore";

const DIM = 8;

function vec(values: number[]): Float32Array {
  return new Float32Array(values);
}

describe("VectorStore", () => {
  let dir: string;
  let store: VectorStore;

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), "vs-"));
    store = new VectorStore(dir, DIM, 100);
    await store.load();
  });

  afterEach(async () => {
    await store.saveNow();
    rmSync(dir, { recursive: true, force: true });
  });

  it("returns an empty result on search before any add", async () => {
    const r = await store.search(vec([1, 0, 0, 0, 0, 0, 0, 0]), 5);
    expect(r).toEqual([]);
  });

  it("adds a vector and finds it back", async () => {
    const v = vec([1, 0, 0, 0, 0, 0, 0, 0]);
    await store.add("a#0", v, {
      notePath: "a.md",
      sectionTitle: "S",
      chunkIndex: 0,
      contentHash: "h",
    });
    await store.saveNow();
    const r = await store.search(v, 5);
    expect(r[0].id).toBe("a#0");
    expect(r[0].metadata.notePath).toBe("a.md");
    expect(r[0].metadata.contentHash).toBe("h");
    expect(r[0].score).toBeGreaterThan(0.99);
  });

  it("ranks by cosine similarity", async () => {
    await store.add("a", vec([1, 0, 0, 0, 0, 0, 0, 0]), {
      notePath: "a.md", sectionTitle: "", chunkIndex: 0, contentHash: "1",
    });
    await store.add("b", vec([0, 1, 0, 0, 0, 0, 0, 0]), {
      notePath: "b.md", sectionTitle: "", chunkIndex: 0, contentHash: "2",
    });
    await store.saveNow();
    const r = await store.search(vec([1, 0, 0, 0, 0, 0, 0, 0]), 2);
    expect(r[0].id).toBe("a");
    expect(r[1].id).toBe("b");
    expect(r[0].score).toBeGreaterThan(r[1].score);
  });

  it("removes a vector so it no longer appears in search", async () => {
    const v = vec([1, 0, 0, 0, 0, 0, 0, 0]);
    await store.add("a", v, {
      notePath: "a.md", sectionTitle: "", chunkIndex: 0, contentHash: "h",
    });
    await store.remove("a");
    await store.saveNow();
    const r = await store.search(v, 5);
    expect(r.find((x) => x.id === "a")).toBeUndefined();
  });

  it("saveNow() then a fresh load() preserves the index", async () => {
    const v = vec([0.5, 0.5, 0, 0, 0, 0, 0, 0]);
    await store.add("a", v, {
      notePath: "a.md", sectionTitle: "", chunkIndex: 0, contentHash: "h",
    });
    await store.saveNow();

    const reloaded = new VectorStore(dir, DIM, 100);
    await reloaded.load();
    const r = await reloaded.search(v, 1);
    expect(r[0].id).toBe("a");
    expect(r[0].metadata.notePath).toBe("a.md");
  });
});
