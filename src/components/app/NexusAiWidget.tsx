import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import {
  deleteNexusMessages,
  saveNexusConversationMessage,
} from "@/lib/nexus-ai-conversations";
import {
  askNexusAi,
  getNexusAiStatus,
  NEXUS_ROLES,
  type NexusAiRequest,
  type NexusAiMode,
  type NexusModelChoice,
  type NexusModelId,
  type NexusRoleId,
} from "@/lib/nexus-ai.functions";
import { cn } from "@/lib/utils";
import {
  BookOpen,
  Brain,
  Calculator,
  Check,
  ClipboardList,
  Copy,
  Layers,
  MessageSquarePlus,
  Mic,
  Paperclip,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Volume2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type NexusChatMessage = {
  id: string;
  role: "user" | "assistant" | "error";
  content: string;
  model?: NexusModelId;
  createdAt: string;
  retryPrompt?: string;
  retryMode?: NexusAiRequest["mode"];
};

type NexusUserMessage = NexusChatMessage & { role: "user" };

export type NexusConversationThread = {
  id: string;
  title: string;
  messages: NexusChatMessage[];
  updatedAt: string;
};

const QUICK_ACTIONS: {
  icon: LucideIcon;
  label: string;
  mode: NexusAiMode;
  prompt: (subject: string, grade: number) => string;
}[] = [
  {
    icon: BookOpen,
    label: "Summarize Chapter",
    mode: "summarize",
    prompt: (subject, grade) =>
      `Summarize the core strands and key outcomes for Grade ${grade} ${subject}.`,
  },
  {
    icon: ClipboardList,
    label: "Practice Quiz",
    mode: "practice_quiz",
    prompt: (subject, grade) =>
      `Give me 5 practice questions for Grade ${grade} ${subject} with an answer key.`,
  },
  {
    icon: Calculator,
    label: "Solve Equation",
    mode: "solve_equation",
    prompt: () =>
      "Explain step-by-step how to solve F = m * a for acceleration when F = 20 N and m = 4 kg.",
  },
  {
    icon: Layers,
    label: "Quick Flashcards",
    mode: "flashcards",
    prompt: (subject, grade) =>
      `Give me 5 quick revision flashcards (Term — Short Definition) for Grade ${grade} ${subject}.`,
  },
];

type NexusAttachment = {
  name: string;
  documentContext?: string;
  imageDataUrl?: string;
};

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: {
    resultIndex: number;
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read the selected image."));
    };
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.readAsDataURL(file);
  });
}

async function readAttachment(file: File): Promise<NexusAttachment> {
  const maxBytes = 8 * 1024 * 1024;
  if (file.size === 0 || file.size > maxBytes) {
    throw new Error("Choose a non-empty image or text file smaller than 8 MB.");
  }

  if (["image/png", "image/jpeg", "image/webp"].includes(file.type.toLowerCase())) {
    return { name: file.name, imageDataUrl: await readImageAsDataUrl(file) };
  }

  const extension = file.name.split(".").pop()?.toLowerCase();
  if (
    file.size <= 1024 * 1024 &&
    (["txt", "md", "csv"].includes(extension ?? "") ||
      ["text/plain", "text/markdown", "text/csv"].includes(file.type.toLowerCase()))
  ) {
    const text = await file.text();
    if (!text.trim()) throw new Error("The selected text file is empty.");
    if (text.length > 30_000) {
      throw new Error("Text attachments are limited to 30,000 characters.");
    }
    return { name: file.name, documentContext: text };
  }

  throw new Error(
    "This version supports PNG, JPG, WebP, TXT, Markdown, and CSV attachments. PDF, DOCX, and PPTX extraction is not configured yet.",
  );
}

function createEmptyThread(): NexusConversationThread {
  return {
    id: crypto.randomUUID(),
    title: "New study chat",
    messages: [],
    updatedAt: new Date().toISOString(),
  };
}

