import { ScrollReveal } from "@/components/marketing/scroll-reveal";

// Placeholder wordmarks — not real or fabricated company logos. Trivially swappable later
// for actual customer logos (replace the string array, or per-item swap to next/image).
const PLACEHOLDER_WORDMARKS = ["ACME QA", "NORTHWIND", "VELOCITY LABS", "BRIGHTPATH", "ORBITAL"];

export function LogoRow() {
  return (
    <ScrollReveal delay={0.1} className="mx-auto max-w-4xl px-6 pb-20">
      <p className="mb-6 text-center text-xs font-medium uppercase tracking-widest text-marketing-muted-foreground">
        Trusted by QA teams shipping fast
      </p>
      <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4 opacity-60">
        {PLACEHOLDER_WORDMARKS.map((name) => (
          <span key={name} className="text-sm font-semibold tracking-wide text-marketing-foreground">
            {name}
          </span>
        ))}
      </div>
    </ScrollReveal>
  );
}
