"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { OrgRole, InviteStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId } from "@/lib/auth/current-org";
import { auth } from "@/lib/auth/auth";
import { sendWorkspaceInvite } from "@/lib/workspace/invites";
import { inviteRateLimiter } from "@/lib/rate-limit";

export async function getWorkspaceData() {
  const orgId = await getCurrentOrgId();
  const session = await auth();

  const [org, memberships, pendingInvites] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: orgId } }),
    prisma.membership.findMany({
      where: { orgId },
      include: { user: { select: { id: true, name: true, email: true, image: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.invite.findMany({
      where: { orgId, status: InviteStatus.PENDING },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const currentMembership = memberships.find((m) => m.userId === session?.user?.id);

  return {
    org,
    memberships,
    pendingInvites,
    canManage: currentMembership?.role === "OWNER" || currentMembership?.role === "ADMIN",
  };
}

async function requireCanManage(orgId: string) {
  const session = await auth();
  const membership = await prisma.membership.findFirst({ where: { orgId, userId: session?.user?.id } });
  if (membership?.role !== OrgRole.OWNER && membership?.role !== OrgRole.ADMIN) {
    return null;
  }
  return { userId: session!.user!.id! };
}

const inviteSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  role: z.enum(["ADMIN", "MEMBER", "VIEWER"]),
});

export async function inviteMember(_prevState: string | undefined, formData: FormData) {
  const parsed = inviteSchema.safeParse({
    email: formData.get("email"),
    role: formData.get("role"),
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  const actor = await requireCanManage(orgId);
  if (!actor) return "Only workspace owners and admins can invite members.";

  const rateLimit = await inviteRateLimiter.check(`invite:${orgId}`);
  if (!rateLimit.allowed) return "Too many invites sent. Please wait a while and try again.";

  const [org, inviter] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: orgId } }),
    prisma.user.findUnique({ where: { id: actor.userId } }),
  ]);

  const result = await sendWorkspaceInvite({
    orgId,
    email: parsed.data.email,
    role: parsed.data.role as OrgRole,
    invitedByUserId: actor.userId,
    orgName: org.name,
    inviterName: inviter?.name ?? null,
  });

  if (!result.success) return result.error ?? "We couldn't send the invite right now. Please try again.";

  revalidatePath("/settings/workspace");
  return "OK";
}

export async function revokeInvite(inviteId: string) {
  const orgId = await getCurrentOrgId();
  const actor = await requireCanManage(orgId);
  if (!actor) return;

  await prisma.invite.updateMany({
    where: { id: inviteId, orgId, status: InviteStatus.PENDING },
    data: { status: InviteStatus.REVOKED },
  });

  revalidatePath("/settings/workspace");
}

const renameSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
});

export async function renameWorkspace(_prevState: string | undefined, formData: FormData) {
  const parsed = renameSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  const session = await auth();
  const membership = await prisma.membership.findFirst({
    where: { orgId, userId: session?.user?.id },
  });
  if (membership?.role !== "OWNER" && membership?.role !== "ADMIN") {
    return "Only workspace owners and admins can rename the workspace.";
  }

  await prisma.organization.update({ where: { id: orgId }, data: { name: parsed.data.name } });

  revalidatePath("/settings/workspace");
  return "OK";
}
