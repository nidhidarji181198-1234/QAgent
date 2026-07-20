"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Mail, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { requestPasswordResetAction } from "./actions";

export default function ForgotPasswordPage() {
  const [result, formAction, isPending] = useActionState(requestPasswordResetAction, undefined);
  const submitted = result === "OK";
  const error = result && result !== "OK" ? result : null;

  return (
    <div className="flex min-h-svh items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <div className="flex size-10 items-center justify-center rounded-xl brand-gradient-bg text-white shadow-md">
            <Sparkles className="size-5" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">Forgot your password?</h1>
          <p className="text-sm text-muted-foreground">
            Enter your email and we&apos;ll send you a reset link.
          </p>
        </div>

        <Card>
          <CardContent className="flex flex-col gap-4 p-6">
            {submitted ? (
              <div className="flex flex-col items-center gap-3 text-center">
                <Mail className="size-8 text-success" />
                <p className="text-sm text-muted-foreground">
                  If an account exists for that email, a reset link is on its way. Check your inbox.
                </p>
              </div>
            ) : (
              <form action={formAction} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" name="email" type="email" placeholder="you@company.com" required />
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button type="submit" variant="brand" className="mt-2" disabled={isPending}>
                  {isPending ? "Sending…" : "Send reset link"}
                </Button>
              </form>
            )}

            <p className="text-center text-sm text-muted-foreground">
              <Link href="/login" className="font-medium text-primary hover:underline">
                Back to Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
