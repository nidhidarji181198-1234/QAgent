"use client";

import * as React from "react";
import { motion, useMotionValue, useSpring, useReducedMotion } from "framer-motion";
import { ShieldCheck, Bug, FlaskConical, Bot, CheckCircle2, type LucideIcon } from "lucide-react";

const SIZE = 240;
const CENTER = SIZE / 2;
const ORBIT_RADIUS = 106;

interface OrbitIcon {
  icon: LucideIcon;
  label: string;
}

// Bug, test case, automation, verified — the shape of the QA workflow itself, orbiting the
// shield to suggest continuous automated testing rather than a generic decorative shape.
const ORBIT_ICONS: OrbitIcon[] = [
  { icon: Bug, label: "Bug detection" },
  { icon: FlaskConical, label: "Test cases" },
  { icon: Bot, label: "Automation" },
  { icon: CheckCircle2, label: "Verified" },
];

function orbitPosition(index: number, total: number) {
  const angle = (index / total) * 2 * Math.PI - Math.PI / 2;
  return {
    x: CENTER + ORBIT_RADIUS * Math.cos(angle),
    y: CENTER + ORBIT_RADIUS * Math.sin(angle),
  };
}

/**
 * The hero's floating glowing shape — a shield-and-checkmark core (reads immediately as
 * "quality/verified") framed by a slowly rotating hexagon, orbited by small icon nodes
 * representing the QA workflow (bug detection, test cases, automation, verification).
 * Continuous float/rotate plus mouse-parallax tilt, same mechanics as before.
 */
export function HeroGlowShape() {
  const prefersReducedMotion = useReducedMotion();

  const tiltX = useMotionValue(0);
  const tiltY = useMotionValue(0);
  const springX = useSpring(tiltX, { stiffness: 80, damping: 20 });
  const springY = useSpring(tiltY, { stiffness: 80, damping: 20 });

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;
    tiltY.set(relX * 16);
    tiltX.set(relY * -16);
  }

  function handleMouseLeave() {
    tiltX.set(0);
    tiltY.set(0);
  }

  return (
    <div
      className="relative mx-auto flex size-64 items-center justify-center sm:size-80"
      style={{ perspective: 800 }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
    >
      {/* Ambient glow */}
      <div className="absolute size-48 rounded-full bg-marketing-blue/50 blur-3xl sm:size-64" />

      <motion.div
        style={{ rotateX: springX, rotateY: springY }}
        animate={{ y: [0, -14, 0] }}
        transition={{ repeat: Infinity, duration: 6, ease: "easeInOut" }}
        className="relative"
      >
        <div className="relative" style={{ width: SIZE, height: SIZE }}>
          {/* Hexagon frame — slow ambient rotation, kept faint so the shield stays the focal point. */}
          <motion.svg
            width={SIZE}
            height={SIZE}
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            fill="none"
            className="absolute inset-0"
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 60, ease: "linear" }}
          >
            <polygon
              points={`${CENTER},18 ${SIZE - 30},${CENTER - 40} ${SIZE - 30},${CENTER + 40} ${CENTER},${SIZE - 18} 30,${CENTER + 40} 30,${CENTER - 40}`}
              fill="url(#hero-shape-fill)"
              fillOpacity="0.12"
              stroke="var(--marketing-blue-light)"
              strokeOpacity="0.5"
              strokeWidth="1.5"
            />
            <defs>
              <linearGradient id="hero-shape-fill" x1="0" y1="0" x2={SIZE} y2={SIZE} gradientUnits="userSpaceOnUse">
                <stop stopColor="var(--marketing-blue)" />
                <stop offset="1" stopColor="var(--marketing-periwinkle)" />
              </linearGradient>
            </defs>
          </motion.svg>

          {/* Orbit ring of QA workflow icons — revolves around the shield; each icon counter-
              rotates at the same rate so it stays upright instead of spinning in place. */}
          <motion.div
            className="absolute inset-0"
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 24, ease: "linear" }}
          >
            {ORBIT_ICONS.map((item, i) => {
              const { x, y } = orbitPosition(i, ORBIT_ICONS.length);
              return (
                <motion.div
                  key={item.label}
                  className="absolute flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-marketing-border bg-marketing-void/70 text-marketing-periwinkle shadow-[0_0_18px_-2px_var(--marketing-blue)] backdrop-blur-sm"
                  style={{ left: x, top: y }}
                  animate={{ rotate: -360 }}
                  transition={{ repeat: Infinity, duration: 24, ease: "linear" }}
                >
                  <item.icon className="size-6" />
                </motion.div>
              );
            })}
          </motion.div>

          {/* Central shield — the immediately-readable "quality assured" core. */}
          <div
            className="absolute flex items-center justify-center rounded-2xl border border-marketing-blue-light/40 text-white shadow-[0_0_40px_-4px_var(--marketing-blue)]"
            style={{
              left: CENTER,
              top: CENTER,
              width: 76,
              height: 76,
              transform: "translate(-50%, -50%)",
              backgroundImage: "var(--marketing-cta-gradient)",
            }}
          >
            <ShieldCheck className="size-9" strokeWidth={1.75} />
          </div>
        </div>
      </motion.div>
    </div>
  );
}
