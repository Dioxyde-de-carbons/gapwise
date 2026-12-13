# Contributing to Gapwise

Thanks for helping. Gapwise is small on purpose: one page, no server, no account. Changes that keep it that way are the easiest to merge.

## Set up

```sh
npm ci
npm run dev          # app at http://localhost:5173
npm test             # unit, property and screen tests
npm run test:e2e     # browser tests (run `npx playwright install` once)
npm run build        # app in dist/, CLI in dist-cli/
```

## Where things live

| Path | What it is |
| --- | --- |
| `src/core/` | The maths: worst case, RSS, Monte Carlo, suggestions, ISO 2768 table, file format. No DOM. |
| `src/ui/` | Preact components for the drawing-sheet interface. |
| `cli/` | The `gapwise check` and `gapwise report` command. |
| `tests/` | Vitest unit, property (fast-check) and screen tests. |
| `e2e/` | Playwright tests in Chromium, Firefox, WebKit and a phone. |

## Rules of thumb

- **Maths changes need a worked example.** Add a test with the numbers done by hand or from a reference, and say where they came from in the PR.
- **Keep `src/core` pure.** It runs in the browser, a Web Worker and Node.
- **The file format is versioned.** If you change `Stack`, keep old files opening and add a test that opens one.
- **Accessibility counts.** Every control needs a label; the axe checks in `e2e/` must stay clean in both themes.
- **Stay small.** `npm run size` fails if the app grows past its budget.

## Pull requests

1. Open an issue first for anything larger than a fix, so we can agree on the approach.
2. Keep each PR to one change, with tests.
3. CI must pass: typecheck, lint, unit tests with coverage, build, size, and browser tests.

By contributing you agree that your work is released under the MIT license.
