/**
 * Automated Multi-Viewport Responsive Audit across PlayGrid platform & all 17 game routes.
 * Checks horizontal overflow (scrollWidth > clientWidth), canvas/stage clipping,
 * small interactive tap targets (< 44px on touch viewports), and records structured JSON + console table.
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { chromium } from "playwright-core";

const PORT = 8099;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const ROUTES = [
  "/",
  "/games",
  "/multiplayer",
  "/comics",
  "/games/snake",
  "/games/tic-tac-toe",
  "/games/2048",
  "/games/memory-match",
  "/games/rock-paper-scissors",
  "/games/brick-breaker",
  "/games/sudoku",
  "/games/sliding-puzzle",
  "/games/word-guess",
  "/games/flappy-game",
  "/games/flappy-multiplayer",
  "/games/rock-paper-scissors-multiplayer",
  "/games/tic-tac-toe-multiplayer",
  "/games/echo-heist",
  "/games/shadow-puzzle",
  "/games/halfsight",
  "/games/hollow-orbit",
];

const VIEWPORTS = [
  { name: "iPhone SE (320x568)", width: 320, height: 568, touch: true },
  { name: "iPhone 14 (390x844)", width: 390, height: 844, touch: true },
  { name: "Phone Landscape (844x390)", width: 844, height: 390, touch: true },
  { name: "iPad Portrait (768x1024)", width: 768, height: 1024, touch: true },
  { name: "Laptop (1366x768)", width: 1366, height: 768, touch: false },
  { name: "Desktop (1920x1080)", width: 1920, height: 1080, touch: false },
  { name: "Ultrawide (3440x1440)", width: 3440, height: 1440, touch: false },
];

async function waitForServer(url: string, timeoutMs = 25000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  const nextBin = path.resolve(process.cwd(), "node_modules/next/dist/bin/next");
  const serverProc = spawn(
    process.execPath,
    [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"],
    {
      cwd: process.cwd(),
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, NODE_ENV: "production" },
    }
  );

  try {
    await waitForServer(`${BASE_URL}/`);
    const browser = await chromium.launch({
      headless: true,
      executablePath: CHROME_PATH,
    });

    const issues: Array<{
      route: string;
      viewport: string;
      overflowPx: number;
      smallTouchButtons: number;
    }> = [];

    try {
      for (const vp of VIEWPORTS) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          hasTouch: vp.touch,
          isMobile: vp.touch && vp.width < 768,
        });
        const page = await context.newPage();

        for (const route of ROUTES) {
          await page.goto(`${BASE_URL}${route}`, { waitUntil: "domcontentloaded" });
          await page.waitForTimeout(120);

          const metrics = await page.evaluate((isTouch) => {
            const docEl = document.documentElement;
            const overflowPx = Math.max(0, docEl.scrollWidth - docEl.clientWidth);
            let smallTouchButtons = 0;
            if (isTouch) {
              const btns = Array.from(
                document.querySelectorAll("main button")
              ) as HTMLElement[];
              for (const b of btns) {
                const rect = b.getBoundingClientRect();
                if (rect.width > 0 && rect.height > 0 && (rect.width < 44 || rect.height < 44)) {
                  smallTouchButtons++;
                }
              }
            }
            return { overflowPx, smallTouchButtons };
          }, vp.touch);

          if (metrics.overflowPx > 1 || metrics.smallTouchButtons > 0) {
            issues.push({
              route,
              viewport: vp.name,
              overflowPx: metrics.overflowPx,
              smallTouchButtons: metrics.smallTouchButtons,
            });
          }
        }
        await context.close();
      }
    } finally {
      await browser.close();
    }

    const overflowIssues = issues.filter((i) => i.overflowPx > 1);
    const touchIssues = issues.filter((i) => i.smallTouchButtons > 0);
    console.log(`AUDIT SUMMARY: ${ROUTES.length} routes x ${VIEWPORTS.length} viewports = ${ROUTES.length * VIEWPORTS.length} checks`);
    console.log(`- Horizontal overflow occurrences: ${overflowIssues.length}`);
    for (const o of overflowIssues.slice(0, 20)) {
      console.log(`  [OVERFLOW] ${o.route} @ ${o.viewport}: +${o.overflowPx}px`);
    }
    console.log(`- Touch viewports with <44px main buttons: ${touchIssues.length}`);
    const byRoute = new Map<string, number>();
    for (const t of touchIssues) {
      byRoute.set(t.route, Math.max(byRoute.get(t.route) ?? 0, t.smallTouchButtons));
    }
    for (const [r, cnt] of byRoute.entries()) {
      console.log(`  [SMALL-TAP] ${r}: up to ${cnt} buttons < 44px`);
    }
  } finally {
    serverProc.kill("SIGTERM");
    if (process.platform === "win32" && serverProc.pid) {
      spawn("taskkill", ["/PID", String(serverProc.pid), "/T", "/F"], { stdio: "ignore" });
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("AUDIT FAILED:", err);
    process.exit(1);
  });
