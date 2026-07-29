"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { AtmosphericBackground } from "@/components/marketing/atmospheric-background";
import { registerAction } from "./actions";

export default function RegisterPage() {
  const [error, formAction, isPending] = useActionState(registerAction, undefined);

  return (
    <AtmosphericBackground variant="subtle" className="flex min-h-svh items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <div className="flex size-10 items-center justify-center rounded-xl brand-gradient-bg text-white shadow-md">
            <Sparkles className="size-5" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-marketing-foreground">Create your workspace</h1>
          <p className="text-sm text-marketing-muted-foreground">
            Bring your own AI provider — no usage billed by us, ever.
          </p>
        </div>

        <Card>
          <CardContent className="flex flex-col gap-4 p-6">
            <form action={formAction} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="name">Full name</Label>
                <Input id="name" name="name" placeholder="Ada Lovelace" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="orgName">Organization name</Label>
                <Input id="orgName" name="orgName" placeholder="Acme QA" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" name="email" type="email" placeholder="you@company.com" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="••••••••"
                  minLength={8}
                  required
                />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" variant="brand" className="mt-2" disabled={isPending}>
                {isPending ? "Creating account…" : "Create account"}
              </Button>
            </form>

            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link href="/login" className="font-medium text-primary hover:underline">
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </AtmosphericBackground>
  );
}
