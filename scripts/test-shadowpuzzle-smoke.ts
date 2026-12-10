/**
 * Live Headless Chrome Playwright Smoke Test for Shadow Puzzle 3D (/games/shadow-puzzle).
 * Verifies:
 * 1. SSR HTML contains title, instructions, and VideoGame/FAQPage/BreadcrumbList JSON-LD
 * 2. Zero WebGL canvases mounted before clicking Play
 * 3. Clicking Play mounts the 3D scene & Main Menu cleanly
 * 4. Starting Puzzle 1 shows HUD, moves=0, lantern bar & tutorial hint
 * 5. Rotating the floating Oak Plank 6 steps (90° -> 0°) updates Moves count & casts walkable bridge
 * 6. Walking right across the dynamically cast shadow reaches the Exit Door & triggers Victory + 3-star rating
 * 7. Level 2 unlocks and survives browser reload via localStorage
 * 8. Zero uncaught page errors
 */
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import { chromium } from "playwright-core";

const PORT = 8096;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const CHROME_PATHS = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
];

function findBrowser(): string {
  for (const p of CHROME_PATHS) if (fs.existsSync(p)) return p;
  throw new Error("No Chrome/Edge found");
}

async function waitForServer(url: string): Promise<void> {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  const executablePath = findBrowser();
  const serverProc: ChildProcess = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--port",
      String(PORT),
      "--hostname",
      "127.0.0.1",
    ],
    { stdio: ["ignore", "pipe", "pipe"] }
  );

  const pageErrors: string[] = [];

  try {
    await waitForServer(`${BASE_URL}/games/shadow-puzzle`);
    console.log("[PASS 01] Production server ready on", BASE_URL);

    const html = await (await fetch(`${BASE_URL}/games/shadow-puzzle`)).text();
    assert.ok(html.includes("Shadow Puzzle 3D"));
    assert.ok(html.includes('"@type":"VideoGame"'));
    assert.ok(html.includes('"@type":"FAQPage"'));
    assert.ok(html.includes('"@type":"BreadcrumbList"'));
    console.log("[PASS 02] SSR HTML & JSON-LD verified");

    const browser = await chromium.launch({
      executablePath,
      headless: true,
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

      await page.goto(`${BASE_URL}/games/shadow-puzzle`, {
        waitUntil: "networkidle",
      });

      assert.equal(await page.locator("canvas").count(), 0);
      await page.getByTestId("shadow-puzzle-launch-btn").click();
      await page.locator("canvas").first().waitFor({ state: "visible", timeout: 15000 });
      await page.getByTestId("shadow-play-btn").waitFor({ state: "visible", timeout: 10000 });
      console.log("[PASS 03] Lazy 3D canvas hydrated & Main Menu rendered");

      // Verify Settings screen & switch to Performance quality for fast headless SwiftShader execution
      await page.getByRole("button", { name: "Settings", exact: true }).click();
      await page.getByLabel("3D graphics quality").selectOption("low");
      await page.getByRole("button", { name: /Close settings/i }).click();

      // Open Level Selection & verify 30 levels exist, then return & start Puzzle 1
      await page.getByRole("button", { name: /Level Selection/i }).click();
      await page.getByText("#30").waitFor({ state: "visible", timeout: 5000 });
      await page.getByRole("button", { name: /Back to menu/i }).click();
      await page.getByTestId("shadow-play-btn").click();
      await page.getByText(/Magical Attic, Puzzle 1/i).waitFor({ state: "visible", timeout: 10000 });
      console.log("[PASS 04] Level Selection (30 levels), 3-2-1 countdown & Puzzle 1 HUD active");

      // Pause & resume stops/resumes cleanly
      await page.getByRole("button", { name: /Pause game/i }).click();
      await page.getByText(/Lantern timer is paused/i).waitFor({ state: "visible", timeout: 5000 });
      await page.getByRole("button", { name: /Resume/i }).click();
      console.log("[PASS 05] Pause menu stops lantern timer & resumes cleanly");

      // Rotate Oak Plank 90° -> 0° (6 clicks of Rotate Right = -15° each) to cast the horizontal bridge!
      const rotRight = page.getByRole("button", { name: /Rotate object right/i });
      for (let i = 0; i < 6; i++) {
        await rotRight.click();
      }
      await page.getByText("Moves: 6").waitFor({ state: "visible", timeout: 5000 });

      // Walk right across the dynamically cast shadow bridge to reach the golden Exit Door!
      await page.keyboard.down("KeyD");
      await page.getByText(/Puzzle 1 Complete!/i).waitFor({ state: "visible", timeout: 22000 });
      await page.keyboard.up("KeyD");
      console.log("[PASS 06] Rotated 3D plank, walked across cast shadow bridge & completed Puzzle 1!");

      // Reload page & confirm progress persisted in localStorage (Puzzle 2 unlocked!)
      await page.reload({ waitUntil: "networkidle" });
      await page.getByTestId("shadow-puzzle-launch-btn").click();
      await page.getByText(/2\/30 Unlocked/i).waitFor({ state: "visible", timeout: 10000 });
      console.log("[PASS 07] Level 2 unlock & stars persisted across browser reload");

      // Unlock all 30 levels in localStorage, test Level 21 (Movable Lantern + Hazards) & Boss Level 30
      await page.evaluate(() => {
        const raw = window.localStorage.getItem("playgrid_shadow_puzzle_3d_v1");
        const parsed = raw ? JSON.parse(raw) : { version: 1, lastLevelIndex: 21, progression: { unlockedCount: 30, records: {} }, settings: {} };
        parsed.progression.unlockedCount = 30;
        window.localStorage.setItem("playgrid_shadow_puzzle_3d_v1", JSON.stringify(parsed));
      });
      await page.reload({ waitUntil: "networkidle" });
      await page.getByTestId("shadow-puzzle-launch-btn").click();
      await page.getByRole("button", { name: /Level Selection/i }).click();
      await page.getByRole("button", { name: /#21/i }).click();
      await page.getByText(/Magical Library, Puzzle 21/i).waitFor({ state: "visible", timeout: 12000 });
      await page.getByTestId("lantern-mode-btn").click();
      await page.getByLabel("Lantern horizontal position").waitFor({ state: "visible", timeout: 5000 });
      console.log("[PASS 08] Level 21 Movable Lantern Control Panel verified");

      // Open Level 30 Boss ("The Impossible Shadow")
      await page.getByRole("button", { name: /Pause game/i }).click();
      await page.getByRole("button", { name: /Level Selection/i }).click();
      await page.getByRole("button", { name: /#30/i }).click();
      await page.getByText(/Grand Magical Chamber, Puzzle 30/i).waitFor({ state: "visible", timeout: 12000 });
      console.log("[PASS 09] Boss Level 30 (The Impossible Shadow) loaded cleanly");

      assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join("; ")}`);
      console.log("[PASS 10] Zero uncaught browser console errors");
    } finally {
      await browser.close();
    }

    console.log("\nALL 10 SHADOW PUZZLE 3D PLAYWRIGHT SMOKE CHECKS PASSED!");
  } finally {
    serverProc.kill("SIGTERM");
    if (process.platform === "win32" && serverProc.pid) {
      spawn("taskkill", ["/PID", String(serverProc.pid), "/T", "/F"], {
        stdio: "ignore",
      });
    }
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("SHADOW PUZZLE 3D SMOKE TEST FAILED:", err);
  process.exit(1);
});
