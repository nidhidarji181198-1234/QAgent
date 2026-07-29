"use client";

import * as React from "react";
import { MotionConfig } from "framer-motion";
import { cn } from "@/lib/utils";

interface AtmosphericBackgroundProps extends React.ComponentProps<"div"> {
  /** "full" for the landing hero (larger glow blobs); "subtle" for login/register backdrops. */
  variant?: "full" | "subtle";
}

/**
 * Shared dark backdrop for the public marketing surface (landing hero + login/register).
 * Scoped entirely by the .marketing-theme class in globals.css — never touches the app's
 * real :root/.dark tokens the authenticated dashboard depends on.
 */
export function AtmosphericBackground({
  variant = "full",
  className,
  children,
  ...props
}: AtmosphericBackgroundProps) {
  return (
    <MotionConfig reducedMotion="user">
      <div className={cn("marketing-theme relative isolate overflow-hidden marketing-hero-bg", className)} {...props}>
        <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
          <div
            className={cn(
              "absolute rounded-full blur-3xl opacity-40",
              variant === "full"
                ? "-top-32 -left-24 size-[32rem] bg-marketing-blue/40"
                : "-top-20 -left-16 size-64 bg-marketing-blue/30",
            )}
          />
          <div
            className={cn(
              "absolute rounded-full blur-3xl opacity-30",
              variant === "full"
                ? "top-1/3 -right-24 size-[28rem] bg-marketing-periwinkle/30"
                : "top-1/4 -right-16 size-56 bg-marketing-periwinkle/20",
            )}
          />
        </div>
        <div className="relative z-10">{children}</div>
      </div>
    </MotionConfig>
  );
}
