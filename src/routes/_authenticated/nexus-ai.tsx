import { createFileRoute } from "@tanstack/react-router";
import { Download, MessageSquare, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  NexusAiWidget,
  type NexusConversationThread,
} from "@/components/app/NexusAiWidget";
import { AppPage, Panel } from "@/components/app/parts";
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

  return (
    <AppPage
      title="NEXUS AI Study Assistant"
      intro="Multi-turn Gemini chatbot with persistent conversation history, selectable tutor roles, and automatic routing between Gemini Helium and Gemini 3.1 Flash-Lite."
      action={
        <Button type="button" onClick={handleNewChat} className="rounded-xl bg-gradient-brand shadow-glow">
          <Plus className="mr-1.5 size-4" /> New Chat
        </Button>
      }
    >
      <Panel>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-7">
          <div className="grid gap-1.5">
            <Label htmlFor="ai-workspace">AI Workspace</Label>
            <Select
              value={workspace}
              onValueChange={(value) => {
                const nextWorkspace = value as typeof workspace;
                setWorkspace(nextWorkspace);
                setMode(nextWorkspace === "teacher" ? "teacher_lesson_plan" : "chat");
              }}
            >
              <SelectTrigger id="ai-workspace" className="rounded-xl bg-background/60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="student">Student Study Tools</SelectItem>
                <SelectItem value="teacher">Teacher Workspace</SelectItem>
              </SelectContent>
            </Select>
          </div>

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

          <div className="grid gap-1.5">
            <Label htmlFor="ai-difficulty">Difficulty</Label>
            <Select
              value={difficulty}
              onValueChange={(value) => setDifficulty(value as typeof difficulty)}
            >
              <SelectTrigger id="ai-difficulty" className="rounded-xl bg-background/60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="easy">Foundational</SelectItem>
                <SelectItem value="medium">On level</SelectItem>
                <SelectItem value="hard">Challenge</SelectItem>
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
                <SelectItem value="gemini-3.1-flash-lite">Gemini 3.1 Flash-Lite (Fast)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <p className="mt-3 text-xs text-muted-foreground">
          {activeRoleMeta?.description}{" "}
          <span className="text-muted-foreground/80">
            (Auto uses Gemini Helium for tutoring and deeper reasoning, and Gemini 3.1 Flash-Lite
            for fast summaries and quick recall through Lovable&apos;s AI Gateway.)
          </span>
        </p>
        {mode.startsWith("teacher_") ? (
          <p className="mt-2 text-xs text-amber-200">
            Teacher tools require an approved teacher verification. Generated material is a draft
            and must be reviewed before use.
          </p>
        ) : null}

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
        <Panel
          title="Conversation History"
          className="h-fit"
          action={
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-label="Export current conversation"
              onClick={() => exportThread(activeThread)}
            >
              <Download className="mr-1.5 size-3.5" /> Export
            </Button>
          }
        >
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={historySearch}
              onChange={(event) => setHistorySearch(event.target.value)}
              placeholder="Search conversations"
              aria-label="Search conversations"
              className="rounded-xl bg-background/60 pl-9"
            />
          </div>
          <ul className="grid max-h-[34rem] gap-1.5 overflow-y-auto pr-1">
            {!hydrated ? (
              <li className="rounded-xl border border-border/70 bg-background/40 p-3 text-xs text-muted-foreground">
                Loading saved conversations…
              </li>
            ) : null}
            {visibleThreads.map((t) => {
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
                    onClick={() => void handleDeleteThread(t.id)}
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
          difficulty={difficulty}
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
