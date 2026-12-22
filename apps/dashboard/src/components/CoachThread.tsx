"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowUp } from "lucide-react";
import { askCoach } from "@/lib/coach";
import { cn } from "@/lib/utils";

interface Message {
  role: "user" | "coach";
  text: string;
}

interface CoachThreadProps {
  context: string;
  placeholder: string;
  suggestions?: string[];
  intro?: React.ReactNode;
  className?: string;
}

export function CoachThread({ context, placeholder, suggestions = [], intro, className }: CoachThreadProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [failedPrompt, setFailedPrompt] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = messages.length || failedPrompt ? list.scrollHeight : 0;
  }, [messages, loading, failedPrompt]);

  const request = async (prompt: string) => {
    setFailedPrompt(null);
    setLoading(true);
    try {
      const text = await askCoach(prompt, context);
      setMessages((prev) => [...prev, { role: "coach", text }]);
    } catch {
      setFailedPrompt(prompt);
    } finally {
      setLoading(false);
    }
  };

  const send = (text: string) => {
    const prompt = text.trim();
    if (!prompt || loading) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: prompt }]);
    request(prompt);
  };

  return (
    <div className={cn("flex flex-col", className)}>
      <div ref={listRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto" aria-live="polite">
        {intro}

        {messages.map((m, i) => (
          <div key={i} className={cn("flex", m.role === "user" && "justify-end")}>
            <div className={cn("md max-w-[min(65ch,90%)] text-[15px] leading-relaxed", m.role === "user" && "rounded-2xl bg-active px-4 py-2.5")}>
              <span className="sr-only">{m.role === "user" ? "You: " : "Coach: "}</span>
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.text}</ReactMarkdown>
            </div>
          </div>
        ))}

        {loading && <p className="skeleton w-fit bg-transparent text-muted">Coach is thinking…</p>}

        {failedPrompt && !loading && (
          <div role="alert" className="notice notice-bad flex flex-wrap items-center justify-between gap-3">
            <p>The coach didn&apos;t answer. The AI service may be busy or out of credit.</p>
            <button onClick={() => request(failedPrompt)} className="btn">Try again</button>
          </div>
        )}
      </div>

      {messages.length === 0 && suggestions.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button key={s} onClick={() => send(s)} disabled={loading} className="btn">{s}</button>
          ))}
        </div>
      )}

      <form
        onSubmit={(e) => { e.preventDefault(); send(input); }}
        className="mt-4 flex items-end gap-2"
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send(input);
            }
          }}
          placeholder={placeholder}
          aria-label="Message to your coach"
          rows={1}
          className="field field-sizing-content max-h-36 flex-1 resize-none"
        />
        <button type="submit" disabled={!input.trim() || loading} aria-label="Send" className="btn btn-primary size-11 flex-none p-0">
          <ArrowUp className="size-5" strokeWidth={1.5} aria-hidden />
        </button>
      </form>
    </div>
  );
}
