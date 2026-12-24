import { z } from "zod";

export const GRADES = [6, 7, 8, 9, 10, 11, 12] as const;

// Only students and teachers may register themselves; administrators are created separately.
export const ACCOUNT_TYPES = ["student", "teacher"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

const email = z.email("Enter a valid email address").max(254);
const password = z.string().min(8, "Use at least 8 characters").max(256);

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password").max(256),
});

export const registerSchema = z
  .object({
    accountType: z.enum(ACCOUNT_TYPES, "Choose Student or Teacher"),
    fullName: z.string().trim().min(2, "Enter your full name").max(100),
    email,
    password,
    grade: z.number().int().optional(),
    school: z.string().trim().max(120).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.accountType === "student") {
      if (value.grade === undefined || value.grade < 6 || value.grade > 12) {
        ctx.addIssue({ code: "custom", path: ["grade"], message: "Choose your grade (6 to 12)" });
      }
    } else if (!value.school || value.school.length < 2) {
      ctx.addIssue({ code: "custom", path: ["school"], message: "Enter the name of your school" });
    }
  });
export type RegisterInput = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "The two passwords do not match",
  });

export type FieldErrors = Record<string, string>;

/** First message per field, keyed by field name. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}
