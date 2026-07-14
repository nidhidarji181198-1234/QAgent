"use client";

import * as React from "react";
import { useActionState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { renameWorkspace } from "./actions";

interface Member {
  id: string;
  role: string;
  user: { id: string; name: string | null; email: string; image: string | null };
}

export function WorkspaceClient({
  orgName,
  orgSlug,
  members,
  canManage,
}: {
  orgName: string;
  orgSlug: string;
  members: Member[];
  canManage: boolean;
}) {
  const [error, formAction, isPending] = useActionState(renameWorkspace, undefined);

  React.useEffect(() => {
    if (error === "OK") toast.success("Workspace renamed.");
    else if (error) toast.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Workspace & Members</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Organization name and who has access to it.
        </p>
      </div>

      <Card>
        <CardContent className="p-5">
          <h2 className="mb-4 text-sm font-semibold">Organization</h2>
          <form action={formAction} className="flex items-end gap-3">
            <div className="flex flex-1 flex-col gap-1.5">
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" defaultValue={orgName} disabled={!canManage} required />
            </div>
            {canManage && (
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving…" : "Save"}
              </Button>
            )}
          </form>
          <p className="mt-2 text-xs text-muted-foreground">Workspace slug: {orgSlug}</p>
          {!canManage && (
            <p className="mt-2 text-xs text-muted-foreground">
              Only workspace owners and admins can rename the workspace.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <h2 className="mb-4 text-sm font-semibold">Members ({members.length})</h2>
          <div className="flex flex-col divide-y divide-border">
            {members.map((m) => (
              <div key={m.id} className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <Avatar>
                    <AvatarFallback>
                      {(m.user.name ?? m.user.email).slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium">{m.user.name ?? m.user.email}</p>
                    <p className="text-xs text-muted-foreground">{m.user.email}</p>
                  </div>
                </div>
                <Badge variant="secondary">{m.role}</Badge>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Invite links aren&apos;t available yet — new members currently join by registering
            their own workspace via Sign Up.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
