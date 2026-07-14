import { cn } from "@/lib/utils";

interface BarChartItem {
  label: string;
  value: number;
  colorClassName: string;
}

/**
 * A minimal horizontal bar chart in plain HTML/CSS — no client JS needed.
 * Direct labels carry identity (never color alone); native `title` gives a
 * lightweight hover readout without requiring a client component.
 */
export function BarChart({ items }: { items: BarChartItem[] }) {
  const max = Math.max(1, ...items.map((i) => i.value));

  return (
    <div className="flex flex-col gap-2.5">
      {items.map((item) => (
        <div
          key={item.label}
          className="flex items-center gap-3"
          title={`${item.label}: ${item.value}`}
        >
          <span className="w-24 shrink-0 text-xs text-muted-foreground">{item.label}</span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className={cn("h-full rounded-full transition-all", item.colorClassName)}
              style={{ width: `${(item.value / max) * 100}%` }}
            />
          </div>
          <span className="w-6 shrink-0 text-right text-xs font-medium tabular-nums">
            {item.value}
          </span>
        </div>
      ))}
    </div>
  );
}
