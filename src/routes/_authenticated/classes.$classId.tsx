import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { BookOpen, ClipboardList, Copy, PenTool, Plus, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { UserAvatar } from "@/components/app/UserAvatar";
import { AppError, AppPage, AssignmentList, EmptyState, Panel } from "@/components/app/parts";
import { ClassCommunication } from "@/components/app/ClassCommunication";
import { authInputClass, Field, FormError } from "@/components/site/AuthCard";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { appHead } from "@/lib/app-head";
import { fieldErrors, type FieldErrors } from "@/lib/auth-schemas";
import {
  classQuery,
  describeLearningError,
  lessonsQuery,
  myAssignmentsQuery,
  rosterQuery,
} from "@/lib/learning-queries";
import { assignmentSchema, lessonSchema } from "@/lib/learning-schemas";

export const Route = createFileRoute("/_authenticated/classes/$classId")({
  staticData: { sitemap: false },
  head: () => appHead("Class", "Lessons, assignments and learners of a CBC NEXUS class."),
  loader: async ({ context, params }) => {
    const cls = await context.queryClient.ensureQueryData(classQuery(params.classId));
    await Promise.all([
      context.queryClient.ensureQueryData(lessonsQuery(params.classId)),
      context.queryClient.ensureQueryData(myAssignmentsQuery(params.classId)),
      cls.is_teacher ? context.queryClient.ensureQueryData(rosterQuery(params.classId)) : null,
    ]);
  },
  errorComponent: () => <AppError message="We could not load this class." />,
  notFoundComponent: () => <AppError message="This class does not exist or you are not in it." />,
  component: Page,
});

const areaClass = "min-h-40 rounded-xl bg-background/60 px-4 py-3";

function AddLesson({ classId }: { classId: string }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  const add = useMutation({
    mutationFn: async (input: { title: string; content: string }) => {
      const { error } = await supabase.from("lessons").insert({ ...input, class_id: classId });
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["lessons", classId] });
      toast.success("Lesson added");
      setOpen(false);
      setTitle("");
      setContent("");
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = lessonSchema.safeParse({ title, content });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    add.mutate(parsed.data);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="glass">
          <Plus aria-hidden /> Add lesson
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-panel">
        <DialogHeader>
          <DialogTitle>Add a lesson</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          <FormError message={add.isError ? describeLearningError(add.error) : null} />
          <Field id="lesson-title" label="Title" error={errors["title"]}>
            <Input
              id="lesson-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={authInputClass}
            />
          </Field>
          <Field id="lesson-content" label="Lesson notes" error={errors["content"]}>
            <Textarea
              id="lesson-content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className={areaClass}
            />
          </Field>
          <Button type="submit" variant="hero" size="xl" disabled={add.isPending}>
            {add.isPending ? "Saving…" : "Add lesson"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AddAssignment({ classId }: { classId: string }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [due, setDue] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  const add = useMutation({
    mutationFn: async (input: { title: string; instructions: string; due_at: string | null }) => {
      const { error } = await supabase.from("assignments").insert({ ...input, class_id: classId });
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["assignments"] }),
        queryClient.invalidateQueries({ queryKey: ["summary"] }),
      ]);
      toast.success("Assignment set");
      setOpen(false);
      setTitle("");
      setInstructions("");
      setDue("");
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = assignmentSchema.safeParse({ title, instructions });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    const dueDate = due ? new Date(due) : null;
    if (dueDate && Number.isNaN(dueDate.getTime())) {
      setErrors({ due: "Enter a valid date and time" });
      return;
    }
    setErrors({});
    add.mutate({ ...parsed.data, due_at: dueDate ? dueDate.toISOString() : null });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="glass">
          <Plus aria-hidden /> Set assignment
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-panel">
        <DialogHeader>
          <DialogTitle>Set an assignment</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          <FormError message={add.isError ? describeLearningError(add.error) : null} />
          <Field id="assignment-title" label="Title" error={errors["title"]}>
            <Input
              id="assignment-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={authInputClass}
            />
          </Field>
          <Field id="assignment-instructions" label="Instructions" error={errors["instructions"]}>
            <Textarea
              id="assignment-instructions"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className={areaClass}
            />
          </Field>
          <Field id="assignment-due" label="Due date (optional)" error={errors["due"]}>
            <Input
              id="assignment-due"
              type="datetime-local"
              value={due}
              onChange={(e) => setDue(e.target.value)}
              className={authInputClass}
            />
          </Field>
          <Button type="submit" variant="hero" size="xl" disabled={add.isPending}>
            {add.isPending ? "Saving…" : "Set assignment"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Roster({ classId }: { classId: string }) {
  const { data } = useSuspenseQuery(rosterQuery(classId));
  if (data.length === 0) {
    return (
      <EmptyState icon={Users} title="No learners yet">
        Share the class code above. Learners enter it under My Classes to join.
      </EmptyState>
    );
  }
  return (
    <ul className="grid gap-2">
      {data.map((s) => (
        <li
          key={s.student_id}
          className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-background/50 px-4 py-3"
        >
          <UserAvatar name={s.full_name} path={s.avatar_path} />
          <span className="min-w-0">
            <span className="block truncate font-medium">{s.full_name || "Not named"}</span>
            <span className="block text-sm text-muted-foreground">
              {s.grade != null ? `Grade ${s.grade}` : "Grade not set"}
            </span>
          </span>
          <span className="text-sm text-muted-foreground">
            Joined {format(new Date(s.joined_at), "d MMM yyyy")}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Page() {
  const { classId } = Route.useParams();
  const { userId } = Route.useRouteContext();
  const { data: cls } = useSuspenseQuery(classQuery(classId));
  const { data: lessons } = useSuspenseQuery(lessonsQuery(classId));
  const { data: assignments } = useSuspenseQuery(myAssignmentsQuery(classId));
  const code = cls.join_code;

  return (
    <AppPage
      title={cls.name}
      intro={`${cls.subject} · Grade ${cls.grade} · ${
        cls.is_teacher ? "You teach this class" : `Teacher: ${cls.teacher_name || "Not named"}`
      }`}
    >
      {cls.is_teacher && code ? (
        <Panel>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">Class code — share it with your learners</p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-[0.3em]">{code}</p>
            </div>
            <Button
              variant="glass"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(code);
                  toast.success("Class code copied");
                } catch {
                  toast.error("Could not copy. Please copy the code by hand.");
                }
              }}
            >
              <Copy aria-hidden /> Copy code
            </Button>
          </div>
        </Panel>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="glass">
          <Link to="/classroom">
            <PenTool aria-hidden /> Open Whiteboard &amp; Q&amp;A
          </Link>
        </Button>
      </div>

      <Tabs defaultValue="lessons">
        <TabsList className="h-auto rounded-full bg-panel p-1">
          <TabsTrigger value="lessons" className="rounded-full px-4 py-2">
            Lessons ({lessons.length})
          </TabsTrigger>
          <TabsTrigger value="assignments" className="rounded-full px-4 py-2">
            Assignments ({assignments.length})
          </TabsTrigger>
          {cls.is_teacher ? (
            <TabsTrigger value="learners" className="rounded-full px-4 py-2">
              Learners ({cls.student_count})
            </TabsTrigger>
          ) : null}
        </TabsList>

        <TabsContent value="lessons" className="mt-4">
          <Panel title="Lessons" action={cls.is_teacher ? <AddLesson classId={classId} /> : undefined}>
            {lessons.length === 0 ? (
              <EmptyState icon={BookOpen} title="No lessons yet">
                {cls.is_teacher
                  ? "Add the first lesson notes for this class."
                  : "Your teacher has not added lessons yet."}
              </EmptyState>
            ) : (
              <Accordion type="single" collapsible>
                {lessons.map((l) => (
                  <AccordionItem key={l.id} value={l.id}>
                    <AccordionTrigger className="text-left text-base">
                      <span className="min-w-0">
                        <span className="block">{l.title}</span>
                        <span className="block text-sm font-normal text-muted-foreground">
                          Added {format(new Date(l.created_at), "d MMM yyyy")}
                        </span>
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="whitespace-pre-wrap text-base leading-relaxed">
                      {l.content}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="assignments" className="mt-4">
          <Panel
            title="Assignments"
            action={cls.is_teacher ? <AddAssignment classId={classId} /> : undefined}
          >
            {assignments.length === 0 ? (
              <EmptyState icon={ClipboardList} title="No assignments yet">
                {cls.is_teacher
                  ? "Set the first assignment for this class."
                  : "Your teacher has not set any work yet."}
              </EmptyState>
            ) : (
              <AssignmentList items={assignments} />
            )}
          </Panel>
        </TabsContent>

        {cls.is_teacher ? (
          <TabsContent value="learners" className="mt-4">
            <Panel title="Learners">
              <Roster classId={classId} />
            </Panel>
          </TabsContent>
        ) : null}
      </Tabs>

      <Panel title="Class communication" subtitle="Announcements, private messages, and teacher office hours.">
        <ClassCommunication
          classId={classId}
          teacherName={cls.teacher_name}
          isTeacher={cls.is_teacher}
          userId={userId}
        />
      </Panel>
    </AppPage>
  );
}
