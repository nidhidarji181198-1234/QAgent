"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/lib/auth/auth";
import { LOCKOUT_DURATION_MINUTES } from "@/lib/auth/constants";

export async function loginAction(_prevState: string | undefined, formData: FormData) {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      rememberMe: formData.get("rememberMe") === "on" ? "true" : "false",
      redirectTo: "/dashboard",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      const code = (error as { code?: string }).code;
      if (code === "account_locked") {
        return `Account temporarily locked after too many failed attempts. Try again in ${LOCKOUT_DURATION_MINUTES} minutes.`;
      }
      if (code === "too_many_attempts") {
        return "Too many login attempts. Please wait a few minutes and try again.";
      }
      return "Invalid email or password.";
    }
    throw error;
  }
}
