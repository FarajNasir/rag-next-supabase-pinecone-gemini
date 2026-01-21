import mammoth from "mammoth";
import { extractText } from "unpdf";

export async function extractTextFromFile(file: File) {
  const bytes = await file.arrayBuffer();

  // TXT
  if (file.type === "text/plain") {
    return Buffer.from(bytes).toString("utf-8");
  }

  // PDF (unpdf needs Uint8Array)
  if (file.type === "application/pdf") {
    const uint8 = new Uint8Array(bytes);
    const result = await extractText(uint8);
    return result?.text || "";
  }

  // DOCX
  if (
    file.type ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const buffer = Buffer.from(bytes);
    const result = await mammoth.extractRawText({ buffer });
    return result.value || "";
  }

  throw new Error(`Unsupported file type: ${file.type}`);
}
