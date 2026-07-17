"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { ChevronDown, LayoutTemplate, Plus, Store, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { createTemplate, deleteTemplate, toggleShareTemplate } from "./actions";

const TYPES = ["requirement", "test-case", "bug", "automation", "api", "report"] as const;

interface TemplateRow {
  id: string;
  name: string;
  type: string;
  description: string | null;
  content: unknown;
  isShared: boolean;
  createdAt: Date;
}

function asBody(value: unknown): string {
  if (value && typeof value === "object" && "body" in value) {
    return String((value as { body: unknown }).body ?? "");
  }
  return "";
}

export function TemplatesClient({ initialTemplates }: { initialTemplates: TemplateRow[] }) {
  const [error, formAction, isPending] = useActionState(createTemplate, undefined);
  const [isDeleting, startTransition] = useTransition();
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [type, setType] = React.useState<string>("requirement");
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (error === "OK") {
      toast.success("Template created.");
      formRef.current?.reset();
      setType("requirement");
      setCreating(false);
    } else if (error) {
      toast.error(error);
    }
  }, [error]);

  function handleDelete(id: string) {
    startTransition(() => deleteTemplate(id));
  }

  function handleToggleShare(tpl: TemplateRow) {
    startTransition(async () => {
      await toggleShareTemplate(tpl.id, !tpl.isShared);
      toast.success(tpl.isShared ? "Removed from Marketplace." : "Shared to Marketplace.");
    });
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Templates</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Reusable requirement, test case, bug, automation, API, and report templates.
          </p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={() => setCreating((v) => !v)}>
          <Plus className="size-4" />
          New Template
        </Button>
      </div>

      {creating && (
        <Card>
          <CardContent className="p-5">
            <form ref={formRef} action={formAction} className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="name">Name</Label>
                  <Input id="name" name="name" placeholder="e.g. Standard bug template" required />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Type</Label>
                  <input type="hidden" name="type" value={type} />
                  <Select value={type} onValueChange={setType}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="description">Description (optional)</Label>
                <Input id="description" name="description" placeholder="What is this template for?" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="content">Template content</Label>
                <textarea
                  id="content"
                  name="content"
                  rows={8}
                  placeholder="## Title\n## Steps\n## Expected Result"
                  className="rounded-lg border border-input bg-transparent px-3 py-2 font-mono text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  required
                />
              </div>
              <Button type="submit" variant="brand" className="self-start" disabled={isPending}>
                {isPending ? "Saving…" : "Create Template"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col gap-3">
        {initialTemplates.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <LayoutTemplate className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No templates yet.</p>
            </CardContent>
          </Card>
        ) : (
          initialTemplates.map((tpl) => (
            <Card key={tpl.id} className="overflow-hidden py-0">
              <Collapsible open={openId === tpl.id} onOpenChange={(o) => setOpenId(o ? tpl.id : null)}>
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <CollapsibleTrigger className="flex flex-1 items-center gap-2 text-left">
                    <ChevronDown
                      className={cn(
                        "size-4 shrink-0 text-muted-foreground transition-transform",
                        openId === tpl.id && "rotate-180",
                      )}
                    />
                    <div>
                      <p className="text-sm font-medium">{tpl.name}</p>
                      {tpl.description && (
                        <p className="text-xs text-muted-foreground">{tpl.description}</p>
                      )}
                    </div>
                  </CollapsibleTrigger>
                  <Badge variant="secondary">{tpl.type}</Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={isDeleting}
                    onClick={() => handleToggleShare(tpl)}
                    title={tpl.isShared ? "Shared to Marketplace — click to unshare" : "Share to Marketplace"}
                    className={cn(tpl.isShared ? "text-primary" : "text-muted-foreground")}
                  >
                    <Store className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={isDeleting}
                    onClick={() => handleDelete(tpl.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <CollapsibleContent>
                  <pre className="whitespace-pre-wrap border-t border-border p-4 text-sm">
                    {asBody(tpl.content)}
                  </pre>
                </CollapsibleContent>
              </Collapsible>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
