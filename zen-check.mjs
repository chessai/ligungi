// Komugi's failure notice in and out of the zen mode, against a local server (npm run build && npm start, with the
// model installed by scripts/komugi-assets.sh). The model download is blocked, so Komugi (White) cannot move.
//
// usage: node zen-check.mjs <out-dir>   (PLAYWRIGHT_CORE, CHROME and BASE from the environment)
import { mkdirSync } from 'node:fs';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE);
const BASE = process.env.BASE ?? 'http://localhost:4000';
const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
const results = [];

for (const zen of [false, true]) {
  let blocked = true;
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await context.addInitScript((prefs) => localStorage.setItem('ligungi.prefs', JSON.stringify(prefs)), { lang: 'en', theme: 'light', zen });
  await context.route('**/komugi/*.onnx', (route) => (blocked && route.request().method() === 'GET' ? route.abort() : route.continue()));
  const page = await context.newPage();
  page.on('pageerror', (error) => console.log(`pageerror: ${error.message}`));
  await page.goto(`${BASE}/computer`);
  await page.locator('label[for="ai-mode-advanced"]').waitFor();
  await page.locator('label[for="ai-mode-advanced"]').click();
  await page.locator('label[for="ai-opponent-komugi"]:not(.is-disabled)').waitFor();
  await page.locator('label[for="ai-opponent-komugi"]').click();
  await page.locator('label[for="ai-strength-casual"]').click();
  await page.locator('label[for="ai-color-black"]').click();
  await page.locator('form button[type="submit"]').click();
  const alert = page.locator('[role="alert"]').filter({ hasText: 'Komugi' });
  await alert.waitFor({ state: 'attached', timeout: 120_000 });
  await page.waitForTimeout(300);
  const zenOn = await page.evaluate(() => document.body.classList.contains('ligungi-zen'));
  const inControls = await alert.evaluate((node) => node.closest('.rcontrols') !== null);
  const visible = await alert.isVisible();
  const retryVisible = await page.getByRole('button', { name: 'Try again' }).isVisible();
  await page.screenshot({ path: `${OUT}/${zen ? '13-zen-komugi-failed' : '12-komugi-failed-notice'}.png` });
  let recovered = false;
  if (retryVisible) {
    blocked = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    // The status line sits in the move list, which the zen mode hides; the player's box says whose turn it is.
    await page.locator('.ligungi-ruser__status--turn').waitFor({ state: 'visible', timeout: 120_000 });
    recovered = (await page.locator('[role="alert"]').filter({ hasText: 'Komugi' }).count()) === 0;
  }
  results.push({ zen, zenOn, inControls, visible, retryVisible, recovered });
  await context.close();
}
await browser.close();
console.log(JSON.stringify(results));
