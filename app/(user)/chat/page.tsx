"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

type SourceChunk = {
  score?: number;
  heading?: string;
  fileName?: string;
  text?: string;
};

type ChatItem = {
  role: "user" | "ai";
  text: string;
};

export default function ChatPage() {
  const router = useRouter();

  const [message, setMessage] = useState("");
  const [sources, setSources] = useState<SourceChunk[]>([]);
  const [loading, setLoading] = useState(false);

  const [chatHistory, setChatHistory] = useState<ChatItem[]>([]);

  async function sendMessage() {
    if (!message.trim()) return;

    const userMsg = message.trim();

    setLoading(true);
    setSources([]);

    // add user message
    setChatHistory((prev) => [...prev, { role: "user", text: userMsg }]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMsg }),
      });

      const data = await res.json();

      if (!res.ok || data?.error) {
        alert(data?.error || "Chat failed");
        return;
      }

      const aiAnswer = data?.answer || "";

      // add ai message
      setChatHistory((prev) => [...prev, { role: "ai", text: aiAnswer }]);

      setSources(data?.sources || []);
      setMessage("");
    } catch (err: any) {
      alert(err?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-50 to-slate-100">
      <Card className="w-full max-w-5xl rounded-2xl shadow-lg border bg-white/80 backdrop-blur">
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="text-2xl font-bold">Chat</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Ask questions from uploaded documents
            </p>
          </div>

          

          <Button
            variant="destructive"
            className="rounded-xl"
            onClick={() => router.push("/logout")}
          >
            Logout
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* LEFT: Chat Area */}
            <div className="lg:col-span-2 rounded-2xl border bg-white p-4 flex flex-col h-[70vh]">
              {/* Messages */}
              <div className="flex-1 overflow-y-auto space-y-4 pr-2">
                {chatHistory.length === 0 && (
                  <div className="text-center mt-10 text-muted-foreground">
                    <p className="text-lg font-semibold">👋 Welcome</p>
                    <p className="text-sm mt-1">
                      Ask anything from your uploaded documents.
                    </p>
                  </div>
                )}

                {chatHistory.map((item, idx) => (
                  <div
                    key={idx}
                    className={`flex ${
                      item.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-sm border ${
                        item.role === "user"
                          ? "bg-black text-white border-black"
                          : "bg-slate-50 text-slate-900 border-slate-200"
                      }`}
                    >
                      <p className="whitespace-pre-wrap leading-relaxed">
                        {item.text}
                      </p>
                    </div>
                  </div>
                ))}

                {loading && (
                  <div className="flex justify-start">
                    <div className="max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-sm border bg-slate-50 text-slate-900 border-slate-200">
                      <p className="animate-pulse">Thinking...</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Input */}
              <div className="pt-4 border-t mt-4 space-y-2">
                <Label className="text-sm">Your Question</Label>
                <Textarea
                  rows={3}
                  placeholder="Ask anything from uploaded documents..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="rounded-2xl"
                />
                <Button
                  className="w-full rounded-xl"
                  onClick={sendMessage}
                  disabled={loading}
                >
                  {loading ? "Thinking..." : "Send"}
                </Button>
              </div>
            </div>

            {/* RIGHT: Sources */}
            <div className="rounded-2xl border bg-white p-4 h-[70vh] overflow-y-auto">
              <p className="font-semibold text-lg">📌 Sources</p>
              <p className="text-xs text-muted-foreground mb-3">
                References used to generate the answer
              </p>

              {sources.length === 0 ? (
                <div className="text-sm text-muted-foreground mt-6">
                  No sources yet. Ask a question to see references here.
                </div>
              ) : (
                <div className="space-y-3">
                  {sources.map((s, idx) => (
                    <SourceCard key={idx} s={s} idx={idx} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function SourceCard({ s, idx }: { s: SourceChunk; idx: number }) {
  const [open, setOpen] = useState(false);

  return (
    <div
      onClick={() => setOpen(!open)}
      className="rounded-2xl border bg-slate-50 p-3 hover:shadow-sm transition cursor-pointer"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-sm text-slate-900">
            #{idx + 1} {s.heading || "No Heading"}
          </p>
          <p className="text-xs text-muted-foreground">
            {s.fileName || "unknown file"}
          </p>
        </div>

        {typeof s.score === "number" && (
          <span className="text-xs px-2 py-1 rounded-full border bg-white">
            {Math.round(s.score * 100)}%
          </span>
        )}
      </div>

      {/* Preview text (collapsed) */}
      {!open && (
        <p className="mt-2 text-xs text-muted-foreground whitespace-pre-wrap line-clamp-5">
          {s.text}
        </p>
      )}

      {/* Full chunk (expanded) */}
      {open && (
        <div className="mt-3">
          <p className="text-[11px] font-medium text-muted-foreground mb-2">
            Full Chunk:
          </p>

          <div className="text-xs text-muted-foreground whitespace-pre-wrap rounded-xl border bg-white p-3 max-h-60 overflow-auto">
            {s.text || "No chunk text found"}
          </div>
        </div>
      )}
    </div>
  );
}
