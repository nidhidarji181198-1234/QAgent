import { z } from "zod";

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters")
  .regex(/[a-z]/, "Password must include a lowercase letter")
  .regex(/[A-Z]/, "Password must include an uppercase letter")
  .regex(/[0-9]/, "Password must include a number")
  .regex(/[^A-Za-z0-9]/, "Password must include a symbol");

export const registerSchema = z.object({
  name: z.string().min(1, "Name is required").max(120),
  orgName: z.string().min(1, "Organization name is required").max(120),
  email: z.string().email("Enter a valid email address"),
  password: passwordSchema,
});

export type RegisterInput = z.infer<typeof registerSchema>;
