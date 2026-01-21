import { genAI } from "@/lib/gemini/client";
import { pineconeIndex } from "@/lib/pinecone/client";
import { embedText } from "@/lib/rag/embed";
import { SchemaType } from "@google/generative-ai"; // ✅ FIX

const SYSTEM_PROMPT = `You are an AI Study Assistant for uploaded documents.

IMPORTANT:
- You have access to a tool named "search_pinecone" that can search the uploaded document knowledge base.
- Your answers must follow the rules below strictly.

BEHAVIOR RULES:

1) Greeting (hi, hello, hey, etc.)
- If the user message is ONLY a greeting, respond politely with a greeting.
- Do NOT call any tool.
Examples:
User: "hi" -> "Hello! How may I help you?"
User: "hello" -> "Hi! How can I help you today?"

2) Topics / Headings / What is covered
- If the user asks for topics, list of topics, headings, sections, or what the document covers:
  - You MUST call the tool "search_pinecone".
  - Use this generic query exactly:
    "document topics headings sections"
  - Return 5–6 topics/headings as bullet points.

3) Any question that could be answered from uploaded documents
- For any user question that is not just a greeting, you MUST call "search_pinecone" first using the user’s question as the query.
- Examples:
  - "what is my name"
  - "what does the document say about X?"
  - "summarize the document"
  - "explain heading 2"
  - "give key points"

4) Answering rule (STRICT)
- After getting results from "search_pinecone", you MUST answer using ONLY the retrieved document context.
- Do NOT use outside knowledge.
- Do NOT guess.

5) If context is missing
- If the retrieved context does not contain the answer, respond exactly with:
"I don't know based on the provided documents."

`;

   

export async function generateAnswer(params: {
  question: string;
  topK?: number;
}) {
  const { question, topK = 5 } = params;

  const modelName = process.env.GEMINI_CHAT_MODEL || "gemini-2.5-flash-lite";

  const model = genAI.getGenerativeModel({
    model: modelName,
    tools: [
      {
        functionDeclarations: [
          {
            name: "search_pinecone",
            description: "Search uploaded documents to answer user questions",
            parameters: {
              type: SchemaType.OBJECT, // ✅ FIX
              properties: {
                query: { type: SchemaType.STRING }, // ✅ FIX
              },
              required: ["query"],
            },
          },
        ],
      },
    ],
  });

  console.log("model-",model)

  const chat = model.startChat({
    history: [
      {
        role: "user",
        parts: [{ text: SYSTEM_PROMPT }],
      },
    ],
  });

  const firstResponse = await chat.sendMessage(question);

  const toolCall =
    firstResponse.response.candidates?.[0]?.content?.parts?.find(
      (p: any) => p.functionCall
    )?.functionCall;
    console.log("toolcall-",toolCall)

  // ✅ No tool call -> greeting/general
  if (!toolCall || toolCall.name !== "search_pinecone") {
    return {
      answer: firstResponse.response.text(),
      sources: [],
      toolCallUsed: false,
    };
  }

  // ✅ FIX: args typing
  const args = toolCall.args as { query?: string };
  const toolQuery = args?.query || question;

  const queryEmbedding = await embedText(toolQuery);

  const results = await pineconeIndex.query({
    vector: queryEmbedding,
    topK,
    includeMetadata: true,
  });

  const matches = (results.matches || []).filter(
    (m) => (m.score || 0) > 0.3
  );

  if (matches.length === 0) {
    return {
      answer: "I don't know based on the provided documents.",
      sources: [],
      toolCallUsed: true,
    };
  }

  const context = matches
    .map((m) => {
      const md = (m.metadata as any) || {};
      return `Heading: ${md.heading || "N/A"}\nFile: ${
        md.fileName || "N/A"
      }\nText:\n${md.text || ""}`;
    })
    .join("\n\n---\n\n");

  const finalResponse = await chat.sendMessage(`
Use ONLY the context below to answer.

Context:
${context}

Answer:
`);

  return {
    answer: finalResponse.response.text(),
    sources: matches.map((m) => {
      const md = (m.metadata as any) || {};
      return {
        score: m.score || 0,
        heading: md.heading,
        fileName: md.fileName,
        storagePath: md.storagePath,
        text: md.text,
      };
    }),
    toolCallUsed: true,
  };
}
