import { cn } from "@/lib/utils";

interface Pill {
  label: string;
  live?: boolean;
}

const PILLS: Pill[] = [
  { label: "All systems operational", live: true },
  { label: "Bring your own AI" },
  { label: "SOC2-minded by design" },
];

/**
 * Small pill-shaped trust/status badges above the hero headline. Bespoke markup (not the
 * shared Badge primitive) so the dashboard's Badge styling contract stays untouched — shape
 * and spacing conventions mirror it for visual family resemblance.
 */
export function HeroBadgeRow() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {PILLS.map((pill) => (
        <span
          key={pill.label}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium",
            "border-marketing-border bg-marketing-foreground/[0.04] text-marketing-muted-foreground",
          )}
        >
          {pill.live && (
            <span className="relative flex size-1.5">
              <span
                className="marketing-status-dot absolute inline-flex size-1.5 rounded-full bg-marketing-blue-light"
                aria-hidden="true"
              />
              <span className="relative inline-flex size-1.5 rounded-full bg-marketing-blue-light" aria-hidden="true" />
            </span>
          )}
          {pill.label}
        </span>
      ))}
    </div>
  );
}
