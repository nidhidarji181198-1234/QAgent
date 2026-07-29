import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  experimental: {
    // Default is 0 for dynamic routes — every revisit to a tab you already viewed re-fetches
    // from scratch. 30s lets quick back-and-forth navigation between sidebar tabs reuse the
    // cached RSC payload instead, without risking stale data: every mutating action already
    // calls revalidatePath(), which busts this cache immediately regardless of the window.
    staleTimes: {
      dynamic: 30,
    },
  },
};

export default nextConfig;
