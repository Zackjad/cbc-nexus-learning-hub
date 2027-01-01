import { createFileRoute } from "@tanstack/react-router";
import {
  BookOpen,
  Brain,
  Download,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  NexusAiWidget,
  type NexusConversationThread,
} from "@/components/app/NexusAiWidget";
import { AppPage } from "@/components/app/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  deleteNexusConversation,
  listNexusConversations,
} from "@/lib/nexus-ai-conversations";
import {
  NEXUS_AI_MODES,
  NEXUS_ROLES,
  type NexusAiRequest,
  type NexusModelChoice,
  type NexusRoleId,
} from "@/lib/nexus-ai.functions";
import { CBC_SUBJECTS } from "@/lib/platform-queries";
import { cn } from "@/lib/utils";
import { isSupabaseConfigured } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/nexus-ai")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "NEXUS AI Study Assistant",
      "Multi-turn Kenyan CBC AI chatbot powered by Gemini through Lovable's AI Gateway, with custom roles, conversation history, and fast/reasoning model routing.",
    ),
  component: NexusAiPage,
});

function newThread(): NexusConversationThread {
  return {
    id: crypto.randomUUID(),
    title: "New study chat",
    messages: [],
    updatedAt: new Date().toISOString(),
  };
}

function NexusAiPage() {
  const { userId } = Route.useRouteContext();
  const [workspace, setWorkspace] = useState<"student" | "teacher">("student");
  const [grade, setGrade] = useState<string>("10");
  const [subject, setSubject] = useState<string>("Mathematics");
  const [mode, setMode] = useState<NexusAiRequest["mode"]>("chat");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [role, setRole] = useState<NexusRoleId>("tutor");
  const [customInstruction, setCustomInstruction] = useState<string>("");
  const [modelChoice, setModelChoice] = useState<NexusModelChoice>("auto");
  const [historySearch, setHistorySearch] = useState("");

  const [threads, setThreads] = useState<NexusConversationThread[]>(() => [newThread()]);
  const [activeId, setActiveId] = useState<string>("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    if (!userId || !isSupabaseConfigured()) {
      setHydrated(true);
      return () => {
        active = false;
      };
    }

    void listNexusConversations(userId)
      .then((saved) => {
        if (!active) return;
        const loaded = saved.map((conversation) => ({
          id: conversation.id,
          title: conversation.title,
          updatedAt: conversation.updated_at,
          messages: conversation.messages.map((message) => ({
            id: message.id,
            role: message.role,
            content: message.content,
            createdAt: message.created_at,
          })),
        }));
        const initial = loaded.length > 0 ? loaded : [newThread()];
        setThreads(initial);
        setActiveId(initial[0]!.id);
      })
      .catch((error: unknown) => {
        if (!active) return;
        toast.error(
          error instanceof Error
            ? `Could not load saved NEXUS AI conversations: ${error.message}`
            : "Could not load saved NEXUS AI conversations.",
        );
      })
      .finally(() => {
        if (active) setHydrated(true);
      });

    return () => {
      active = false;
    };
  }, [userId]);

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

  async function handleDeleteThread(id: string) {
    try {
      await deleteNexusConversation(userId, id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete this conversation.");
      return;
    }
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

  function exportThread(threadToExport: NexusConversationThread) {
    if (threadToExport.messages.length === 0) {
      toast.info("There are no messages to export yet.");
      return;
    }
    const text = threadToExport.messages
      .map((message) => `${message.role === "user" ? "You" : "NEXUS AI"}\n${message.content}`)
      .join("\n\n");
    const blob = new Blob([`${threadToExport.title}\n\n${text}`], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${threadToExport.title.replace(/[^a-z0-9-_ ]/gi, "").trim() || "nexus-chat"}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const visibleThreads = threads.filter((threadToSearch) => {
    const term = historySearch.trim().toLowerCase();
    return (
      !term ||
      threadToSearch.title.toLowerCase().includes(term) ||
      threadToSearch.messages.some((message) => message.content.toLowerCase().includes(term))
    );
  });

  const activeRoleMeta = NEXUS_ROLES.find((r) => r.id === role);
  const availableModes = NEXUS_AI_MODES.filter((aiMode) =>
    workspace === "teacher" ? aiMode.startsWith("teacher_") : !aiMode.startsWith("teacher_"),
  );
  const modelLabel =
    modelChoice === "auto"
      ? "Auto (Best Fit)"
      : modelChoice === "gemini-helium"
        ? "Gemini Helium"
        : "Gemini 3.1 Flash-Lite";

  return (
    <AppPage
      title="NEXUS AI Study Assistant"
      intro="Multi-turn Gemini chatbot with persistent conversation history, selectable tutor roles, and automatic routing between Gemini Helium and Gemini 3.1 Flash-Lite."
      maxWidth="max-w-[1600px]"
      action={
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/80 px-3 py-1.5 text-xs text-muted-foreground">
            <Sparkles className="size-3.5 text-lilac" aria-hidden /> Model: {modelLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/80 px-3 py-1.5 text-xs text-muted-foreground">
            <BookOpen className="size-3.5 text-lilac" aria-hidden /> CBC Grade {grade} · {subject}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/80 px-3 py-1.5 text-xs text-muted-foreground">
            <Brain className="size-3.5 text-lilac" aria-hidden /> {activeRoleMeta?.label ?? "CBC Study Tutor"}
          </span>
        </div>
      }
    >
      <div className="grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside className="min-w-0 rounded-2xl border border-border bg-card/90 p-4 shadow-card lg:h-[42rem] lg:overflow-y-auto">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-brand shadow-glow">
              <Brain className="size-5 text-white" aria-hidden />
            </span>
            <div className="min-w-0">
              <h2 className="font-semibold">NEXUS AI</h2>
              <p className="text-xs text-muted-foreground">Study Assistant</p>
            </div>
          </div>

          <Button
            type="button"
            onClick={handleNewChat}
            className="mt-5 w-full rounded-xl bg-gradient-brand shadow-glow"
          >
            <Plus className="mr-1.5 size-4" /> New Chat
          </Button>

          <div className="mt-6 flex items-center justify-between border-t border-border/80 pt-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Study Configuration
            </h3>
            <Settings className="size-4 text-muted-foreground" aria-hidden />
          </div>

          <div className="mt-3 grid gap-3">
            <div className="grid gap-1">
              <Label htmlFor="ai-workspace" className="text-xs text-muted-foreground">AI Workspace</Label>
              <Select
                value={workspace}
                onValueChange={(value) => {
                  const nextWorkspace = value as typeof workspace;
                  setWorkspace(nextWorkspace);
                  setMode(nextWorkspace === "teacher" ? "teacher_lesson_plan" : "chat");
                }}
              >
                <SelectTrigger id="ai-workspace" className="h-9 rounded-lg bg-background/60 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="student">Student Study Tools</SelectItem>
                  <SelectItem value="teacher">Teacher Workspace</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1">
              <Label htmlFor="ai-grade" className="text-xs text-muted-foreground">CBC Grade Level</Label>
              <Select value={grade} onValueChange={setGrade}>
                <SelectTrigger id="ai-grade" className="h-9 rounded-lg bg-background/60 text-xs">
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

            <div className="grid gap-1">
              <Label htmlFor="ai-subject" className="text-xs text-muted-foreground">Subject</Label>
              <Select value={subject} onValueChange={setSubject}>
                <SelectTrigger id="ai-subject" className="h-9 rounded-lg bg-background/60 text-xs">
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

            <div className="grid gap-1">
              <Label htmlFor="ai-role" className="text-xs text-muted-foreground">Chatbot Role</Label>
              <Select value={role} onValueChange={(value) => setRole(value as NexusRoleId)}>
                <SelectTrigger id="ai-role" className="h-9 rounded-lg bg-background/60 text-xs">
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

            <div className="grid gap-1">
              <Label htmlFor="ai-mode" className="text-xs text-muted-foreground">Task Mode</Label>
              <Select value={mode} onValueChange={(value) => setMode(value as NexusAiRequest["mode"])}>
                <SelectTrigger id="ai-mode" className="h-9 rounded-lg bg-background/60 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {availableModes.map((aiMode) => (
                    <SelectItem key={aiMode} value={aiMode}>
                      {aiMode
                        .replace(/^teacher_/, "Teacher · ")
                        .replace(/_/g, " ")
                        .replace(/\b\w/g, (letter) => letter.toUpperCase())}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1">
              <Label htmlFor="ai-difficulty" className="text-xs text-muted-foreground">Difficulty</Label>
              <Select
                value={difficulty}
                onValueChange={(value) => setDifficulty(value as typeof difficulty)}
              >
                <SelectTrigger id="ai-difficulty" className="h-9 rounded-lg bg-background/60 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="easy">Foundational</SelectItem>
                  <SelectItem value="medium">On level</SelectItem>
                  <SelectItem value="hard">Challenge</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1">
              <Label htmlFor="ai-model" className="text-xs text-muted-foreground">Gemini Model</Label>
              <Select
                value={modelChoice}
                onValueChange={(value) => setModelChoice(value as NexusModelChoice)}
              >
                <SelectTrigger id="ai-model" className="h-9 rounded-lg bg-background/60 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Auto (Best Fit)</SelectItem>
                  <SelectItem value="gemini-helium">Gemini Helium (Reasoning)</SelectItem>
                  <SelectItem value="gemini-3.1-flash-lite">Gemini 3.1 Flash-Lite (Fast)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
            {activeRoleMeta?.description} Auto selects the best model for each task.
          </p>
          {mode.startsWith("teacher_") ? (
            <p className="mt-2 rounded-lg border border-amber-accent/30 bg-amber-accent/10 p-2 text-[11px] leading-relaxed text-amber-200">
              Teacher tools require approved verification. Review generated drafts before use.
            </p>
          ) : null}

          {role === "custom" ? (
            <div className="mt-3 grid gap-1.5">
              <Label htmlFor="ai-custom-instruction" className="text-xs text-muted-foreground">
                Custom System Instruction
              </Label>
              <Textarea
                id="ai-custom-instruction"
                rows={3}
                value={customInstruction}
                onChange={(event) => setCustomInstruction(event.target.value)}
                placeholder="Describe the tutor role and how it should help."
                className="rounded-lg bg-background/60 text-xs"
              />
            </div>
          ) : null}

          <div className="mt-5 border-t border-border/80 pt-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Recent Chats</h3>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Export current conversation"
                title="Export current conversation"
                onClick={() => exportThread(activeThread)}
                className="size-8 text-muted-foreground"
              >
                <Download className="size-4" />
              </Button>
            </div>
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={historySearch}
                onChange={(event) => setHistorySearch(event.target.value)}
                placeholder="Search conversations"
                aria-label="Search conversations"
                className="h-9 rounded-lg bg-background/60 pl-9 text-xs"
              />
            </div>
            <ul className="grid max-h-56 gap-1.5 overflow-y-auto pr-1">
              {!hydrated ? (
                <li className="rounded-lg border border-border/70 bg-background/40 p-3 text-xs text-muted-foreground">
                  Loading saved conversations…
                </li>
              ) : null}
              {visibleThreads.map((threadToShow) => {
                const isActive = threadToShow.id === activeThread.id;
                return (
                  <li
                    key={threadToShow.id}
                    className={cn(
                      "group flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors",
                      isActive
                        ? "border-accent-strong/60 bg-primary/15 text-foreground"
                        : "border-transparent text-muted-foreground hover:border-border hover:bg-background/40 hover:text-foreground",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveId(threadToShow.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <MessageSquare className="size-3.5 shrink-0" aria-hidden />
                      <span className="truncate font-medium">
                        {threadToShow.title || "New study chat"}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${threadToShow.title}`}
                      onClick={() => void handleDeleteThread(threadToShow.id)}
                      className="shrink-0 rounded p-1 text-muted-foreground opacity-70 hover:bg-destructive/15 hover:text-destructive hover:opacity-100"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>

        <NexusAiWidget
          grade={Number(grade)}
          subject={subject}
          mode={mode}
          role={role}
          difficulty={difficulty}
          customSystemInstruction={customInstruction}
          modelChoice={modelChoice}
          compact={false}
          showHeader={false}
          thread={activeThread}
          onThreadChange={handleThreadChange}
          onNewChat={handleNewChat}
        />
      </div>
    </AppPage>
  );
}
