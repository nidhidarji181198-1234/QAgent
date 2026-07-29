import { FeatureGrid } from "@/components/marketing/feature-grid";
import { ScrollReveal } from "@/components/marketing/scroll-reveal";

export function ProofSection() {
  return (
    <section className="marketing-proof-theme bg-[var(--marketing-proof-bg)] py-24 text-[var(--marketing-proof-fg)]">
      <ScrollReveal className="mx-auto mb-14 max-w-2xl px-6 text-center">
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Every module, <span className="marketing-gradient-text-on-light">one AI-native workflow</span>
        </h2>
        <p className="mt-3 text-[var(--marketing-proof-muted)]">
          From the first requirement to the final release note — every module below is real,
          working, and connected. This is the exact workflow you get on sign-up, powered by the
          AI provider you already trust.
        </p>
      </ScrollReveal>

      <FeatureGrid />
    </section>
  );
}
