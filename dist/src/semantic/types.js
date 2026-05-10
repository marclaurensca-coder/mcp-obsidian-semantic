// Shared types for the semantic subsystem.
// Stable string id for a chunk in the vector store.
export function chunkId(notePath, chunkIndex) {
    return `${notePath}#${chunkIndex}`;
}
