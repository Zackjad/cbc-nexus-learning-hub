import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Brain,
  Check,
  Copy,
  MessageSquarePlus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  askNexusAi,
  getNexusAiStatus,
  NEXUS_ROLES,
  type NexusAiRequest,
  type NexusModelChoice,
  type NexusModelId,
  type NexusRoleId,
} from "@/lib/nexus-ai.functions";
import { cn } from "@/lib/utils";

export type NexusChatMessage = {
  id: string;
  role: "user" | "assistant" | "error";
  content: string;
  model?: NexusModelId;
  createdAt: string;
  retryPrompt?: string;
  retryMode?: NexusAiRequest["mode"];
};

export type NexusConversationThread = {
  id: string;
  title: string;
  messages: NexusChatMessage[];
  updatedAt: string;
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
  {
    label: "Quick Flashcards",
    mode: "summarize",
    prompt: (subject, grade) =>
      `Give me 5 quick revision flashcards (Term — Short Definition) for Grade ${grade} ${subject}.`,
  },
];

function createEmptyThread(): NexusConversationThread {
  return {
    id: crypto.randomUUID(),
    title: "New study chat",
    messages: [],
    updatedAt: new Date().toISOString(),
  };
}

function modelLabel(model: NexusModelId | undefined): string {
  if (model === "gemini-3.5-flash-lite") return "Flash-Lite";
  return "Helium";
}

