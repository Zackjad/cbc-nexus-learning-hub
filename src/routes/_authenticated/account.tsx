import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppError, AppPage, Panel } from "@/components/app/parts";
import { authInputClass, Field, FormError } from "@/components/site/AuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { isAdminQuery, profileQuery } from "@/lib/account-queries";
import { appHead } from "@/lib/app-head";
import { fieldErrors, GRADES, type FieldErrors } from "@/lib/auth-schemas";
import { profileSchema } from "@/lib/learning-schemas";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => appHead("Profile", "Your CBC NEXUS profile details."),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(profileQuery(context.userId)),
      context.queryClient.ensureQueryData(isAdminQuery(context.userId)),
    ]);
  },
  errorComponent: () => <AppError message="We could not load your profile." />,
  notFoundComponent: () => <AppError message="We could not load your profile." />,
  component: Page,
});

function Page() {
  const { userId } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data: profile } = useSuspenseQuery(profileQuery(userId));
  const { data: isAdmin } = useSuspenseQuery(isAdminQuery(userId));
  const type = profile?.account_type;

  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [grade, setGrade] = useState(profile?.grade != null ? String(profile.grade) : "");
  const [school, setSchool] = useState(profile?.school ?? "");
  const [errors, setErrors] = useState<FieldErrors>({});

  const save = useMutation({
    mutationFn: async (input: { full_name: string; grade?: number; school?: string | null }) => {
      const { error } = await supabase.from("profiles").update(input).eq("id", userId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["profile", userId] });
      toast.success("Profile saved");
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = profileSchema.safeParse({
      fullName,
      ...(type === "student" && grade ? { grade: Number(grade) } : {}),
      ...(type === "teacher" ? { school } : {}),
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    save.mutate({
      full_name: parsed.data.fullName,
      ...(parsed.data.grade !== undefined ? { grade: parsed.data.grade } : {}),
      ...(type === "teacher" ? { school: parsed.data.school || null } : {}),
    });
  }

  const facts: [string, string][] = [
    ["Email", profile?.email ?? ""],
    ["Account type", type === "teacher" ? "Teacher" : type === "student" ? "Student" : "Not set"],
  ];
  if (isAdmin) facts.push(["Access", "Administrator"]);

  return (
    <AppPage title="Profile" intro="Your details as your teachers and classmates see them.">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Your details">
          <form onSubmit={onSubmit} noValidate className="grid gap-5">
            <FormError message={save.isError ? "We could not save your profile. Please try again." : null} />
            <Field id="fullName" label="Full name" error={errors["fullName"]}>
              <Input
                id="fullName"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={authInputClass}
              />
            </Field>
            {type === "student" ? (
              <Field id="grade" label="Grade" error={errors["grade"]}>
                <Select value={grade} onValueChange={setGrade}>
                  <SelectTrigger id="grade" className={authInputClass}>
                    <SelectValue placeholder="Choose your grade" />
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
            ) : null}
            {type === "teacher" ? (
              <Field id="school" label="School" error={errors["school"]}>
                <Input
                  id="school"
                  autoComplete="organization"
                  value={school}
                  onChange={(e) => setSchool(e.target.value)}
                  className={authInputClass}
                />
              </Field>
            ) : null}
            <div>
              <Button type="submit" variant="hero" size="xl" disabled={save.isPending}>
                {save.isPending ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </form>
        </Panel>

        <Panel title="Account">
          <dl className="grid gap-3">
            {facts.map(([label, value]) => (
              <div
                key={label}
                className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-xl border border-border bg-background/60 px-4 py-3 text-sm"
              >
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="truncate text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
    </AppPage>
  );
}
