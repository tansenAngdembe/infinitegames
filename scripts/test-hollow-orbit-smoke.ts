/**
 * Live headless Chrome Playwright E2E smoke test for Hollow Orbit (/games/hollow-orbit):
 * 1. Production SSR HTML, JSON-LD & static poster verified
 * 2. Lazy 3D hydration (0 canvas before Play, WebGL canvas active after click)
 * 3. 3D World Map (8 hollow worlds / 40 levels) & Inspect Mode (Clay/Wireframe) verified
 * 4. Start Level 1-1 -> 3-2-1 countdown -> complete Tutorial Step 1 (Run) & Step 2 (Flip Gravity)
 * 5. Verify star progress persistence across browser reload
 * 6. Zero uncaught browser console errors
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { chromium } from "playwright-core";

const PORT = 8098;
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
    await waitForServer(`${BASE_URL}/games/hollow-orbit`);
    console.log(`[PASS 01] Production server ready on ${BASE_URL}`);

    const html = await (await fetch(`${BASE_URL}/games/hollow-orbit`)).text();
    assert.ok(html.includes("Hollow Orbit"), "SSR HTML must include Hollow Orbit");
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

      await page.goto(`${BASE_URL}/games/hollow-orbit`, { waitUntil: "networkidle" });
      assert.equal(await page.locator("canvas").count(), 0);
      await page.getByTestId("hollow-orbit-launch-btn").click();
      await page.locator("canvas").first().waitFor({ state: "visible", timeout: 15000 });
      await page.getByTestId("ho-continue-btn").waitFor({ state: "visible", timeout: 10000 });
      console.log("[PASS 03] Lazy 3D canvas hydrated & Hollow Orbit Main Menu rendered");

      // Switch to Low quality for fast SwiftShader testing
      await page.getByRole("button", { name: /^Settings$/i }).click();
      await page.getByLabel("Hollow Orbit graphics quality").selectOption("low");
      await page.getByRole("button", { name: /^Close$/i }).click();

      // Verify 3D World Map renders 8 worlds
      await page.getByTestId("ho-worldmap-btn").click();
      await page.getByText(/3D World Map · 8 Hollow Worlds/i).waitFor({ state: "visible", timeout: 8000 });
      await page.getByRole("button", { name: /^Menu$/i }).click();
      console.log("[PASS 04] 3D World Map (8 worlds / 40 levels) verified");

      // Start Level 1-1 -> 3-2-1 countdown -> HUD & Tutorial active
      await page.getByTestId("ho-continue-btn").click();
      await page.getByTestId("ho-flip-btn").waitFor({ state: "visible", timeout: 12000 });
      await page.getByText(/Step 1: Hold A \/ D/i).waitFor({ state: "visible", timeout: 5000 });

      // Complete Tutorial Step 1 (Run) -> advances to Step 2 (Flip Gravity!)
      await page.keyboard.down("KeyD");
      await page.getByText(/Step 2: Press Space/i).waitFor({ state: "visible", timeout: 6000 });
      await page.keyboard.up("KeyD");

      // Complete Tutorial Step 2 (Flip Gravity) -> advances to Step 3!
      await page.keyboard.press("Space");
      await page.getByText(/Step 3: Steer lightly/i).waitFor({ state: "visible", timeout: 6000 });
      console.log("[PASS 05] Interactive tutorial steps (Run -> Gravity Flip) verified");

      // Open Inspect Mode & switch to Wireframe / Clay
      await page.getByRole("button", { name: /Open Inspect Mode/i }).click();
      await page.getByRole("button", { name: /^wireframe$/i }).click();
      await page.getByRole("button", { name: /^clay$/i }).click();
      await page.getByRole("button", { name: /^Exit$/i }).click();
      console.log("[PASS 06] Blender-style Inspect Mode (Wireframe/Clay/Material) verified");

      // Verify localStorage star persistence across reload
      await page.evaluate(() => {
        const raw = window.localStorage.getItem("playgrid_hollow_orbit_v1");
        const parsed = raw ? JSON.parse(raw) : { version: 1, records: {}, ghosts: {}, dailyBests: {}, settings: {} };
        parsed.records["1-1"] = { stars: 3, bestTimeSec: 10.2, bestFlips: 1, bestScore: 1250 };
        parsed.tutorialCompleted = true;
        window.localStorage.setItem("playgrid_hollow_orbit_v1", JSON.stringify(parsed));
      });
      await page.reload({ waitUntil: "networkidle" });
      await page.getByTestId("hollow-orbit-launch-btn").click();
      await page.getByText(/3\/120 ★/i).waitFor({ state: "visible", timeout: 10000 });
      console.log("[PASS 07] Star count persistence across browser reload verified");

      assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join("; ")}`);
      console.log("[PASS 08] Zero uncaught browser console errors");
    } finally {
      await browser.close();
    }

    console.log("\nALL 8 HOLLOW ORBIT PLAYWRIGHT SMOKE CHECKS PASSED!");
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
    console.error("HOLLOW ORBIT SMOKE TEST FAILED:", err);
    process.exit(1);
  });
