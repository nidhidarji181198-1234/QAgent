import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Top nav for the public marketing page — purely presentational, no auth logic (gating
 * already happened server-side in src/app/page.tsx before this ever renders).
 */
export function MarketingNav() {
  return (
    <header className="relative z-20 mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
      <Link href="/" className="flex items-center gap-2 text-marketing-foreground">
        <span className="flex size-8 items-center justify-center rounded-lg bg-marketing-blue/20 text-marketing-blue-light">
          <Sparkles className="size-4" />
        </span>
        <span className="text-sm font-semibold tracking-tight">QAgent</span>
      </Link>
      <div className="flex items-center gap-2">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="text-marketing-muted-foreground hover:bg-marketing-foreground/[0.06] hover:text-marketing-foreground"
        >
          <Link href="/login">Sign in</Link>
        </Button>
        <Button asChild size="sm" className="marketing-glow-cta border-0">
          <Link href="/register">Get started</Link>
        </Button>
      </div>
    </header>
  );
}
