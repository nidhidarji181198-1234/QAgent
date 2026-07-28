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
import { connectJira, connectGithub, connectAzureDevOps, connectZoho, disconnectIntegration } from "./actions";

interface IntegrationRow {
  id: string;
  type: string;
  baseUrl: string;
  email: string | null;
  defaultProjectKey: string | null;
  lastValidatedAt: Date | null;
}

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

function ConnectGithubDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [result, formAction, isPending] = useActionState(connectGithub, undefined);
  const formRef = React.useRef<HTMLFormElement>(null);
  const error = result && result !== "OK" ? result : undefined;

  React.useEffect(() => {
    if (result === "OK") {
      toast.success("GitHub connected.");
      formRef.current?.reset();
      onOpenChange(false);
    }
  }, [result, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connect GitHub Issues</DialogTitle>
        </DialogHeader>
        <form ref={formRef} action={formAction} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="repo">Repository</Label>
            <Input id="repo" name="repo" placeholder="owner/repo" required />
            <p className="text-[11px] text-muted-foreground">e.g. octocat/hello-world</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="token">Personal Access Token</Label>
            <Input id="token" name="token" type="password" placeholder="ghp_…" required />
            <p className="text-[11px] text-muted-foreground">
              Generate one at github.com/settings/tokens with &quot;repo&quot; (or &quot;issues&quot;) scope. Encrypted at rest.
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

function ConnectAzureDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [result, formAction, isPending] = useActionState(connectAzureDevOps, undefined);
  const formRef = React.useRef<HTMLFormElement>(null);
  const error = result && result !== "OK" ? result : undefined;

  React.useEffect(() => {
    if (result === "OK") {
      toast.success("Azure DevOps connected.");
      formRef.current?.reset();
      onOpenChange(false);
    }
  }, [result, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connect Azure DevOps</DialogTitle>
        </DialogHeader>
        <form ref={formRef} action={formAction} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="organizationUrl">Organization URL</Label>
            <Input id="organizationUrl" name="organizationUrl" placeholder="https://dev.azure.com/your-org" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="project">Project name</Label>
            <Input id="project" name="project" placeholder="e.g. QA" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pat">Personal Access Token</Label>
            <Input id="pat" name="pat" type="password" placeholder="•••••••••••" required />
            <p className="text-[11px] text-muted-foreground">
              Generate one under User Settings → Personal Access Tokens, with Work Items (Read &amp;
              Write) scope. Encrypted at rest.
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

function ConnectZohoDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [result, formAction, isPending] = useActionState(connectZoho, undefined);
  const formRef = React.useRef<HTMLFormElement>(null);
  const error = result && result !== "OK" ? result : undefined;

  React.useEffect(() => {
    if (result === "OK") {
      toast.success("Zoho connected.");
      formRef.current?.reset();
      onOpenChange(false);
    }
  }, [result, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connect Zoho Projects</DialogTitle>
        </DialogHeader>
        <form ref={formRef} action={formAction} className="flex flex-col gap-4">
          <p className="text-xs text-muted-foreground">
            Create a Self Client at <span className="font-medium">api-console.zoho.com</span>,
            generate a grant token with scope{" "}
            <span className="font-mono">ZohoProjects.bugs.CREATE</span>, and paste it below within
            a few minutes — it&apos;s exchanged once for a long-lived connection.
          </p>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="accountsUrl">Accounts domain</Label>
            <Input id="accountsUrl" name="accountsUrl" placeholder="https://accounts.zoho.com" defaultValue="https://accounts.zoho.com" />
            <p className="text-[11px] text-muted-foreground">
              Use accounts.zoho.eu / .in / .com.cn / .jp if your org is on another data center.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="clientId">Client ID</Label>
              <Input id="clientId" name="clientId" required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="clientSecret">Client Secret</Label>
              <Input id="clientSecret" name="clientSecret" type="password" required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="portalId">Portal ID</Label>
              <Input id="portalId" name="portalId" required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="projectId">Project ID</Label>
              <Input id="projectId" name="projectId" required />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="grantToken">Grant Token</Label>
            <Input id="grantToken" name="grantToken" type="password" required />
            <p className="text-[11px] text-muted-foreground">Only used once, to obtain a refresh token. Not stored itself.</p>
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

function IntegrationCard({
  name,
  description,
  integration,
  detail,
  onConnect,
  onDisconnect,
  isPending,
}: {
  name: string;
  description: string;
  integration: IntegrationRow | undefined;
  detail?: string;
  onConnect: () => void;
  onDisconnect: () => void;
  isPending: boolean;
}) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between p-5">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
            <Puzzle className="size-4" />
          </div>
          <div>
            <p className="text-sm font-medium">{name}</p>
            <p className="text-xs text-muted-foreground">{integration ? detail : description}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {integration ? (
            <>
              <Badge variant="success" className="gap-1">
                <CheckCircle2 className="size-3" />
                Connected
              </Badge>
              <Button
                variant="ghost"
                size="icon"
                disabled={isPending}
                onClick={onDisconnect}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="size-4" />
              </Button>
            </>
          ) : (
            <>
              <Badge variant="secondary">Not connected</Badge>
              <Button size="sm" variant="outline" onClick={onConnect}>
                Connect
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function IntegrationsClient({ integrations }: { integrations: IntegrationRow[] }) {
  const [jiraDialogOpen, setJiraDialogOpen] = React.useState(false);
  const [githubDialogOpen, setGithubDialogOpen] = React.useState(false);
  const [azureDialogOpen, setAzureDialogOpen] = React.useState(false);
  const [zohoDialogOpen, setZohoDialogOpen] = React.useState(false);
  const [isPending, startTransition] = useTransition();

  const jira = integrations.find((i) => i.type === "JIRA");
  const github = integrations.find((i) => i.type === "GITHUB");
  const azure = integrations.find((i) => i.type === "AZURE");
  const zoho = integrations.find((i) => i.type === "ZOHO");

  function handleDisconnect(type: IntegrationType) {
    startTransition(() => disconnectIntegration(type));
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Integrations</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Connect external trackers to sync tickets and push bugs automatically.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <IntegrationCard
          name="Jira"
          description="Sync tickets and push bugs to a Jira project."
          integration={jira}
          detail={jira ? `${jira.baseUrl} · default project ${jira.defaultProjectKey}` : undefined}
          onConnect={() => setJiraDialogOpen(true)}
          onDisconnect={() => handleDisconnect(IntegrationType.JIRA)}
          isPending={isPending}
        />
        <IntegrationCard
          name="Azure DevOps"
          description="Sync work items and push bugs to Azure Boards."
          integration={azure}
          detail={azure ? `${azure.baseUrl} · project ${azure.defaultProjectKey}` : undefined}
          onConnect={() => setAzureDialogOpen(true)}
          onDisconnect={() => handleDisconnect(IntegrationType.AZURE)}
          isPending={isPending}
        />
        <IntegrationCard
          name="Zoho"
          description="Sync tickets and push bugs to Zoho Projects."
          integration={zoho}
          detail={zoho ? `project ${zoho.defaultProjectKey}` : undefined}
          onConnect={() => setZohoDialogOpen(true)}
          onDisconnect={() => handleDisconnect(IntegrationType.ZOHO)}
          isPending={isPending}
        />
        <IntegrationCard
          name="GitHub Issues"
          description="Sync issues and push bugs as GitHub Issues."
          integration={github}
          detail={github ? (github.defaultProjectKey ?? undefined) : undefined}
          onConnect={() => setGithubDialogOpen(true)}
          onDisconnect={() => handleDisconnect(IntegrationType.GITHUB)}
          isPending={isPending}
        />
      </div>

      <ConnectJiraDialog open={jiraDialogOpen} onOpenChange={setJiraDialogOpen} />
      <ConnectGithubDialog open={githubDialogOpen} onOpenChange={setGithubDialogOpen} />
      <ConnectAzureDialog open={azureDialogOpen} onOpenChange={setAzureDialogOpen} />
      <ConnectZohoDialog open={zohoDialogOpen} onOpenChange={setZohoDialogOpen} />
    </div>
  );
}
