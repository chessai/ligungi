# Komugi on /computer: screenshots

Screenshots for the pull request that adds Komugi to Play against the computer (`komugi-pr/4-computer`). This branch only holds them and is never merged.

Taken with Playwright (headless Chromium, 1280x860) by `komugi-flow.mjs` against a local server on `komugi-pr/5-docs`, after `scripts/komugi-assets.sh`, `npm run build` and `npm start`:

```sh
PLAYWRIGHT_CORE=<path to playwright-core's index.mjs> CHROME=<path to a Chromium> BASE=http://localhost:4000 node komugi-flow.mjs <out-dir>
```

| File | What it shows |
|---|---|
| `01-beginner-komugi-greyed-out.png` | Beginner: Komugi greyed out, with the reason |
| `02-free-draft-komugi-greyed-out.png` | Advanced with the free draft: greyed out, with the reason |
| `03-advanced-komugi-strengths.png` | Advanced, Komugi picked: the four strengths and the download notice |
| `04-draft-komugi-placing.png` | The draft against Komugi (Casual) |
| `05-play-phase-your-move.png` | The play phase, after Komugi ended the draft |
| `06-komugi-answered.png` | Komugi's answer to a move |
| `07-komugi-failed-try-again.png` | The model request blocked: why Komugi could not move, and Try again |
| `08-after-try-again.png` | After Try again: Komugi's move |
| `09-model-not-installed.png` | A server without the model: Komugi disabled, with why |
| `10-pt-dark-form.png` | Portuguese, dark theme |
| `11-lookup-failed-check-again.png` | The lookup got no answer: Komugi disabled, the form says it could not check, and Check again |

## The failure notice in the zen mode

For the pull request with the fixes from the review of #31 (`komugi-pr/9-review-31`), where the notice moves to the game's buttons so that the zen mode keeps it. Taken by `zen-check.mjs` (same environment variables) against a local server on that branch, with the model download blocked:

| File | What it shows |
|---|---|
| `12-komugi-failed-notice.png` | Why Komugi could not move, and Try again, under the move list |
| `13-zen-komugi-failed.png` | The same in the zen mode |
