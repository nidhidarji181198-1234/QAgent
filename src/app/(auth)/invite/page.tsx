import Link from "next/link";
import { CheckCircle2, Sparkles, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { auth } from "@/lib/auth/auth";
import { checkInvite, acceptInviteForExistingUser } from "@/lib/workspace/invites";
import { AcceptInviteForm } from "./accept-invite-form";

export default async function InvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const check = token ? await checkInvite(token) : { valid: false as const, reason: "INVALID" as const };

  const Shell = ({ children }: { children: React.ReactNode }) => (
    <div className="flex min-h-svh items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <div className="flex size-10 items-center justify-center rounded-xl brand-gradient-bg text-white shadow-md">
            <Sparkles className="size-5" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">QAgent</h1>
        </div>
        <Card>
          <CardContent className="flex flex-col gap-4 p-6">{children}</CardContent>
        </Card>
      </div>
    </div>
  );

  if (!check.valid) {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-3 text-center">
          <XCircle className="size-8 text-destructive" />
          <p className="text-sm text-muted-foreground">
            {check.reason === "EXPIRED"
              ? "This invite has expired. Ask your workspace admin to send a new one."
              : "This invite isn't valid. It may have already been used."}
          </p>
          <Button variant="brand" className="w-full" asChild>
            <Link href="/login">Back to Sign in</Link>
          </Button>
        </div>
      </Shell>
    );
  }

  const session = await auth();

  if (session?.user?.email) {
    if (session.user.email !== check.invite.email) {
      return (
        <Shell>
          <div className="flex flex-col items-center gap-3 text-center">
            <XCircle className="size-8 text-destructive" />
            <p className="text-sm text-muted-foreground">
              This invite was sent to <strong>{check.invite.email}</strong>, but you&apos;re signed in as{" "}
              <strong>{session.user.email}</strong>. Sign out and try again with the invited account.
            </p>
            <Button variant="outline" className="w-full" asChild>
              <Link href="/dashboard">Go to Dashboard</Link>
            </Button>
          </div>
        </Shell>
      );
    }

    const result = await acceptInviteForExistingUser(token!, session.user.email);
    return (
      <Shell>
        <div className="flex flex-col items-center gap-3 text-center">
          {result === "OK" ? (
            <>
              <CheckCircle2 className="size-8 text-success" />
              <p className="text-sm text-muted-foreground">
                You&apos;ve joined <strong>{check.invite.orgName}</strong>.
              </p>
              <Button variant="brand" className="w-full" asChild>
                <Link href="/dashboard">Go to Dashboard</Link>
              </Button>
            </>
          ) : (
            <>
              <XCircle className="size-8 text-destructive" />
              <p className="text-sm text-muted-foreground">
                This invite isn&apos;t valid anymore. It may have already been used.
              </p>
              <Button variant="outline" className="w-full" asChild>
                <Link href="/dashboard">Go to Dashboard</Link>
              </Button>
            </>
          )}
        </div>
      </Shell>
    );
  }

  if (check.existingUser) {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-muted-foreground">
            You already have a QAgent account. Sign in, then click this invite link again to join{" "}
            <strong>{check.invite.orgName}</strong>.
          </p>
          <Button variant="brand" className="w-full" asChild>
            <Link href="/login">Sign In</Link>
          </Button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <p className="text-center text-sm text-muted-foreground">
        You&apos;ve been invited to join <strong>{check.invite.orgName}</strong>. Create your account to accept.
      </p>
      <AcceptInviteForm token={token!} email={check.invite.email} />
    </Shell>
  );
}
