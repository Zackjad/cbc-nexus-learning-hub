import { createFileRoute } from "@tanstack/react-router";
import { MessageSquare, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import {
  NexusAiWidget,
  type NexusConversationThread,
} from "@/components/app/NexusAiWidget";
import { AppPage, Panel } from "@/components/app/parts";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { appHead } from "@/lib/app-head";
import { GRADES } from "@/lib/auth-schemas";
import {
  NEXUS_ROLES,
  type NexusAiRequest,
  type NexusModelChoice,
  type NexusRoleId,
} from "@/lib/nexus-ai.functions";
import { CBC_SUBJECTS } from "@/lib/platform-queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/nexus-ai")({
  head: () =>
    appHead(
      "NEXUS AI Study Assistant",
      "Multi-turn Kenyan CBC AI chatbot powered by Gemini with custom roles, conversation history, and fast/reasoning model routing.",
    ),
  component: NexusAiPage,
});

const THREADS_STORAGE_KEY = "cbc_nexus_ai_threads_v1";

function newThread(): NexusConversationThread {
  return {
    id: crypto.randomUUID(),
    title: "New study chat",
    messages: [],
    updatedAt: new Date().toISOString(),
  };
}

function loadThreads(): NexusConversationThread[] {
  if (typeof window === "undefined") return [newThread()];
  try {
    const raw = localStorage.getItem(THREADS_STORAGE_KEY);
    if (!raw) return [newThread()];
    const parsed = JSON.parse(raw) as NexusConversationThread[];
    if (!Array.isArray(parsed) || parsed.length === 0) return [newThread()];
    return parsed.filter((t) => t && typeof t.id === "string" && Array.isArray(t.messages));
  } catch {
    return [newThread()];
  }
}

