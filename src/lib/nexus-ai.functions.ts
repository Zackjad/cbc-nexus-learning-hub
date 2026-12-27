import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const aiRequestSchema = z.object({
  message: z.string().trim().min(1, "Enter a question first.").max(4000),
  grade: z.number().int().min(6).max(12).default(10),
  subject: z.string().trim().min(1).max(80).default("General CBC"),
  mode: z.enum(["chat", "summarize", "practice_quiz", "solve_equation"]).default("chat"),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(4000),
      }),
    )
    .max(12)
    .default([]),
});

export type NexusAiRequest = z.infer<typeof aiRequestSchema>;

export type NexusAiResponse =
  | { ok: true; reply: string; model: string }
  | { ok: false; error: string; code: "NOT_CONFIGURED" | "INVALID_INPUT" | "API_ERROR" };

const MODE_INSTRUCTIONS: Record<NexusAiRequest["mode"], string> = {
  chat: "Explain concepts clearly with Kenyan everyday examples, step-by-step reasoning, and an encouraging tone appropriate for the learner's grade.",
  summarize:
    "Provide a concise, well-structured revision summary using short headings and bullet points covering key CBC learning outcomes, formulas, and terms.",
  practice_quiz:
    "Generate 5 curriculum-aligned CBC practice questions (mix of short-answer and multiple choice) suited to the grade and subject, followed by a clearly separated Answer Key.",
  solve_equation:
    "Solve the equation or STEM problem step by step, stating the formula used, explaining every algebraic transformation, checking units, and giving the final answer clearly.",
};

function extractUpstreamError(err: unknown): { status?: number; detail: string } {
  const e = err as {
    message?: unknown;
    body?: unknown;
    statusCode?: unknown;
    status?: unknown;
    errorDetails?: unknown;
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
    "Conversation so far:",
    transcript,
    "",
    `Student's new question: ${data.message}`,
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
  model: "gemini-helium",
}));

/** Server-side NEXUS AI Study Assistant powered by Gemini (Interactions API). */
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

    const systemInstruction = [
      "You are NEXUS AI, a helpful Kenyan Competency-Based Curriculum (CBC) study assistant inside CBC NEXUS.",
      `Tailor your explanation precisely for a Grade ${data.grade} learner studying ${data.subject}.`,
      MODE_INSTRUCTIONS[data.mode],
      "Never invent facts or curriculum codes you are uncertain about. Keep formatting clean and readable without raw HTML.",
    ].join(" ");

    const input = buildInputText(data);

    let lastErr: unknown;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const interaction = await ai.interactions.create({
          model: "gemini-helium",
          input,
          system_instruction: systemInstruction,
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

        return { ok: true, reply, model: "gemini-helium" };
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
        error: "The configured Gemini model could not be reached right now.",
      };
    }

    if (status === 400 || upper.includes("INVALID_ARGUMENT")) {
      // Extract safe human-readable reason from Gemini JSON body (object or single-element array)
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
