import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ExternalLink, ImagePlus, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { AppPage, Panel } from "@/components/app/parts";
import {
  normalizeSafeContactUrl,
  SUPPORT_LINK_PRESETS,
  SupportLinksRow,
} from "@/components/site/SocialLinks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { uploadAboutAvatar } from "@/lib/avatar";
import { appHead } from "@/lib/app-head";
import {
  developerProfileQuery,
  dynamicDb,
  INITIAL_DEVELOPER_PROFILE,
} from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/admin/content")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "About & Support Content",
      "Manage the About section, developer profile, contact email, Instagram, and support links.",
    ),
  component: AdminContentPage,
});

function AdminContentPage() {
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();
  const avatarInputRef = useRef<HTMLInputElement>(null);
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
  const [formError, setFormError] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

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
    mutationFn: async (validated: {
      cleanEmail: string | null;
      cleanPhone: string | null;
      cleanAvatar: string | null;
      cleanLinks: { label: string; url: string }[];
    }) => {
      if (!configured) {
        throw new Error("Connect Supabase to save changes to the About section and support links.");
      }

      const { error } = await dynamicDb()
        .from("developer_profile")
        .update({
          name: name.trim(),
          role_title: roleTitle.trim(),
          avatar_url: validated.cleanAvatar,
          intro: intro.trim(),
          bio: bio.trim(),
          description: description.trim(),
          mission: mission.trim(),
          vision: vision.trim(),
          contact_email: validated.cleanEmail,
          contact_phone: validated.cleanPhone,
          social_links: validated.cleanLinks,
          updated_at: new Date().toISOString(),
        })
        .eq("id", true);

      if (error) throw new Error(error.message ?? "Could not update About & support content.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["developer-profile"] });
      toast.success("About section and support links updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function addPresetLink(label: string) {
    setFormError(null);
    setSocialLinks((prev) => [...prev, { label, url: "" }]);
  }

  async function onAvatarUpload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (!configured) {
      toast.error("Connect Supabase to upload the About profile picture.");
      return;
    }

    setUploadingAvatar(true);
    try {
      setAvatarUrl(await uploadAboutAvatar(file));
      toast.success("Photo uploaded. Save About & Support Content to publish it.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload the About photo.");
    } finally {
      setUploadingAvatar(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError("Developer / founder name is required.");
      return;
    }

    const cleanEmail = contactEmail.trim() || null;
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError("Enter a valid public contact email address.");
      return;
    }

    const cleanPhone = contactPhone.trim() || null;
    if (cleanPhone && !/^[+0-9()\s-]{5,25}$/.test(cleanPhone)) {
      setFormError("Enter a valid public contact phone number.");
      return;
    }

    let cleanAvatar: string | null = null;
    if (avatarUrl.trim()) {
      const checkedAvatar = normalizeSafeContactUrl("Avatar", avatarUrl);
      if (!checkedAvatar.ok || !checkedAvatar.url.startsWith("http")) {
        setFormError("Avatar URL must be a valid https:// or http:// image link.");
        return;
      }
      cleanAvatar = checkedAvatar.url;
    }

    const cleanLinks: { label: string; url: string }[] = [];
    for (const row of socialLinks) {
      const label = row.label.trim();
      const rawUrl = row.url.trim();
      if (!label && !rawUrl) continue;
      if (!label) {
        setFormError("Each support/social link needs a label (for example, Instagram or Email).");
        return;
      }
      const checked = normalizeSafeContactUrl(label, rawUrl);
      if (!checked.ok) {
        setFormError(checked.error);
        return;
      }
      cleanLinks.push({ label, url: checked.url });
    }

    save.mutate({ cleanEmail, cleanPhone, cleanAvatar, cleanLinks });
  }

  const previewLinks = socialLinks
    .map((row) => {
      const label = row.label.trim();
      if (!label || !row.url.trim()) return null;
      const checked = normalizeSafeContactUrl(label, row.url);
      return checked.ok ? { label, url: checked.url } : null;
    })
    .filter((item): item is { label: string; url: string } => item !== null);

  return (
    <AppPage
      title="About & Support Content"
      intro="Edit the public About section, mission, vision, founder bio, and contact/support links (Instagram, Email, WhatsApp, etc.). Updates appear on About, Contact, Help Centre, and the site footer."
      action={
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/about">
              About Page <ExternalLink className="ml-1.5 size-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/contact">
              Contact Page <ExternalLink className="ml-1.5 size-4" />
            </Link>
          </Button>
        </div>
      }
    >
      <form onSubmit={onSubmit} className="grid gap-6">
        <Panel
          title="About Section"
          intro="Customize the main CBC NEXUS description, vision, and mission displayed on the public About page."
        >
          <div className="grid gap-4 md:grid-cols-2">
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
              <Label htmlFor="dev-vision">Our Vision</Label>
              <Textarea
                id="dev-vision"
                rows={3}
                value={vision}
                onChange={(e) => setVision(e.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="dev-mission">Our Mission</Label>
              <Textarea
                id="dev-mission"
                rows={3}
                value={mission}
                onChange={(e) => setMission(e.target.value)}
                className="bg-background/60"
              />
            </div>
          </div>
        </Panel>

        <Panel title="Developer / Founder Profile" intro="Displayed inside the About section card.">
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
            <div className="grid gap-3 md:col-span-2">
              <Label>Developer profile picture</Label>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(event) => void onAvatarUpload(event)}
              />
              <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-background/40 p-4">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={`${name || "Developer"} profile preview`}
                    className="size-20 rounded-full border border-border object-cover shadow-glow"
                  />
                ) : (
                  <div
                    aria-hidden
                    className="grid size-20 place-items-center rounded-full bg-gradient-brand font-display text-2xl font-bold shadow-glow"
                  >
                    {name.trim().split(/\s+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join("").toUpperCase() || "?"}
                  </div>
                )}
                <div className="grid gap-2">
                  <p className="max-w-lg text-xs text-muted-foreground">
                    Upload a JPG, PNG, or WebP under 5 MB. It will be cropped to a square for the public About profile.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!configured || uploadingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                  >
                    <ImagePlus className="mr-1.5 size-4" />
                    {uploadingAvatar ? "Uploading…" : avatarUrl ? "Replace picture" : "Upload picture"}
                  </Button>
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="dev-avatar">Or use an image URL</Label>
                <Input
                  id="dev-avatar"
                  type="url"
                  placeholder="https://…"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  className="bg-background/60"
                />
              </div>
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
          </div>
        </Panel>

        <Panel
          title="Contact & Support Links"
          intro="Add email, phone, Instagram, WhatsApp, and other links shown on About, Contact, Help Centre, and Footer."
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => addPresetLink("")}
            >
              <Plus className="mr-1.5 size-4" /> Custom Link
            </Button>
          }
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="dev-email">Contact / Support Email</Label>
              <Input
                id="dev-email"
                type="email"
                placeholder="support@cbcnexus.org"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="dev-phone">Contact / Support Phone (optional)</Label>
              <Input
                id="dev-phone"
                placeholder="+254 7XX XXX XXX"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="bg-background/60"
              />
            </div>
          </div>

          <div className="mt-5 grid gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Quick-add support &amp; social channels:
            </span>
            <div className="flex flex-wrap gap-2">
              {SUPPORT_LINK_PRESETS.map((preset) => (
                <Button
                  key={preset.label}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-lg text-xs"
                  onClick={() => addPresetLink(preset.label)}
                >
                  <preset.icon className="mr-1.5 size-3.5" aria-hidden />+ {preset.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="mt-4">
            {socialLinks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No extra social or support links added yet. Click <strong>+ Instagram</strong> or{" "}
                <strong>+ Email</strong> above to add one.
              </p>
            ) : (
              <div className="grid gap-3">
                {socialLinks.map((link, idx) => {
                  const preset = SUPPORT_LINK_PRESETS.find(
                    (p) => p.label.toLowerCase() === link.label.trim().toLowerCase(),
                  );
                  return (
                    <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                      <Input
                        placeholder="Label (e.g. Instagram, Email)"
                        value={link.label}
                        onChange={(e) =>
                          setSocialLinks((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, label: e.target.value } : row,
                            ),
                          )
                        }
                        className="bg-background/60"
                      />
                      <Input
                        type="text"
                        placeholder={preset?.placeholder ?? "https://… or mailto:…"}
                        value={link.url}
                        onChange={(e) =>
                          setSocialLinks((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, url: e.target.value } : row,
                            ),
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
                  );
                })}
              </div>
            )}
          </div>
        </Panel>

        <Panel
          title="Live Preview"
          intro="How your contact and support links will appear across About, Contact, and Help."
        >
          <div className="grid gap-3 rounded-2xl border border-border bg-background/40 p-5">
            <p className="text-sm text-muted-foreground">{description || "No description yet."}</p>
            <SupportLinksRow
              profile={{
                contact_email: contactEmail.trim() || null,
                contact_phone: contactPhone.trim() || null,
                social_links: previewLinks,
              }}
            />
            {!contactEmail.trim() && !contactPhone.trim() && previewLinks.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Add an email address, Instagram link, or other channel above to preview it here.
              </p>
            ) : null}
          </div>
        </Panel>

        {formError ? (
          <p
            role="alert"
            className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
          >
            {formError}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="hero" disabled={save.isPending || !configured}>
            <Save className="mr-1.5 size-4" />
            {save.isPending ? "Saving…" : "Save About & Support Content"}
          </Button>
          {!configured ? (
            <span className="text-xs text-muted-foreground">
              Connect Supabase to persist content edits for all visitors.
            </span>
          ) : null}
        </div>
      </form>
    </AppPage>
  );
}
