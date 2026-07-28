"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { Mail, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { renameWorkspace, inviteMember, revokeInvite } from "./actions";

interface Member {
  id: string;
  role: string;
  user: { id: string; name: string | null; email: string; image: string | null };
}

interface PendingInvite {
  id: string;
  email: string;
  role: string;
  createdAt: Date;
}

export function WorkspaceClient({
  orgName,
  orgSlug,
  members,
  pendingInvites,
  canManage,
}: {
  orgName: string;
  orgSlug: string;
  members: Member[];
  pendingInvites: PendingInvite[];
  canManage: boolean;
}) {
  const [error, formAction, isPending] = useActionState(renameWorkspace, undefined);
  const [inviteResult, inviteFormAction, isInviting] = useActionState(inviteMember, undefined);
  const [role, setRole] = React.useState("MEMBER");
  const [isRevoking, startRevoking] = useTransition();
  const inviteFormRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (error === "OK") toast.success("Workspace renamed.");
    else if (error) toast.error(error);
  }, [error]);

  React.useEffect(() => {
    if (inviteResult === "OK") {
      toast.success("Invite sent.");
      inviteFormRef.current?.reset();
      setRole("MEMBER");
    } else if (inviteResult) {
      toast.error(inviteResult);
    }
  }, [inviteResult]);

  function handleRevoke(id: string) {
    startRevoking(() => revokeInvite(id));
  }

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

          {canManage && (
            <>
              <form ref={inviteFormRef} action={inviteFormAction} className="mt-5 flex items-end gap-2 border-t border-border pt-5">
                <div className="flex flex-1 flex-col gap-1.5">
                  <Label htmlFor="invite-email">Invite by email</Label>
                  <Input id="invite-email" name="email" type="email" placeholder="teammate@company.com" required />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="invite-role">Role</Label>
                  <Select value={role} onValueChange={setRole}>
                    <SelectTrigger id="invite-role" className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ADMIN">Admin</SelectItem>
                      <SelectItem value="MEMBER">Member</SelectItem>
                      <SelectItem value="VIEWER">Viewer</SelectItem>
                    </SelectContent>
                  </Select>
                  <input type="hidden" name="role" value={role} />
                </div>
                <Button type="submit" variant="brand" className="gap-1.5" disabled={isInviting}>
                  <Mail className="size-4" />
                  {isInviting ? "Sending…" : "Invite"}
                </Button>
              </form>

              {pendingInvites.length > 0 && (
                <div className="mt-4 flex flex-col gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Pending Invites ({pendingInvites.length})
                  </p>
                  {pendingInvites.map((invite) => (
                    <div key={invite.id} className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm">{invite.email}</span>
                        <Badge variant="secondary">{invite.role}</Badge>
                      </div>
                      <button
                        onClick={() => handleRevoke(invite.id)}
                        disabled={isRevoking}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {!canManage && (
            <p className="mt-4 text-xs text-muted-foreground">
              Only workspace owners and admins can invite new members.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
