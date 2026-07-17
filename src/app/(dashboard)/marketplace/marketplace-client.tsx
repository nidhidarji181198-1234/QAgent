"use client";

import * as React from "react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Download, Store } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { importPrompt, importTemplate } from "./actions";

interface SharedPrompt {
  id: string;
  name: string;
  module: string;
  description: string | null;
  isMine: boolean;
  org: { name: string };
}

interface SharedTemplate {
  id: string;
  name: string;
  type: string;
  description: string | null;
  isMine: boolean;
  org: { name: string };
}

function ItemCard({
  name,
  tag,
  description,
  orgName,
  isMine,
  onImport,
}: {
  name: string;
  tag: string;
  description: string | null;
  orgName: string;
  isMine: boolean;
  onImport: () => void;
}) {
  const [isPending, startTransition] = useTransition();

  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{name}</p>
          {description && <p className="truncate text-xs text-muted-foreground">{description}</p>}
          <div className="mt-1 flex items-center gap-1.5">
            <Badge variant="secondary">{tag.replace(/_/g, " ")}</Badge>
            <span className="text-xs text-muted-foreground">by {orgName}</span>
          </div>
        </div>
        {isMine ? (
          <Badge variant="outline">Yours</Badge>
        ) : (
          <Button
            size="sm"
            variant="outline"
            className="shrink-0 gap-1.5"
            disabled={isPending}
            onClick={() => startTransition(async () => { await onImport(); toast.success(`Imported "${name}".`); })}
          >
            <Download className="size-3.5" />
            {isPending ? "Importing…" : "Import"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export function MarketplaceClient({
  sharedPrompts,
  sharedTemplates,
}: {
  sharedPrompts: SharedPrompt[];
  sharedTemplates: SharedTemplate[];
}) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Marketplace</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Prompts and templates shared publicly by any organization on this platform.
          Mark your own as shared from Prompt Library or Templates.
        </p>
      </div>

      <Tabs defaultValue="prompts">
        <TabsList>
          <TabsTrigger value="prompts">Prompts ({sharedPrompts.length})</TabsTrigger>
          <TabsTrigger value="templates">Templates ({sharedTemplates.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="prompts">
          <div className="flex flex-col gap-3">
            {sharedPrompts.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
                  <Store className="size-6 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    Nothing shared yet — mark a prompt as shared in Prompt Library.
                  </p>
                </CardContent>
              </Card>
            ) : (
              sharedPrompts.map((p) => (
                <ItemCard
                  key={p.id}
                  name={p.name}
                  tag={p.module}
                  description={p.description}
                  orgName={p.org.name}
                  isMine={p.isMine}
                  onImport={() => importPrompt(p.id)}
                />
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="templates">
          <div className="flex flex-col gap-3">
            {sharedTemplates.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
                  <Store className="size-6 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    Nothing shared yet — mark a template as shared in Templates.
                  </p>
                </CardContent>
              </Card>
            ) : (
              sharedTemplates.map((t) => (
                <ItemCard
                  key={t.id}
                  name={t.name}
                  tag={t.type}
                  description={t.description}
                  orgName={t.org.name}
                  isMine={t.isMine}
                  onImport={() => importTemplate(t.id)}
                />
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
