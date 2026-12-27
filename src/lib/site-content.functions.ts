import { createClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";

import type { Database } from "@/integrations/supabase/types";
import { isSupportKind, type SiteContent, type SupportLink } from "@/lib/site-content-schemas";

/** Public website text that administrators manage. Readable by anyone. */
export const getSiteContent = createServerFn({ method: "GET" }).handler(
  async (): Promise<SiteContent> => {
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) throw new Error("Backend is not configured");
    const db = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
            headers.delete("Authorization");
          }
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
      },
    });
    const [settings, links] = await Promise.all([
      db.from("site_settings").select("about_intro, about_vision, developer_bio").maybeSingle(),
      db
        .from("support_links")
        .select("id, kind, label, value")
        .order("created_at")
        .order("id")
        .limit(50),
    ]);
    if (settings.error || links.error || !settings.data) {
      console.error("site content read failed", settings.error ?? links.error);
      throw new Error("Could not load site content");
    }
    const supportLinks: SupportLink[] = [];
    for (const l of links.data) {
      if (isSupportKind(l.kind)) supportLinks.push({ id: l.id, kind: l.kind, label: l.label, value: l.value });
    }
    return {
      aboutIntro: settings.data.about_intro,
      aboutVision: settings.data.about_vision,
      developerBio: settings.data.developer_bio,
      supportLinks,
    };
  },
);
