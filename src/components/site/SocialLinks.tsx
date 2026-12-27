import {
  ExternalLink,
  Github,
  Globe,
  Instagram,
  Linkedin,
  Mail,
  MessageCircle,
  Phone,
  Youtube,
  type LucideIcon,
} from "lucide-react";

import type { DeveloperProfile } from "@/lib/platform-queries";
import { cn } from "@/lib/utils";

export type SocialLinkItem = { label: string; url: string };

export const SUPPORT_LINK_PRESETS: ReadonlyArray<{
  label: string;
  placeholder: string;
  icon: LucideIcon;
}> = [
  { label: "Instagram", placeholder: "https://instagram.com/yourhandle or @yourhandle", icon: Instagram },
  { label: "Email", placeholder: "mailto:support@yourdomain.com or support@yourdomain.com", icon: Mail },
  { label: "WhatsApp", placeholder: "https://wa.me/2547XXXXXXXX", icon: MessageCircle },
  { label: "YouTube", placeholder: "https://youtube.com/@yourchannel", icon: Youtube },
  { label: "GitHub", placeholder: "https://github.com/yourhandle", icon: Github },
  { label: "LinkedIn", placeholder: "https://linkedin.com/in/yourhandle", icon: Linkedin },
  { label: "Website", placeholder: "https://yourwebsite.com", icon: Globe },
];

/**
 * Normalizes and validates admin-entered social/support URLs so only safe schemes
 * (https:, http:, mailto:, tel:) are accepted and stored.
 */
export function normalizeSafeContactUrl(
  label: string,
  raw: string,
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  const lowerLabel = label.trim().toLowerCase();
  if (!trimmed) return { ok: false, error: "Enter a URL, email address, or handle." };

  if (lowerLabel === "instagram" || lowerLabel === "ig") {
    if (trimmed.startsWith("@")) {
      const handle = trimmed.slice(1).replace(/[^a-zA-Z0-9._]/g, "");
      if (!handle) return { ok: false, error: "Enter a valid Instagram handle." };
      return { ok: true, url: `https://instagram.com/${handle}` };
    }
  }

  if (lowerLabel === "email" || lowerLabel === "support email" || lowerLabel === "contact email") {
    const cleanEmail = trimmed.replace(/^mailto:/i, "").trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: true, url: `mailto:${cleanEmail}` };
    }
    return { ok: false, error: "Enter a valid email address (e.g. support@example.com)." };
  }

  if (trimmed.startsWith("mailto:")) {
    const emailPart = trimmed.slice(7).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailPart)) {
      return { ok: false, error: "Enter a valid mailto: email address." };
    }
    return { ok: true, url: `mailto:${emailPart}` };
  }

  if (trimmed.startsWith("tel:")) {
    const phonePart = trimmed.slice(4).trim();
    if (!/^[+0-9()\s-]{5,25}$/.test(phonePart)) {
      return { ok: false, error: "Enter a valid phone number." };
    }
    return { ok: true, url: `tel:${phonePart}` };
  }

  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return { ok: true, url: `mailto:${trimmed}` };
  }

  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: `Invalid link for "${label || "Support link"}".` };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, error: "Only https://, http://, mailto:, and tel: links are allowed." };
  }

  if (!parsed.hostname || !parsed.hostname.includes(".")) {
    return { ok: false, error: `Enter a full web address for "${label || "Support link"}".` };
  }

  return { ok: true, url: parsed.toString() };
}

/** Validates an already-stored link before rendering it into an anchor href. */
export function getSafeContactHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(trimmed)) return trimmed;
  if (/^tel:[+0-9()\s-]{5,25}$/i.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function getSupportLinkMeta(label: string, url: string): {
  icon: LucideIcon;
  toneClass: string;
} {
  const key = `${label} ${url}`.toLowerCase();
  if (key.includes("instagram")) return { icon: Instagram, toneClass: "text-pink-400" };
  if (key.includes("mailto:") || key.includes("email") || key.includes("mail")) {
    return { icon: Mail, toneClass: "text-lilac" };
  }
  if (key.includes("whatsapp") || key.includes("wa.me")) {
    return { icon: MessageCircle, toneClass: "text-emerald-accent" };
  }
  if (key.includes("tel:") || key.includes("phone") || key.includes("call")) {
    return { icon: Phone, toneClass: "text-emerald-accent" };
  }
  if (key.includes("youtube") || key.includes("youtu.be")) {
    return { icon: Youtube, toneClass: "text-red-400" };
  }
  if (key.includes("github")) return { icon: Github, toneClass: "text-foreground" };
  if (key.includes("linkedin")) return { icon: Linkedin, toneClass: "text-electric-blue" };
  if (key.startsWith("http")) return { icon: ExternalLink, toneClass: "text-cyan-accent" };
  return { icon: Globe, toneClass: "text-cyan-accent" };
}

export function SupportLinksRow({
  profile,
  className,
  compact = false,
}: {
  profile: Pick<DeveloperProfile, "contact_email" | "contact_phone" | "social_links">;
  className?: string;
  compact?: boolean;
}) {
  const items: Array<{ key: string; label: string; href: string; external: boolean }> = [];
  const seenHrefs = new Set<string>();

  if (profile.contact_email?.trim()) {
    const href = getSafeContactHref(`mailto:${profile.contact_email.trim()}`);
    if (href && !seenHrefs.has(href.toLowerCase())) {
      seenHrefs.add(href.toLowerCase());
      items.push({
        key: "contact-email",
        label: compact ? "Email" : profile.contact_email.trim(),
        href,
        external: false,
      });
    }
  }

  if (profile.contact_phone?.trim()) {
    const href = getSafeContactHref(`tel:${profile.contact_phone.trim()}`);
    if (href && !seenHrefs.has(href.toLowerCase())) {
      seenHrefs.add(href.toLowerCase());
      items.push({
        key: "contact-phone",
        label: compact ? "Call" : profile.contact_phone.trim(),
        href,
        external: false,
      });
    }
  }

  const rawLinks = Array.isArray(profile.social_links) ? profile.social_links : [];
  for (const link of rawLinks) {
    const label = link?.label?.trim();
    const href = getSafeContactHref(link?.url);
    if (!label || !href || seenHrefs.has(href.toLowerCase())) continue;
    seenHrefs.add(href.toLowerCase());
    items.push({
      key: `${label}-${href}`,
      label,
      href,
      external: href.startsWith("http"),
    });
  }

  if (items.length === 0) return null;

  return (
    <div className={cn("flex flex-wrap gap-2.5 text-sm", className)}>
      {items.map((item) => {
        const meta = getSupportLinkMeta(item.label, item.href);
        const Icon = meta.icon;
        return (
          <a
            key={item.key}
            href={item.href}
            {...(item.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border border-border bg-background/50 transition-colors hover:border-primary/50 hover:text-foreground",
              compact ? "px-2.5 py-1 text-xs text-muted-foreground" : "px-3 py-1.5",
            )}
          >
            <Icon className={cn("size-3.5 shrink-0", meta.toneClass)} aria-hidden />
            <span>{item.label}</span>
          </a>
        );
      })}
    </div>
  );
}
