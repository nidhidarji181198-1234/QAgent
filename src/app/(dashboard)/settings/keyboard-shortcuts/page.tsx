import { Fragment } from "react";
import { Card, CardContent } from "@/components/ui/card";

const SHORTCUTS = [
  {
    section: "Navigation",
    items: [
      { keys: ["⌘", "K"], description: "Open the command palette to jump to any module" },
      { keys: ["Esc"], description: "Close the command palette or any open dialog" },
    ],
  },
  {
    section: "AI Assistant & Playground",
    items: [
      { keys: ["Enter"], description: "Send your message" },
      { keys: ["Shift", "Enter"], description: "Insert a new line without sending" },
    ],
  },
];

function Kbd({ children }: { children: string }) {
  return (
    <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-xs font-medium">
      {children}
    </kbd>
  );
}

export default function KeyboardShortcutsPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Keyboard Shortcuts</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Shortcuts available today. More land alongside new modules.
        </p>
      </div>

      {SHORTCUTS.map((group) => (
        <Card key={group.section}>
          <CardContent className="p-5">
            <h2 className="mb-4 text-sm font-semibold">{group.section}</h2>
            <div className="flex flex-col divide-y divide-border">
              {group.items.map((item) => (
                <div
                  key={item.description}
                  className="flex items-center justify-between gap-4 py-2.5"
                >
                  <span className="text-sm text-muted-foreground">{item.description}</span>
                  <div className="flex shrink-0 items-center gap-1">
                    {item.keys.map((key, i) => (
                      <Fragment key={key}>
                        {i > 0 && <span className="text-xs text-muted-foreground">+</span>}
                        <Kbd>{key}</Kbd>
                      </Fragment>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
