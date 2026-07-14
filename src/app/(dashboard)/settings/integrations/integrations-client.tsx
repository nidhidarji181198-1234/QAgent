"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { CheckCircle2, Puzzle, Trash2 } from "lucide-react";
import { IntegrationType } from "@prisma/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { connectJira, disconnectIntegration } from "./actions";

interface IntegrationRow {
  id: string;
  type: string;
  baseUrl: string;
  email: string | null;
  defaultProjectKey: string | null;
  lastValidatedAt: Date | null;
}

const OTHER_INTEGRATIONS = [
  { name: "Azure DevOps", description: "Sync work items and push bugs to Azure Boards." },
  { name: "Zoho", description: "Sync tickets and push bugs to Zoho Projects." },
  { name: "GitHub Issues", description: "Sync issues and push bugs as GitHub Issues." },
];

function ConnectJiraDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [result, formAction, isPending] = useActionState(connectJira, undefined);
  const formRef = React.useRef<HTMLFormElement>(null);
  const error = result && result !== "OK" ? result : undefined;

  React.useEffect(() => {
    if (result === "OK") {
      toast.success("Jira connected.");
      formRef.current?.reset();
      onOpenChange(false);
    }
  }, [result, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connect Jira</DialogTitle>
        </DialogHeader>
        <form ref={formRef} action={formAction} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="baseUrl">Site URL</Label>
            <Input id="baseUrl" name="baseUrl" placeholder="https://yoursite.atlassian.net" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">Atlassian account email</Label>
            <Input id="email" name="email" type="email" placeholder="you@company.com" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="apiToken">API Token</Label>
            <Input id="apiToken" name="apiToken" type="password" placeholder="•••••••••••" required />
            <p className="text-[11px] text-muted-foreground">
              Generate one at id.atlassian.com → Security → API tokens. Encrypted at rest.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="defaultProjectKey">Default project key</Label>
            <Input id="defaultProjectKey" name="defaultProjectKey" placeholder="e.g. QA" required />
            <p className="text-[11px] text-muted-foreground">
              Bugs pushed from this app will be created under this Jira project.
            </p>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="brand" disabled={isPending}>
              {isPending ? "Validating…" : "Connect"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function IntegrationsClient({ integrations }: { integrations: IntegrationRow[] }) {
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [isPending, startTransition] = useTransition();
  const jira = integrations.find((i) => i.type === "JIRA");

  function handleDisconnect() {
    startTransition(() => disconnectIntegration(IntegrationType.JIRA));
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Integrations</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Connect external trackers to sync tickets and push bugs automatically.
        </p>
      </div>

      <Card>
        <CardContent className="flex items-center justify-between p-5">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Puzzle className="size-4" />
            </div>
            <div>
              <p className="text-sm font-medium">Jira</p>
              <p className="text-xs text-muted-foreground">
                {jira ? `${jira.baseUrl} · default project ${jira.defaultProjectKey}` : "Sync tickets and push bugs to a Jira project."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {jira ? (
              <>
                <Badge variant="success" className="gap-1">
                  <CheckCircle2 className="size-3" />
                  Connected
                </Badge>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={isPending}
                  onClick={handleDisconnect}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </Button>
              </>
            ) : (
              <Button size="sm" onClick={() => setDialogOpen(true)}>
                Connect
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        {OTHER_INTEGRATIONS.map((integration) => (
          <Card key={integration.name}>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-sm font-medium">{integration.name}</p>
                <p className="text-xs text-muted-foreground">{integration.description}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">Not connected</Badge>
                <Button size="sm" variant="outline" disabled>
                  Connect
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <ConnectJiraDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}
