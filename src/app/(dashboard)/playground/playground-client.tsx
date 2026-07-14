"use client";

import * as React from "react";
import { Bot, Send, Sparkles, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { PROVIDER_LABELS } from "@/lib/ai/registry";
import type { AIProviderId, ModelInfo } from "@/lib/ai/types";
import { listProviderModels } from "@/app/(dashboard)/settings/ai-providers/actions";

interface ProviderRow {
  id: string;
  provider: string;
  label: string;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export function PlaygroundClient({ providers }: { providers: ProviderRow[] }) {
  const [providerConfigId, setProviderConfigId] = React.useState(providers[0]?.id ?? "");
  const [models, setModels] = React.useState<ModelInfo[] | "loading" | "error">("loading");
  const [model, setModel] = React.useState("");
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [input, setInput] = React.useState("");
  const [isStreaming, setIsStreaming] = React.useState(false);

  React.useEffect(() => {
    if (!providerConfigId) return;
    setModels("loading");
    setModel("");
    listProviderModels(providerConfigId).then((result) => {
      setModels(result.length > 0 ? result : "error");
    });
  }, [providerConfigId]);

  async function handleSend() {
    if (!input.trim() || !providerConfigId || !model || isStreaming) return;

    const history = [...messages, { id: crypto.randomUUID(), role: "user" as const, content: input }];
    setMessages(history);
    setInput("");
    setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: "assistant", content: "" }]);
    setIsStreaming(true);

    try {
      const res = await fetch("/api/ai/playground", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerConfigId,
          model,
          messages: history.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!res.ok || !res.body) {
        const message = await res.text();
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = { ...next[next.length - 1], content: message || "Request failed." };
          return next;
        });
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setMessages((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          next[next.length - 1] = { ...last, content: last.content + chunk };
          return next;
        });
      }
    } catch {
      setMessages((prev) => {
        const next = [...prev];
        next[next.length - 1] = { ...next[next.length - 1], content: "Network error." };
        return next;
      });
    } finally {
      setIsStreaming(false);
    }
  }

  if (providers.length === 0) {
    return (
      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-6 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">AI Playground</h1>
        <p className="text-sm text-muted-foreground">
          Connect a provider in Settings → AI Providers first, then come back here to chat
          directly with it.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-[calc(100svh-3.5rem)] max-w-4xl flex-col gap-4 px-6 py-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">AI Playground</h1>
          <p className="text-sm text-muted-foreground">
            Chat directly with any connected provider — vision and files coming later.
          </p>
        </div>
        <Badge variant="secondary">v1</Badge>
      </div>

      <div className="flex gap-2">
        <Select value={providerConfigId} onValueChange={setProviderConfigId}>
          <SelectTrigger className="w-56">
            <SelectValue placeholder="Provider" />
          </SelectTrigger>
          <SelectContent>
            {providers.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.label} ({PROVIDER_LABELS[p.provider.toLowerCase() as AIProviderId]})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {models === "loading" ? (
          <Select disabled value="">
            <SelectTrigger className="w-56">
              <SelectValue placeholder="Loading models…" />
            </SelectTrigger>
            <SelectContent />
          </Select>
        ) : Array.isArray(models) ? (
          <Select value={model} onValueChange={setModel}>
            <SelectTrigger className="w-56">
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
        ) : (
          <p className="flex items-center px-2 text-xs text-destructive">
            Couldn&apos;t list models for this provider.
          </p>
        )}
      </div>

      <div className="flex-1 overflow-y-auto rounded-xl border border-border bg-card p-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-muted-foreground">
            <Sparkles className="size-6" />
            <p className="text-sm">Pick a model above and start chatting.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {messages.map((m) => (
              <div key={m.id} className={cn("flex gap-2", m.role === "user" && "flex-row-reverse")}>
                <div
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full",
                    m.role === "assistant" ? "brand-gradient-bg text-white" : "bg-muted",
                  )}
                >
                  {m.role === "assistant" ? <Bot className="size-3.5" /> : <User className="size-3.5" />}
                </div>
                <div
                  className={cn(
                    "max-w-[80%] whitespace-pre-wrap rounded-xl px-3 py-2 text-sm",
                    m.role === "assistant" ? "bg-muted" : "bg-primary text-primary-foreground",
                  )}
                >
                  {m.content || (isStreaming ? "…" : "")}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-end gap-2 rounded-lg border border-input bg-background p-2 focus-within:ring-2 focus-within:ring-ring/50">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          rows={1}
          placeholder="Ask anything…"
          className="max-h-40 flex-1 resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        <Button
          size="icon"
          variant="brand"
          className="size-9 shrink-0"
          disabled={isStreaming || !model}
          onClick={handleSend}
        >
          <Send className="size-4" />
        </Button>
      </div>
    </div>
  );
}
