import { JsonVectorStore } from "./vectorStore/jsonVectorStore.js";

/** One process-wide vector store instance (§6) — shared by the IPC handlers
 * (main/index.ts) and the agent's rag_search tool (agent/tools.ts) so they
 * never load/save the index file out of sync with each other. */
export const sharedVectorStore = new JsonVectorStore();