function readStoredThread(storageKey: string): NexusConversationThread | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NexusConversationThread;
    if (!parsed || !Array.isArray(parsed.messages)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function NexusAiWidget({
  grade = 10,
  subject = "Mathematics & Science",
  mode = "chat",
  role = "tutor",
  customSystemInstruction = "",
  modelChoice = "auto",
  compact = true,
  thread,
  onThreadChange,
  onNewChat,
}: {
  grade?: number;
  subject?: string;
  mode?: NexusAiRequest["mode"];
  role?: NexusRoleId;
  customSystemInstruction?: string;
  modelChoice?: NexusModelChoice;
  compact?: boolean;
  thread?: NexusConversationThread;
  onThreadChange?: (next: NexusConversationThread) => void;
  onNewChat?: () => void;
}) {
  const storageKey = "cbc_nexus_ai_compact_thread_v1";
  const [internalThread, setInternalThread] = useState<NexusConversationThread>(() => {
    if (compact) {
      return readStoredThread(storageKey) ?? createEmptyThread();
    }
    return createEmptyThread();
  });

  const activeThread = thread ?? internalThread;
  const messages = activeThread.messages;

  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const { data: status } = useQuery({
    queryKey: ["nexus-ai-status"],
    queryFn: () => getNexusAiStatus(),
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    if (!compact || thread) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(internalThread));
    } catch {
      // ignore storage quota errors
    }
  }, [compact, internalThread, thread]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, busy]);

  function commitThread(updater: (prev: NexusConversationThread) => NexusConversationThread) {
    if (onThreadChange) {
      onThreadChange(updater(activeThread));
    } else {
      setInternalThread(updater);
    }
  }

  function handleClearOrNew() {
    if (onNewChat) {
      onNewChat();
      return;
    }
    const fresh = createEmptyThread();
    if (onThreadChange) onThreadChange(fresh);
    else setInternalThread(fresh);
  }

  async function copyReply(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
    } catch {
      // clipboard unavailable
    }
  }

  async function send(text: string, requestMode: NexusAiRequest["mode"] = mode) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;

    const userMsg: NexusChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString(),
    };

    const nextHistory = messages
      .filter((m): m is NexusChatMessage & { role: "user" | "assistant" } => m.role !== "error")
      .slice(-20)
      .map((m) => ({ role: m.role, content: m.content }));

    const nextTitle =
      messages.length === 0 ? trimmed.slice(0, 48) + (trimmed.length > 48 ? "…" : "") : activeThread.title;

    const withUser: NexusConversationThread = {
      ...activeThread,
      title: nextTitle,
      messages: [...messages, userMsg],
      updatedAt: new Date().toISOString(),
    };

    if (onThreadChange) onThreadChange(withUser);
    else setInternalThread(withUser);

    setInput("");
    setBusy(true);

    try {
      const res = await askNexusAi({
        data: {
          message: trimmed,
          grade,
          subject,
          mode: requestMode,
          role,
          ...(role === "custom" && customSystemInstruction.trim()
            ? { customSystemInstruction: customSystemInstruction.trim() }
            : {}),
          modelChoice,
          history: nextHistory,
        },
      });

      if (res.ok) {
        const assistantMsg: NexusChatMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: res.reply,
          model: res.model,
          createdAt: new Date().toISOString(),
        };
        const withReply: NexusConversationThread = {
          ...withUser,
          messages: [...withUser.messages, assistantMsg],
          updatedAt: new Date().toISOString(),
        };
        if (onThreadChange) onThreadChange(withReply);
        else setInternalThread(withReply);
      } else {
        const errMsg: NexusChatMessage = {
          id: crypto.randomUUID(),
          role: "error",
          content: res.error,
          createdAt: new Date().toISOString(),
          retryPrompt: trimmed,
          retryMode: requestMode,
        };
        const withErr: NexusConversationThread = {
          ...withUser,
          messages: [...withUser.messages, errMsg],
          updatedAt: new Date().toISOString(),
        };
        if (onThreadChange) onThreadChange(withErr);
        else setInternalThread(withErr);
      }
    } catch {
      const errMsg: NexusChatMessage = {
        id: crypto.randomUUID(),
        role: "error",
        content: "Could not reach NEXUS AI right now. Please try again.",
        createdAt: new Date().toISOString(),
        retryPrompt: trimmed,
        retryMode: requestMode,
      };
      const withErr: NexusConversationThread = {
        ...withUser,
        messages: [...withUser.messages, errMsg],
        updatedAt: new Date().toISOString(),
      };
      if (onThreadChange) onThreadChange(withErr);
      else setInternalThread(withErr);
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send(input, mode);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send(input, mode);
    }
  }

  const activeRole = NEXUS_ROLES.find((r) => r.id === role);

  return (
    <section
      aria-label="NEXUS AI Study Assistant"
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border border-accent-strong/35 bg-card/95 shadow-card",
        compact ? "h-[36rem] lg:sticky lg:top-20 lg:h-[calc(100vh-6.5rem)]" : "h-[38rem] lg:h-[42rem]",
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border bg-gradient-to-r from-primary/25 via-electric-blue/15 to-transparent px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-brand shadow-glow">
            <Brain className="size-5 text-white" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold">
              {compact ? "NEXUS AI Study Assistant" : activeThread.title || "NEXUS AI Chat"}
            </h2>
            <p className="truncate text-xs text-muted-foreground">
              {activeRole?.label ?? "CBC Study Tutor"} · Grade {grade} · {subject}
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
              aria-label="New conversation"
              title="New chat"
              onClick={handleClearOrNew}
              className="size-8 text-muted-foreground hover:text-foreground"
            >
              {onNewChat ? <MessageSquarePlus className="size-4" /> : <Trash2 className="size-4" />}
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

      {/* Scrollable multi-turn chat thread */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="rounded-xl border border-border/80 bg-background/50 p-4 text-sm text-muted-foreground">
            <p className="flex items-center gap-2 font-medium text-foreground">
              <Sparkles className="size-4 text-lilac" aria-hidden />
              Start a multi-turn CBC conversation
            </p>
            <p className="mt-1.5 leading-relaxed">
              NEXUS AI remembers your conversation history in this thread so you can ask follow-up
              questions, switch between <strong className="text-foreground">Gemini Helium</strong>{" "}
              (reasoning &amp; tutoring) and{" "}
              <strong className="text-foreground">Gemini 3.5 Flash-Lite</strong> (fast answers), and
              assign custom tutor roles.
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
                "max-w-[92%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                m.role === "user"
                  ? "ml-auto bg-primary/25 text-foreground"
                  : m.role === "error"
                    ? "border border-destructive/40 bg-destructive/15 text-red-200"
                    : "border border-border/80 bg-background/60 text-foreground/95",
              )}
            >
              <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span className="font-medium">
                  {m.role === "user"
                    ? "You"
                    : m.role === "error"
                      ? "Error"
                      : `NEXUS AI · ${modelLabel(m.model)}`}
                </span>
                {m.role === "assistant" ? (
                  <button
                    type="button"
                    aria-label="Copy response"
                    onClick={() => void copyReply(m.id, m.content)}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] hover:bg-accent/60 hover:text-foreground"
                  >
                    {copiedId === m.id ? (
                      <>
                        <Check className="size-3 text-emerald-accent" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="size-3" /> Copy
                      </>
                    )}
                  </button>
                ) : null}
              </div>
              <p className="whitespace-pre-wrap">{m.content}</p>
              {m.role === "error" && m.retryPrompt ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    commitThread((prev) => ({
                      ...prev,
                      messages: prev.messages.filter((item) => item.id !== m.id),
                    }));
                    void send(m.retryPrompt!, m.retryMode ?? mode);
                  }}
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
        <div ref={scrollEndRef} />
      </div>

      <div className="border-t border-border bg-panel/80 p-3">
        <form onSubmit={onSubmit} className="flex items-end gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            placeholder="Ask a follow-up or new question… (Enter to send, Shift+Enter for newline)"
            disabled={busy}
            aria-label="Ask NEXUS AI"
            className="max-h-28 min-h-10 resize-none rounded-xl border-border bg-background/70 py-2 text-sm"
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
