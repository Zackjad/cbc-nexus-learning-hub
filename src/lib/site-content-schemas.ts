import { z } from "zod";

export const SUPPORT_KINDS = ["email", "phone", "whatsapp", "website"] as const;
export type SupportKind = (typeof SUPPORT_KINDS)[number];
export const SUPPORT_KIND_LABELS: Record<SupportKind, string> = {
  email: "Email",
  phone: "Phone",
  whatsapp: "WhatsApp",
  website: "Website link",
};

export type SupportLink = { id: string; kind: SupportKind; label: string; value: string };
export type SiteContent = {
  aboutIntro: string;
  aboutVision: string;
  developerBio: string;
  supportLinks: SupportLink[];
};

export const isSupportKind = (value: string): value is SupportKind =>
  (SUPPORT_KINDS as readonly string[]).includes(value);

const PHONE = /^\+?[0-9 ]{7,20}$/;

/** A support contact: the value must suit its kind, so the public page never links anywhere unsafe. */
export const supportLinkSchema = z
  .object({
    kind: z.enum(SUPPORT_KINDS, "Choose a type"),
    label: z.string().trim().min(1, "Enter a name for this contact").max(60),
    value: z.string().trim().min(3, "Enter the contact detail").max(200),
  })
  .superRefine((link, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", path: ["value"], message });
    if (link.kind === "email" && !z.email().safeParse(link.value).success) {
      fail("Enter a valid email address");
    }
    if ((link.kind === "phone" || link.kind === "whatsapp") && !PHONE.test(link.value)) {
      fail("Enter a phone number with digits only, for example +254 700 000000");
    }
    if (link.kind === "website" && !/^https:\/\/\S+$/.test(link.value)) {
      fail("Enter a full link starting with https://");
    }
  });

export const aboutSchema = z.object({
  aboutIntro: z.string().trim().min(1, "Write the introduction").max(600),
  aboutVision: z.string().trim().min(1, "Write the vision").max(2000),
  developerBio: z.string().trim().min(1, "Write the developer bio").max(1000),
});

/** Where a support contact opens. Built from the kind, never taken as typed. */
export function supportHref(kind: SupportKind, value: string): string {
  if (kind === "email") return `mailto:${value}`;
  if (kind === "phone") return `tel:${value.replace(/\s/g, "")}`;
  if (kind === "whatsapp") return `https://wa.me/${value.replace(/\D/g, "")}`;
  return value;
}
