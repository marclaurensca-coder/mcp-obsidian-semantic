import { describe, it, expect, beforeAll, beforeEach, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Embedder } from "../../src/semantic/embedder";
import { VectorStore } from "../../src/semantic/vectorstore";
import { VaultWatcher } from "../../src/semantic/watcher";
import { semanticSearch, findSimilarNotes } from "../../src/semantic/tools";

const MODEL = "Xenova/multilingual-e5-small";
const EMBED_DIM = 384;

function settle(ms = 3000) { return new Promise(r => setTimeout(r, ms)); }

describe("semantic tools", { timeout: 90_000 }, () => {
  let vaultDir: string;
  let embedder: Embedder;
  let store: VectorStore;
  let watcher: VaultWatcher;

  beforeAll(async () => {
    embedder = new Embedder(MODEL);
    await embedder.ready();
  }, 120_000);

  beforeEach(async () => {
    vaultDir = mkdtempSync(join(tmpdir(), "tools-"));
    store = new VectorStore(join(vaultDir, ".mcp-obsidian-index"), EMBED_DIM, 100);
    await store.load();
    writeFileSync(join(vaultDir, "concrete.md"),
      `# Concrete beam\n\n## Bending\n\nReinforced concrete bending design.\n`);
    writeFileSync(join(vaultDir, "steel.md"),
      `# Steel column\n\n## Buckling\n\nSteel column buckling check.\n`);
    writeFileSync(join(vaultDir, "soil.md"),
      `# Soil mechanics\n\n## Settlement\n\nFoundation settlement on soft soil.\n`);
    watcher = new VaultWatcher(vaultDir, embedder, store, 100);
    await watcher.start();
    await settle();
  });

  afterEach(async () => {
    await watcher.stop();
    rmSync(vaultDir, { recursive: true, force: true });
  });

  it("semanticSearch returns results in the documented shape", async () => {
    const results = await semanticSearch(embedder, store, vaultDir, "concrete bending", 3);
    expect(results.length).toBeGreaterThan(0);
    const r = results[0];
    expect(r.notePath).toBe("concrete.md");
    expect(r.sectionTitle).toBe("Bending");
    expect(r.excerpt.length).toBeGreaterThan(0);
    expect(r.excerpt.length).toBeLessThanOrEqual(301);
    expect(r.score).toBeGreaterThan(0);
    expect(r.obsidianUri.startsWith("obsidian://")).toBe(true);
  });

  it("semanticSearch filters by folder when folder_filter is provided", async () => {
    const subdir = join(vaultDir, "Eurocode");
    mkdirSync(subdir, { recursive: true });
    writeFileSync(join(subdir, "ec2.md"),
      `# EC2\n\n## Bending\n\nReinforced concrete bending per EC2.\n`);
    await settle();

    const all = await semanticSearch(embedder, store, vaultDir, "concrete bending", 5);
    const filtered = await semanticSearch(embedder, store, vaultDir, "concrete bending", 5, "Eurocode/");
    expect(all.find(r => r.notePath.startsWith("Eurocode/"))).toBeDefined();
    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered.every(r => r.notePath.startsWith("Eurocode/"))).toBe(true);
  });

  it("findSimilarNotes returns notes other than the source, ranked by similarity", async () => {
    const results = await findSimilarNotes(embedder, store, vaultDir, "concrete.md", 5);
    expect(results.length).toBeGreaterThan(0);
    expect(results.find(r => r.notePath === "concrete.md")).toBeUndefined();
  });
});