function NexusAiPage() {
  const [grade, setGrade] = useState<string>("10");
  const [subject, setSubject] = useState<string>("Mathematics");
  const [mode, setMode] = useState<NexusAiRequest["mode"]>("chat");
  const [role, setRole] = useState<NexusRoleId>("tutor");
  const [customInstruction, setCustomInstruction] = useState<string>("");
  const [modelChoice, setModelChoice] = useState<NexusModelChoice>("auto");

  const [threads, setThreads] = useState<NexusConversationThread[]>(() => [newThread()]);
  const [activeId, setActiveId] = useState<string>("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const stored = loadThreads();
    const initial = stored.length > 0 ? stored : [newThread()];
    setThreads(initial);
    setActiveId(initial[0]!.id);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(THREADS_STORAGE_KEY, JSON.stringify(threads.slice(0, 20)));
    } catch {
      // ignore storage quota errors
    }
  }, [hydrated, threads]);

  const activeThread =
    threads.find((t) => t.id === activeId) ?? threads[0] ?? newThread();

  function handleThreadChange(updated: NexusConversationThread) {
    setThreads((prev) => {
      const exists = prev.some((t) => t.id === updated.id);
      if (!exists) return [updated, ...prev];
      return prev.map((t) => (t.id === updated.id ? updated : t));
    });
  }

  function handleNewChat() {
    const fresh = newThread();
    setThreads((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
  }

  function handleDeleteThread(id: string) {
    setThreads((prev) => {
      const remaining = prev.filter((t) => t.id !== id);
      if (remaining.length === 0) {
        const fresh = newThread();
        setActiveId(fresh.id);
        return [fresh];
      }
      if (activeId === id) {
        setActiveId(remaining[0]!.id);
      }
      return remaining;
    });
  }

  const activeRoleMeta = NEXUS_ROLES.find((r) => r.id === role);

  return (
    <AppPage
      title="NEXUS AI Study Assistant"
      intro="Multi-turn Gemini chatbot with persistent conversation history, selectable tutor roles, and automatic routing between Gemini Helium and Gemini 3.5 Flash-Lite."
      action={
        <Button type="button" onClick={handleNewChat} className="rounded-xl bg-gradient-brand shadow-glow">
          <Plus className="mr-1.5 size-4" /> New Chat
        </Button>
      }
    >
      <Panel>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="grid gap-1.5">
            <Label htmlFor="ai-grade">CBC Grade Level</Label>
            <Select value={grade} onValueChange={setGrade}>
              <SelectTrigger id="ai-grade" className="rounded-xl bg-background/60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GRADES.map((g) => (
                  <SelectItem key={g} value={String(g)}>
                    Grade {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="ai-subject">Subject</Label>
            <Select value={subject} onValueChange={setSubject}>
              <SelectTrigger id="ai-subject" className="rounded-xl bg-background/60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CBC_SUBJECTS.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="ai-role">Chatbot Role</Label>
            <Select value={role} onValueChange={(v) => setRole(v as NexusRoleId)}>
              <SelectTrigger id="ai-role" className="rounded-xl bg-background/60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {NEXUS_ROLES.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="ai-mode">Task Mode</Label>
            <Select value={mode} onValueChange={(v) => setMode(v as NexusAiRequest["mode"])}>
              <SelectTrigger id="ai-mode" className="rounded-xl bg-background/60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="chat">Conversation</SelectItem>
                <SelectItem value="summarize">Summarize Chapter</SelectItem>
                <SelectItem value="practice_quiz">Practice Quiz</SelectItem>
                <SelectItem value="solve_equation">Solve Equation</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="ai-model">Gemini Model</Label>
            <Select
              value={modelChoice}
              onValueChange={(v) => setModelChoice(v as NexusModelChoice)}
            >
              <SelectTrigger id="ai-model" className="rounded-xl bg-background/60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Auto (Best Fit)</SelectItem>
                <SelectItem value="gemini-helium">Gemini Helium (Reasoning)</SelectItem>
                <SelectItem value="gemini-3.5-flash-lite">Gemini 3.5 Flash-Lite (Fast)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <p className="mt-3 text-xs text-muted-foreground">
          {activeRoleMeta?.description}{" "}
          <span className="text-muted-foreground/80">
            (Auto uses <span className="font-mono">gemini-helium</span> for tutoring and deep
            reasoning, and <span className="font-mono">gemini-3.5-flash-lite</span> for fast
            summaries and quick recall. Paid models{" "}
            <span className="font-mono">gemini-4-carbon</span> and{" "}
            <span className="font-mono">gemini-4-neon</span> are not enabled.)
          </span>
        </p>

        {role === "custom" ? (
          <div className="mt-4 grid gap-1.5">
            <Label htmlFor="ai-custom-instruction">Custom System Instruction</Label>
            <Textarea
              id="ai-custom-instruction"
              rows={2}
              value={customInstruction}
              onChange={(e) => setCustomInstruction(e.target.value)}
              placeholder="e.g. You are a Kiswahili debate coach. Correct grammar gently and ask one follow-up question in Kiswahili."
              className="rounded-xl bg-background/60 text-sm"
            />
          </div>
        ) : null}
      </Panel>

      <div className="grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <Panel title="Conversation History" className="h-fit">
          <ul className="grid max-h-[34rem] gap-1.5 overflow-y-auto pr-1">
            {threads.map((t) => {
              const isActive = t.id === activeThread.id;
              return (
                <li
                  key={t.id}
                  className={cn(
                    "group flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors",
                    isActive
                      ? "border-accent-strong/60 bg-primary/15 text-foreground"
                      : "border-transparent bg-background/40 text-muted-foreground hover:border-border hover:text-foreground",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setActiveId(t.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <MessageSquare className="size-3.5 shrink-0" aria-hidden />
                    <span className="truncate font-medium">{t.title || "New study chat"}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${t.title}`}
                    onClick={() => handleDeleteThread(t.id)}
                    className="shrink-0 rounded p-1 text-muted-foreground opacity-70 hover:bg-destructive/15 hover:text-destructive hover:opacity-100"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>

        <NexusAiWidget
          grade={Number(grade)}
          subject={subject}
          mode={mode}
          role={role}
          customSystemInstruction={customInstruction}
          modelChoice={modelChoice}
          compact={false}
          thread={activeThread}
          onThreadChange={handleThreadChange}
          onNewChat={handleNewChat}
        />
      </div>
    </AppPage>
  );
}
