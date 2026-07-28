"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { acceptInviteNewUserAction } from "./actions";

export function AcceptInviteForm({ token, email }: { token: string; email: string }) {
  const [error, formAction, isPending] = useActionState(acceptInviteNewUserAction, undefined);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      <div className="flex flex-col gap-1.5">
        <Label>Email</Label>
        <Input value={email} disabled />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="name">Full name</Label>
        <Input id="name" name="name" placeholder="Ada Lovelace" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Choose a password</Label>
        <Input id="password" name="password" type="password" placeholder="••••••••" required />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" variant="brand" className="mt-2" disabled={isPending}>
        {isPending ? "Joining…" : "Accept & Join"}
      </Button>
    </form>
  );
}
