// Loads semantic subsystem configuration from environment with sane defaults.
import * as path from "node:path";

export type SemanticConfig = {
  vaultPath: string;
  embeddingModel: string;
  indexDir: string;          // absolute path (resolved from vaultPath + INDEX_DIR)
  watcherDebounceMs: number;
  persistDebounceMs: number;
  topKDefault: number;
};

export function loadConfig(): SemanticConfig {
  const vaultPath = process.env.VAULT_PATH;
  if (!vaultPath) throw new Error("VAULT_PATH env var is required");

  const indexDirName = process.env.INDEX_DIR ?? ".mcp-obsidian-index";

  return {
    vaultPath,
    embeddingModel: process.env.EMBEDDING_MODEL ?? "Xenova/multilingual-e5-small",
    indexDir: path.join(vaultPath, indexDirName),
    watcherDebounceMs: Number(process.env.WATCHER_DEBOUNCE_MS ?? 500),
    persistDebounceMs: Number(process.env.PERSIST_DEBOUNCE_MS ?? 5000),
    topKDefault: Number(process.env.TOP_K_DEFAULT ?? 5),
  };
}
