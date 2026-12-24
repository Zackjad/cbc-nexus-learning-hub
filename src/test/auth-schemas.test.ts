import { describe, expect, it } from "vitest";

import { registerSchema } from "@/lib/auth-schemas";

const base = { fullName: "Amina Wanjiru", email: "amina@example.com", password: "long-enough-1" };

describe("registration rules", () => {
  it("lets only students and teachers register, never administrators", () => {
    expect(registerSchema.safeParse({ ...base, accountType: "student", grade: 8 }).success).toBe(
      true,
    );
    expect(
      registerSchema.safeParse({ ...base, accountType: "teacher", school: "Moi Primary" }).success,
    ).toBe(true);
    expect(registerSchema.safeParse({ ...base, accountType: "admin", grade: 8 }).success).toBe(
      false,
    );
  });

  it("accepts students only in Grades 6 to 12", () => {
    for (const grade of [6, 12]) {
      expect(registerSchema.safeParse({ ...base, accountType: "student", grade }).success).toBe(
        true,
      );
    }
    for (const grade of [5, 13, undefined]) {
      expect(registerSchema.safeParse({ ...base, accountType: "student", grade }).success).toBe(
        false,
      );
    }
  });
});
