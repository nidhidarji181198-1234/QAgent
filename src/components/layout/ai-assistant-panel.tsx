"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, Sparkles, X, Bot, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useUIStore } from "@/stores/use-ui-store";
import { useAIAssistantStore } from "@/stores/use-ai-assistant-store";
import { cn } from "@/lib/utils";
import { getAssistantStatus } from "@/lib/ai/assistant-status";

const SUGGESTIONS = [
  "Generate test cases for this ticket",
  "Explain what this requirement impacts",
  "Review my Playwright script for flakiness",
  "Draft a bug report from these logs",
];

type Status = { connected: true; providerLabel: string; model: string } | { connected: false };

export function AIAssistantPanel() {
  const { aiPanelOpen, setAIPanelOpen } = useUIStore();
  const { messages, addMessage, appendToLastMessage, isStreaming, setStreaming } =
    useAIAssistantStore();
  const [input, setInput] = React.useState("");
  const [status, setStatus] = React.useState<Status>({ connected: false });

  const refreshStatus = React.useCallback(() => {
    getAssistantStatus().then(setStatus);
  }, []);

  React.useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  async function handleSend(text?: string) {
    const content = text ?? input;
    if (!content.trim() || isStreaming) return;

    const history = [...messages, { role: "user" as const, content }];
    addMessage({ id: crypto.randomUUID(), role: "user", content, createdAt: Date.now() });
    setInput("");
    addMessage({ id: crypto.randomUUID(), role: "assistant", content: "", createdAt: Date.now() });
    setStreaming(true);

    try {
      const res = await fetch("/api/ai/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!res.ok || !res.body) {
        const message = await res.text();
        appendToLastMessage(message || "Something went wrong talking to the AI provider.");
        refreshStatus();
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        appendToLastMessage(decoder.decode(value, { stream: true }));
      }
    } catch {
      appendToLastMessage("Network error reaching the AI provider.");
    } finally {
      setStreaming(false);
    }
  }

  return (
    <AnimatePresence initial={false}>
      {aiPanelOpen && (
        <motion.aside
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 360, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 32 }}
          className="hidden lg:flex h-svh shrink-0 flex-col overflow-hidden border-l border-border bg-card"
        >
          <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-4">
            <div className="flex size-6 items-center justify-center rounded-md brand-gradient-bg text-white">
              <Sparkles className="size-3.5" />
            </div>
            <span className="text-sm font-semibold">AI Assistant</span>
            <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  status.connected ? "bg-success" : "bg-muted-foreground/40",
                )}
              />
              {status.connected ? status.providerLabel : "No provider connected"}
            </span>
            <button
              onClick={() => setAIPanelOpen(false)}
              className="rounded-md p-1 text-muted-foreground hover:bg-accent"
            >
              <X className="size-4" />
            </button>
          </div>

          <ScrollArea className="flex-1 px-4 py-4">
            {messages.length === 0 ? (
              <div className="flex flex-col gap-3">
                <p className="text-sm text-muted-foreground">
                  I have full context of this project — requirements, tickets, test cases,
                  and runs. Try asking:
                </p>
                <div className="flex flex-col gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => handleSend(s)}
                      className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-left text-sm transition-colors hover:bg-accent"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={cn("flex gap-2", m.role === "user" && "flex-row-reverse")}
                  >
                    <div
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full",
                        m.role === "assistant" ? "brand-gradient-bg text-white" : "bg-muted",
                      )}
                    >
                      {m.role === "assistant" ? (
                        <Bot className="size-3.5" />
                      ) : (
                        <User className="size-3.5" />
                      )}
                    </div>
                    <div
                      className={cn(
                        "max-w-[85%] whitespace-pre-wrap rounded-xl px-3 py-2 text-sm",
                        m.role === "assistant" ? "bg-muted" : "bg-primary text-primary-foreground",
                      )}
                    >
                      {m.content || (isStreaming ? "…" : "")}
                    </div>
                  </div>
                ))}
                {isStreaming && (
                  <div className="flex items-center gap-1 pl-8 text-muted-foreground">
                    <span className="size-1.5 animate-bounce rounded-full bg-current [animation-delay:-0.3s]" />
                    <span className="size-1.5 animate-bounce rounded-full bg-current [animation-delay:-0.15s]" />
                    <span className="size-1.5 animate-bounce rounded-full bg-current" />
                  </div>
                )}
              </div>
            )}
          </ScrollArea>

          <div className="border-t border-border p-3">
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
                placeholder="Ask the AI assistant…"
                className="max-h-32 flex-1 resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
              <Button
                size="icon"
                variant="brand"
                className="size-8 shrink-0"
                disabled={isStreaming}
                onClick={() => handleSend()}
              >
                <Send className="size-3.5" />
              </Button>
            </div>
            <p className="mt-1.5 px-1 text-[11px] text-muted-foreground">
              {status.connected
                ? `Using ${status.providerLabel} · ${status.model}`
                : "Connect a provider in Settings → AI Providers to enable responses."}
            </p>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
