import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BookOpen, Plus, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppError, AppPage, EmptyState, Panel } from "@/components/app/parts";
import { authInputClass, Field, FormError } from "@/components/site/AuthCard";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { profileQuery } from "@/lib/account-queries";
import { appHead } from "@/lib/app-head";
import { fieldErrors, GRADES, type FieldErrors } from "@/lib/auth-schemas";
import { describeLearningError, myClassesQuery } from "@/lib/learning-queries";
import { classSchema } from "@/lib/learning-schemas";

export const Route = createFileRoute("/_authenticated/classes/")({
  staticData: { sitemap: false },
  head: () => appHead("My Classes", "The CBC NEXUS classes you teach or have joined."),
  loader: ({ context }) => context.queryClient.ensureQueryData(myClassesQuery()),
  errorComponent: () => <AppError message="We could not load your classes." />,
  notFoundComponent: () => <AppError message="We could not load your classes." />,
  component: Page,
});

function CreateClass({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [grade, setGrade] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  const create = useMutation({
    mutationFn: async (input: { name: string; subject: string; grade: number }) => {
      const { error } = await supabase.from("classes").insert({ ...input, teacher_id: userId });
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["classes"] }),
        queryClient.invalidateQueries({ queryKey: ["summary"] }),
      ]);
      toast.success("Class created");
      setOpen(false);
      setName("");
      setSubject("");
      setGrade("");
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = classSchema.safeParse({ name, subject, grade: grade ? Number(grade) : undefined });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    create.mutate(parsed.data);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="hero" size="xl">
          <Plus aria-hidden /> Create a class
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-panel">
        <DialogHeader>
          <DialogTitle>Create a class</DialogTitle>
          <DialogDescription>
            You will get a code to share with your learners so they can join.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          <FormError message={create.isError ? describeLearningError(create.error) : null} />
          <Field id="class-name" label="Class name" error={errors["name"]}>
            <Input
              id="class-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. 8 East Mathematics"
              className={authInputClass}
            />
          </Field>
          <Field id="class-subject" label="Subject" error={errors["subject"]}>
            <Input
              id="class-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className={authInputClass}
            />
          </Field>
          <Field id="class-grade" label="Grade" error={errors["grade"]}>
            <Select value={grade} onValueChange={setGrade}>
              <SelectTrigger id="class-grade" className={authInputClass}>
                <SelectValue placeholder="Choose a grade" />
              </SelectTrigger>
              <SelectContent>
                {GRADES.map((g) => (
                  <SelectItem key={g} value={String(g)}>
                    Grade {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Button type="submit" variant="hero" size="xl" disabled={create.isPending}>
            {create.isPending ? "Creating…" : "Create class"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function JoinClass() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [code, setCode] = useState("");

  const join = useMutation({
    mutationFn: async (value: string) => {
      const { data, error } = await supabase.rpc("join_class", { _code: value });
      if (error) throw error;
      return data;
    },
    onSuccess: async (classId) => {
      await queryClient.invalidateQueries();
      toast.success("You joined the class");
      await navigate({ to: "/classes/$classId", params: { classId } });
    },
  });

  return (
    <Panel title="Join a class">
      <form
        noValidate
        className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim()) join.mutate(code);
        }}
      >
        <Field id="join-code" label="Class code from your teacher">
          <Input
            id="join-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            maxLength={12}
            autoComplete="off"
            className={`${authInputClass} font-mono tracking-widest`}
          />
        </Field>
        <Button type="submit" variant="hero" size="xl" disabled={join.isPending || !code.trim()}>
          {join.isPending ? "Joining…" : "Join class"}
        </Button>
      </form>
      {join.isError ? (
        <div className="mt-3">
          <FormError message={describeLearningError(join.error)} />
        </div>
      ) : null}
    </Panel>
  );
}

function Page() {
  const { userId } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(profileQuery(userId));
  const { data: classes } = useSuspenseQuery(myClassesQuery());
  // Layout only: the database decides who may change a class.
  const type = profile?.account_type;

  return (
    <AppPage
      title="My Classes"
      intro={type === "teacher" ? "Classes you teach." : "Classes you have joined."}
      action={type !== "student" ? <CreateClass userId={userId} /> : undefined}
    >
      {type !== "teacher" ? <JoinClass /> : null}
      {classes.length === 0 ? (
        <Panel>
          <EmptyState icon={BookOpen} title="No classes yet">
            {type === "teacher"
              ? "Create your first class, then share its code with your learners."
              : "Enter the code your teacher gave you to join your first class."}
          </EmptyState>
        </Panel>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {classes.map((c) => (
            <li key={c.id}>
              <Link
                to="/classes/$classId"
                params={{ classId: c.id }}
                className="block h-full rounded-3xl border border-border bg-gradient-panel p-6 shadow-card transition-colors hover:border-accent-strong"
              >
                <p className="text-sm font-semibold uppercase tracking-wider text-lilac">
                  {c.subject} · Grade {c.grade}
                </p>
                <h2 className="mt-2 truncate text-xl font-semibold">{c.name}</h2>
                <p className="mt-1 truncate text-sm text-muted-foreground">
                  {c.is_teacher ? "You teach this class" : `Teacher: ${c.teacher_name || "Not named"}`}
                </p>
                <p className="mt-4 inline-flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="size-4" aria-hidden /> {c.student_count}{" "}
                  {c.student_count === 1 ? "learner" : "learners"}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AppPage>
  );
}
