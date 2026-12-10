/**
 * Automated Playwright Smoke Test for Echo Heist (/games/echo-heist).
 * Uses system Chrome (no large browser binary download needed) against
 * a local `next start` production server.
 *
 * Verifies:
 * 1. SSR HTML renders H1, JSON-LD (VideoGame, FAQPage, BreadcrumbList), and static poster
 *    with ZERO <canvas> hydrated before clicking Play.
 * 2. Pressing "Play Echo Heist" dynamically loads the 3D WebGL canvas and opens the Menu.
 * 3. Starting launches the 5-step Interactive Tutorial (Step 1/5 visible), movement keys
 *    work smoothly, and skipping transitions into Endless Round 1 cleanly.
 */

import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import { chromium } from "playwright-core";

const PORT = 8092;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const CHROME_PATHS = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];

function findBrowserExecutable(): string {
  for (const p of CHROME_PATHS) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error("No Chrome/Edge executable found on this machine");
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
  const executablePath = findBrowserExecutable();
  const nextBin = process.platform === "win32" ? "npx.cmd" : "npx";
  const serverProc: ChildProcess = spawn(
    nextBin,
    ["next", "start", "--port", String(PORT), "--hostname", "127.0.0.1"],
    {
      stdio: ["ignore", "pipe", "pipe"],
      shell: process.platform === "win32",
    }
  );

  const pageErrors: string[] = [];

  try {
    await waitForServer(`${BASE_URL}/games/echo-heist`);
    console.log("[PASS 01] Production server ready on", BASE_URL);

    // Verify SSR HTML before JS hydration
    const ssrHtml = await (await fetch(`${BASE_URL}/games/echo-heist`)).text();
    assert.ok(ssrHtml.includes("Echo Heist"), "SSR HTML must contain Echo Heist H1");
    assert.ok(ssrHtml.includes('"@type":"VideoGame"'), "SSR HTML must contain VideoGame JSON-LD");
    assert.ok(ssrHtml.includes('"@type":"FAQPage"'), "SSR HTML must contain FAQPage JSON-LD");
    assert.ok(ssrHtml.includes('"@type":"BreadcrumbList"'), "SSR HTML must contain BreadcrumbList JSON-LD");
    console.log("[PASS 02] SSR HTML contains crawlable copy & VideoGame/FAQPage/BreadcrumbList JSON-LD");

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
      page.on("pageerror", (err) => pageErrors.push(err.message));

      await page.goto(`${BASE_URL}/games/echo-heist`, {
        waitUntil: "networkidle",
      });

      // Before clicking Play: static poster visible, NO canvas mounted yet!
      const preCanvasCount = await page.locator("canvas").count();
      assert.equal(preCanvasCount, 0, "3D canvas must NOT hydrate before pressing Play");
      await page.getByTestId("echo-heist-play-btn").waitFor({ state: "visible" });
      console.log("[PASS 03] Static poster rendered with 0 WebGL canvases before Play");

      // Click Play Echo Heist -> lazy-loads 3D bundle and shows Menu
      await page.getByTestId("echo-heist-play-btn").click();
      await page.locator("canvas").first().waitFor({ state: "visible", timeout: 15000 });
      await page.getByRole("button", { name: /Play Endless/i }).waitFor({ state: "visible", timeout: 10000 });
      console.log("[PASS 04] Dynamic 3D canvas hydrated & Main Menu opened");

      // Click Play Endless (first-time launches Interactive 5-Step Tutorial)
      await page.getByRole("button", { name: /Play Endless/i }).click();
      await page.getByText(/1 \/ 5 · Move & Grab Loot/i).waitFor({ state: "visible", timeout: 8000 });
      console.log("[PASS 05] Interactive Tutorial Step 1/5 active");

      // Hold W+D together to move directly along the unobstructed diagonal from start (1,3) into tutorial gem (3,1)
      await page.keyboard.down("KeyW");
      await page.keyboard.down("KeyD");
      await page.getByText(/2 \/ 5 · Reach the Exit/i).waitFor({ state: "visible", timeout: 15000 });
      await page.keyboard.up("KeyW");
      await page.keyboard.up("KeyD");
      console.log("[PASS 06] Tutorial Step 1 completed -> Step 2 (Reach the Exit) triggered!");

      // Skip Tutorial -> launches Endless Mode Round 1 cleanly
      await page.getByRole("button", { name: /Skip Tutorial/i }).click();
      await page.getByText(/Round 1/i).first().waitFor({ state: "visible", timeout: 5000 });
      await page.getByText(/· Endless/i).first().waitFor({ state: "visible", timeout: 5000 });
      console.log("[PASS 07] Started Endless Round 1 cleanly");

      assert.equal(
        pageErrors.length,
        0,
        `Uncaught browser page errors: ${pageErrors.join("; ")}`
      );
      console.log("[PASS 08] Zero uncaught browser errors across entire flow");
    } finally {
      await browser.close();
    }

    console.log("\nALL 8 ECHO HEIST PLAYWRIGHT SMOKE CHECKS PASSED!");
  } finally {
    serverProc.kill("SIGTERM");
    if (process.platform === "win32" && serverProc.pid) {
      spawn("taskkill", ["/PID", String(serverProc.pid), "/T", "/F"], {
        stdio: "ignore",
      });
    }
  }
}

main().catch((err) => {
  console.error("ECHO HEIST PLAYWRIGHT SMOKE TEST FAILED:", err);
  process.exit(1);
});
