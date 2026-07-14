"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { ChevronDown, Database, Download, Sparkles, Trash2 } from "lucide-react";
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
import { toCsv, toJson, toSql, sanitizeTableName } from "@/lib/test-data/convert";
import { generateTestData, deleteTestDataSet } from "./actions";

interface Column {
  name: string;
  type: string;
}

interface TestDataSetRow {
  id: string;
  name: string;
  format: string;
  schema: unknown;
  data: unknown;
  rowCount: number | null;
  createdAt: Date;
}

function asColumns(value: unknown): Column[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is Column => !!v && typeof v === "object" && "name" in v);
}

function asRows(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
}

function download(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function DataSetDetail({ set }: { set: TestDataSetRow }) {
  const columns = asColumns(set.schema);
  const rows = asRows(set.data);

  function handleDownload() {
    if (set.format === "CSV") download(`${set.name}.csv`, toCsv(columns, rows));
    else if (set.format === "SQL") download(`${set.name}.sql`, toSql(sanitizeTableName(set.name), columns, rows));
    else download(`${set.name}.json`, toJson(rows));
  }

  return (
    <div className="flex flex-col gap-3 border-t border-border px-4 py-4">
      <div className="flex justify-end">
        <Button size="sm" variant="secondary" className="gap-1.5" onClick={handleDownload}>
          <Download className="size-3.5" />
          Download as {set.format}
        </Button>
      </div>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50">
            <tr>
              {columns.map((c) => (
                <th key={c.name} className="whitespace-nowrap px-3 py-2 font-medium">
                  {c.name}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">({c.type})</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row, i) => (
              <tr key={i}>
                {columns.map((c) => (
                  <td key={c.name} className="whitespace-nowrap px-3 py-2">
                    {String(row[c.name] ?? "")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TestDataClient({ initialSets }: { initialSets: TestDataSetRow[] }) {
  const [error, formAction, isPending] = useActionState(generateTestData, undefined);
  const [isDeleting, startTransition] = useTransition();
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [format, setFormat] = React.useState("JSON");
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (error === "OK") {
      toast.success("Test data generated.");
      formRef.current?.reset();
    } else if (error) {
      toast.error(error);
    }
  }, [error]);

  function handleDelete(id: string) {
    startTransition(() => deleteTestDataSet(id));
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Test Data Studio</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Describe the shape of data you need — AI generates 15 realistic rows, including
            boundary values, downloadable as JSON, CSV, or SQL.
          </p>
        </div>
        <Badge variant="secondary">v1</Badge>
      </div>

      <Card>
        <CardContent className="p-5">
          <form ref={formRef} action={formAction} className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="name">Dataset name</Label>
                <Input id="name" name="name" placeholder="e.g. sample_users" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Format</Label>
                <input type="hidden" name="format" value={format} />
                <Select value={format} onValueChange={setFormat}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="JSON">JSON</SelectItem>
                    <SelectItem value="CSV">CSV</SelectItem>
                    <SelectItem value="SQL">SQL</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="description">Describe the data</Label>
              <textarea
                id="description"
                name="description"
                rows={5}
                placeholder="e.g. Users with name, email, age (18-65), and isActive boolean. Include some international names and a couple of edge-case ages."
                className="rounded-lg border border-input bg-transparent px-3 py-2 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                required
              />
            </div>
            <Button type="submit" variant="brand" className="gap-2 self-start" disabled={isPending}>
              <Sparkles className="size-4" />
              {isPending ? "Generating…" : "Generate Test Data"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">Datasets ({initialSets.length})</h2>
        {initialSets.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <Database className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No datasets yet.</p>
            </CardContent>
          </Card>
        ) : (
          initialSets.map((set) => (
            <Card key={set.id} className="overflow-hidden py-0">
              <Collapsible open={openId === set.id} onOpenChange={(o) => setOpenId(o ? set.id : null)}>
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <CollapsibleTrigger className="flex flex-1 items-center gap-2 text-left">
                    <ChevronDown
                      className={cn(
                        "size-4 shrink-0 text-muted-foreground transition-transform",
                        openId === set.id && "rotate-180",
                      )}
                    />
                    <div>
                      <p className="text-sm font-medium">{set.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {set.rowCount} rows · {new Date(set.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </CollapsibleTrigger>
                  <Badge variant="outline">{set.format}</Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={isDeleting}
                    onClick={() => handleDelete(set.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <CollapsibleContent>
                  <DataSetDetail set={set} />
                </CollapsibleContent>
              </Collapsible>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
