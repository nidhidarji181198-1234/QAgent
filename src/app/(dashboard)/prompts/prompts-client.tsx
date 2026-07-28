"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { BookMarked, CheckCircle2, ChevronDown, Plus, Save, Store, Trash2 } from "lucide-react";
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
import {
  createPrompt,
  deactivatePrompt,
  deletePrompt,
  setActivePrompt,
  toggleSharePrompt,
  updatePromptContent,
} from "./actions";

const MODULES = [
  "REQUIREMENTS", "TICKETS", "TEST_PLANNING", "TEST_CASES", "AUTOMATION",
  "API_TESTING", "TEST_DATA", "BUGS", "REPORTING", "PLAYGROUND", "ASSISTANT", "LEARNING_HUB", "DAILY_ASSISTANT",
  "INSPECTOR", "COPILOT",
] as const;

interface PromptRow {
  id: string;
  name: string;
  module: string;
  description: string | null;
  content: string;
  isDefault: boolean;
  isShared: boolean;
  createdAt: Date;
}

function PromptEditor({ prompt }: { prompt: PromptRow }) {
  const [content, setContent] = React.useState(prompt.content);
  const [isSaving, startTransition] = useTransition();

  function handleSave() {
    startTransition(async () => {
      await updatePromptContent(prompt.id, content);
      toast.success("Prompt updated.");
    });
  }

  return (
    <div className="flex flex-col gap-2 border-t border-border p-4">
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={8}
        className="rounded-lg border border-input bg-transparent px-3 py-2 font-mono text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      />
      <Button size="sm" variant="secondary" className="gap-1.5 self-end" onClick={handleSave} disabled={isSaving}>
        <Save className="size-3.5" />
        {isSaving ? "Saving…" : "Save"}
      </Button>
    </div>
  );
}

export function PromptsClient({ initialPrompts }: { initialPrompts: PromptRow[] }) {
  const [error, formAction, isPending] = useActionState(createPrompt, undefined);
  const [isDeleting, startTransition] = useTransition();
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [module, setModule] = React.useState<string>("REQUIREMENTS");
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (error === "OK") {
      toast.success("Prompt created.");
      formRef.current?.reset();
      setModule("REQUIREMENTS");
      setCreating(false);
    } else if (error) {
      toast.error(error);
    }
  }, [error]);

  function handleDelete(id: string) {
    startTransition(() => deletePrompt(id));
  }

  function handleToggleActive(prompt: PromptRow) {
    startTransition(async () => {
      if (prompt.isDefault) {
        await deactivatePrompt(prompt.id);
        toast.success(`Reverted ${prompt.module.replace(/_/g, " ")} to the built-in prompt.`);
      } else {
        await setActivePrompt(prompt.id);
        toast.success(`"${prompt.name}" is now active for ${prompt.module.replace(/_/g, " ")}.`);
      }
    });
  }

  function handleToggleShare(prompt: PromptRow) {
    startTransition(async () => {
      await toggleSharePrompt(prompt.id, !prompt.isShared);
      toast.success(prompt.isShared ? "Removed from Marketplace." : "Shared to Marketplace.");
    });
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Prompt Library</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every module ships a working default prompt. Create your own and mark it{" "}
            <span className="font-medium text-foreground">Active</span> to override that
            module&apos;s default — one active prompt per module, live immediately.
          </p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={() => setCreating((v) => !v)}>
          <Plus className="size-4" />
          New Prompt
        </Button>
      </div>

      {creating && (
        <Card>
          <CardContent className="p-5">
            <form ref={formRef} action={formAction} className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="name">Name</Label>
                  <Input id="name" name="name" placeholder="e.g. Stricter ambiguity check" required />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Module</Label>
                  <input type="hidden" name="module" value={module} />
                  <Select value={module} onValueChange={setModule}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MODULES.map((m) => (
                        <SelectItem key={m} value={m}>
                          {m.replace(/_/g, " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="description">Description (optional)</Label>
                <Input id="description" name="description" placeholder="What makes this prompt different?" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="content">Prompt content</Label>
                <textarea
                  id="content"
                  name="content"
                  rows={8}
                  placeholder="You are a senior QA engineer…"
                  className="rounded-lg border border-input bg-transparent px-3 py-2 font-mono text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  required
                />
              </div>
              <Button type="submit" variant="brand" className="self-start" disabled={isPending}>
                {isPending ? "Saving…" : "Create Prompt"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col gap-3">
        {initialPrompts.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <BookMarked className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No custom prompts yet.</p>
            </CardContent>
          </Card>
        ) : (
          initialPrompts.map((prompt) => (
            <Card key={prompt.id} className="overflow-hidden py-0">
              <Collapsible open={openId === prompt.id} onOpenChange={(o) => setOpenId(o ? prompt.id : null)}>
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <CollapsibleTrigger className="flex flex-1 items-center gap-2 text-left">
                    <ChevronDown
                      className={cn(
                        "size-4 shrink-0 text-muted-foreground transition-transform",
                        openId === prompt.id && "rotate-180",
                      )}
                    />
                    <div>
                      <p className="text-sm font-medium">{prompt.name}</p>
                      {prompt.description && (
                        <p className="text-xs text-muted-foreground">{prompt.description}</p>
                      )}
                    </div>
                  </CollapsibleTrigger>
                  <Badge variant="secondary">{prompt.module.replace(/_/g, " ")}</Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={isDeleting}
                    onClick={() => handleToggleShare(prompt)}
                    title={prompt.isShared ? "Shared to Marketplace — click to unshare" : "Share to Marketplace"}
                    className={cn(prompt.isShared ? "text-primary" : "text-muted-foreground")}
                  >
                    <Store className="size-4" />
                  </Button>
                  {prompt.isDefault ? (
                    <Badge variant="success" className="gap-1">
                      <CheckCircle2 className="size-3" />
                      Active
                    </Badge>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isDeleting}
                      onClick={() => handleToggleActive(prompt)}
                    >
                      Use this prompt
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={isDeleting}
                    onClick={() => handleDelete(prompt.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <CollapsibleContent>
                  <PromptEditor prompt={prompt} />
                </CollapsibleContent>
              </Collapsible>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
