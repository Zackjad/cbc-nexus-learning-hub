import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { Inbox } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AppError, AppPage, EmptyState, formatDue, LevelBadge, Panel } from "@/components/app/parts";
import { FormError } from "@/components/site/AuthCard";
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
import { supabase } from "@/integrations/supabase/client";
import { appHead } from "@/lib/app-head";
import {
  assignmentQuery,
  assignmentSubmissionsQuery,
  describeLearningError,
  mySubmissionQuery,
  type SubmissionRow,
} from "@/lib/learning-queries";
import {
  answerSchema,
  CBC_LEVEL_LABELS,
  CBC_LEVELS,
  gradeSchema,
  type CbcLevel,
} from "@/lib/learning-schemas";

export const Route = createFileRoute("/_authenticated/assignments/$assignmentId")({
  staticData: { sitemap: false },
  head: () => appHead("Assignment", "A CBC NEXUS class assignment."),
  loader: async ({ context, params }) => {
    const a = await context.queryClient.ensureQueryData(assignmentQuery(params.assignmentId));
    await (a.classes.teacher_id === context.userId
      ? context.queryClient.ensureQueryData(assignmentSubmissionsQuery(a.id))
      : context.queryClient.ensureQueryData(mySubmissionQuery(a.id, context.userId)));
  },
  errorComponent: () => <AppError message="We could not load this assignment." />,
  notFoundComponent: () => <AppError message="This assignment does not exist or is not in your classes." />,
  component: Page,
});

const areaClass = "min-h-40 rounded-xl bg-background/60 px-4 py-3";

function useRefresh() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["submissions"] }),
      queryClient.invalidateQueries({ queryKey: ["assignments"] }),
      queryClient.invalidateQueries({ queryKey: ["summary"] }),
    ]);
}

function StudentAnswer({ assignmentId, userId }: { assignmentId: string; userId: string }) {
  const { data: mine } = useSuspenseQuery(mySubmissionQuery(assignmentId, userId));
  const refresh = useRefresh();
  const [answer, setAnswer] = useState(mine?.answer ?? "");
  const [error, setError] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: async (value: string) => {
      const { error: e } = await supabase.rpc("submit_assignment", {
        _assignment_id: assignmentId,
        _answer: value,
      });
      if (e) throw e;
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Answer sent to your teacher");
    },
    onError: (e) => setError(describeLearningError(e)),
  });

  if (mine?.level) {
    return (
      <Panel title="Your result">
        <LevelBadge level={mine.level} />
        {mine.feedback ? (
          <p className="mt-4 whitespace-pre-wrap rounded-2xl border border-border bg-background/50 p-4">
            <span className="mb-1 block text-sm text-muted-foreground">Teacher's feedback</span>
            {mine.feedback}
          </p>
        ) : null}
        <p className="mt-4 text-sm text-muted-foreground">Your answer</p>
        <p className="mt-1 whitespace-pre-wrap">{mine.answer}</p>
      </Panel>
    );
  }

  return (
    <Panel title="Your answer">
      <form
        noValidate
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const parsed = answerSchema.safeParse({ answer });
          if (!parsed.success) {
            setError(parsed.error.issues[0]?.message ?? "Write your answer first");
            return;
          }
          setError(null);
          submit.mutate(parsed.data.answer);
        }}
      >
        <FormError message={error} />
        <Label htmlFor="answer" className="sr-only">
          Your answer
        </Label>
        <Textarea
          id="answer"
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          className={areaClass}
        />
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <p className="text-sm text-muted-foreground">
            {mine
              ? `Sent ${format(new Date(mine.submitted_at), "d MMM yyyy, HH:mm")}. You can change it until it is marked.`
              : "Not sent yet."}
          </p>
          <Button type="submit" variant="hero" size="xl" disabled={submit.isPending}>
            {submit.isPending ? "Sending…" : mine ? "Update answer" : "Send answer"}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

