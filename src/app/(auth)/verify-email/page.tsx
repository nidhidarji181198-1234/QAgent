import Link from "next/link";
import { CheckCircle2, Sparkles, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { verifyEmailToken } from "@/lib/auth/email-verification";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const result = token ? await verifyEmailToken(token) : "INVALID";

  const copy = {
    OK: {
      icon: CheckCircle2,
      iconClass: "text-success",
      title: "Email verified",
      description: "Your email address is confirmed. Your account is fully set up.",
    },
    EXPIRED: {
      icon: XCircle,
      iconClass: "text-destructive",
      title: "Link expired",
      description: "This verification link has expired. Sign in and use \"Resend verification email\" to get a new one.",
    },
    INVALID: {
      icon: XCircle,
      iconClass: "text-destructive",
      title: "Invalid link",
      description: "This verification link isn't valid. It may have already been used.",
    },
  }[result];

  const Icon = copy.icon;

  return (
    <div className="flex min-h-svh items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <div className="flex size-10 items-center justify-center rounded-xl brand-gradient-bg text-white shadow-md">
            <Sparkles className="size-5" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">QAgent</h1>
        </div>

        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
            <Icon className={`size-10 ${copy.iconClass}`} />
            <h2 className="text-lg font-semibold">{copy.title}</h2>
            <p className="text-sm text-muted-foreground">{copy.description}</p>
            <Button variant="brand" className="mt-3 w-full" asChild>
              <Link href={result === "OK" ? "/dashboard" : "/login"}>
                {result === "OK" ? "Go to Dashboard" : "Back to Sign in"}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
