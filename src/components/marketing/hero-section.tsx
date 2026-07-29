"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeroBadgeRow } from "@/components/marketing/hero-badge-row";
import { HeroGlowShape } from "@/components/marketing/hero-glow-shape";

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0 },
};

export function HeroSection() {
  return (
    <section className="mx-auto flex max-w-4xl flex-col items-center gap-8 px-6 pb-24 pt-28 text-center sm:pt-36">
      <motion.div initial="hidden" animate="visible" variants={fadeUp} transition={{ duration: 0.5 }}>
        <HeroBadgeRow />
      </motion.div>

      <motion.h1
        initial="hidden"
        animate="visible"
        variants={fadeUp}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="text-4xl font-semibold leading-[1.1] tracking-tight sm:text-6xl"
      >
        <span className="block text-marketing-muted-foreground">Requirements to release,</span>
        <span className="marketing-gradient-text block">orchestrated by AI you control.</span>
      </motion.h1>

      <motion.p
        initial="hidden"
        animate="visible"
        variants={fadeUp}
        transition={{ duration: 0.5, delay: 0.2 }}
        className="max-w-xl text-balance text-marketing-muted-foreground"
      >
        QAgent connects requirements, test cases, automation, and bug triage into one AI-native
        workflow — powered by the OpenAI, Claude, Gemini, or local model you already trust.
      </motion.p>

      <motion.div
        initial="hidden"
        animate="visible"
        variants={fadeUp}
        transition={{ duration: 0.5, delay: 0.3 }}
        className="flex flex-wrap items-center justify-center gap-3"
      >
        <Button asChild size="lg" className="marketing-glow-cta gap-2 border-0">
          <Link href="/register">
            Get started
            <ArrowRight className="size-4" />
          </Link>
        </Button>
        <Button
          asChild
          variant="ghost"
          size="icon"
          className="size-11 rounded-full border border-marketing-border text-marketing-foreground hover:bg-marketing-foreground/[0.06]"
        >
          <Link href="/login" aria-label="Sign in">
            <PlayCircle className="size-5" />
          </Link>
        </Button>
      </motion.div>

      <motion.div
        initial="hidden"
        animate="visible"
        variants={fadeUp}
        transition={{ duration: 0.6, delay: 0.35 }}
        className="w-full"
      >
        <HeroGlowShape />
      </motion.div>
    </section>
  );
}
