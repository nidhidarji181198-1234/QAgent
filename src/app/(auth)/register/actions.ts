"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { Prisma, OrgRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { signIn } from "@/lib/auth/auth";
import { registerSchema } from "@/lib/validations/auth";

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function registerAction(_prevState: string | undefined, formData: FormData) {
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

  try {
    await prisma.$transaction(async (tx) => {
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
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return "An account with that email already exists.";
    }
    throw error;
  }

  try {
    await signIn("credentials", { email, password, redirectTo: "/dashboard" });
  } catch (error) {
    if (error instanceof AuthError) {
      return "Account created, but sign-in failed. Try signing in manually.";
    }
    throw error;
  }
}
