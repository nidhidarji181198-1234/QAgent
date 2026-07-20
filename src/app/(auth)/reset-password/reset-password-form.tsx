"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resetPasswordAction } from "./actions";

export function ResetPasswordForm({ token }: { token: string }) {
  const [result, formAction, isPending] = useActionState(resetPasswordAction, undefined);

  if (result === "OK") {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <p className="text-sm text-muted-foreground">
          Your password has been reset. You can sign in with your new password now.
        </p>
        <Button variant="brand" className="w-full" asChild>
          <Link href="/login">Back to Sign in</Link>
        </Button>
      </div>
    );
  }

  const error = result && result !== "OK" ? result : null;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">New password</Label>
        <Input id="password" name="password" type="password" placeholder="••••••••" required />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" variant="brand" className="mt-2" disabled={isPending}>
        {isPending ? "Resetting…" : "Reset Password"}
      </Button>
    </form>
  );
}
