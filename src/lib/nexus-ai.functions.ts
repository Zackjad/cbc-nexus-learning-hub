import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const NEXUS_MODELS = {
  helium: "gemini-helium",
  flashLite: "gemini-3.1-flash-lite",
} as const;

export type NexusModelId = (typeof NEXUS_MODELS)[keyof typeof NEXUS_MODELS];
export type NexusModelChoice = "auto" | NexusModelId;

const LOVABLE_GATEWAY_MODELS: Record<NexusModelId, string> = {
  [NEXUS_MODELS.helium]: "google/gemini-helium",
  [NEXUS_MODELS.flashLite]: "google/gemini-3.1-flash-lite",
};

export type NexusRoleId = "tutor" | "deep_reasoning" | "exam_coach" | "fast_helper" | "custom";

export const NEXUS_ROLES: ReadonlyArray<{
  id: NexusRoleId;
  label: string;
  description: string;
  recommendedModel: NexusModelId;
}> = [
  {
    id: "tutor",
    label: "CBC Study Tutor",
    description: "Clear Kenyan CBC explanations with everyday examples.",
    recommendedModel: NEXUS_MODELS.helium,
  },
  {
    id: "deep_reasoning",
    label: "Deep Reasoning Coach",
    description: "Step-by-step proofs, STEM logic, and thorough breakdowns.",
    recommendedModel: NEXUS_MODELS.helium,
  },
  {
    id: "exam_coach",
    label: "Interactive Exam Coach",
    description: "Socratic hints, practice questions, and CBC rubric feedback.",
    recommendedModel: NEXUS_MODELS.helium,
  },
  {
    id: "fast_helper",
    label: "Quick Flash Helper",
    description: "Fast definitions, flashcards, and concise revision checks.",
    recommendedModel: NEXUS_MODELS.flashLite,
  },
  {
    id: "custom",
    label: "Custom Role",
    description: "Set your own system instruction for the chatbot.",
    recommendedModel: NEXUS_MODELS.helium,
  },
];

const aiRequestSchema = z.object({
  message: z.string().trim().min(1, "Enter a question first.").max(4000),
  grade: z.number().int().min(6).max(12).default(10),
  subject: z.string().trim().min(1).max(80).default("General CBC"),
  mode: z.enum(["chat", "summarize", "practice_quiz", "solve_equation"]).default("chat"),
  role: z
    .enum(["tutor", "deep_reasoning", "exam_coach", "fast_helper", "custom"])
    .default("tutor"),
  customSystemInstruction: z.string().trim().max(1200).optional(),
  modelChoice: z
    .enum(["auto", "gemini-helium", "gemini-3.1-flash-lite"])
    .default("auto"),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(4000),
      }),
    )
    .max(24)
    .default([]),
});

export type NexusAiRequest = z.infer<typeof aiRequestSchema>;

export type NexusAiResponse =
  | { ok: true; reply: string; model: NexusModelId }
  | { ok: false; error: string; code: "NOT_CONFIGURED" | "INVALID_INPUT" | "API_ERROR" };

const ROLE_INSTRUCTIONS: Record<Exclude<NexusRoleId, "custom">, string> = {
  tutor:
    "Act as a patient, encouraging Kenyan CBC tutor. Use relatable Kenyan everyday examples, check understanding gently, and structure answers clearly.",
  deep_reasoning:
    "Act as a deep-reasoning STEM and academic mentor. Break complex problems into logical first-principles steps, verify intermediate assumptions, highlight common pitfalls, and summarize the final insight.",
  exam_coach:
    "Act as an interactive CBC exam coach using the Socratic method. Provide structured hints, mark student answers constructively using CBC achievement levels (EE, ME, AE, BE) when appropriate, and suggest one follow-up challenge.",
  fast_helper:
    "Act as a rapid revision helper. Keep answers crisp, direct, easy to scan, and focused on key facts, definitions, formulas, and quick recall cues.",
};

