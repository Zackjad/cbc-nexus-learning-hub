import { describe, expect, it } from "vitest";

import { aiRequestSchema } from "@/lib/nexus-ai.functions";

const request = {
  message: "Explain fractions.",
  grade: 7,
  subject: "Mathematics",
  mode: "chat",
  role: "tutor",
  modelChoice: "auto",
  history: [],
};

describe("NEXUS AI request validation", () => {
  it("accepts supported grade levels and teacher task modes", () => {
    const result = aiRequestSchema.safeParse({
      ...request,
      grade: 12,
      mode: "teacher_lesson_plan",
      difficulty: "hard",
    });

    expect(result.success).toBe(true);
  });

  it("rejects grades outside the CBC learning range", () => {
    expect(aiRequestSchema.safeParse({ ...request, grade: 5 }).success).toBe(false);
    expect(aiRequestSchema.safeParse({ ...request, grade: 13 }).success).toBe(false);
  });

  it("rejects unbounded document text and non-image data URLs", () => {
    expect(
      aiRequestSchema.safeParse({
        ...request,
        documentContext: "x".repeat(30_001),
      }).success,
    ).toBe(false);
    expect(
      aiRequestSchema.safeParse({
        ...request,
        imageDataUrl: "data:application/pdf;base64,ZmFrZQ==",
      }).success,
    ).toBe(false);
  });
});
