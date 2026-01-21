import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { extractTextFromFile } from "@/lib/rag/extractText";
import { v4 as uuidv4 } from "uuid";

// ✅ Pinecone related imports (ADDED)
import { headingBasedChunker } from "@/lib/rag/headingChunker";
import { embedText } from "@/lib/rag/embed";
import { pineconeIndex } from "@/lib/pinecone/client";

export const runtime = "nodejs";

const ALLOWED_TYPES = [
  "application/pdf",
  "text/plain",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

const BUCKET_NAME = "documents";

export async function POST(req: Request) {
  try {
    console.log("✅ Upload API hit");

    // ✅ admin user get
    const adminUser = await requireAdmin();
    console.log("✅ Admin verified:", adminUser.id);

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    console.log("📌 File:", file?.name, file?.type);

    if (!file) {
      return NextResponse.json({ error: "File is required" }, { status: 400 });
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: `Unsupported file type: ${file.type}` },
        { status: 400 }
      );
    }

    const fileId = uuidv4();
    const safeName = file.name.replace(/\s+/g, "_");
    const storagePath = `${fileId}-${safeName}`;

    console.log("📌 Storage Path:", storagePath);

    // 1) upload to bucket
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const { error: uploadError } = await supabaseAdmin.storage
      .from(BUCKET_NAME)
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      console.log("❌ Supabase Upload Error:", uploadError.message);
      return NextResponse.json(
        { error: uploadError.message },
        { status: 500 }
      );
    }

    console.log("✅ File uploaded to Supabase");

    // 2) extract text
    const extractedTextRaw = await extractTextFromFile(file);

    // ✅ FIX: Always convert to string
    const extractedText = Array.isArray(extractedTextRaw)
      ? extractedTextRaw.join("\n\n")
      : extractedTextRaw;

    console.log("✅ Extracted text length:", extractedText.length);

    if (!extractedText.trim()) {
      return NextResponse.json(
        { error: "Could not extract text from file" },
        { status: 400 }
      );
    }

    // ✅ 3) save in DB table "text"
    const { data: savedRow, error: dbError } = await supabaseAdmin
      .from("text")
      .insert([
        {
          user_id: adminUser.id,
          file_name: file.name,
          extracted_content: extractedText, // ✅ string only
          file_size: file.size,
        },
      ])
      .select()
      .single();

    if (dbError) {
      console.log("❌ DB Insert Error:", dbError.message);
      return NextResponse.json(
        { error: "DB insert failed", details: dbError.message },
        { status: 500 }
      );
    }

    // ==================================================
    // ✅ PINECONE PART (ADDED) - No change above this
    // ==================================================

    const chunks = headingBasedChunker(extractedText);
    // console.log("✅ Pinecone chunks:", chunks.length);

    const vectors = [];

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];

      const embeddingInput = `Heading: ${chunk.heading}\n\nContent:\n${chunk.content}`;
      const embedding = await embedText(embeddingInput);

      vectors.push({
        id: `${fileId}-${i}`,
        values: embedding,
        metadata: {
          fileId,
          dbRowId: savedRow.id,
          userId: adminUser.id,
          fileName: file.name,
          fileType: file.type,
          storagePath,
          bucket: BUCKET_NAME,
          heading: chunk.heading,
          text: chunk.content,
          chunkIndex: i,
        },
      });
    }

    if (vectors.length > 0) {
      await pineconeIndex.upsert(vectors);
      // console.log("✅ Pinecone upsert done:", vectors.length);
    }

    // ==================================================
    // ✅ END Pinecone part
    // ==================================================

    return NextResponse.json({
      success: true,
      message: "File uploaded + extracted + saved to DB",
      fileId,
      fileName: file.name,
      fileType: file.type,
      bucket: BUCKET_NAME,
      storagePath,

      dbRow: savedRow,

      extractedTextPreview: extractedText.slice(0, 2000),
      extractedTextLength: extractedText.length,

      // ✅ optional info
      pineconeChunksStored: vectors.length,
    });
  } catch (e: any) {
    console.log("❌ Upload API ERROR:", e);
    return NextResponse.json(
      { error: e?.message || "Upload failed" },
      { status: 500 }
    );
  }
}
