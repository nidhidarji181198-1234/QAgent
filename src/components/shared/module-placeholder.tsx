import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function ModulePlaceholder({
  icon: Icon,
  title,
  description,
  tier = "v1",
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  tier?: "v1" | "v1.5" | "v2";
}) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
        <Badge variant="secondary">{tier}</Badge>
      </div>

      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <Icon className="size-6" />
          </div>
          <p className="max-w-sm text-sm text-muted-foreground">
            This workspace is scaffolded and ready to build out. Connect an AI provider in
            Settings to light up generation here.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
