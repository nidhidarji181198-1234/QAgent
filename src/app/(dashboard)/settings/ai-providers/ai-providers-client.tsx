"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { CheckCircle2, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PROVIDER_LABELS, LOCAL_PROVIDERS } from "@/lib/ai/registry";
import type { AIProviderId, ModelInfo } from "@/lib/ai/types";
import { addProvider, listProviderModels, removeProvider, saveAssignments } from "./actions";

interface ProviderRow {
  id: string;
  provider: string;
  label: string;
  baseUrl: string | null;
  isActive: boolean;
  lastValidatedAt: Date | null;
  defaultModel: string | null;
}

interface AssignmentRow {
  module: string;
  providerConfigId: string;
  model: string;
}

const MODULES = [
  { key: "REQUIREMENTS", label: "Requirement Analysis" },
  { key: "TICKETS", label: "Ticket Intelligence" },
  { key: "TEST_PLANNING", label: "Test Planning" },
  { key: "TEST_CASES", label: "Test Case Studio" },
  { key: "AUTOMATION", label: "Automation Studio" },
  { key: "API_TESTING", label: "API Studio" },
  { key: "TEST_DATA", label: "Test Data Studio" },
  { key: "BUGS", label: "Bug Intelligence" },
  { key: "REPORTING", label: "Reporting Studio" },
  { key: "ASSISTANT", label: "AI Assistant" },
  { key: "LEARNING_HUB", label: "Learning Hub" },
  { key: "DAILY_ASSISTANT", label: "Today's QA Assistant" },
  { key: "INSPECTOR", label: "AI QA Inspector" },
  { key: "COPILOT", label: "AI QA Copilot" },
] as const;

function AddProviderDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [provider, setProvider] = React.useState<AIProviderId>("openai");
  const [result, formAction, isPending] = useActionState(addProvider, undefined);
  const isLocal = LOCAL_PROVIDERS.includes(provider);
  const formRef = React.useRef<HTMLFormElement>(null);
  const error = result && result !== "OK" ? result : undefined;

  React.useEffect(() => {
    if (result === "OK") {
      toast.success("Provider connected.");
      formRef.current?.reset();
      onOpenChange(false);
    }
  }, [result, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connect an AI Provider</DialogTitle>
        </DialogHeader>
        <form ref={formRef} action={formAction} className="flex flex-col gap-4">
          <input type="hidden" name="provider" value={provider.toUpperCase()} />

          <div className="flex flex-col gap-1.5">
            <Label>Provider</Label>
            <Select value={provider} onValueChange={(v) => setProvider(v as AIProviderId)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(PROVIDER_LABELS) as AIProviderId[]).map((id) => (
                  <SelectItem key={id} value={id}>
                    {PROVIDER_LABELS[id]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="label">Label</Label>
            <Input id="label" name="label" placeholder="e.g. Production Claude Key" required />
          </div>

          {isLocal ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="baseUrl">Server URL</Label>
              <Input id="baseUrl" name="baseUrl" placeholder="http://localhost:11434/v1" required />
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="apiKey">API Key</Label>
              <Input id="apiKey" name="apiKey" type="password" placeholder="sk-…" required />
              <p className="text-[11px] text-muted-foreground">
                Encrypted at rest. Never logged, never sent anywhere but {PROVIDER_LABELS[provider]}.
              </p>
            </div>
          )}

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

export function AIProvidersClient({
  initialProviders,
  initialAssignments,
}: {
  initialProviders: ProviderRow[];
  initialAssignments: AssignmentRow[];
}) {
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [isPending, startTransition] = useTransition();
  const [saveState, saveAction, isSaving] = useActionState(saveAssignments, undefined);

  const [draft, setDraft] = React.useState<Record<string, { providerConfigId: string; model: string }>>(
    () =>
      Object.fromEntries(
        initialAssignments.map((a) => [a.module, { providerConfigId: a.providerConfigId, model: a.model }]),
      ),
  );

  const [modelsByProvider, setModelsByProvider] = React.useState<
    Record<string, ModelInfo[] | "loading" | "error">
  >({});

  React.useEffect(() => {
    if (saveState && saveState !== "saved") toast.error(saveState);
    else if (saveState === "saved") toast.success("Module assignments saved.");
  }, [saveState]);

  const ensureModelsLoaded = React.useCallback(
    (providerConfigId: string) => {
      if (!providerConfigId || modelsByProvider[providerConfigId]) return;
      setModelsByProvider((prev) => ({ ...prev, [providerConfigId]: "loading" }));
      listProviderModels(providerConfigId).then((models) => {
        setModelsByProvider((prev) => ({
          ...prev,
          [providerConfigId]: models.length > 0 ? models : "error",
        }));
      });
    },
    [modelsByProvider],
  );

  React.useEffect(() => {
    for (const value of Object.values(draft)) {
      if (value.providerConfigId) ensureModelsLoaded(value.providerConfigId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleRemove(id: string) {
    startTransition(() => removeProvider(id));
  }

  function updateDraft(moduleKey: string, patch: Partial<{ providerConfigId: string; model: string }>) {
    setDraft((prev) => {
      const current = prev[moduleKey] ?? { providerConfigId: "", model: "" };
      const next = { ...current, ...patch };
      // Provider changed: the previously chosen model almost certainly doesn't
      // belong to the new provider, so clear it rather than silently keeping
      // a mismatched value that would fail at generation time.
      if (patch.providerConfigId && patch.providerConfigId !== current.providerConfigId) {
        next.model = "";
        ensureModelsLoaded(patch.providerConfigId);
      }
      return { ...prev, [moduleKey]: next };
    });
  }

  function handleSaveAssignments(formData: FormData) {
    formData.set("assignments", JSON.stringify(draft));
    saveAction(formData);
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">AI Providers</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Bring your own key. We never charge for AI usage — every request goes straight
          from your project to the provider you configure below.
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Connected Providers</h2>
            <Button size="sm" className="gap-1.5" onClick={() => setDialogOpen(true)}>
              <Plus className="size-4" />
              Add Provider
            </Button>
          </div>

          {initialProviders.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border py-10 text-center">
              <ShieldCheck className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                No provider connected yet. AI features stay disabled until you add one.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {initialProviders.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-border px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                      <ShieldCheck className="size-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{p.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {PROVIDER_LABELS[p.provider.toLowerCase() as AIProviderId]}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={p.lastValidatedAt ? "success" : "secondary"} className="gap-1">
                      <CheckCircle2 className="size-3" />
                      {p.lastValidatedAt ? "Validated" : "Not validated"}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={isPending}
                      onClick={() => handleRemove(p.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-4 p-5">
          <div>
            <h2 className="text-sm font-semibold">Module Assignment</h2>
            <p className="text-xs text-muted-foreground">
              Assign a different provider and model to each QA module — e.g. Claude for
              requirements, GPT for automation, Gemini for bug analysis.
            </p>
          </div>

          <div className="flex flex-col divide-y divide-border">
            {MODULES.map((mod) => {
              const value = draft[mod.key] ?? { providerConfigId: "", model: "" };
              return (
                <div key={mod.key} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="w-40 shrink-0 text-sm">{mod.label}</span>
                  <div className="flex flex-1 items-center gap-2">
                    <Select
                      value={value.providerConfigId}
                      onValueChange={(v) => updateDraft(mod.key, { providerConfigId: v })}
                      disabled={initialProviders.length === 0}
                    >
                      <SelectTrigger className="w-56">
                        <SelectValue placeholder="Not assigned" />
                      </SelectTrigger>
                      <SelectContent>
                        {initialProviders.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {(() => {
                      const models = value.providerConfigId
                        ? modelsByProvider[value.providerConfigId]
                        : undefined;

                      if (models === "loading") {
                        return (
                          <Select disabled value="">
                            <SelectTrigger className="w-44">
                              <SelectValue placeholder="Loading models…" />
                            </SelectTrigger>
                            <SelectContent />
                          </Select>
                        );
                      }

                      if (Array.isArray(models)) {
                        return (
                          <Select
                            value={value.model}
                            onValueChange={(v) => updateDraft(mod.key, { model: v })}
                            disabled={!value.providerConfigId}
                          >
                            <SelectTrigger className="w-52">
                              <SelectValue placeholder="Pick a model" />
                            </SelectTrigger>
                            <SelectContent>
                              {models.map((m) => (
                                <SelectItem key={m.id} value={m.id}>
                                  {m.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        );
                      }

                      // "error" (list fetch failed/unsupported) or no provider chosen yet —
                      // fall back to manual entry rather than blocking the user.
                      return (
                        <Input
                          placeholder="model id, e.g. gpt-4o"
                          className="w-44"
                          value={value.model}
                          disabled={!value.providerConfigId}
                          onChange={(e) => updateDraft(mod.key, { model: e.target.value })}
                        />
                      );
                    })()}
                  </div>
                </div>
              );
            })}
          </div>

          <form action={handleSaveAssignments} className="flex justify-end">
            <Button type="submit" variant="brand" disabled={isSaving || initialProviders.length === 0}>
              {isSaving ? "Saving…" : "Save Assignments"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <AddProviderDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}
