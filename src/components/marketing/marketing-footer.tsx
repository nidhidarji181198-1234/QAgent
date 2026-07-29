// No /privacy or /terms routes exist in the app yet — kept as plain static text rather
// than fabricating dead links.
export function MarketingFooter() {
  return (
    <footer className="marketing-proof-theme bg-[var(--marketing-proof-bg)] py-10 text-center text-sm text-[var(--marketing-proof-muted)]">
      <p>&copy; {new Date().getFullYear()} QAgent. All rights reserved.</p>
    </footer>
  );
}
