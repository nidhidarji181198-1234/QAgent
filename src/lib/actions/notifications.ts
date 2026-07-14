"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { getCurrentUserId } from "@/lib/auth/current-org";

export async function listNotifications(limit = 15) {
  const userId = await getCurrentUserId();
  return prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function getUnreadCount() {
  const userId = await getCurrentUserId();
  return prisma.notification.count({ where: { userId, read: false } });
}

export async function markAsRead(id: string) {
  const userId = await getCurrentUserId();
  await prisma.notification.updateMany({ where: { id, userId }, data: { read: true } });
  revalidatePath("/", "layout");
}

export async function markAllAsRead() {
  const userId = await getCurrentUserId();
  await prisma.notification.updateMany({ where: { userId, read: false }, data: { read: true } });
  revalidatePath("/", "layout");
}
