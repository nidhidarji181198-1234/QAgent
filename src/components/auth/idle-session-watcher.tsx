"use client";

import { useEffect, useRef } from "react";
import { signOut } from "next-auth/react";
import { IDLE_TTL_MS } from "@/lib/auth/constants";

const ACTIVITY_EVENTS = ["mousemove", "keydown", "click", "scroll", "touchstart"] as const;

/**
 * Client-side backstop for auto-logout: the server already invalidates an idle UserSession on
 * its own (see the jwt callback in src/lib/auth/auth.ts), but a truly idle tab makes no requests
 * at all, so nothing would trigger that check. This watches for real user interaction and signs
 * out proactively once IDLE_TTL_MS has elapsed with none.
 */
export function IdleSessionWatcher() {
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    function reset() {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        void signOut({ redirectTo: "/login" });
      }, IDLE_TTL_MS);
    }

    reset();
    ACTIVITY_EVENTS.forEach((event) => window.addEventListener(event, reset, { passive: true }));

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, reset));
    };
  }, []);

  return null;
}
