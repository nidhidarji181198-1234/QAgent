import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { IdleSessionWatcher } from "@/components/auth/idle-session-watcher";
import { VerifyEmailBanner } from "@/components/auth/verify-email-banner";
import { getCurrentUserId } from "@/lib/auth/current-org";
import { prisma } from "@/lib/db/prisma";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // A session can legitimately expire/get revoked (idle timeout, sign-out elsewhere) between
  // middleware's edge-side check and this Node-side render — redirect instead of crashing.
  let userId: string;
  try {
    userId = await getCurrentUserId();
  } catch {
    redirect("/login");
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { emailVerified: true } });

  return (
    <>
      <IdleSessionWatcher />
      <AppShell>
        {!user?.emailVerified && <VerifyEmailBanner />}
        {children}
      </AppShell>
    </>
  );
}
