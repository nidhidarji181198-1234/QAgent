"use client";

import * as React from "react";
import { motion } from "framer-motion";

interface ScrollRevealProps {
  children: React.ReactNode;
  /** Stagger offset in seconds, e.g. index * 0.08 for a grid of cards. */
  delay?: number;
  className?: string;
}

/**
 * Reusable fade + slight-upward-slide reveal, triggered once when scrolled into view.
 * Respects prefers-reduced-motion via the ancestor MotionConfig (AtmosphericBackground).
 */
export function ScrollReveal({ children, delay = 0, className }: ScrollRevealProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.5, delay, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
