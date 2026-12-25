import { z } from "zod";

const trimmed = (min: number, max: number, label: string) =>
  z
    .string({ required_error: `${label} is required` })
    .trim()
    .min(min, `${label} must be at least ${min} character${min === 1 ? "" : "s"}`)
    .max(max, `${label} must be at most ${max} characters`);

export const emailSchema = z.string().trim().toLowerCase().email("Invalid email address").max(254);

export const signupSchema = z.object({
  name: trimmed(1, 80, "Name"),
  email: emailSchema,
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(128),
});

export const boardCreateSchema = z.object({
  title: trimmed(1, 100, "Title"),
  withDefaultColumns: z.boolean().optional().default(true),
});

export const boardUpdateSchema = z.object({
  title: trimmed(1, 100, "Title"),
});

export const memberAddSchema = z.object({ email: emailSchema });

export const columnCreateSchema = z.object({
  boardId: z.string().min(1),
  title: trimmed(1, 60, "Title"),
});

export const columnUpdateSchema = z
  .object({
    title: trimmed(1, 60, "Title").optional(),
    position: z.number().int().min(0).optional(),
  })
  .refine((v) => v.title !== undefined || v.position !== undefined, {
    message: "Nothing to update",
  });

export const cardCreateSchema = z.object({
  columnId: z.string().min(1),
  title: trimmed(1, 200, "Title"),
  description: z.string().trim().max(2000).optional().default(""),
});

export const cardUpdateSchema = z
  .object({
    title: trimmed(1, 200, "Title").optional(),
    description: z.string().trim().max(2000).optional(),
  })
  .refine((v) => v.title !== undefined || v.description !== undefined, {
    message: "Nothing to update",
  });

export const cardMoveSchema = z.object({
  toColumnId: z.string().min(1),
  toIndex: z.number().int().min(0),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type CardMoveInput = z.infer<typeof cardMoveSchema>;
