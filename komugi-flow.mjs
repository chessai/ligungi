// Screenshots of the Komugi flow on /computer, against a local server (npm run build && npm start, with the model
// installed by scripts/komugi-assets.sh).
//
// usage: node komugi-flow.mjs <out-dir>   (PLAYWRIGHT_CORE, CHROME and BASE from the environment)
import { mkdirSync } from 'node:fs';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE);
const BASE = process.env.BASE ?? 'http://localhost:4000';
const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true });

const open = async ({ lang = 'en', theme = 'light', route } = {}) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, colorScheme: theme });
  await context.addInitScript((prefs) => localStorage.setItem('ligungi.prefs', JSON.stringify(prefs)), { lang, theme });
  if (route) await route(context);
  const page = await context.newPage();
  page.on('pageerror', (error) => console.log(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') console.log(`console: ${message.text()}`);
  });
  return { context, page };
};

/** The viewport, or with `form` only the form card (and a margin around it). */
const shot = async (page, name, form = false) => {
  await page.waitForTimeout(300);
  const box = form ? await page.locator('form.ligungi-computer__form').boundingBox() : null;
  const clip = box ? { x: box.x - 16, y: box.y - 16, width: box.width + 32, height: box.height + 32 } : undefined;
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: Boolean(clip), ...(clip ? { clip } : {}) });
  console.log(`shot ${name}`);
};

const pick = (page, id) => page.locator(`label[for="${id}"]`).click();
const text = (page) => page.evaluate(() => document.body.innerText);
const waitText = (page, predicate, timeout = 600_000) =>
  page.waitForFunction(predicate, null, { timeout, polling: 250 });
const myTurn = (page) => waitText(page, () => /\((you|você|tú|vos)\)/.test(document.body.innerText));

/** Drops the first piece of my hand on the first empty square it may go to (the Marshal first, at `marshalSquare`). */
const drop = async (page, color, marshalSquare) => {
  const marshal = page.locator(`.gg-hand-piece[data-color="${color}"][data-role="marshal"]`);
  if (await marshal.count()) {
    await marshal.click();
    await page.locator(`.gg-sq[data-square="${marshalSquare}"]`).click();
    return;
  }
  await page.locator(`.gg-hand-piece[data-color="${color}"]`).first().click();
  await page.locator('.gg-sq.gg-dest').first().click();
};

const setUpKomugi = async (page, { color = 'white', strength = 'casual' } = {}) => {
  await page.goto(`${BASE}/computer`);
  await page.locator('label[for="ai-mode-advanced"]').waitFor();
  await pick(page, 'ai-mode-advanced');
  await page.locator('label[for="ai-opponent-komugi"]:not(.is-disabled)').waitFor();
  await pick(page, 'ai-opponent-komugi');
  await pick(page, `ai-strength-${strength}`);
  await pick(page, `ai-color-${color}`);
};

// 1. The form: format first, Komugi greyed out outside Advanced with the rulebook draft.
{
  const { context, page } = await open();
  await page.goto(`${BASE}/computer`);
  await page.locator('label[for="ai-opponent-komugi"]').waitFor();
  await shot(page, '01-beginner-komugi-greyed-out', true);
  await pick(page, 'ai-mode-advanced');
  await page.locator('#ai-free').check({ force: true });
  await shot(page, '02-free-draft-komugi-greyed-out', true);
  await page.locator('#ai-free').uncheck({ force: true });
  await page.locator('label[for="ai-opponent-komugi"]:not(.is-disabled)').waitFor();
  await pick(page, 'ai-opponent-komugi');
  await shot(page, '03-advanced-komugi-strengths', true);

  // 2. A game: through the draft into the play phase.
  await pick(page, 'ai-strength-casual');
  await page.locator('form button[type="submit"]').click();
  for (let i = 0; i < 4; i++) {
    await myTurn(page);
    await drop(page, 'white', 4);
  }
  await myTurn(page);
  await shot(page, '04-draft-komugi-placing');
  await page.locator('.ligungi-done').click();
  await waitText(page, () => /Game: \w+ to play \(you\)/.test(document.body.innerText));
  await shot(page, '05-play-phase-your-move');
  // One move of ours (the first piece that has an empty square to go to), then Komugi's answer.
  const before = (await text(page)).length;
  for (const square of await page.locator('.gg-sq').evaluateAll((nodes) => nodes.map((n) => n.dataset.square))) {
    await page.locator(`.gg-sq[data-square="${square}"]`).click();
    if (await page.locator('.gg-sq.gg-dest').count()) {
      await page.locator('.gg-sq.gg-dest').first().click();
      break;
    }
  }
  await waitText(page, () => /Game: \w+ to play \(thinking/.test(document.body.innerText), 30_000).catch(() => undefined);
  await waitText(page, () => /Game: \w+ to play \(you\)/.test(document.body.innerText));
  await shot(page, '06-komugi-answered');
  console.log(`game text length ${before}`);
  await context.close();
}

// 3. When Komugi cannot move: the reason and Try again, never another engine.
{
  let blocked = true;
  const { context, page } = await open({
    // Only the download: the setup's check for the model (a HEAD request) still finds it.
    route: (c) => c.route('**/komugi/*.onnx', (route) => (blocked && route.request().method() === 'GET' ? route.abort() : route.continue())),
  });
  await setUpKomugi(page, { color: 'black' });
  await page.locator('form button[type="submit"]').click();
  await page.locator('.ligungi-game-info [role="alert"]').waitFor({ timeout: 120_000 });
  await shot(page, '07-komugi-failed-try-again');
  blocked = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await myTurn(page);
  await shot(page, '08-after-try-again');
  await context.close();
}

// 4. A server without the model: Komugi shown disabled, with why.
{
  const { context, page } = await open({
    route: (c) => c.route('**/komugi/ort-assets.json', (route) => route.fulfill({ status: 404, body: 'not found' })),
  });
  await page.goto(`${BASE}/computer`);
  await page.locator('label[for="ai-mode-advanced"]').waitFor();
  await pick(page, 'ai-mode-advanced');
  await waitText(page, () => document.body.innerText.includes('not installed'), 30_000);
  await shot(page, '09-model-not-installed', true);
  await context.close();
}

// 5. A lookup that gets no answer: the form says it could not check, and Check again finds Komugi.
{
  let down = true;
  const { context, page } = await open({
    route: (c) => c.route('**/komugi/*.json', (route) => (down ? route.abort('failed') : route.continue())),
  });
  await page.goto(`${BASE}/computer`);
  await page.locator('label[for="ai-mode-advanced"]').waitFor();
  await pick(page, 'ai-mode-advanced');
  await waitText(page, () => document.body.innerText.includes('Could not check'), 30_000);
  await shot(page, '11-lookup-failed-check-again', true);
  down = false;
  await page.getByRole('button', { name: 'Check again' }).click();
  await page.locator('label[for="ai-opponent-komugi"]:not(.is-disabled)').waitFor();
  console.log('check again: Komugi offered');
  await context.close();
}

// 6. Portuguese, dark theme.
{
  const { context, page } = await open({ lang: 'pt', theme: 'dark' });
  await page.goto(`${BASE}/computer`);
  await page.locator('label[for="ai-mode-advanced"]').waitFor();
  await pick(page, 'ai-mode-advanced');
  await page.locator('label[for="ai-opponent-komugi"]:not(.is-disabled)').waitFor();
  await pick(page, 'ai-opponent-komugi');
  await shot(page, '10-pt-dark-form', true);
  await context.close();
}

await browser.close();
