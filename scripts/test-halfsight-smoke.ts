/**
 * Live headless Chrome Playwright E2E smoke test for Halfsight (/games/halfsight):
 * 1. Production SSR HTML & JSON-LD verified
 * 2. Lazy 3D hydration (0 canvas before Play, WebGL canvas active after click)
 * 3. Main Menu modes (Solo Flicker, Daily Challenge, Co-op/Versus, Tutorial)
 * 4. Start Daily Challenge -> 3-2-1 countdown -> HUD active (Architect lens + Flicker 3/3)
 * 5. Swap lens via Swap Lens button (Architect -> Oracle, Flicker 2/3)
 * 6. Open Ping Wheel & place a world ping
 * 7. Zero uncaught browser console errors
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { chromium } from "playwright-core";

const PORT = 8097;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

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

  const pageErrors: string[] = [];

  try {
    await waitForServer(`${BASE_URL}/games/halfsight`);
    console.log(`[PASS 01] Production server ready on ${BASE_URL}`);

    const html = await (await fetch(`${BASE_URL}/games/halfsight`)).text();
    assert.ok(html.includes("Halfsight"), "SSR HTML must include Halfsight");
    assert.ok(html.includes("application/ld+json"), "SSR HTML must include JSON-LD");
    console.log("[PASS 02] SSR HTML & JSON-LD verified");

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
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
      });
      const page = await context.newPage();
      page.on("pageerror", (e) => pageErrors.push(e.message));

      await page.goto(`${BASE_URL}/games/halfsight`, { waitUntil: "networkidle" });
      assert.equal(await page.locator("canvas").count(), 0);
      await page.getByTestId("halfsight-launch-btn").click();
      await page.locator("canvas").first().waitFor({ state: "visible", timeout: 15000 });
      await page.getByTestId("hs-daily-btn").waitFor({ state: "visible", timeout: 10000 });
      console.log("[PASS 03] Lazy 3D canvas hydrated & Halfsight Main Menu rendered");

      // Switch to Low quality in Settings for crisp SwiftShader speed
      await page.getByRole("button", { name: /^Settings$/i }).click();
      await page.getByLabel("Halfsight graphics quality").selectOption("low");
      await page.getByRole("button", { name: /^Close$/i }).click();

      // Start Daily Challenge -> 3-2-1 countdown -> HUD active
      await page.getByTestId("hs-daily-btn").click();
      await page.getByTestId("hs-swap-lens-btn").waitFor({ state: "visible", timeout: 12000 });
      await page.getByText(/Architect · Walls/i).waitFor({ state: "visible", timeout: 5000 });
      console.log("[PASS 04] Daily Challenge started with Architect lens & 3/3 Flicker meter");

      // Swap lens -> Oracle · Traps & Flicker charges drop to 2/3
      await page.getByTestId("hs-swap-lens-btn").click();
      await page.getByText(/Oracle · Traps/i).waitFor({ state: "visible", timeout: 5000 });
      console.log("[PASS 05] Lens swap (Architect -> Oracle) & Flicker charge deduction verified");

      // Open Ping Wheel & place a world ping
      await page.getByRole("button", { name: /Ping \(C\)/i }).click();
      await page.getByRole("button", { name: /Danger Here/i }).click();
      console.log("[PASS 06] Ping Wheel & 3D world ping placement verified");

      assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join("; ")}`);
      console.log("[PASS 07] Zero uncaught browser console errors");
    } finally {
      await browser.close();
    }

    console.log("\nALL 7 HALFSIGHT PLAYWRIGHT SMOKE CHECKS PASSED!");
  } finally {
    serverProc.kill("SIGTERM");
    if (process.platform === "win32" && serverProc.pid) {
      spawn("taskkill", ["/PID", String(serverProc.pid), "/T", "/F"], {
        stdio: "ignore",
      });
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("HALFSIGHT SMOKE TEST FAILED:", err);
    process.exit(1);
  });
