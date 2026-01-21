export type HeadingChunk = {
  heading: string;
  content: string;
};

function isHeading(line: string) {
  const t = line.trim();
  if (!t) return false;

  if (/^\d+(\.\d+)*\s+.+/.test(t)) return true;
  if (t === t.toUpperCase() && t.length >= 5 && t.length <= 80) return true;

  return false;
}

export function headingBasedChunker(text: string): HeadingChunk[] {
  const lines = text.split("\n").map((l) => l.trimEnd());

  let currentHeading = "General";
  let currentContent: string[] = [];
  const chunks: HeadingChunk[] = [];

  for (const line of lines) {
    if (isHeading(line)) {
      if (currentContent.join("\n").trim().length > 0) {
        chunks.push({
          heading: currentHeading,
          content: currentContent.join("\n").trim(),
        });
      }
      currentHeading = line.trim();
      currentContent = [];
    } else {
      if (line.trim()) currentContent.push(line);
    }
  }

  if (currentContent.join("\n").trim().length > 0) {
    chunks.push({
      heading: currentHeading,
      content: currentContent.join("\n").trim(),
    });
  }
  console.log("✅ Heading-based chunks created:", chunks.length);
  return chunks;
}
