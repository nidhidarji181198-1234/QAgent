"use client";

import * as React from "react";
import { toast } from "sonner";
import { Mail, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resendVerificationEmailAction } from "@/app/(auth)/verify-email/actions";

const DISMISS_KEY = "qagent:verify-email-banner-dismissed-until";

export function VerifyEmailBanner() {
  const [dismissed, setDismissed] = React.useState(true);
  const [isSending, setIsSending] = React.useState(false);

  React.useEffect(() => {
    const until = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
    setDismissed(Date.now() < until);
  }, []);

  function handleDismiss() {
    localStorage.setItem(DISMISS_KEY, String(Date.now() + 24 * 60 * 60 * 1000));
    setDismissed(true);
  }

  async function handleResend() {
    setIsSending(true);
    const result = await resendVerificationEmailAction();
    setIsSending(false);
    if (result === "OK") toast.success("Verification email sent — check your inbox.");
    else toast.error(result);
  }

  if (dismissed) return null;

  return (
    <div className="flex items-center gap-3 border-b border-border bg-warning/10 px-4 py-2">
      <Mail className="size-4 shrink-0 text-warning" />
      <p className="flex-1 text-sm text-foreground">
        Verify your email to secure your account.
      </p>
      <Button size="sm" variant="outline" className="h-7 text-xs" disabled={isSending} onClick={handleResend}>
        {isSending ? "Sending…" : "Resend email"}
      </Button>
      <button onClick={handleDismiss} className="text-muted-foreground hover:text-foreground">
        <X className="size-4" />
      </button>
    </div>
  );
}
