import { Loader2 } from "lucide-react";

/**
 * Shown instantly while a dashboard page's Server Component data-fetching is in flight
 * (Next.js renders this automatically via the implicit Suspense boundary loading.tsx creates
 * for the segment). Without this, navigation showed a blank/frozen screen for the full
 * duration of the fetch instead of immediate feedback that something is happening.
 */
export default function DashboardLoading() {
  return (
    <div className="flex h-full min-h-[50vh] w-full items-center justify-center">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
    </div>
  );
}