const MODE_INSTRUCTIONS: Record<NexusAiRequest["mode"], string> = {
  chat: "Respond naturally as part of the ongoing multi-turn conversation, referencing prior context when relevant.",
  summarize:
    "Provide a concise, well-structured revision summary using short headings and bullet points covering key CBC learning outcomes, formulas, and terms.",
  practice_quiz:
    "Generate 5 curriculum-aligned CBC practice questions (mix of short-answer and multiple choice) suited to the grade and subject, followed by a clearly separated Answer Key.",
  solve_equation:
    "Solve the equation or STEM problem step by step, stating the formula used, explaining every algebraic transformation, checking units, and giving the final answer clearly.",
};

function resolveModel(data: NexusAiRequest): NexusModelId {
  if (data.modelChoice === NEXUS_MODELS.flashLite) {
    return NEXUS_MODELS.flashLite;
  }
  if (data.modelChoice === NEXUS_MODELS.helium) {
    return NEXUS_MODELS.helium;
  }
  if (data.role === "fast_helper" || data.mode === "summarize") {
    return NEXUS_MODELS.flashLite;
  }
  return NEXUS_MODELS.helium;
}

class LovableGatewayError extends Error {
  constructor(
    readonly statusCode: number,
    readonly body: string,
  ) {
    super(`Lovable AI gateway returned ${statusCode}.`);
  }
}

function extractUpstreamError(err: unknown): { status?: number; detail: string } {
  const e = err as {
    message?: unknown;
    body?: unknown;
    statusCode?: unknown;
    status?: unknown;
  } | null;

  const status =
    typeof e?.statusCode === "number"
      ? e.statusCode
      : typeof e?.status === "number"
        ? e.status
        : undefined;

  const parts: string[] = [];
  if (typeof e?.body === "string" && e.body.trim()) {
    parts.push(e.body.trim());
  } else if (e?.body && typeof e.body === "object") {
    try {
      parts.push(JSON.stringify(e.body));
    } catch {
      // ignore serialization error
    }
  }
  if (typeof e?.message === "string" && e.message.trim()) {
    parts.push(e.message.trim());
  }
  const detail = parts.join(" | ").slice(0, 1200) || String(err);
  return status !== undefined ? { status, detail } : { detail };
}

type GatewayMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

function buildMessages(data: NexusAiRequest, systemInstruction: string): GatewayMessage[] {
  return [
    { role: "system", content: systemInstruction },
    ...data.history
      .map((message) => ({ role: message.role, content: message.content.trim() }))
      .filter((message) => message.content.length > 0),
    { role: "user", content: data.message },
  ];
}

function isRetryableStatus(status: number | undefined, detail: string): boolean {
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  return detail.includes("UNAVAILABLE") || detail.includes("DEADLINE_EXCEEDED");
}

function readChatCompletionReply(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices)) return "";
  const message = (choices[0] as { message?: unknown } | undefined)?.message;
  if (!message || typeof message !== "object") return "";
  const content = (message as { content?: unknown }).content;
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";
  return content
    .filter(
      (block): block is { type: "text"; text: string } =>
        Boolean(block) &&
        typeof block === "object" &&
        (block as { type?: unknown }).type === "text" &&
        typeof (block as { text?: unknown }).text === "string",
    )
    .map((block) => block.text)
    .join("")
    .trim();
}

/** Reports whether Lovable's AI gateway is configured without exposing its key. */
export const getNexusAiStatus = createServerFn({ method: "GET" }).handler(async () => ({
  configured: Boolean(process.env["LOVABLE_API_KEY"]?.trim()),
  model: NEXUS_MODELS.helium,
  availableModels: [NEXUS_MODELS.helium, NEXUS_MODELS.flashLite],
}));

