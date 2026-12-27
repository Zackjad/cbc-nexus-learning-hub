import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ExternalLink, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppPage, Panel } from "@/components/app/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { appHead } from "@/lib/app-head";
import {
  developerProfileQuery,
  dynamicDb,
  INITIAL_DEVELOPER_PROFILE,
} from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/admin/content")({
  head: () =>
    appHead(
      "Site & Developer Content",
      "Manage the About Developer profile, mission, vision, contact details, and social links.",
    ),
  component: AdminContentPage,
});

function AdminContentPage() {
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();
  const { data: profile = INITIAL_DEVELOPER_PROFILE } = useQuery(developerProfileQuery());

  const [name, setName] = useState(profile.name);
  const [roleTitle, setRoleTitle] = useState(profile.role_title);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url ?? "");
  const [intro, setIntro] = useState(profile.intro);
  const [bio, setBio] = useState(profile.bio);
  const [description, setDescription] = useState(profile.description);
  const [mission, setMission] = useState(profile.mission);
  const [vision, setVision] = useState(profile.vision);
  const [contactEmail, setContactEmail] = useState(profile.contact_email ?? "");
  const [contactPhone, setContactPhone] = useState(profile.contact_phone ?? "");
  const [socialLinks, setSocialLinks] = useState<{ label: string; url: string }[]>(
    Array.isArray(profile.social_links) ? profile.social_links : [],
  );

  useEffect(() => {
    setName(profile.name);
    setRoleTitle(profile.role_title);
    setAvatarUrl(profile.avatar_url ?? "");
    setIntro(profile.intro);
    setBio(profile.bio);
    setDescription(profile.description);
    setMission(profile.mission);
    setVision(profile.vision);
    setContactEmail(profile.contact_email ?? "");
    setContactPhone(profile.contact_phone ?? "");
    setSocialLinks(Array.isArray(profile.social_links) ? profile.social_links : []);
  }, [profile]);

  const save = useMutation({
    mutationFn: async () => {
      if (!configured) {
        throw new Error("Connect Supabase to save changes to developer_profile.");
      }
      const cleanLinks = socialLinks
        .map((l) => ({ label: l.label.trim(), url: l.url.trim() }))
        .filter((l) => l.label && l.url);

      const { error } = await dynamicDb()
        .from("developer_profile")
        .update({
          name: name.trim(),
          role_title: roleTitle.trim(),
          avatar_url: avatarUrl.trim() || null,
          intro: intro.trim(),
          bio: bio.trim(),
          description: description.trim(),
          mission: mission.trim(),
          vision: vision.trim(),
          contact_email: contactEmail.trim() || null,
          contact_phone: contactPhone.trim() || null,
          social_links: cleanLinks,
          updated_at: new Date().toISOString(),
        })
        .eq("id", true);

      if (error) throw new Error(error.message ?? "Could not update developer profile.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["developer-profile"] });
      toast.success("About Developer profile updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      toast.error("Developer name is required.");
      return;
    }
    save.mutate();
  }

  return (
    <AppPage
      title="Site & Developer Content"
      intro="Changes saved here appear dynamically on the public About page without redeploying."
      action={
        <Button asChild variant="outline" size="sm">
          <Link to="/about">
            View Public About Page <ExternalLink className="ml-1.5 size-4" />
          </Link>
        </Button>
      }
    >
      <form onSubmit={onSubmit} className="grid gap-6">
        <Panel title="About Developer Profile" intro="Initial founder profile defaults to Daemyn Zaccur.">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="dev-name">Full Name</Label>
              <Input
                id="dev-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="dev-role">Role Title</Label>
              <Input
                id="dev-role"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2 md:col-span-2">
              <Label htmlFor="dev-avatar">Avatar URL (optional)</Label>
              <Input
                id="dev-avatar"
                type="url"
                placeholder="https://…"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2 md:col-span-2">
              <Label htmlFor="dev-intro">Intro Line</Label>
              <Input
                id="dev-intro"
                value={intro}
                onChange={(e) => setIntro(e.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2 md:col-span-2">
              <Label htmlFor="dev-bio">Developer Bio</Label>
              <Textarea
                id="dev-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2 md:col-span-2">
              <Label htmlFor="dev-desc">Platform Description</Label>
              <Textarea
                id="dev-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="dev-mission">Mission</Label>
              <Textarea
                id="dev-mission"
                rows={3}
                value={mission}
                onChange={(e) => setMission(e.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="dev-vision">Vision</Label>
              <Textarea
                id="dev-vision"
                rows={3}
                value={vision}
                onChange={(e) => setVision(e.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="dev-email">Public Contact Email (optional)</Label>
              <Input
                id="dev-email"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="dev-phone">Public Contact Phone (optional)</Label>
              <Input
                id="dev-phone"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="bg-background/60"
              />
            </div>
          </div>
        </Panel>

        <Panel
          title="Social & Support Links"
          intro="Add external links displayed on the About page."
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSocialLinks((prev) => [...prev, { label: "", url: "" }])}
            >
              <Plus className="mr-1.5 size-4" /> Add Link
            </Button>
          }
        >
          {socialLinks.length === 0 ? (
            <p className="text-sm text-muted-foreground">No links added yet.</p>
          ) : (
            <div className="grid gap-3">
              {socialLinks.map((link, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                  <Input
                    placeholder="Label (e.g. GitHub)"
                    value={link.label}
                    onChange={(e) =>
                      setSocialLinks((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row)),
                      )
                    }
                    className="bg-background/60"
                  />
                  <Input
                    type="url"
                    placeholder="https://…"
                    value={link.url}
                    onChange={(e) =>
                      setSocialLinks((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, url: e.target.value } : row)),
                      )
                    }
                    className="bg-background/60"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Remove link"
                    onClick={() => setSocialLinks((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <div className="flex items-center gap-3">
          <Button type="submit" variant="hero" disabled={save.isPending || !configured}>
            <Save className="mr-1.5 size-4" />
            {save.isPending ? "Saving…" : "Save Content"}
          </Button>
          {!configured ? (
            <span className="text-xs text-muted-foreground">
              Connect Supabase to persist content edits.
            </span>
          ) : null}
        </div>
      </form>
    </AppPage>
  );
}
