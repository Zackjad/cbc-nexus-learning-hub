import { describe, expect, it } from "vitest";

import { CBC_LEVELS, classSchema, gradeSchema } from "@/lib/learning-schemas";

describe("CBC marking", () => {
  it("uses the four CBC levels, highest first", () => {
    expect(CBC_LEVELS).toEqual(["EE", "ME", "AE", "BE"]);
  });

  it("rejects a mark that is not a CBC level", () => {
    expect(gradeSchema.safeParse({ level: "A", feedback: "" }).success).toBe(false);
    expect(gradeSchema.safeParse({ level: "ME", feedback: "" }).success).toBe(true);
  });
});

describe("classes", () => {
  it("accepts Grades 6 to 12 only", () => {
    const base = { name: "8 East Mathematics", subject: "Mathematics" };
    expect(classSchema.safeParse({ ...base, grade: 5 }).success).toBe(false);
    expect(classSchema.safeParse({ ...base, grade: 6 }).success).toBe(true);
    expect(classSchema.safeParse({ ...base, grade: 12 }).success).toBe(true);
    expect(classSchema.safeParse({ ...base, grade: 13 }).success).toBe(false);
  });
});
