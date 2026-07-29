import { chromium, type Page } from "playwright";
import { prisma } from "@/lib/db/prisma";
import { CrawlStatus } from "@prisma/client";
import { analyzeAndPersistIssue, autoApproveHighConfidenceIssues } from "@/lib/inspector/analysis";
import { CRAWL_LIMITS, isDestructiveLabel, isSameOrigin, isSensitiveField } from "./safety";

const NAV_TIMEOUT_MS = 15_000;

interface CrawlParams {
  sessionId: string;
  orgId: string;
  projectId: string;
  userId: string;
  targetUrl: string;
  loginUrl?: string;
  loginEmail?: string;
  loginPassword?: string;
  interactive: boolean;
  maxPages: number;
}

async function attemptLogin(page: Page, loginUrl: string, email: string, password: string) {
  try {
    await page.goto(loginUrl, { waitUntil: "networkidle", timeout: NAV_TIMEOUT_MS });
    const emailInput = page.locator('input[type="email"], input[name*="email" i]').first();
    const passwordInput = page.locator('input[type="password"]').first();
    if ((await emailInput.count()) === 0 || (await passwordInput.count()) === 0) return;

    await emailInput.fill(email);
    await passwordInput.fill(password);

    const submitButton = page
      .locator('button[type="submit"], button:has-text("Sign in"), button:has-text("Log in")')
      .first();
    if ((await submitButton.count()) > 0) {
      await submitButton.click();
      await page.waitForLoadState("networkidle", { timeout: NAV_TIMEOUT_MS }).catch(() => {});
    }
  } catch {
    // Best-effort — if login fails, the crawl still proceeds from targetUrl (it'll just see
    // whatever an unauthenticated visitor sees, which is itself potentially useful signal).
  }
}

async function performSafeInteractions(
  page: Page,
  remainingBudget: number,
  originUrl: string,
): Promise<{ actions: string[]; used: number }> {
  const actions: string[] = [];
  let used = 0;
  if (remainingBudget <= 0) return { actions, used };

  // Fill obviously-benign text-like inputs with fake data (never password/payment fields).
  const textInputs = await page.locator('input[type="text"], input[type="search"], input[type="email"]').all();
  for (const input of textInputs.slice(0, 5)) {
    const type = await input.getAttribute("type");
    const name = await input.getAttribute("name");
    const id = await input.getAttribute("id");
    if (isSensitiveField({ type, name, id })) continue;
    try {
      await input.fill("QA Test Input");
      actions.push(`Filled input (name="${name ?? id ?? "unknown"}") with test data.`);
    } catch {
      // element may not be fillable (hidden/disabled) — skip silently
    }
  }

  // Click a bounded number of safe-looking buttons/links.
  const candidates = await page.locator('button, a[role="button"], input[type="submit"]').all();
  for (const el of candidates) {
    if (used >= Math.min(remainingBudget, CRAWL_LIMITS.maxInteractionsPerPage)) break;
    let label = "";
    try {
      label = (await el.innerText().catch(() => "")) || (await el.getAttribute("aria-label")) || "";
    } catch {
      continue;
    }
    if (isDestructiveLabel(label)) continue;
    if (!label.trim()) continue;

    try {
      // Anchor tags styled as buttons can still navigate off-origin (checkout handoffs, OAuth
      // "Sign in with ..." links, etc.) — the crawl's same-origin boundary must hold for clicks,
      // not just for which links get queued for future crawling.
      const href = await el.getAttribute("href");
      if (href && !isSameOrigin(new URL(href, originUrl).toString(), originUrl)) continue;
    } catch {
      continue;
    }

    try {
      const visible = await el.isVisible();
      const enabled = await el.isEnabled();
      if (!visible || !enabled) continue;
      await el.click({ timeout: 2000 });
      actions.push(`Clicked "${label.trim()}".`);
      used++;
      await page.waitForTimeout(300);
    } catch {
      // click failed (detached, covered, navigated away) — skip, not fatal
    }
  }

  return { actions, used };
}