/** Server-side multi-turn NEXUS AI chatbot powered by Gemini through Lovable's AI gateway. */
export const askNexusAi = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => aiRequestSchema.parse(raw))
  .handler(async ({ data }): Promise<NexusAiResponse> => {
    const apiKey = process.env["LOVABLE_API_KEY"]?.trim();
    if (!apiKey) {
      return {
        ok: false,
        code: "NOT_CONFIGURED",
        error:
          "NEXUS AI is not configured for this server. Enable Lovable's AI Gateway for this project.",
      };
    }

    const model = resolveModel(data);
    const rolePrompt =
      data.role === "custom" && data.customSystemInstruction?.trim()
        ? `User-defined role instructions: ${data.customSystemInstruction.trim()}`
        : ROLE_INSTRUCTIONS[data.role === "custom" ? "tutor" : data.role];

    const systemInstruction = [
      "You are NEXUS AI, a Kenyan Competency-Based Curriculum (CBC) learning assistant inside CBC NEXUS.",
      `Tailor your response for a Grade ${data.grade} learner studying ${data.subject}.`,
      rolePrompt,
      MODE_INSTRUCTIONS[data.mode],
      "Never invent facts or curriculum codes you are uncertain about. Keep formatting clean and readable without raw HTML.",
    ].join(" ");

    const messages = buildMessages(data, systemInstruction);

    let lastErr: unknown;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: LOVABLE_GATEWAY_MODELS[model],
            messages,
          }),
        });

        const responseBody = await response.text();
        if (!response.ok) {
          throw new LovableGatewayError(response.status, responseBody);
        }

        let payload: unknown;
        try {
          payload = JSON.parse(responseBody);
        } catch {
          throw new Error("Lovable AI gateway returned an invalid response.");
        }

        const reply = readChatCompletionReply(payload);
        if (!reply) {
          return {
            ok: false,
            code: "API_ERROR",
            error: "NEXUS AI returned an empty response. Please try rephrasing your question.",
          };
        }

        return { ok: true, reply, model };
      } catch (err) {
        lastErr = err;
        const { status, detail } = extractUpstreamError(err);
        if (attempt === 0 && isRetryableStatus(status, detail)) {
          await new Promise((r) => setTimeout(r, 600));
          continue;
        }
        break;
      }
    }

    const { status, detail } = extractUpstreamError(lastErr);
    const upper = detail.toUpperCase();
    console.error("[NEXUS AI] Upstream error:", status ?? "unknown", detail);

    if (
      status === 403 ||
      status === 401 ||
      upper.includes("API_KEY_INVALID") ||
      upper.includes("API KEY NOT VALID") ||
      upper.includes("PERMISSION_DENIED") ||
      upper.includes("UNAUTHENTICATED")
    ) {
      return {
        ok: false,
        code: "API_ERROR",
        error:
          "Lovable's AI Gateway rejected the request. Check that the gateway is enabled for this project.",
      };
    }

    if (status === 402 || status === 429 || upper.includes("RESOURCE_EXHAUSTED")) {
      return {
        ok: false,
        code: "API_ERROR",
        error:
          "NEXUS AI has reached its usage or quota limit. Please wait or check the project's AI Gateway usage.",
      };
    }

    if (status === 404 || upper.includes("NOT_FOUND")) {
      return {
        ok: false,
        code: "API_ERROR",
        error: `The Gemini model "${model}" could not be reached right now.`,
      };
    }

    if (status === 400 || upper.includes("INVALID_ARGUMENT")) {
      let reason = "";
      try {
        const rawBody = (lastErr as { body?: unknown } | null)?.body;
        if (typeof rawBody === "string" && rawBody.trim()) {
          const parsed = JSON.parse(rawBody) as
            | { error?: { message?: string } }
            | Array<{ error?: { message?: string } }>;
          const item = Array.isArray(parsed) ? parsed[0] : parsed;
          if (typeof item?.error?.message === "string") {
            reason = item.error.message.trim();
          }
        }
      } catch {
        // ignore JSON parse errors
      }
      return {
        ok: false,
        code: "API_ERROR",
        error: reason
          ? `NEXUS AI request error: ${reason}`
          : "NEXUS AI could not process that request. Please try rephrasing your question.",
      };
    }

    return {
      ok: false,
      code: "API_ERROR",
      error: "Could not reach NEXUS AI right now. Please try again shortly.",
    };
  });
