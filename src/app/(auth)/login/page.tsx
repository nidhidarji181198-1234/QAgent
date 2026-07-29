"use client";

import Link from "next/link";
import { useState } from "react";
import { useActionState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { AtmosphericBackground } from "@/components/marketing/atmospheric-background";
import { loginAction } from "./actions";

export default function LoginPage() {
  const [error, formAction, isPending] = useActionState(loginAction, undefined);
  const [rememberMe, setRememberMe] = useState(false);

  return (
    <AtmosphericBackground variant="subtle" className="flex min-h-svh items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <div className="flex size-10 items-center justify-center rounded-xl brand-gradient-bg text-white shadow-md">
            <Sparkles className="size-5" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-marketing-foreground">Sign in to QAgent</h1>
          <p className="text-sm text-marketing-muted-foreground">
            Requirements to release, orchestrated by AI you control.
          </p>
        </div>

        <Card>
          <CardContent className="flex flex-col gap-4 p-6">
            <form action={formAction} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" name="email" type="email" placeholder="you@company.com" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="password">Password</Label>
                <Input id="password" name="password" type="password" placeholder="••••••••" required />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="rememberMe" className="text-sm font-normal text-muted-foreground">
                  Remember me
                </Label>
                <Switch
                  id="rememberMe"
                  name="rememberMe"
                  checked={rememberMe}
                  onCheckedChange={setRememberMe}
                />
              </div>
              <Link href="/forgot-password" className="-mt-2 text-right text-xs text-muted-foreground hover:text-primary hover:underline">
                Forgot password?
              </Link>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" variant="brand" className="mt-2" disabled={isPending}>
                {isPending ? "Signing in…" : "Sign in"}
              </Button>
            </form>

            <p className="text-center text-sm text-muted-foreground">
              Don&apos;t have an account?{" "}
              <Link href="/register" className="font-medium text-primary hover:underline">
                Create one
              </Link>
            </p>
            <p className="rounded-md bg-muted px-3 py-2 text-center text-xs text-muted-foreground">
              Demo: demo@ai-qa-os.app / demo1234
            </p>
          </CardContent>
        </Card>
      </div>
    </AtmosphericBackground>
  );
}
