// Bootstrap of the semantic subsystem.
// Loads config, boots embedder and store, runs the watcher,
// and returns ExtraTool descriptors to be registered with the upstream MCP server.
import { join } from "node:path";
import { loadConfig, type SemanticConfig } from "./config.js";
import { Embedder } from "./embedder.js";
import { VectorStore } from "./vectorstore.js";
import { VaultWatcher } from "./watcher.js";
import { semanticSearch, findSimilarNotes } from "./tools.js";
import type { ExtraTool } from "../createServer.js";

const EMBED_DIM = 384; // multilingual-e5-small

export type SemanticHandle = {
  config: SemanticConfig;
  embedder: Embedder;
  store: VectorStore;
  watcher: VaultWatcher;
};

export async function bootSemantic(vaultPath: string): Promise<SemanticHandle> {
  // Honor the CLI vault path: set VAULT_PATH env var before loadConfig (which requires it),
  // then override the resulting config.vaultPath to be sure.
  process.env.VAULT_PATH = process.env.VAULT_PATH ?? vaultPath;
  const config = loadConfig();
  const indexDirName = process.env.INDEX_DIR ?? ".mcp-obsidian-index";
  const effectiveConfig: SemanticConfig = {
    ...config,
    vaultPath,
    indexDir: join(vaultPath, indexDirName),
  };

  const t0 = Date.now();
  const log = (m: string): void => {
    process.stderr.write(`[boot ${((Date.now() - t0) / 1000).toFixed(1)}s] ${m}\n`);
  };

  const embedder = new Embedder(effectiveConfig.embeddingModel);
  await embedder.ready();

  const store = new VectorStore(effectiveConfig.indexDir, EMBED_DIM, effectiveConfig.persistDebounceMs);
  await store.load();

  const watcher = new VaultWatcher(effectiveConfig.vaultPath, embedder, store, effectiveConfig.watcherDebounceMs);

  // Ne pas bloquer le handshake MCP sur la synchro initiale du watcher : sur de gros vaults,
  // le scan + re-embedding peut dépasser le timeout MCP. On démarre en fire-and-forget,
  // le serveur reste fonctionnel immédiatement sur l'index persisté chargé ci-dessus.
  log("ready (semantic_search available); watcher.start() running in background");
  watcher
    .start()
    .then(() => log("watcher fully synchronized"))
    .catch((e: unknown) => process.stderr.write(`[boot] watcher error: ${String(e)}\n`));

  return { config: effectiveConfig, embedder, store, watcher };
}

export function getSemanticTools(h: SemanticHandle): ExtraTool[] {
  return [
    {
      descriptor: {
        name: "semantic_search",
        description:
          "Semantic search over the Obsidian vault using local embeddings. Returns top-K most similar sections (cosine similarity). Cross-language (FR/EN). Use when free-text grep/search would miss results phrased differently.",
        inputSchema: {
          type: "object",
          properties: {
            query: { type: "string", description: "Free-text query in any language" },
            k: { type: "number", description: "Number of results (default 5)" },
            folder_filter: {
              type: "string",
              description: "Restrict to notes whose path starts with this folder, e.g. 'Eurocode/' or 'Engineering/'",
            },
          },
          required: ["query"],
        },
      },
      handler: async (input: { query: string; k?: number; folder_filter?: string }) => {
        const results = await semanticSearch(
          h.embedder,
          h.store,
          h.config.vaultPath,
          input.query,
          input.k ?? h.config.topKDefault,
          input.folder_filter
        );
        return { content: [{ type: "text" as const, text: JSON.stringify(results, null, 2) }] };
      },
    },
    {
      descriptor: {
        name: "find_similar_notes",
        description: "Find notes in the vault semantically similar to a given note (averaged chunk embeddings).",
        inputSchema: {
          type: "object",
          properties: {
            notePath: { type: "string", description: "Vault-relative path of the source note" },
            k: { type: "number", description: "Number of results (default 5)" },
          },
          required: ["notePath"],
        },
      },
      handler: async (input: { notePath: string; k?: number }) => {
        const results = await findSimilarNotes(
          h.embedder,
          h.store,
          h.config.vaultPath,
          input.notePath,
          input.k ?? h.config.topKDefault
        );
        return { content: [{ type: "text" as const, text: JSON.stringify(results, null, 2) }] };
      },
    },
  ];
}
