import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Brain, RotateCcw, Send, Sparkles, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  askNexusAi,
  getNexusAiStatus,
  type NexusAiRequest,
} from "@/lib/nexus-ai.functions";
import { cn } from "@/lib/utils";

type ChatMessage = {
  id: string;
  role: "user" | "assistant" | "error";
  content: string;
  retryPrompt?: string;
  retryMode?: NexusAiRequest["mode"];
};

const QUICK_ACTIONS: {
  label: string;
  mode: NexusAiRequest["mode"];
  prompt: (subject: string, grade: number) => string;
}[] = [
  {
    label: "Summarize Chapter",
    mode: "summarize",
    prompt: (subject, grade) =>
      `Summarize the core strands and key outcomes for Grade ${grade} ${subject}.`,
  },
  {
    label: "Practice Quiz",
    mode: "practice_quiz",
    prompt: (subject, grade) =>
      `Give me 5 practice questions for Grade ${grade} ${subject} with an answer key.`,
  },
  {
    label: "Solve Equation",
    mode: "solve_equation",
    prompt: () =>
      "Explain step-by-step how to solve F = m * a for acceleration when F = 20 N and m = 4 kg.",
  },
];

export function NexusAiWidget({
  grade = 10,
  subject = "Mathematics & Science",
  mode = "chat",
  compact = true,
}: {
  grade?: number;
  subject?: string;
  mode?: NexusAiRequest["mode"];
  compact?: boolean;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  const { data: status } = useQuery({
    queryKey: ["nexus-ai-status"],
    queryFn: () => getNexusAiStatus(),
    staleTime: 60_000,
    retry: false,
  });

  async function send(text: string, requestMode: NexusAiRequest["mode"] = mode) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    const userMsg: ChatMessage = { id: crypto.randomUUID(), role: "user", content: trimmed };
    const nextHistory = messages
      .filter((m): m is ChatMessage & { role: "user" | "assistant" } => m.role !== "error")
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setBusy(true);

    try {
      const res = await askNexusAi({
        data: { message: trimmed, grade, subject, mode: requestMode, history: nextHistory },
      });
      if (res.ok) {
        setMessages((prev) => [
          ...prev,
          { id: crypto.randomUUID(), role: "assistant", content: res.reply },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "error",
            content: res.error,
            retryPrompt: trimmed,
            retryMode: requestMode,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "error",
          content: "Could not reach NEXUS AI right now. Please try again.",
          retryPrompt: trimmed,
          retryMode: requestMode,
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send(input, mode);
  }

  return (
    <section
      aria-label="NEXUS AI Study Assistant"
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border border-accent-strong/35 bg-card/95 shadow-card",
        compact ? "h-[36rem] lg:sticky lg:top-20 lg:h-[calc(100vh-6.5rem)]" : "min-h-[34rem]",
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border bg-gradient-to-r from-primary/25 via-electric-blue/15 to-transparent px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-brand shadow-glow">
            <Brain className="size-5 text-white" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold">NEXUS AI Study Assistant</h2>
            <p className="truncate text-xs text-muted-foreground">
              CBC Grade {grade} · {subject}
              {status ? (status.configured ? " · Gemini Ready" : " · Needs Key") : ""}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {messages.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Clear conversation"
              onClick={() => setMessages([])}
              className="size-8 text-muted-foreground hover:text-foreground"
            >
              <Trash2 className="size-4" />
            </Button>
          ) : null}
          {compact ? (
            <Link
              to="/nexus-ai"
              className="rounded-lg px-2 py-1 text-xs font-medium text-cyan-accent hover:bg-accent/50"
            >
              Expand
            </Link>
          ) : null}
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="rounded-xl border border-border/80 bg-background/50 p-4 text-sm text-muted-foreground">
            <p className="flex items-center gap-2 font-medium text-foreground">
              <Sparkles className="size-4 text-lilac" aria-hidden />
              Ask anything about your CBC studies
            </p>
            <p className="mt-1.5 leading-relaxed">
              Get explanations powered by Gemini tailored to Grade {grade}, chapter summaries,
              practice quizzes, and step-by-step math or physics solutions.
            </p>
            {status && !status.configured ? (
              <p className="mt-3 rounded-lg border border-amber-accent/35 bg-amber-accent/10 px-3 py-2 text-xs text-amber-200">
                Add <span className="font-mono">GEMINI_API_KEY</span> in Settings &gt; Secrets to
                activate live AI responses.
              </p>
            ) : null}
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={cn(
                "max-w-[92%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                m.role === "user"
                  ? "ml-auto bg-primary/25 text-foreground"
                  : m.role === "error"
                    ? "border border-destructive/40 bg-destructive/15 text-red-200"
                    : "border border-border/80 bg-background/60 text-foreground/95",
              )}
            >
              <p>{m.content}</p>
              {m.role === "error" && m.retryPrompt ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void send(m.retryPrompt!, m.retryMode ?? mode)}
                  className="mt-2 inline-flex items-center gap-1 rounded-md border border-red-300/30 bg-background/40 px-2 py-1 text-xs font-medium text-red-100 hover:bg-background/70 disabled:opacity-50"
                >
                  <RotateCcw className="size-3" /> Retry
                </button>
              ) : null}
            </div>
          ))
        )}
        {busy ? (
          <div className="max-w-[85%] rounded-2xl border border-border/70 bg-background/40 px-3.5 py-2.5 text-xs text-muted-foreground">
            Thinking through your Grade {grade} question…
          </div>
        ) : null}
      </div>

      <div className="border-t border-border bg-panel/80 p-3">
        <form onSubmit={onSubmit} className="flex items-center gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask NEXUS AI about your studies…"
            disabled={busy}
            aria-label="Ask NEXUS AI"
            className="h-10 rounded-xl border-border bg-background/70 text-sm"
          />
          <Button
            type="submit"
            size="icon"
            disabled={busy || !input.trim()}
            aria-label="Send message"
            className="size-10 shrink-0 rounded-xl bg-gradient-brand shadow-glow"
          >
            <Send className="size-4" />
          </Button>
        </form>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {QUICK_ACTIONS.map((a) => (
            <button
              key={a.label}
              type="button"
              disabled={busy}
              onClick={() => void send(a.prompt(subject, grade), a.mode)}
              className="rounded-lg border border-border bg-background/60 px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-accent-strong hover:text-foreground disabled:opacity-50"
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
