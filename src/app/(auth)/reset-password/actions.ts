"use server";

import { z } from "zod";
import { passwordSchema } from "@/lib/validations/auth";
import { resetPassword } from "@/lib/auth/password-reset";

const resetSchema = z.object({
  token: z.string().min(1),
  password: passwordSchema,
});

export async function resetPasswordAction(_prevState: string | undefined, formData: FormData) {
  const parsed = resetSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const result = await resetPassword(parsed.data.token, parsed.data.password);

  if (result === "EXPIRED") return "This reset link has expired. Request a new one.";
  if (result === "INVALID") return "This reset link isn't valid. It may have already been used.";
  return "OK";
}
