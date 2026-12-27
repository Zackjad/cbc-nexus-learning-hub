import { z } from "zod";

/** CBC four-level grading, highest first. */
export const CBC_LEVELS = ["EE", "ME", "AE", "BE"] as const;
export type CbcLevel = (typeof CBC_LEVELS)[number];
export const CBC_LEVEL_LABELS: Record<CbcLevel, string> = {
  EE: "Exceeding Expectations",
  ME: "Meeting Expectations",
  AE: "Approaching Expectations",
  BE: "Below Expectations",
};

const grade = z.number("Choose a grade").int().min(6, "Choose a grade").max(12, "Choose a grade");

export const classSchema = z.object({
  name: z.string().trim().min(2, "Enter a class name").max(80),
  subject: z.string().trim().min(2, "Enter the subject").max(60),
  grade,
});

export const lessonSchema = z.object({
  title: z.string().trim().min(2, "Enter a title").max(120),
  content: z.string().trim().min(1, "Write the lesson notes").max(20000),
});

export const assignmentSchema = z.object({
  title: z.string().trim().min(2, "Enter a title").max(120),
  instructions: z.string().trim().min(1, "Write the instructions").max(10000),
});

export const answerSchema = z.object({
  answer: z.string().trim().min(1, "Write your answer first").max(10000),
});

export const gradeSchema = z.object({
  level: z.enum(CBC_LEVELS, "Choose a level"),
  feedback: z.string().trim().max(2000),
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  grade: grade.optional(),
  school: z.string().trim().max(120).optional(),
  bio: z.string().trim().max(300, "Keep your bio under 300 characters").optional(),
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID.test(value);
