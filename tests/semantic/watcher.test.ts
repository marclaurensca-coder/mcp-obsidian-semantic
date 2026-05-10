import { describe, it, expect, beforeAll, beforeEach, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, rmSync, unlinkSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Embedder } from "../../src/semantic/embedder";
import { VectorStore } from "../../src/semantic/vectorstore";
import { VaultWatcher } from "../../src/semantic/watcher";

const MODEL = "Xenova/multilingual-e5-small";
const EMBED_DIM = 384;

async function settle(ms = 3000): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}

describe("VaultWatcher", { timeout: 90_000 }, () => {
  let vaultDir: string;
  let indexDir: string;
  let embedder: Embedder;
  let store: VectorStore;
  let watcher: VaultWatcher;

  beforeAll(async () => {
    embedder = new Embedder(MODEL);
    await embedder.ready();
  }, 120_000);

  beforeEach(async () => {
    vaultDir = mkdtempSync(join(tmpdir(), "vault-"));
    indexDir = join(vaultDir, ".mcp-obsidian-index");
    store = new VectorStore(indexDir, EMBED_DIM, 100);
    await store.load();
  });

  afterEach(async () => {
    if (watcher) await watcher.stop();
    rmSync(vaultDir, { recursive: true, force: true });
  });

  it("indexes existing notes on startup", async () => {
    writeFileSync(
      join(vaultDir, "a.md"),
      `# A\n\n## Section 1\n\nHello world.\n`
    );
    watcher = new VaultWatcher(vaultDir, embedder, store, 200);
    await watcher.start();

    const v = await embedder.embed("Hello world");
    const r = await store.search(v, 5);
    expect(r.length).toBeGreaterThan(0);
    expect(r[0].metadata.notePath).toBe("a.md");
  });

  it("re-indexes a note when its content changes", async () => {
    const file = join(vaultDir, "b.md");
    writeFileSync(file, `# B\n\n## Old\n\nFoo.\n`);
    watcher = new VaultWatcher(vaultDir, embedder, store, 200);
    await watcher.start();

    writeFileSync(file, `# B\n\n## New\n\nBar.\n`);
    await settle();

    const v = await embedder.embed("Bar");
    const r = await store.search(v, 5);
    expect(r[0].metadata.sectionTitle).toBe("New");
  });

  it("removes chunks when a note is deleted", async () => {
    const file = join(vaultDir, "c.md");
    writeFileSync(file, `# C\n\n## S\n\nTo be removed.\n`);
    watcher = new VaultWatcher(vaultDir, embedder, store, 200);
    await watcher.start();

    unlinkSync(file);
    await settle();

    const v = await embedder.embed("To be removed");
    const r = await store.search(v, 5);
    expect(r.find((x) => x.metadata.notePath === "c.md")).toBeUndefined();
  });

  it("ignores files inside the index directory", async () => {
    writeFileSync(join(vaultDir, "real.md"), `# Real\n\n## S\n\nKeep.\n`);
    watcher = new VaultWatcher(vaultDir, embedder, store, 200);
    await watcher.start();

    // The index dir has been created by store.load(); drop a fake .md inside.
    if (!require("node:fs").existsSync(indexDir)) mkdirSync(indexDir, { recursive: true });
    writeFileSync(join(indexDir, "fake.md"), `# Fake\n\n## S\n\nIgnore.\n`);
    await settle();

    const v = await embedder.embed("Ignore");
    const r = await store.search(v, 5);
    expect(r.find((x) => x.metadata.notePath.includes("fake"))).toBeUndefined();
  });
});
