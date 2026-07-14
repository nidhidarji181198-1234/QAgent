"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { FolderKanban, Plus, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createProject, deleteProject } from "./actions";

interface ProjectRow {
  id: string;
  name: string;
  key: string;
  description: string | null;
  createdAt: Date;
  _count: { requirements: number; tickets: number; testCases: number; bugs: number };
}

export function ProjectsClient({ initialProjects }: { initialProjects: ProjectRow[] }) {
  const [error, formAction, isPending] = useActionState(createProject, undefined);
  const [isDeleting, startTransition] = useTransition();
  const [creating, setCreating] = React.useState(false);
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (error === "OK") {
      toast.success("Project created.");
      formRef.current?.reset();
      setCreating(false);
    } else if (error) {
      toast.error(error);
    }
  }, [error]);

  function handleDelete(id: string) {
    startTransition(async () => {
      const result = await deleteProject(id);
      if (result) toast.error(result);
    });
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every requirement, ticket, test, and run lives inside a project.
          </p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={() => setCreating((v) => !v)}>
          <Plus className="size-4" />
          New Project
        </Button>
      </div>

      {creating && (
        <Card>
          <CardContent className="p-5">
            <form ref={formRef} action={formAction} className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="name">Name</Label>
                  <Input id="name" name="name" placeholder="e.g. Mobile App" required />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="key">Key</Label>
                  <Input id="key" name="key" placeholder="MOB" maxLength={10} required />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="description">Description (optional)</Label>
                <Input id="description" name="description" placeholder="What is this project for?" />
              </div>
              <Button type="submit" variant="brand" className="self-start" disabled={isPending}>
                {isPending ? "Creating…" : "Create Project"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col gap-3">
        {initialProjects.map((project) => (
          <Card key={project.id}>
            <CardContent className="flex items-center justify-between p-5">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-lg bg-accent text-xs font-semibold text-accent-foreground">
                  {project.key}
                </div>
                <div>
                  <p className="text-sm font-medium">{project.name}</p>
                  {project.description && (
                    <p className="text-xs text-muted-foreground">{project.description}</p>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {project._count.requirements} requirements · {project._count.tickets} tickets ·{" "}
                    {project._count.testCases} test cases · {project._count.bugs} bugs
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                disabled={isDeleting}
                onClick={() => handleDelete(project.id)}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="size-4" />
              </Button>
            </CardContent>
          </Card>
        ))}
        {initialProjects.length === 0 && (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <FolderKanban className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No projects yet.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
