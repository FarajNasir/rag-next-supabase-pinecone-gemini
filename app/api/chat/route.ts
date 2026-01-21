import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/requireUser";
import { generateAnswer } from "@/lib/rag/generateAnswer";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    await requireUser();

    const body = await req.json();
    const { message } = body;

    if (!message?.trim()) {
      return NextResponse.json({ error: "Message required" }, { status: 400 });
    }

    // ✅ Tool-call based generateAnswer
    const result = await generateAnswer({
      question: message,
      topK: 5,
    });

    return NextResponse.json({
      answer: result.answer,
      sources: result.sources,
      toolCallUsed: result.toolCallUsed,
    });
  } catch (e: any) {
    const msg = e?.message || "Chat failed";

    // optional: quota handling
    if (msg.includes("429") || msg.toLowerCase().includes("too many requests")) {
      return NextResponse.json(
        { error: "Gemini quota exceeded. Please wait and try again." },
        { status: 429 }
      );
    }

    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