function MarkAnswer({ submission }: { submission: SubmissionRow }) {
  const refresh = useRefresh();
  const [level, setLevel] = useState<string>(submission.level ?? "");
  const [feedback, setFeedback] = useState(submission.feedback ?? "");
  const [error, setError] = useState<string | null>(null);

  const mark = useMutation({
    mutationFn: async (input: { level: CbcLevel; feedback: string }) => {
      const { error: e } = await supabase.rpc("grade_submission", {
        _submission_id: submission.id,
        _level: input.level,
        _feedback: input.feedback,
      });
      if (e) throw e;
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Mark saved");
    },
    onError: (e) => setError(describeLearningError(e)),
  });

  return (
    <li className="rounded-2xl border border-border bg-background/50 p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="truncate font-medium">{submission.student_name || "Not named"}</p>
        {submission.level ? (
          <LevelBadge level={submission.level} />
        ) : (
          <span className="text-sm text-muted-foreground">Not marked</span>
        )}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Sent {format(new Date(submission.submitted_at), "d MMM yyyy, HH:mm")}
      </p>
      <p className="mt-3 whitespace-pre-wrap">{submission.answer}</p>
      <form
        noValidate
        className="mt-4 grid gap-3 border-t border-border pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          const parsed = gradeSchema.safeParse({ level, feedback });
          if (!parsed.success) {
            setError(parsed.error.issues[0]?.message ?? "Choose a level");
            return;
          }
          setError(null);
          mark.mutate(parsed.data);
        }}
      >
        <FormError message={error} />
        <div className="grid gap-2">
          <Label htmlFor={`level-${submission.id}`}>CBC level</Label>
          <Select value={level} onValueChange={setLevel}>
            <SelectTrigger id={`level-${submission.id}`} className="h-12 rounded-xl bg-background/60 px-4">
              <SelectValue placeholder="Choose a level" />
            </SelectTrigger>
            <SelectContent>
              {CBC_LEVELS.map((l) => (
                <SelectItem key={l} value={l}>
                  {l} · {CBC_LEVEL_LABELS[l]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`feedback-${submission.id}`}>Feedback (optional)</Label>
          <Textarea
            id={`feedback-${submission.id}`}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            className="min-h-24 rounded-xl bg-background/60 px-4 py-3"
          />
        </div>
        <div>
          <Button type="submit" variant="hero" disabled={mark.isPending}>
            {mark.isPending ? "Saving…" : submission.level ? "Update mark" : "Save mark"}
          </Button>
        </div>
      </form>
    </li>
  );
}

function TeacherAnswers({ assignmentId }: { assignmentId: string }) {
  const { data } = useSuspenseQuery(assignmentSubmissionsQuery(assignmentId));
  return (
    <Panel title={`Answers (${data.length})`}>
      {data.length === 0 ? (
        <EmptyState icon={Inbox} title="No answers yet">
          Answers from your learners will appear here for marking.
        </EmptyState>
      ) : (
        <ul className="grid gap-4">
          {data.map((s) => (
            <MarkAnswer key={s.id} submission={s} />
          ))}
        </ul>
      )}
    </Panel>
  );
}

function Page() {
  const { assignmentId } = Route.useParams();
  const { userId } = Route.useRouteContext();
  const { data: a } = useSuspenseQuery(assignmentQuery(assignmentId));
  // Chooses the view only: the database checks who may answer and who may mark.
  const isTeacher = a.classes.teacher_id === userId;

  return (
    <AppPage title={a.title} intro={formatDue(a.due_at)}>
      <p className="-mt-4 text-sm">
        <Link
          to="/classes/$classId"
          params={{ classId: a.class_id }}
          className="text-lilac underline-offset-4 hover:underline"
        >
          ← {a.classes.name}
        </Link>
      </p>
      <Panel title="Instructions">
        <p className="whitespace-pre-wrap leading-relaxed">{a.instructions}</p>
      </Panel>
      {isTeacher ? (
        <TeacherAnswers assignmentId={a.id} />
      ) : (
        <StudentAnswer assignmentId={a.id} userId={userId} />
      )}
    </AppPage>
  );
}
