import { prisma } from "@/lib/db/prisma";

/** Fire-and-forget: a notification failure should never break the calling action. */
export async function notify(userId: string, type: string, message: string, link?: string) {
  try {
    await prisma.notification.create({ data: { userId, type, message, link } });
  } catch {
    // best-effort — notification delivery is not critical to the calling flow
  }
}
