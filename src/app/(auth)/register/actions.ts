"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { AuthError } from "next-auth";
import { Prisma, OrgRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { signIn } from "@/lib/auth/auth";
import { registerSchema } from "@/lib/validations/auth";
import { registerRateLimiter } from "@/lib/rate-limit";
import { sendVerificationEmail } from "@/lib/auth/email-verification";

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function registerAction(_prevState: string | undefined, formData: FormData) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rateLimit = await registerRateLimiter.check(`register:${ip}`);
  if (!rateLimit.allowed) {
    return "Too many sign-up attempts. Please wait a while and try again.";
  }

  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    orgName: formData.get("orgName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return parsed.error.issues[0]?.message ?? "Invalid input.";
  }

  const { name, orgName, email, password } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return "An account with that email already exists.";
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const baseSlug = slugify(orgName) || "workspace";

  let createdUser: { id: string; email: string; name: string | null };

  try {
    createdUser = await prisma.$transaction(async (tx) => {
      let slug = baseSlug;
      for (let attempt = 0; await tx.organization.findUnique({ where: { slug } }); attempt++) {
        slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
        if (attempt > 5) throw new Error("Could not allocate a unique workspace slug.");
      }

      const org = await tx.organization.create({ data: { name: orgName, slug } });
      const user = await tx.user.create({ data: { name, email, passwordHash } });
      await tx.membership.create({
        data: { userId: user.id, orgId: org.id, role: OrgRole.OWNER },
      });
      return user;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return "An account with that email already exists.";
    }
    throw error;
  }

  // Best-effort — never blocks sign-in/account creation on an email-provider hiccup.
  await sendVerificationEmail(createdUser).catch((error) => {
    console.error(`Failed to send verification email to ${createdUser.email}:`, error);
  });

  try {
    await signIn("credentials", { email, password, redirectTo: "/dashboard" });
  } catch (error) {
    if (error instanceof AuthError) {
      return "Account created, but sign-in failed. Try signing in manually.";
    }
    throw error;
  }
}
