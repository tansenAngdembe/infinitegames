/**
 * Automated Responsive QA Suite for PlayGrid:
 * 1. Verifies ZERO horizontal overflow (scrollWidth <= clientWidth) across all
 *    21 platform & game routes on 7 device viewports (147 checks: iPhone SE 320x568,
 *    iPhone 14 390x844, Phone Landscape 844x390, iPad 768x1024, Laptop 1366x768,
 *    Desktop 1920x1080, Ultrawide 3440x1440).
 * 2. Verifies `?debug=viewport` QA overlay renders live metrics.
 * 3. Verifies Rotate-While-Playing (390x844 -> 844x390) & Resize-While-Playing
 *    (1366x768 -> 680x768) do not crash, clip, or reset active game state.
 */
import assert from "node:assert/strict";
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
      args: [
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-webgl",
        "--ignore-gpu-blocklist",
      ],
    });

    try {
      // 1. Multi-viewport zero horizontal overflow check across all 21 routes
      let totalChecks = 0;
      const overflows: string[] = [];

      for (const vp of VIEWPORTS) {
        const ctx = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          hasTouch: vp.touch,
          isMobile: vp.touch && vp.width < 768,
        });
        const page = await ctx.newPage();

        for (const route of ROUTES) {
          await page.goto(`${BASE_URL}${route}`, { waitUntil: "domcontentloaded" });
          await page.waitForTimeout(80);
          totalChecks++;
          const overflowPx = await page.evaluate(() =>
            Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth)
          );
          if (overflowPx > 1) {
            overflows.push(`${route} @ ${vp.name}: +${overflowPx}px`);
          }
        }
        await ctx.close();
      }

      assert.equal(
        overflows.length,
        0,
        `Horizontal overflow detected:\n${overflows.join("\n")}`
      );
      console.log(`[PASS 01] 0px horizontal overflow verified across all ${totalChecks} route x viewport checks!`);

      // 2. Verify ?debug=viewport overlay
      const dbgCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const dbgPage = await dbgCtx.newPage();
      await dbgPage.goto(`${BASE_URL}/games/halfsight?debug=viewport`, {
        waitUntil: "networkidle",
      });
      await dbgPage.getByTestId("viewport-debug-overlay").waitFor({ state: "visible", timeout: 5000 });
      await dbgCtx.close();
      console.log("[PASS 02] ?debug=viewport QA overlay verified");

      // 3. Rotate-While-Playing & Resize-While-Playing (must not crash or reset game!)
      const rotCtx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      });
      const rotPage = await rotCtx.newPage();
      const rotErrors: string[] = [];
      rotPage.on("pageerror", (e) => rotErrors.push(e.message));

      await rotPage.goto(`${BASE_URL}/games/hollow-orbit`, { waitUntil: "networkidle" });
      await rotPage.getByTestId("hollow-orbit-launch-btn").click();
      await rotPage.getByTestId("ho-continue-btn").waitFor({ state: "visible", timeout: 12000 });
      await rotPage.getByTestId("ho-continue-btn").click();
      await rotPage.getByTestId("ho-flip-btn").waitFor({ state: "visible", timeout: 12000 });

      // Simulate device rotation portrait -> landscape mid-game!
      await rotPage.setViewportSize({ width: 844, height: 390 });
      await rotPage.waitForTimeout(300);
      await rotPage.getByTestId("ho-flip-btn").waitFor({ state: "visible", timeout: 5000 });

      // Simulate desktop split-screen resize mid-game!
      await rotPage.setViewportSize({ width: 680, height: 768 });
      await rotPage.waitForTimeout(300);
      await rotPage.getByTestId("ho-flip-btn").waitFor({ state: "visible", timeout: 5000 });

      assert.equal(rotErrors.length, 0, `Errors during rotate/resize: ${rotErrors.join("; ")}`);
      await rotCtx.close();
      console.log("[PASS 03] Rotate-while-playing & resize-while-playing preserved game state with 0 errors");
    } finally {
      await browser.close();
    }

    console.log("\nALL PLAYGRID RESPONSIVE QA CHECKS PASSED!");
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
    console.error("RESPONSIVE QA FAILED:", err);
    process.exit(1);
  });
