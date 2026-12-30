import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
  CheckCircle2,
  Clock,
  Eye,
  FileQuestion,
  Lock,
  Play,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppPage, EmptyState, Panel } from "@/components/app/parts";
import { Badge } from "@/components/ui/badge";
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
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import {
  academicDb,
  answerKeysQuery,
  autoScoreObjectiveQuestions,
  examAttemptsQuery,
  examsQuery,
  questionBankQuery,
  type ExamRow,
  type QuestionRow,
  type QuestionType,
} from "@/lib/academic-queries";
import { isAdminQuery, profileQuery } from "@/lib/account-queries";
import { appHead } from "@/lib/app-head";
import { GRADES } from "@/lib/auth-schemas";
import { myClassesQuery } from "@/lib/learning-queries";
import { CBC_SUBJECTS } from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/exams")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Online Examinations & Marking",
      "Question bank, timed online exams, protected marking schemes, auto-marking, and result publication.",
    ),
  component: ExamsPage,
});

const QTYPE_LABELS: Record<QuestionType, string> = {
  mcq: "Multiple Choice",
  true_false: "True / False",
  short_answer: "Short Answer",
  structured: "Structured",
  essay: "Essay",
  math: "Mathematical",
  image: "Image-Based",
};

function ExamsPage() {
  const { userId } = Route.useRouteContext();
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();

  const { data: profile } = useQuery({ ...profileQuery(userId), enabled: configured && Boolean(userId) });
  const { data: isAdmin = false } = useQuery({ ...isAdminQuery(userId), enabled: configured && Boolean(userId) });
  const isStaff = isAdmin || profile?.account_type === "teacher" || !configured;

  const { data: classes = [] } = useQuery({ ...myClassesQuery(), enabled: configured });
  const { data: exams = [] } = useQuery(examsQuery());
  const { data: questions = [] } = useQuery(questionBankQuery());
  const { data: answerKeys = [] } = useQuery({ ...answerKeysQuery(), enabled: configured && isStaff });
  const { data: attempts = [] } = useQuery(examAttemptsQuery());

  // Create Question Bank state
  const [qType, setQType] = useState<QuestionType>("mcq");
  const [qGrade, setQGrade] = useState("10");
  const [qSubject, setQSubject] = useState<string>("Mathematics");
  const [qStrand, setQStrand] = useState("");
  const [qTopic, setQTopic] = useState("");
  const [qPrompt, setQPrompt] = useState("");
  const [qImageUrl, setQImageUrl] = useState("");
  const [qOptions, setQOptions] = useState("Option A\nOption B\nOption C\nOption D");
  const [qCorrect, setQCorrect] = useState("");
  const [qScheme, setQScheme] = useState("");
  const [qMarks, setQMarks] = useState("2");

  // Create Exam state
  const [eTitle, setETitle] = useState("");
  const [eClassId, setEClassId] = useState("");
  const [eGrade, setEGrade] = useState("10");
  const [eSubject, setESubject] = useState<string>("Mathematics");
  const [eDuration, setEDuration] = useState("45");
  const [eInstructions, setEInstructions] = useState("");
  const [eRandomQ, setERandomQ] = useState(true);
  const [eRandomO, setERandomO] = useState(true);
  const [selectedQIds, setSelectedQIds] = useState<string[]>([]);

  // Active timed exam runner state
  const [activeExam, setActiveExam] = useState<ExamRow | null>(null);
  const [runnerAnswers, setRunnerAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  // Manual marking state
  const [manualScores, setManualScores] = useState<Record<string, string>>({});
  const [markFeedback, setMarkFeedback] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!activeExam || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeExam, secondsLeft]);

  // Recover unsaved draft answers cleanly after refresh/interruption
  useEffect(() => {
    if (!activeExam) return;
    try {
      const saved = sessionStorage.getItem(`cbc_exam_draft_${activeExam.id}`);
      if (saved) setRunnerAnswers(JSON.parse(saved) as Record<string, string>);
    } catch {
      // ignore storage errors
    }
  }, [activeExam]);

  function updateAnswer(qId: string, val: string) {
    setRunnerAnswers((prev) => {
      const next = { ...prev, [qId]: val };
      if (activeExam) {
        try {
          sessionStorage.setItem(`cbc_exam_draft_${activeExam.id}`, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return next;
    });
  }

  const saveQuestion = useMutation({
    mutationFn: async () => {
      if (!configured || !userId) throw new Error("Connect Supabase and sign in as a teacher.");
      const opts =
        qType === "mcq"
          ? qOptions
              .split("\n")
              .map((s) => s.trim())
              .filter(Boolean)
          : qType === "true_false"
            ? ["True", "False"]
            : [];

      const { data: inserted, error } = await academicDb()
        .from("question_bank")
        .insert({
          teacher_id: userId,
          grade: Number(qGrade),
          subject: qSubject,
          strand: qStrand.trim() || null,
          topic: qTopic.trim() || null,
          question_type: qType,
          prompt: qPrompt.trim(),
          image_url: qType === "image" ? qImageUrl.trim() || null : null,
          options: opts,
          marks: Math.max(0.5, Number(qMarks) || 1),
          difficulty: "medium",
        })
        .select("id")
        .single();
      if (error || !inserted) throw new Error(error?.message ?? "Could not save question.");

      const qid = (inserted as { id: string }).id;
      await academicDb().from("question_answer_keys").insert({
        question_id: qid,
        correct_answer: qCorrect.trim() || null,
        marking_scheme: qScheme.trim() || null,
      });
    },
    onSuccess: async () => {
      setQPrompt("");
      setQCorrect("");
      setQScheme("");
      setQImageUrl("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["question-bank"] }),
        queryClient.invalidateQueries({ queryKey: ["question-answer-keys"] }),
      ]);
      toast.success("Question saved with protected marking scheme");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createExam = useMutation({
    mutationFn: async () => {
      if (!configured || !userId) throw new Error("Connect Supabase and sign in as a teacher.");
      const picked = questions.filter((q) => selectedQIds.includes(q.id));
      const totalMarks = picked.reduce((sum, q) => sum + Number(q.marks), 0);
      const { data: created, error } = await academicDb()
        .from("exams")
        .insert({
          class_id: eClassId || null,
          teacher_id: userId,
          title: eTitle.trim(),
          instructions: eInstructions.trim(),
          grade: Number(eGrade),
          subject: eSubject,
          duration_minutes: Math.max(5, Number(eDuration) || 45),
          total_marks: totalMarks,
          randomize_questions: eRandomQ,
          randomize_options: eRandomO,
          status: "published",
          results_published: false,
        })
        .select("id")
        .single();
      if (error || !created) throw new Error(error?.message ?? "Could not create examination.");
      const eid = (created as { id: string }).id;
      if (picked.length > 0) {
        await academicDb().from("exam_questions").insert(
          picked.map((q, idx) => ({
            exam_id: eid,
            question_id: q.id,
            sort_order: idx,
            marks_override: null,
          })),
        );
      }
    },
    onSuccess: async () => {
      setETitle("");
      setEInstructions("");
      setSelectedQIds([]);
      await queryClient.invalidateQueries({ queryKey: ["exams"] });
      toast.success("Examination published");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const submitAttempt = useMutation({
    mutationFn: async (exam: ExamRow) => {
      if (!configured || !userId) throw new Error("Connect Supabase and sign in to submit.");
      const { autoScore, scores } = autoScoreObjectiveQuestions(questions, answerKeys, runnerAnswers);
      const { error } = await academicDb().from("exam_attempts").upsert(
        {
          exam_id: exam.id,
          student_id: userId,
          answers: runnerAnswers,
          question_scores: scores,
          auto_score: autoScore,
          submitted_at: new Date().toISOString(),
          status: "submitted",
        },
        { onConflict: "exam_id,student_id" },
      );
      if (error) throw new Error(error.message ?? "Could not submit examination.");
    },
    onSuccess: async (_, exam) => {
      try {
        sessionStorage.removeItem(`cbc_exam_draft_${exam.id}`);
      } catch {
        // ignore
      }
      setActiveExam(null);
      setRunnerAnswers({});
      await queryClient.invalidateQueries({ queryKey: ["exam-attempts"] });
      toast.success("Examination submitted securely");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const gradeAttempt = useMutation({
    mutationFn: async (input: { id: string; autoScore: number; manual: number; feedback: string }) => {
      const { error } = await academicDb()
        .from("exam_attempts")
        .update({
          manual_score: input.manual,
          total_score: input.autoScore + input.manual,
          feedback: input.feedback.trim() || null,
          status: "marked",
        })
        .eq("id", input.id);
      if (error) throw new Error(error.message ?? "Could not save marks.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["exam-attempts"] });
      toast.success("Marks and feedback saved");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const togglePublishResults = useMutation({
    mutationFn: async (exam: ExamRow) => {
      const { error } = await academicDb()
        .from("exams")
        .update({ results_published: !exam.results_published })
        .eq("id", exam.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["exams"] });
      toast.success("Result publication updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const runnerQuestions = useMemo(() => {
    if (!activeExam) return [] as QuestionRow[];
    const list = questions.filter(
      (q) => q.subject === activeExam.subject && q.grade === activeExam.grade,
    );
    return activeExam.randomize_questions ? [...list].sort(() => Math.random() - 0.5) : list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeExam?.id]);

  function onQuestionSubmit(e: FormEvent) {
    e.preventDefault();
    if (!qPrompt.trim()) {
      toast.error("Question prompt is required.");
      return;
    }
    saveQuestion.mutate();
  }

  function onExamSubmit(e: FormEvent) {
    e.preventDefault();
    if (!eTitle.trim()) {
      toast.error("Examination title is required.");
      return;
    }
    createExam.mutate();
  }

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  if (activeExam) {
    return (
      <AppPage
        title={activeExam.title}
        intro={activeExam.instructions || `Grade ${activeExam.grade} · ${activeExam.subject}`}
        action={
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="border-amber-accent/40 bg-amber-accent/15 px-3 py-1 font-mono text-sm text-amber-accent">
              <Clock className="mr-1.5 size-4" /> {formatTimer(secondsLeft)}
            </Badge>
            <Button
              variant="hero"
              size="sm"
              disabled={submitAttempt.isPending}
              onClick={() => submitAttempt.mutate(activeExam)}
            >
              <Send className="mr-1.5 size-4" /> Submit Exam
            </Button>
          </div>
        }
      >
        <Panel subtitle="Answers autosave in your browser buffer in case of connection interruptions.">
          {runnerQuestions.length === 0 ? (
            <EmptyState
              icon={FileQuestion}
              title="No questions linked to this examination yet"
              description="Once the teacher links questions from the Question Bank, they appear here."
            />
          ) : (
            <div className="grid gap-5">
              {runnerQuestions.map((q, idx) => (
                <div key={q.id} className="rounded-xl border border-border bg-background/50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-lilac">
                      Question {idx + 1} · {QTYPE_LABELS[q.question_type]}
                    </span>
                    <Badge variant="secondary" className="tabular-nums">
                      {q.marks} {q.marks === 1 ? "mark" : "marks"}
                    </Badge>
                  </div>
                  <p className="mt-2 font-medium">{q.prompt}</p>
                  {q.image_url ? (
                    <img
                      src={q.image_url}
                      alt="Exam question visual"
                      className="mt-3 max-h-60 rounded-lg border border-border object-contain"
                    />
                  ) : null}

                  <div className="mt-3">
                    {q.question_type === "mcq" || q.question_type === "true_false" ? (
                      <div className="grid gap-2">
                        {(Array.isArray(q.options) ? q.options : []).map((opt) => (
                          <label
                            key={opt}
                            className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-card/60 px-3 py-2 text-sm hover:border-primary/40"
                          >
                            <input
                              type="radio"
                              name={`q-${q.id}`}
                              checked={runnerAnswers[q.id] === opt}
                              onChange={() => updateAnswer(q.id, opt)}
                              className="accent-purple-500"
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                    ) : (
                      <Textarea
                        rows={q.question_type === "essay" ? 5 : 3}
                        placeholder="Type your answer…"
                        value={runnerAnswers[q.id] ?? ""}
                        onChange={(e) => updateAnswer(q.id, e.target.value)}
                        className="bg-background/60"
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </AppPage>
    );
  }

  return (
    <AppPage
      title="Online Examinations & Marking"
      intro="Secure timed assessments, protected marking schemes, objective auto-marking, and manual grading."
    >
      <Tabs defaultValue="exams" className="grid gap-5">
        <TabsList className="flex w-fit flex-wrap bg-panel/90">
          <TabsTrigger value="exams">Examinations ({exams.length})</TabsTrigger>
          {isStaff ? <TabsTrigger value="bank">Question Bank ({questions.length})</TabsTrigger> : null}
          {isStaff ? <TabsTrigger value="marking">Marking Queue ({attempts.length})</TabsTrigger> : null}
          <TabsTrigger value="results">My Attempts</TabsTrigger>
        </TabsList>

        <TabsContent value="exams" className="grid gap-5">
          {isStaff ? (
            <Panel title="Create Examination" subtitle="Configure duration, randomization, and linked questions.">
              <form onSubmit={onExamSubmit} className="grid gap-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="grid gap-1 sm:col-span-2">
                    <Label htmlFor="ex-title">Exam Title</Label>
                    <Input
                      id="ex-title"
                      value={eTitle}
                      onChange={(e) => setETitle(e.target.value)}
                      placeholder="e.g. Grade 10 Physics Mid-Term Assessment"
                      className="bg-background/60"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor="ex-grade">Grade</Label>
                    <Select value={eGrade} onValueChange={setEGrade}>
                      <SelectTrigger id="ex-grade" className="bg-background/60">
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
                    <Label htmlFor="ex-subject">Subject</Label>
                    <Select value={eSubject} onValueChange={setESubject}>
                      <SelectTrigger id="ex-subject" className="bg-background/60">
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
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="grid gap-1">
                    <Label htmlFor="ex-duration">Duration (minutes)</Label>
                    <Input
                      id="ex-duration"
                      type="number"
                      min={5}
                      max={300}
                      value={eDuration}
                      onChange={(e) => setEDuration(e.target.value)}
                      className="bg-background/60 tabular-nums"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor="ex-class">Class (optional)</Label>
                    <Select value={eClassId || "all"} onValueChange={(v) => setEClassId(v === "all" ? "" : v)}>
                      <SelectTrigger id="ex-class" className="bg-background/60">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All authorized learners</SelectItem>
                        {classes.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            Grade {c.grade} · {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end gap-4 pb-2 text-xs">
                    <label className="flex items-center gap-2">
                      <Switch checked={eRandomQ} onCheckedChange={setERandomQ} /> Randomize Qs
                    </label>
                    <label className="flex items-center gap-2">
                      <Switch checked={eRandomO} onCheckedChange={setERandomO} /> Randomize Options
                    </label>
                  </div>
                </div>

                <Textarea
                  rows={2}
                  placeholder="Examination instructions shown to students before starting…"
                  value={eInstructions}
                  onChange={(e) => setEInstructions(e.target.value)}
                  className="bg-background/60"
                />

                {questions.length > 0 ? (
                  <div className="grid gap-2">
                    <Label>Link Questions from Bank ({selectedQIds.length} selected)</Label>
                    <div className="grid max-h-40 gap-1.5 overflow-y-auto rounded-xl border border-border bg-background/40 p-2">
                      {questions.map((q) => (
                        <label
                          key={q.id}
                          className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs hover:bg-accent/40"
                        >
                          <input
                            type="checkbox"
                            checked={selectedQIds.includes(q.id)}
                            onChange={(e) =>
                              setSelectedQIds((prev) =>
                                e.target.checked ? [...prev, q.id] : prev.filter((id) => id !== q.id),
                              )
                            }
                            className="accent-purple-500"
                          />
                          <span className="truncate font-medium">{q.prompt}</span>
                          <span className="ml-auto shrink-0 text-muted-foreground">
                            {QTYPE_LABELS[q.question_type]} · {q.marks}m
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div>
                  <Button type="submit" variant="hero" disabled={!configured || createExam.isPending}>
                    <Plus className="mr-1.5 size-4" /> Publish Examination
                  </Button>
                </div>
              </form>
            </Panel>
          ) : null}

          <Panel title="Available Examinations">
            {exams.length === 0 ? (
              <EmptyState
                icon={ShieldCheck}
                title="No examinations published yet"
                description="Authorized quizzes and timed examinations created by teachers will appear here."
              />
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {exams.map((exam) => (
                  <div
                    key={exam.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-background/50 p-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-semibold">{exam.title}</h3>
                        <Badge variant="outline" className="capitalize">
                          {exam.status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Grade {exam.grade} · {exam.subject} · {exam.duration_minutes} mins ·{" "}
                        {exam.total_marks} marks
                      </p>
                      {exam.instructions ? (
                        <p className="mt-2 text-xs text-muted-foreground">{exam.instructions}</p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="hero"
                        onClick={() => {
                          setActiveExam(exam);
                          setSecondsLeft(exam.duration_minutes * 60);
                        }}
                      >
                        <Play className="mr-1.5 size-3.5" /> Start Exam
                      </Button>
                      {isStaff ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => togglePublishResults.mutate(exam)}
                        >
                          <Eye className="mr-1.5 size-3.5" />
                          {exam.results_published ? "Hide Results" : "Publish Results"}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </TabsContent>

        {isStaff ? (
          <TabsContent value="bank" className="grid gap-5">
            <Panel
              title="Add Question to Protected Bank"
              subtitle="Answer keys and marking schemes are stored separately in question_answer_keys (hidden from students by RLS)."
            >
              <form onSubmit={onQuestionSubmit} className="grid gap-3">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Select value={qType} onValueChange={(v) => setQType(v as QuestionType)}>
                    <SelectTrigger className="bg-background/60">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(QTYPE_LABELS).map(([k, label]) => (
                        <SelectItem key={k} value={k}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={qGrade} onValueChange={setQGrade}>
                    <SelectTrigger className="bg-background/60">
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
                  <Select value={qSubject} onValueChange={setQSubject}>
                    <SelectTrigger className="bg-background/60">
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
                  <Input
                    type="number"
                    min={0.5}
                    step={0.5}
                    placeholder="Marks"
                    value={qMarks}
                    onChange={(e) => setQMarks(e.target.value)}
                    className="bg-background/60 tabular-nums"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    placeholder="CBC Strand (optional)"
                    value={qStrand}
                    onChange={(e) => setQStrand(e.target.value)}
                    className="bg-background/60"
                  />
                  <Input
                    placeholder="Topic (optional)"
                    value={qTopic}
                    onChange={(e) => setQTopic(e.target.value)}
                    className="bg-background/60"
                  />
                </div>
                <Textarea
                  rows={2}
                  placeholder="Enter question prompt…"
                  value={qPrompt}
                  onChange={(e) => setQPrompt(e.target.value)}
                  className="bg-background/60"
                />
                {qType === "image" ? (
                  <Input
                    type="url"
                    placeholder="Image URL for question visual"
                    value={qImageUrl}
                    onChange={(e) => setQImageUrl(e.target.value)}
                    className="bg-background/60"
                  />
                ) : null}
                {qType === "mcq" ? (
                  <Textarea
                    rows={3}
                    placeholder="One answer option per line…"
                    value={qOptions}
                    onChange={(e) => setQOptions(e.target.value)}
                    className="bg-background/60"
                  />
                ) : null}
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    placeholder="Correct answer (protected key for auto-marking)"
                    value={qCorrect}
                    onChange={(e) => setQCorrect(e.target.value)}
                    className="bg-background/60"
                  />
                  <Input
                    placeholder="Marking scheme / rubric note (teacher only)"
                    value={qScheme}
                    onChange={(e) => setQScheme(e.target.value)}
                    className="bg-background/60"
                  />
                </div>
                <div>
                  <Button type="submit" variant="hero" disabled={!configured || saveQuestion.isPending}>
                    <Lock className="mr-1.5 size-4" /> Save Protected Question
                  </Button>
                </div>
              </form>
            </Panel>

            <Panel title={`Question Bank (${questions.length})`}>
              {questions.length === 0 ? (
                <EmptyState icon={FileQuestion} title="Question bank is empty" description="Add objective or subjective questions above to reuse across examinations." />
              ) : (
                <div className="grid gap-2.5">
                  {questions.map((q) => (
                    <div
                      key={q.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background/50 px-4 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">{q.prompt}</p>
                        <p className="text-xs text-muted-foreground">
                          Grade {q.grade} · {q.subject} · {QTYPE_LABELS[q.question_type]}
                          {q.topic ? ` · ${q.topic}` : ""}
                        </p>
                      </div>
                      <Badge variant="secondary" className="tabular-nums">
                        {q.marks}m
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </TabsContent>
        ) : null}

        {isStaff ? (
          <TabsContent value="marking">
            <Panel title="Exam Marking Queue" subtitle="Objective questions auto-score; award manual marks for structured/essay questions.">
              {attempts.length === 0 ? (
                <EmptyState icon={CheckCircle2} title="No submissions to mark" description="Completed learner examination attempts appear here for review." />
              ) : (
                <div className="grid gap-3">
                  {attempts.map((att) => (
                    <div
                      key={att.id}
                      className="grid gap-3 rounded-xl border border-border bg-background/50 p-4 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs text-muted-foreground">
                          Attempt {att.id.slice(0, 8)} · Student {att.student_id.slice(0, 8)}
                        </span>
                        <Badge variant="outline" className="capitalize">
                          {att.status} · Auto: {att.auto_score}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Input
                          type="number"
                          placeholder="Manual marks"
                          value={manualScores[att.id] ?? String(att.manual_score ?? 0)}
                          onChange={(e) =>
                            setManualScores((p) => ({ ...p, [att.id]: e.target.value }))
                          }
                          className="w-32 bg-background/60 tabular-nums"
                        />
                        <Input
                          placeholder="Feedback comment"
                          value={markFeedback[att.id] ?? att.feedback ?? ""}
                          onChange={(e) =>
                            setMarkFeedback((p) => ({ ...p, [att.id]: e.target.value }))
                          }
                          className="min-w-48 flex-1 bg-background/60"
                        />
                        <Button
                          size="sm"
                          variant="hero"
                          onClick={() =>
                            gradeAttempt.mutate({
                              id: att.id,
                              autoScore: Number(att.auto_score || 0),
                              manual: Number(manualScores[att.id] ?? att.manual_score ?? 0),
                              feedback: markFeedback[att.id] ?? att.feedback ?? "",
                            })
                          }
                        >
                          Save Marks
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </TabsContent>
        ) : null}

        <TabsContent value="results">
          <Panel title="My Examination History">
            {attempts.filter((a) => !userId || a.student_id === userId).length === 0 ? (
              <EmptyState
                icon={Trash2}
                title="No examination attempts yet"
                description="Completed attempts and authorized published marks will show here."
              />
            ) : (
              <div className="grid gap-2.5">
                {attempts
                  .filter((a) => !userId || a.student_id === userId)
                  .map((att) => (
                    <div
                      key={att.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background/50 px-4 py-3 text-sm"
                    >
                      <span>Attempt {att.id.slice(0, 8)}</span>
                      <Badge variant="outline" className="capitalize">
                        {att.status}
                        {att.total_score != null ? ` · ${att.total_score} marks` : ""}
                      </Badge>
                    </div>
                  ))}
              </div>
            )}
          </Panel>
        </TabsContent>
      </Tabs>
    </AppPage>
  );
}