export async function runAutonomousCrawl(params: CrawlParams): Promise<void> {
  const browser = await chromium.launch({ headless: true });

  try {
    const context = await browser.newContext();
    const page = await context.newPage();

    if (params.loginUrl && params.loginEmail && params.loginPassword) {
      await attemptLogin(page, params.loginUrl, params.loginEmail, params.loginPassword);
    }

    const visited = new Set<string>();
    const queue: string[] = [params.targetUrl];
    let pagesVisited = 0;
    let totalInteractions = 0;

    while (queue.length > 0 && pagesVisited < params.maxPages) {
      const url = queue.shift()!;
      const normalized = url.split("#")[0];
      if (visited.has(normalized)) continue;
      visited.add(normalized);

      const consoleLogs: string[] = [];
      const networkLogs: string[] = [];
      const consoleListener = (msg: { type: () => string; text: () => string }) => {
        if (msg.type() === "error" || msg.type() === "warning") {
          consoleLogs.push(`[${msg.type()}] ${msg.text()}`);
        }
      };
      const responseListener = (res: { status: () => number; url: () => string }) => {
        if (res.status() >= 400) {
          networkLogs.push(`${res.status()} ${res.url()}`);
        }
      };
      page.on("console", consoleListener);
      page.on("response", responseListener);

      try {
        await page.goto(normalized, { waitUntil: "networkidle", timeout: NAV_TIMEOUT_MS });
      } catch {
        page.off("console", consoleListener);
        page.off("response", responseListener);
        continue;
      }

      let actionsLog: string[] = [];
      if (params.interactive && totalInteractions < CRAWL_LIMITS.maxInteractionsPerSession) {
        const remaining = CRAWL_LIMITS.maxInteractionsPerSession - totalInteractions;
        const { actions, used } = await performSafeInteractions(page, remaining, params.targetUrl);
        actionsLog = actions;
        totalInteractions += used;
      }

      // Discover same-origin links to extend the crawl queue.
      const hrefs = await page
        .locator("a[href]")
        .evaluateAll((els) => els.map((e) => (e as HTMLAnchorElement).href))
        .catch(() => [] as string[]);
      for (const href of hrefs) {
        const clean = href.split("#")[0];
        if (isSameOrigin(clean, params.targetUrl) && !visited.has(clean) && !queue.includes(clean)) {
          queue.push(clean);
        }
      }

      const screenshotBuffer = await page.screenshot({ type: "png" }).catch(() => null);

      page.off("console", consoleListener);
      page.off("response", responseListener);

      if (screenshotBuffer) {
        const screenshotDataUri = `data:image/png;base64,${screenshotBuffer.toString("base64")}`;
        const result = await analyzeAndPersistIssue({
          orgId: params.orgId,
          projectId: params.projectId,
          sessionId: params.sessionId,
          screenshotDataUri,
          pageUrl: normalized,
          consoleLogs: consoleLogs.length > 0 ? consoleLogs.join("\n") : undefined,
          networkLogs: networkLogs.length > 0 ? networkLogs.join("\n") : undefined,
          actionsLog: actionsLog.length > 0 ? actionsLog.join("\n") : undefined,
        });

        if (!("error" in result) && result.created.length > 0) {
          await autoApproveHighConfidenceIssues(result.created, params.orgId, params.projectId, params.userId);
        }
      }

      pagesVisited++;
      await prisma.inspectionSession.update({
        where: { id: params.sessionId },
        data: { pagesVisited },
      });
    }

    await prisma.inspectionSession.update({
      where: { id: params.sessionId },
      data: { status: CrawlStatus.COMPLETED, endedAt: new Date() },
    });
  } catch (err) {
    await prisma.inspectionSession.update({
      where: { id: params.sessionId },
      data: { status: CrawlStatus.FAILED, errorMessage: (err as Error).message, endedAt: new Date() },
    });
  } finally {
    await browser.close().catch(() => {});
  }
}
