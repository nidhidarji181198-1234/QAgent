"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Brain } from "lucide-react";
import { QA_WORKFLOW_NODES } from "@/lib/nav-config";
import { cn } from "@/lib/utils";

const SIZE = 560;
const CENTER = SIZE / 2;
const RADIUS = 224;
const NODE_COUNT = QA_WORKFLOW_NODES.length;

function nodePosition(index: number) {
  // Start at the top (-90deg) and go clockwise around the circle.
  const angle = (index / NODE_COUNT) * 2 * Math.PI - Math.PI / 2;
  return {
    x: CENTER + RADIUS * Math.cos(angle),
    y: CENTER + RADIUS * Math.sin(angle),
  };
}

export function QAWorkflowOrbit() {
  return (
    <div
      className="relative mx-auto"
      style={{ width: SIZE, height: SIZE, maxWidth: "100%" }}
    >
      {/* Orbit ring */}
      <motion.div
        className="absolute inset-0 rounded-full border border-dashed border-border"
        style={{ margin: (SIZE - RADIUS * 2) / 2 }}
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 90, ease: "linear" }}
      />

      {/* Connecting lines */}
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        fill="none"
      >
        {QA_WORKFLOW_NODES.map((node, i) => {
          const { x, y } = nodePosition(i);
          return (
            <motion.line
              key={node.key}
              x1={CENTER}
              y1={CENTER}
              x2={x}
              y2={y}
              stroke="currentColor"
              strokeWidth={1}
              className="text-border"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 0.6 }}
              transition={{ duration: 1, delay: 0.3 + i * 0.06 }}
            />
          );
        })}
      </svg>

      {/* Central AI Brain */}
      <div
        className="absolute flex flex-col items-center justify-center"
        style={{
          left: CENTER,
          top: CENTER,
          transform: "translate(-50%, -50%)",
        }}
      >
        <motion.div
          className="absolute size-40 rounded-full brand-gradient-bg blur-2xl opacity-30"
          animate={{ scale: [1, 1.15, 1], opacity: [0.25, 0.4, 0.25] }}
          transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
        />
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 15 }}
          className="relative flex size-32 items-center justify-center rounded-full brand-gradient-bg shadow-xl shadow-primary/30"
        >
          <motion.div
            animate={{ scale: [1, 1.06, 1] }}
            transition={{ repeat: Infinity, duration: 2.4, ease: "easeInOut" }}
          >
            <Brain className="size-14 text-white" strokeWidth={1.5} />
          </motion.div>
          <motion.div
            className="absolute inset-0 rounded-full border-2 border-white/30"
            animate={{ scale: [1, 1.3], opacity: [0.6, 0] }}
            transition={{ repeat: Infinity, duration: 2.4, ease: "easeOut" }}
          />
        </motion.div>
        <span className="mt-3 text-sm font-semibold tracking-tight">AI Engine</span>
        <span className="text-[11px] text-muted-foreground">Bring your own model</span>
      </div>

      {/* Workflow nodes */}
      {QA_WORKFLOW_NODES.map((node, i) => {
        const { x, y } = nodePosition(i);
        return (
          <motion.div
            key={node.key}
            className="absolute"
            style={{ left: x, top: y, transform: "translate(-50%, -50%)" }}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4 + i * 0.07, type: "spring", stiffness: 260, damping: 20 }}
          >
            <Link
              href={node.href}
              className={cn(
                "group flex w-28 flex-col items-center gap-1.5 rounded-xl border border-border bg-card/90 px-3 py-2.5 text-center shadow-sm backdrop-blur transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10",
              )}
            >
              <span className="flex size-7 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-accent-foreground">
                {i + 1}
              </span>
              <span className="text-xs font-medium leading-tight">{node.label}</span>
            </Link>
          </motion.div>
        );
      })}
    </div>
  );
}
