import Link from "next/link";
import { Sparkles, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { checkPasswordResetToken } from "@/lib/auth/password-reset";
import { ResetPasswordForm } from "./reset-password-form";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const check = token ? await checkPasswordResetToken(token) : { valid: false as const, reason: "INVALID" as const };

  return (
    <div className="flex min-h-svh items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <div className="flex size-10 items-center justify-center rounded-xl brand-gradient-bg text-white shadow-md">
            <Sparkles className="size-5" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">Reset your password</h1>
        </div>

        <Card>
          <CardContent className="flex flex-col gap-4 p-6">
            {check.valid ? (
              <ResetPasswordForm token={token!} />
            ) : (
              <div className="flex flex-col items-center gap-3 text-center">
                <XCircle className="size-8 text-destructive" />
                <p className="text-sm text-muted-foreground">
                  {check.reason === "EXPIRED"
                    ? "This reset link has expired."
                    : "This reset link isn't valid. It may have already been used."}
                </p>
                <Button variant="brand" className="w-full" asChild>
                  <Link href="/forgot-password">Request a new link</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
