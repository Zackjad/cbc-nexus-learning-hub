import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const NEXUS_MODELS = {
  helium: "gemini-helium",
  flashLite: "gemini-3.5-flash-lite",
} as const;

export type NexusModelId = (typeof NEXUS_MODELS)[keyof typeof NEXUS_MODELS];
export type NexusModelChoice = "auto" | NexusModelId;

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
    .enum(["auto", "gemini-helium", "gemini-3.5-flash-lite"])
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
  | { ok: true; reply: string; model: NexusModelId; thinkingLevel?: "high" | "minimal" }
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

function resolveModelAndThinking(data: NexusAiRequest): {
  model: NexusModelId;
  thinkingLevel?: "high" | "minimal";
} {
  if (data.modelChoice === NEXUS_MODELS.flashLite) {
    return { model: NEXUS_MODELS.flashLite, thinkingLevel: "minimal" };
  }
  if (data.modelChoice === NEXUS_MODELS.helium) {
    if (data.role === "deep_reasoning" || data.mode === "solve_equation") {
      return { model: NEXUS_MODELS.helium, thinkingLevel: "high" };
    }
    return { model: NEXUS_MODELS.helium };
  }
  // Auto routing across supported free-tier models
  if (data.role === "fast_helper" || data.mode === "summarize") {
    return { model: NEXUS_MODELS.flashLite, thinkingLevel: "minimal" };
  }
  if (data.role === "deep_reasoning" || data.mode === "solve_equation") {
    return { model: NEXUS_MODELS.helium, thinkingLevel: "high" };
  }
  return { model: NEXUS_MODELS.helium };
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

function buildInputText(data: NexusAiRequest): string {
  const cleanHistory = data.history
    .map((m) => ({ role: m.role, content: m.content.trim() }))
    .filter((m) => m.content.length > 0);

  if (cleanHistory.length === 0) return data.message;

  const transcript = cleanHistory
    .map((m) => `${m.role === "assistant" ? "NEXUS AI" : "Student"}: ${m.content}`)
    .join("\n\n");

  return [
    "Conversation history:",
    transcript,
    "",
    `Student's latest message: ${data.message}`,
  ].join("\n");
}

function isRetryableStatus(status: number | undefined, detail: string): boolean {
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  return detail.includes("UNAVAILABLE") || detail.includes("DEADLINE_EXCEEDED");
}

function readInteractionReply(interaction: {
  output_text?: string | undefined;
  steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }> | undefined;
}): string {
  if (typeof interaction.output_text === "string" && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const chunks: string[] = [];
  for (const step of interaction.steps ?? []) {
    if (step?.type === "model_output" && Array.isArray(step.content)) {
      for (const block of step.content) {
        if (block?.type === "text" && typeof block.text === "string") {
          chunks.push(block.text);
        }
      }
    }
  }
  return chunks.join("").trim();
}

/** Reports whether Gemini is configured on the server without ever exposing the API key. */
export const getNexusAiStatus = createServerFn({ method: "GET" }).handler(async () => ({
  configured: Boolean(process.env["GEMINI_API_KEY"]?.trim()),
  model: NEXUS_MODELS.helium,
  availableModels: [NEXUS_MODELS.helium, NEXUS_MODELS.flashLite],
}));

/** Server-side multi-turn NEXUS AI chatbot powered by Gemini (Interactions API). */
export const askNexusAi = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => aiRequestSchema.parse(raw))
  .handler(async ({ data }): Promise<NexusAiResponse> => {
    const apiKey = process.env["GEMINI_API_KEY"]?.trim();
    if (!apiKey) {
      return {
        ok: false,
        code: "NOT_CONFIGURED",
        error:
          "NEXUS AI is not configured yet. Add GEMINI_API_KEY in Settings > Secrets to enable live AI tutoring.",
      };
    }

    const { GoogleGenAI } = await import("@google/genai");
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });

    const { model, thinkingLevel } = resolveModelAndThinking(data);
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

    const input = buildInputText(data);

    let lastErr: unknown;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const interaction = await ai.interactions.create({
          model,
          input,
          system_instruction: systemInstruction,
          ...(thinkingLevel ? { generation_config: { thinking_level: thinkingLevel } } : {}),
          store: false,
        });

        const reply = readInteractionReply(
          interaction as {
            output_text?: string | undefined;
            steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }> | undefined;
          },
        );
        if (!reply) {
          return {
            ok: false,
            code: "API_ERROR",
            error: "NEXUS AI returned an empty response. Please try rephrasing your question.",
          };
        }

        return thinkingLevel
          ? { ok: true, reply, model, thinkingLevel }
          : { ok: true, reply, model };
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
      upper.includes("API_KEY_INVALID") ||
      upper.includes("API KEY NOT VALID") ||
      upper.includes("PERMISSION_DENIED") ||
      upper.includes("UNAUTHENTICATED")
    ) {
      return {
        ok: false,
        code: "API_ERROR",
        error:
          "The Gemini API key could not be validated. Please check GEMINI_API_KEY in Settings > Secrets.",
      };
    }

    if (status === 429 || upper.includes("RESOURCE_EXHAUSTED")) {
      return {
        ok: false,
        code: "API_ERROR",
        error:
          "NEXUS AI has reached its rate or quota limit. Please wait a moment or check your key tier in Settings > Secrets.",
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
          : "NEXUS AI could not process that request. Please check GEMINI_API_KEY in Settings > Secrets or try rephrasing your question.",
      };
    }

    return {
      ok: false,
      code: "API_ERROR",
      error: "Could not reach NEXUS AI right now. Please try again shortly.",
    };
  });
