import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Camera, KeyRound, Save, Trash2 } from "lucide-react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { AppError, AppPage, Panel } from "@/components/app/parts";
import { UserAvatar } from "@/components/app/UserAvatar";
import { authInputClass, Field, FormError } from "@/components/site/AuthCard";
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
import { Textarea } from "@/components/ui/textarea";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { isAdminQuery, profileQuery } from "@/lib/account-queries";
import { appHead } from "@/lib/app-head";
import { fieldErrors, GRADES, type FieldErrors } from "@/lib/auth-schemas";
import { removeAvatarFile, uploadAvatar } from "@/lib/avatar";
import { profileSchema } from "@/lib/learning-schemas";
import { dynamicDb } from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/account")({
  staticData: { sitemap: false },
  head: () => appHead("Profile & Settings", "Your CBC NEXUS profile, avatar, privacy, and password."),
  errorComponent: () => <AppError message="We could not load your profile." />,
  notFoundComponent: () => <AppError message="We could not load your profile." />,
  component: Page,
});

function Page() {
  const { userId } = Route.useRouteContext();
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();

  const { data: profile } = useQuery({
    ...profileQuery(userId),
    enabled: configured && Boolean(userId),
  });
  const { data: isAdmin = false } = useQuery({
    ...isAdminQuery(userId),
    enabled: configured && Boolean(userId),
  });

  const type = profile?.account_type;
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [grade, setGrade] = useState(profile?.grade != null ? String(profile.grade) : "");
  const [school, setSchool] = useState(profile?.school ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [username, setUsername] = useState("");
  const [qualifications, setQualifications] = useState("");
  const [publicProfile, setPublicProfile] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? "");
    setGrade(profile.grade != null ? String(profile.grade) : "");
    setSchool(profile.school ?? "");
    setBio(profile.bio ?? "");
  }, [profile]);

  const save = useMutation({
    mutationFn: async (input: {
      full_name: string;
      grade?: number;
      school?: string | null;
      bio?: string | null;
    }) => {
      if (!configured || !userId) {
        throw new Error("Connect Supabase to save your profile.");
      }
      const { error } = await supabase.from("profiles").update(input).eq("id", userId);
      if (error) throw error;

      // Save extended optional columns when supabase-upgrade.sql is applied
      if (username.trim() || qualifications.trim() || publicProfile) {
        await dynamicDb()
          .from("profiles")
          .update({
            username: username.trim() || null,
            qualifications: qualifications.trim() || null,
            privacy_public_profile: publicProfile,
          })
          .eq("id", userId);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["profile", userId] });
      toast.success("Profile saved");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const changePassword = useMutation({
    mutationFn: async () => {
      if (!configured) throw new Error("Connect Supabase to update your password.");
      if (newPassword.length < 8) {
        throw new Error("Password must be at least 8 characters long.");
      }
      if (newPassword !== confirmPassword) {
        throw new Error("Passwords do not match.");
      }
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
    },
    onSuccess: () => {
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  async function onAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!configured || !userId) {
      toast.error("Connect Supabase to upload a profile picture.");
      return;
    }
    setUploadingAvatar(true);
    try {
      const oldPath = profile?.avatar_path;
      const newPath = await uploadAvatar(userId, file);
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_path: newPath })
        .eq("id", userId);
      if (error) throw error;
      if (oldPath) {
        await removeAvatarFile(oldPath).catch(() => undefined);
      }
      await queryClient.invalidateQueries({ queryKey: ["profile", userId] });
      toast.success("Profile picture updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not upload picture.");
    } finally {
      setUploadingAvatar(false);
      event.target.value = "";
    }
  }

  async function onRemoveAvatar() {
    if (!configured || !userId || !profile?.avatar_path) return;
    setUploadingAvatar(true);
    try {
      const oldPath = profile.avatar_path;
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_path: null })
        .eq("id", userId);
      if (error) throw error;
      await removeAvatarFile(oldPath).catch(() => undefined);
      await queryClient.invalidateQueries({ queryKey: ["profile", userId] });
      toast.success("Profile picture removed");
    } catch {
      toast.error("Could not remove profile picture.");
    } finally {
      setUploadingAvatar(false);
    }
  }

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
      bio: bio.trim() || null,
      ...(parsed.data.grade !== undefined ? { grade: parsed.data.grade } : {}),
      ...(type === "teacher" ? { school: parsed.data.school || null } : {}),
    });
  }

  const facts: [string, string][] = [
    ["Email", profile?.email ?? (configured ? "" : "Not signed in")],
    ["Account type", type === "teacher" ? "Teacher" : type === "student" ? "Student" : "Not set"],
  ];
  if (isAdmin) facts.push(["Access", "Administrator"]);

  return (
    <AppPage
      title="Profile & Settings"
      intro="Manage your profile photo, academic details, privacy preference, and password."
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Your details">
          <form onSubmit={onSubmit} noValidate className="grid gap-5">
            <FormError
              message={save.isError ? "We could not save your profile. Please try again." : null}
            />

            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-background/40 p-4">
              <UserAvatar
                name={fullName || profile?.email || "User"}
                path={profile?.avatar_path}
                className="size-16"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">Profile Picture</p>
                <p className="text-xs text-muted-foreground">
                  Square-cropped automatically and stored securely.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <label className="inline-flex cursor-pointer items-center rounded-lg border border-border bg-secondary px-3 py-1.5 text-xs font-medium transition hover:bg-accent">
                    <Camera className="mr-1.5 size-3.5" />
                    {uploadingAvatar ? "Uploading…" : "Upload Photo"}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingAvatar || !configured}
                      onChange={(e) => void onAvatarChange(e)}
                      className="sr-only"
                    />
                  </label>
                  {profile?.avatar_path ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={uploadingAvatar}
                      onClick={() => void onRemoveAvatar()}
                    >
                      <Trash2 className="mr-1.5 size-3.5 text-destructive" /> Remove
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>

            <Field id="fullName" label="Full name" error={errors["fullName"]}>
              <Input
                id="fullName"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={authInputClass}
              />
            </Field>

            <Field id="username" label="Username (optional)">
              <Input
                id="username"
                placeholder="e.g. learner_254"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className={authInputClass}
              />
            </Field>

            {type === "student" || !configured ? (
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
              <>
                <Field id="school" label="School" error={errors["school"]}>
                  <Input
                    id="school"
                    autoComplete="organization"
                    value={school}
                    onChange={(e) => setSchool(e.target.value)}
                    className={authInputClass}
                  />
                </Field>
                <Field id="qualifications" label="Qualifications (optional)">
                  <Input
                    id="qualifications"
                    placeholder="e.g. B.Ed. Science (Mathematics & Physics)"
                    value={qualifications}
                    onChange={(e) => setQualifications(e.target.value)}
                    className={authInputClass}
                  />
                </Field>
              </>
            ) : null}

            <div className="grid gap-2">
              <Label htmlFor="bio">Biography (optional)</Label>
              <Textarea
                id="bio"
                rows={3}
                placeholder="Share a short note about your learning goals or subjects taught."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="bg-background/60"
                maxLength={600}
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background/40 px-4 py-3">
              <div>
                <p className="text-sm font-medium">Public Profile Visibility</p>
                <p className="text-xs text-muted-foreground">
                  Allow classmates or learners in your classes to view your bio.
                </p>
              </div>
              <Switch checked={publicProfile} onCheckedChange={setPublicProfile} />
            </div>

            <div>
              <Button type="submit" variant="hero" size="xl" disabled={save.isPending || !configured}>
                <Save className="mr-1.5 size-4" />
                {save.isPending ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </form>
        </Panel>

        <div className="grid content-start gap-6">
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

          <Panel title="Change Password" subtitle="Update your account password securely.">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                changePassword.mutate();
              }}
              className="grid gap-4"
            >
              <div className="grid gap-2">
                <Label htmlFor="new-password">New password</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={authInputClass}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="confirm-password">Confirm new password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={authInputClass}
                />
              </div>
              <Button
                type="submit"
                variant="outline"
                disabled={!configured || changePassword.isPending}
              >
                <KeyRound className="mr-1.5 size-4" />
                {changePassword.isPending ? "Updating…" : "Update Password"}
              </Button>
            </form>
          </Panel>
        </div>
      </div>
    </AppPage>
  );
}
