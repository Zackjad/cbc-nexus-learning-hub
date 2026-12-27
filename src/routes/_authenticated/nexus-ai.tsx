import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { NexusAiWidget } from "@/components/app/NexusAiWidget";
import { AppPage, Panel } from "@/components/app/parts";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { appHead } from "@/lib/app-head";
import { GRADES } from "@/lib/auth-schemas";
import type { NexusAiRequest } from "@/lib/nexus-ai.functions";
import { CBC_SUBJECTS } from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/nexus-ai")({
  head: () =>
    appHead(
      "NEXUS AI Study Assistant",
      "Kenyan CBC AI tutoring powered by Gemini and tailored to your grade and subject.",
    ),
  component: NexusAiPage,
});

function NexusAiPage() {
  const [grade, setGrade] = useState<string>("10");
  const [subject, setSubject] = useState<string>("Mathematics");
  const [mode, setMode] = useState<NexusAiRequest["mode"]>("chat");

  return (
    <AppPage
      title="NEXUS AI Study Assistant"
      intro="Powered by Gemini. Explain difficult topics, summarize chapters, solve equations, and generate CBC practice quizzes tailored to your grade."
    >
      <Panel>
        <div className="grid gap-4 sm:grid-cols-3 lg:max-w-3xl">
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
            <Label htmlFor="ai-subject">Subject / Learning Area</Label>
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
            <Label htmlFor="ai-mode">Tutor Mode</Label>
            <Select
              value={mode}
              onValueChange={(v) => setMode(v as NexusAiRequest["mode"])}
            >
              <SelectTrigger id="ai-mode" className="rounded-xl bg-background/60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="chat">General Tutor</SelectItem>
                <SelectItem value="summarize">Summarize Chapter</SelectItem>
                <SelectItem value="practice_quiz">Practice Quiz</SelectItem>
                <SelectItem value="solve_equation">Solve Equation</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Panel>

      <NexusAiWidget grade={Number(grade)} subject={subject} mode={mode} compact={false} />
    </AppPage>
  );
}
