import { genAI } from "@/lib/gemini/client";

export async function embedText(text: string) {
  const model = genAI.getGenerativeModel({
    model: "text-embedding-004",
  });

  const result = await model.embedContent(text);
  return result.embedding.values; // number[]
}
