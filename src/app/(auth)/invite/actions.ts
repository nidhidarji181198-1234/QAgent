"use server";

import { z } from "zod";
import { AuthError } from "next-auth";
import { signIn } from "@/lib/auth/auth";
import { passwordSchema } from "@/lib/validations/auth";
import { acceptInviteAsNewUser } from "@/lib/workspace/invites";

const acceptSchema = z.object({
  token: z.string().min(1),
  name: z.string().min(1, "Name is required").max(120),
  password: passwordSchema,
});

export async function acceptInviteNewUserAction(_prevState: string | undefined, formData: FormData) {
  const parsed = acceptSchema.safeParse({
    token: formData.get("token"),
    name: formData.get("name"),
    password: formData.get("password"),
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const result = await acceptInviteAsNewUser(parsed.data.token, {
    name: parsed.data.name,
    password: parsed.data.password,
  });

  if (result === "INVALID") return "This invite isn't valid. It may have already been used.";
  if (result === "EXPIRED") return "This invite has expired. Ask your workspace admin to send a new one.";
  if (result === "EMAIL_MISMATCH") return "An account with that email already exists. Please sign in instead.";

  try {
    await signIn("credentials", {
      email: result.email,
      password: parsed.data.password,
      redirectTo: "/dashboard",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return "Account created, but sign-in failed. Try signing in manually.";
    }
    throw error;
  }
}
