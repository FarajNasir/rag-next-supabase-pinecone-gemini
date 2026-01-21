import { pineconeIndex } from "@/lib/pinecone/client";
import { embedText } from "@/lib/rag/embed";

export async function retrieveChunks(query: string, topK = 5) {
  const queryEmbedding = await embedText(query);

  const results = await pineconeIndex.query({
    vector: queryEmbedding,
    topK,
    includeMetadata: true,
  });

  return results.matches.map((m) => ({
    score: m.score,
    fileName: (m.metadata as any)?.fileName,
    heading: (m.metadata as any)?.heading,
    text: (m.metadata as any)?.text,
    storagePath: (m.metadata as any)?.storagePath,
  }));
}
 