function modelLabel(model: NexusModelId | undefined): string {
  if (model === "gemini-3.1-flash-lite") return "Flash-Lite";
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
  difficulty = "medium",
  modelChoice = "auto",
  compact = true,
  showHeader = true,
  thread,
  onThreadChange,
  onNewChat,
}: {
  grade?: number;
  subject?: string;
  mode?: NexusAiRequest["mode"];
  role?: NexusRoleId;
  customSystemInstruction?: string;
  difficulty?: "easy" | "medium" | "hard";
  modelChoice?: NexusModelChoice;
  compact?: boolean;
  showHeader?: boolean;
  thread?: NexusConversationThread;
  onThreadChange?: (next: NexusConversationThread) => void;
  onNewChat?: () => void;
}) {
  const { user } = useAuth();
  const userId = user?.id ?? "";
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
  const [attachment, setAttachment] = useState<NexusAttachment | null>(null);
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const speechRecognitionRef = useRef<SpeechRecognitionLike | null>(null);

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
      toast.error("Clipboard access is unavailable in this browser.");
    }
  }

  async function send(
    text: string,
    requestMode: NexusAiMode = mode,
    options: { existingUser?: NexusUserMessage; removeMessageIds?: string[] } = {},
  ) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;

    const submittedAttachment = options.existingUser ? null : attachment;
    const storedContent = `${trimmed}${submittedAttachment ? `\n[Attachment: ${submittedAttachment.name}]` : ""}`;
    const userMsg =
      options.existingUser ??
      ({
        id: crypto.randomUUID(),
        role: "user",
        content: storedContent,
        createdAt: new Date().toISOString(),
        retryMode: requestMode,
      } satisfies NexusUserMessage);

    const userIndex = messages.findIndex((message) => message.id === userMsg.id);
    const historySource = options.existingUser ? messages.slice(0, userIndex) : messages;
    const nextHistory = historySource
      .filter((m): m is NexusChatMessage & { role: "user" | "assistant" } => m.role !== "error")
      .slice(-20)
      .map((m) => ({ role: m.role, content: m.content.slice(-4000) }));

    const nextTitle =
      messages.length === 0 ? trimmed.slice(0, 48) + (trimmed.length > 48 ? "…" : "") : activeThread.title;

    const withUser = options.existingUser
      ? {
          ...activeThread,
          messages: messages.filter(
            (message) => !options.removeMessageIds?.includes(message.id),
          ),
          updatedAt: new Date().toISOString(),
        }
      : {
          ...activeThread,
          title: nextTitle,
          messages: [...messages, userMsg],
          updatedAt: new Date().toISOString(),
        };

    if (onThreadChange) onThreadChange(withUser);
    else setInternalThread(withUser);

    setInput("");
    setAttachment(null);
    setBusy(true);

    try {
      if (!options.existingUser) {
        await saveNexusConversationMessage({
          userId,
          conversationId: activeThread.id,
          title: nextTitle,
          grade,
          subject,
          message: {
            id: userMsg.id,
            role: "user",
            content: userMsg.content,
            created_at: userMsg.createdAt,
          },
        });
      }

      const res = await askNexusAi({
        data: {
          message: trimmed,
          grade,
          subject,
          mode: requestMode,
          role,
          difficulty,
          ...(submittedAttachment?.name ? { attachmentName: submittedAttachment.name } : {}),
          ...(submittedAttachment?.documentContext
            ? { documentContext: submittedAttachment.documentContext }
            : {}),
          ...(submittedAttachment?.imageDataUrl
            ? { imageDataUrl: submittedAttachment.imageDataUrl }
            : {}),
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
        try {
          await saveNexusConversationMessage({
            userId,
            conversationId: activeThread.id,
            title: nextTitle,
            grade,
            subject,
            message: {
              id: assistantMsg.id,
              role: "assistant",
              content: assistantMsg.content,
              created_at: assistantMsg.createdAt,
            },
          });
        } catch (error) {
          const saveError: NexusChatMessage = {
            id: crypto.randomUUID(),
            role: "error",
            content:
              error instanceof Error
                ? `The response was generated but could not be saved: ${error.message}`
                : "The response was generated but could not be saved.",
            createdAt: new Date().toISOString(),
          };
          const unsavedReply: NexusConversationThread = {
            ...withUser,
            messages: [...withUser.messages, assistantMsg, saveError],
            updatedAt: new Date().toISOString(),
          };
          if (onThreadChange) onThreadChange(unsavedReply);
          else setInternalThread(unsavedReply);
          return;
        }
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
    } catch (error) {
      const errMsg: NexusChatMessage = {
        id: crypto.randomUUID(),
        role: "error",
        content:
          error instanceof Error
            ? `NEXUS AI could not complete or save this request: ${error.message}`
            : "NEXUS AI could not complete or save this request. Please check your connection and retry.",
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

  async function regenerateReply(assistantMessage: NexusChatMessage) {
    const assistantIndex = messages.findIndex((message) => message.id === assistantMessage.id);
    const previousUser = messages
      .slice(0, assistantIndex)
      .reverse()
      .find((message): message is NexusUserMessage => message.role === "user");
    if (!previousUser || assistantIndex !== messages.length - 1) return;

    try {
      await deleteNexusMessages(userId, activeThread.id, [assistantMessage.id]);
      await send(previousUser.content, previousUser.retryMode ?? mode, {
        existingUser: previousUser,
        removeMessageIds: [assistantMessage.id],
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not regenerate this response.");
    }
  }

  async function selectAttachment(file: File | undefined) {
    if (!file) return;
    try {
      setAttachment(await readAttachment(file));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not read this attachment.");
    }
  }

  function startVoiceInput() {
    const speechWindow = window as Window & {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      toast.error("Speech-to-text is not supported by this browser.");
      return;
    }

    const recognition = new Recognition();
    recognition.lang = "en-KE";
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .slice(event.resultIndex)
        .map((result) => result[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (transcript) setInput((current) => `${current} ${transcript}`.trim());
    };
    recognition.onerror = (event) => {
      toast.error(`Speech recognition failed: ${event.error}.`);
    };
    recognition.onend = () => {
      setListening(false);
      speechRecognitionRef.current = null;
    };
    speechRecognitionRef.current = recognition;
    setListening(true);
    try {
      recognition.start();
    } catch (error) {
      setListening(false);
      speechRecognitionRef.current = null;
      toast.error(error instanceof Error ? error.message : "Could not start speech recognition.");
    }
  }

  function speakReply(id: string, text: string) {
    if (!("speechSynthesis" in window)) {
      toast.error("Text-to-speech is not supported by this browser.");
      return;
    }
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => {
      setSpeakingId(null);
      toast.error("Could not play this response aloud.");
    };
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  }

  useEffect(
    () => () => {
      speechRecognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    },
    [],
  );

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
      {showHeader ? (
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
                {status ? (status.configured ? " · AI Gateway Configured" : " · Gateway Needed") : ""}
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
      ) : null}

      {/* Scrollable multi-turn chat thread */}
      <div
        className={cn(
          "flex-1 overflow-y-auto p-4",
          messages.length === 0 ? "flex flex-col justify-center" : "space-y-3",
        )}
      >
        {messages.length === 0 ? (
          <div className="mx-auto w-full max-w-3xl">
            <div className="rounded-2xl border border-electric-blue/45 bg-gradient-to-br from-card via-card/95 to-primary/10 p-5 shadow-[0_0_32px_rgba(124,58,237,0.12)] sm:p-6">
              <p className="flex items-center gap-2 font-semibold text-foreground">
                <Sparkles className="size-4 text-lilac" aria-hidden />
                Start a multi-turn CBC conversation
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                NEXUS AI remembers this conversation so you can ask follow-up questions, switch
                between <strong className="text-foreground">Gemini Helium</strong> for reasoning and
                tutoring and <strong className="text-foreground">Gemini 3.1 Flash-Lite</strong> for
                quick answers, or choose a custom tutor role.
              </p>
              <span className="mt-3 inline-flex rounded-md bg-background/50 px-2.5 py-1.5 text-[11px] text-muted-foreground">
                Clear Kenyan CBC explanations with everyday examples.
              </span>
              {status && !status.configured ? (
                <p className="mt-3 rounded-lg border border-amber-accent/35 bg-amber-accent/10 px-3 py-2 text-xs text-amber-200">
                  Enable Lovable&apos;s AI Gateway for this project to activate live Gemini responses.
                </p>
              ) : null}
            </div>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {QUICK_ACTIONS.map((action) => (
                <button
                  key={action.label}
                  type="button"
                  disabled={busy}
                  onClick={() => void send(action.prompt(subject, grade), action.mode)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/55 px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-accent-strong hover:bg-accent/40 disabled:opacity-50"
                >
                  <action.icon className="size-3.5 text-lilac" aria-hidden />
                  {action.label}
                </button>
              ))}
            </div>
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
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={speakingId === m.id ? "Stop reading response" : "Read response aloud"}
                      onClick={() => speakReply(m.id, m.content)}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] hover:bg-accent/60 hover:text-foreground"
                    >
                      <Volume2 className="size-3" />
                      {speakingId === m.id ? "Stop" : "Listen"}
                    </button>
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
                    {messages[messages.length - 1]?.id === m.id ? (
                      <button
                        type="button"
                        aria-label="Regenerate response"
                        disabled={busy}
                        onClick={() => void regenerateReply(m)}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] hover:bg-accent/60 hover:text-foreground disabled:opacity-50"
                      >
                        <RotateCcw className="size-3" /> Regenerate
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
              <p className="whitespace-pre-wrap">{m.content}</p>
              {m.role === "error" && m.retryPrompt ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    const priorUser = messages
                      .slice(0, messages.findIndex((item) => item.id === m.id))
                      .reverse()
                      .find((item): item is NexusUserMessage => item.role === "user");
                    if (priorUser) {
                      void send(priorUser.content, m.retryMode ?? mode, {
                        existingUser: priorUser,
                        removeMessageIds: [m.id],
                      });
                    } else {
                      commitThread((prev) => ({
                        ...prev,
                        messages: prev.messages.filter((item) => item.id !== m.id),
                      }));
                      void send(m.retryPrompt!, m.retryMode ?? mode);
                    }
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
        {attachment ? (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-accent-strong/30 bg-background/60 px-3 py-1.5 text-xs">
            <span className="truncate">{attachment.name}</span>
            <button type="button" onClick={() => setAttachment(null)} aria-label="Remove attachment">
              <Trash2 className="size-3.5 text-muted-foreground" />
            </button>
          </div>
        ) : null}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,.txt,.md,.csv,text/plain,text/markdown,text/csv"
          className="hidden"
          onChange={(event) => {
            void selectAttachment(event.currentTarget.files?.[0]);
            event.currentTarget.value = "";
          }}
        />
        <p className="mb-2 text-[10px] text-muted-foreground">
          Attachments are processed for this request only. Supported: PNG, JPG, WebP, TXT, MD, CSV.
        </p>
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
            type="button"
            variant="outline"
            size="icon"
            disabled={busy}
            aria-label="Attach image or text file"
            title="Attach image or text file"
            onClick={() => fileInputRef.current?.click()}
            className="size-10 shrink-0 rounded-xl"
          >
            <Paperclip className="size-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={busy || listening}
            aria-label={listening ? "Listening" : "Use voice input"}
            title={listening ? "Listening…" : "Use voice input"}
            onClick={startVoiceInput}
            className="size-10 shrink-0 rounded-xl"
          >
            <Mic className="size-4" />
          </Button>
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
        {messages.length > 0 ? (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {QUICK_ACTIONS.map((action) => (
              <button
                key={action.label}
                type="button"
                disabled={busy}
                onClick={() => void send(action.prompt(subject, grade), action.mode)}
                className="rounded-lg border border-border bg-background/60 px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-accent-strong hover:text-foreground disabled:opacity-50"
              >
                {action.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
