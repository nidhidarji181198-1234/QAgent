"use client";

import { AtmosphericBackground } from "@/components/marketing/atmospheric-background";
import { MarketingNav } from "@/components/marketing/marketing-nav";
import { HeroSection } from "@/components/marketing/hero-section";
import { LogoRow } from "@/components/marketing/logo-row";
import { ProofSection } from "@/components/marketing/proof-section";
import { MarketingFooter } from "@/components/marketing/marketing-footer";

/** Composes the full public marketing page. */
export function MarketingHome() {
  return (
    <>
      <AtmosphericBackground variant="full" className="flex min-h-svh flex-col">
        <MarketingNav />
        <HeroSection />
        <LogoRow />
      </AtmosphericBackground>
      <ProofSection />
      <MarketingFooter />
    </>
  );
}
