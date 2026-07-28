import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { InviteStatus, OrgRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getEmailProvider } from "@/lib/email";
import { workspaceInviteTemplate } from "@/lib/email/templates/workspace-invite";

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function sendWorkspaceInvite(params: {
  orgId: string;
  email: string;
  role: OrgRole;
  invitedByUserId: string;
  orgName: string;
  inviterName: string | null;
}): Promise<{ success: boolean; error?: string }> {
  const token = randomBytes(32).toString("hex");

  const existingMember = await prisma.membership.findFirst({
    where: { orgId: params.orgId, user: { email: params.email } },
  });
  if (existingMember) return { success: false, error: "That person is already a member of this workspace." };

  await prisma.invite.upsert({
    where: { orgId_email: { orgId: params.orgId, email: params.email } },
    update: {
      role: params.role,
      token,
      status: InviteStatus.PENDING,
      invitedByUserId: params.invitedByUserId,
      expiresAt: new Date(Date.now() + TOKEN_TTL_MS),
      acceptedAt: null,
    },
    create: {
      orgId: params.orgId,
      email: params.email,
      role: params.role,
      token,
      invitedByUserId: params.invitedByUserId,
      expiresAt: new Date(Date.now() + TOKEN_TTL_MS),
    },
  });

  const acceptUrl = `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/invite?token=${token}`;
  const { subject, html } = workspaceInviteTemplate({
    orgName: params.orgName,
    inviterName: params.inviterName,
    acceptUrl,
  });

  const result = await getEmailProvider().send({ to: params.email, subject, html });
  if (!result.success) {
    console.error(`Failed to send workspace invite to ${params.email}: ${result.error}`);
  }
  return result;
}

export type InviteCheck =
  | { valid: true; invite: { email: string; role: OrgRole; orgName: string }; existingUser: boolean }
  | { valid: false; reason: "INVALID" | "EXPIRED" };

export async function checkInvite(token: string): Promise<InviteCheck> {
  const invite = await prisma.invite.findUnique({ where: { token }, include: { org: true } });
  if (!invite || invite.status !== InviteStatus.PENDING) return { valid: false, reason: "INVALID" };
  if (invite.expiresAt < new Date()) return { valid: false, reason: "EXPIRED" };

  const existingUser = await prisma.user.findUnique({ where: { email: invite.email } });

  return {
    valid: true,
    invite: { email: invite.email, role: invite.role, orgName: invite.org.name },
    existingUser: !!existingUser,
  };
}

export type AcceptResult = "OK" | "INVALID" | "EXPIRED" | "EMAIL_MISMATCH";

/** For a user who is already logged in and whose session email matches the invite. */
export async function acceptInviteForExistingUser(token: string, sessionUserEmail: string): Promise<AcceptResult> {
  const invite = await prisma.invite.findUnique({ where: { token } });
  if (!invite || invite.status !== InviteStatus.PENDING) return "INVALID";
  if (invite.expiresAt < new Date()) return "EXPIRED";
  if (invite.email !== sessionUserEmail) return "EMAIL_MISMATCH";

  const user = await prisma.user.findUniqueOrThrow({ where: { email: sessionUserEmail } });

  await prisma.$transaction([
    prisma.membership.upsert({
      where: { userId_orgId: { userId: user.id, orgId: invite.orgId } },
      update: {},
      create: { userId: user.id, orgId: invite.orgId, role: invite.role },
    }),
    prisma.invite.update({ where: { token }, data: { status: InviteStatus.ACCEPTED, acceptedAt: new Date() } }),
  ]);

  return "OK";
}

export type AcceptNewUserResult =
  | "INVALID"
  | "EXPIRED"
  | "EMAIL_MISMATCH"
  | { ok: true; userId: string; email: string };

/** For a brand-new invitee with no existing account — creates the user, hashes their chosen password. */
export async function acceptInviteAsNewUser(
  token: string,
  input: { name: string; password: string },
): Promise<AcceptNewUserResult> {
  const invite = await prisma.invite.findUnique({ where: { token } });
  if (!invite || invite.status !== InviteStatus.PENDING) return "INVALID";
  if (invite.expiresAt < new Date()) return "EXPIRED";

  const existing = await prisma.user.findUnique({ where: { email: invite.email } });
  if (existing) return "EMAIL_MISMATCH";

  const passwordHash = await bcrypt.hash(input.password, 10);

  const userId = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name: input.name, email: invite.email, passwordHash, emailVerified: new Date() },
    });
    await tx.membership.create({ data: { userId: user.id, orgId: invite.orgId, role: invite.role } });
    await tx.invite.update({ where: { token }, data: { status: InviteStatus.ACCEPTED, acceptedAt: new Date() } });
    return user.id;
  });

  return { ok: true, userId, email: invite.email };
}
