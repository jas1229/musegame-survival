// Takes Emberfall's screenshots in headless Chromium: serves game/ on
// localhost, loads each ?shot= scene from shots.json, waits for
// window.__shotReady, and saves a JPEG (quality 82, 1280x720).
// Usage: node shoot.mjs [shots.json] [outdir] [port]
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';

const shotsFile = process.argv[2] ?? 'shots.json';
const outDir = process.argv[3] ?? 'screenshots';
const port = Number(process.argv[4] ?? 8080);
const shots = JSON.parse(readFileSync(shotsFile, 'utf8'));
mkdirSync(outDir, { recursive: true });

const server = spawn('node', ['serve.ts', '--port', String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--no-sandbox', '--disable-gpu'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('request', (req) => {
  if (!req.url().startsWith('http://localhost')) errors.push(`external request: ${req.url()}`);
});

for (const shot of shots) {
  const url = `http://localhost:${port}/${shot.query}`;
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 30000 });
  await page.screenshot({ path: `${outDir}/${shot.name}`, type: 'jpeg', quality: 82 });
  console.log(`shot ${shot.name} <- ${url}`);
}
// Also exercise the live game: title -> start -> a few seconds of play.
await page.goto(`http://localhost:${port}/`, { waitUntil: 'load' });
await page.waitForTimeout(800);
await page.keyboard.press('Space');
await page.waitForTimeout(1000);
await page.keyboard.down('KeyD');
await page.waitForTimeout(1200);
await page.keyboard.up('KeyD');
await page.mouse.click(640, 300);
await page.waitForTimeout(1500);
await page.keyboard.press('KeyC');
await page.waitForTimeout(400);
await page.screenshot({ path: '/tmp/live-play.jpg', type: 'jpeg', quality: 82 });
const state = await page.evaluate(() => {
  const c = document.getElementById('game');
  return { canvas: c.width + 'x' + c.height, title: document.title };
});
console.log('live play state:', JSON.stringify(state));
console.log('console errors:', errors.length ? errors : 'none');
await browser.close();
server.kill();
