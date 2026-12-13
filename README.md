# Gapwise

**Tolerance stack-ups without the spreadsheet.** Worst case, RSS and Monte Carlo side by side, in your browser, free.

Will the lid fit the box? Will the bearing have end play? Gapwise answers the question every mechanical designer, 3D printer and hardware hacker eventually asks, and shows which part to tighten first.

![Gapwise on a desktop, drawing-sheet theme](docs/screenshots/desktop-paper.png)

**Try it:** https://dioxyde-de-carbons.github.io/gapwise/ (works offline once loaded)

## Why

Stack-up tools are either a homemade Excel sheet or a CAD add-on that costs thousands and needs training. Engineers on forums keep asking for something in between: cheap and easy, with distributions and Monte Carlo. Gapwise is that.

## What it does

- **Three methods at once:** worst case, RSS (statistical) and a seeded Monte Carlo of up to 2 million assemblies, each with a clear pass or fail stamp.
- **Real distributions:** normal (with any sigma level), uniform for bought parts, triangular, and unequal ± tolerances.
- **Cpk and ppm out of spec,** a histogram with your limits drawn on it, and each dimension's share of the variation.
- **Suggestions in plain words:** which dimension to tighten and by how much, how far to shift a nominal to centre the gap, or where you can loosen and save money, worked out for your target Cpk.
- **Presets:** ISO 2768-1 general tolerances (f, m, c, v) and typical values for FDM, SLA, SLS, CNC, laser, sheet metal, molding and bought parts.
- **mm or inches,** converted in place.
- **Your data stays with you:** autosave in the browser, a "My stacks" list, `.stack.json` files you can keep in git, share links that carry the whole stack in the URL (nothing is uploaded), a Markdown report and a print layout.
- **Accessible:** full keyboard use, screen reader labels, checked with axe in both themes.

| Drawing sheet | Blueprint (dark) | Phone |
| --- | --- | --- |
| ![](docs/screenshots/desktop-paper.png) | ![](docs/screenshots/desktop-blueprint.png) | ![](docs/screenshots/mobile-paper.png) |

## From Onshape

Export the inspection table of a Part Studio (overflow menu, Export to CSV, Inspection list) and open the CSV in Gapwise. It lists the length dimensions with their tolerances and leaves angles and geometric tolerances out. Tick the ones in your gap's chain, set whether each opens or closes the gap, and add them. Inch files are converted when the stack is in mm, and the other way round. A dimension with no tolerance in Onshape comes in as ±0 and starts unticked.

The importer follows the columns in Onshape's help page (Type, Nominal value, Tolerance, Upper limit, Lower limit) and has not yet been tried on a file exported from Onshape. If yours doesn't load, please open an issue with the file attached.

## Stack-ups as code

Save a stack as a file, commit it next to your CAD, and let CI tell you when a change breaks a fit:

```sh
npx gapwise check examples/*.stack.json --method all --min-cpk 1.33
```

```
PASS  Gear shaft end play (examples/gear-shaft.stack.json)
      worst case 0.120 to 0.600 mm
      RSS ±3σ    0.211 to 0.509 mm, Cpk 1.61, 0.67 ppm out
FAIL  3D-printed box lid (examples/printed-lid.stack.json)
      RSS ±3σ    0.117 to 0.683 mm, Cpk 1.06, 1,463 ppm out
      - RSS Cpk 1.06 is below 1.33
```

Exit codes: `0` all pass, `1` something fails, `2` bad input. `--json` prints machine-readable results and `gapwise report file.stack.json` prints a Markdown report. Until the package is on npm, build it from a clone with `npm ci && npm run build:cli` and run `node dist-cli/gapwise.mjs`.

### File format

```json
{
  "version": 1,
  "name": "Gear shaft end play",
  "units": "mm",
  "spec": { "lower": 0.05, "upper": 0.6 },
  "targetCpk": 1.33,
  "monteCarlo": { "samples": 100000, "seed": 1 },
  "dimensions": [
    { "name": "Shoulder to ring groove", "nominal": 40.3, "tolerance": 0.05, "direction": 1 },
    { "name": "Bearing width", "nominal": 12, "plus": 0, "minus": 0.12, "direction": -1, "distribution": "uniform" }
  ]
}
```

`direction` is `1` when the dimension opens the gap and `-1` when it closes it. `tolerance` is shorthand for equal `plus` and `minus`. `distribution` defaults to `normal` with `sigma` 3.

## How the maths works

- **Worst case** adds every tolerance in the direction that hurts.
- **RSS** treats each dimension as a random variable centred on its band: σ = half-band / sigma for normal, / √3 for uniform, / √6 for triangular. The gap's σ is the root sum of squares; the reported range is ±3σ, with Cpk and expected ppm from the normal model.
- **Monte Carlo** samples every dimension from its distribution (seeded, so results repeat) and counts assemblies outside the limits.

The engine in `src/core` is plain TypeScript with no DOM, covered by unit tests with hand-worked numbers and property tests (for example: RSS is never wider than worst case for 3σ normal parts, bounded distributions never leave the worst-case band in simulation, and following the suggestions reaches the target Cpk).

## Develop

```sh
npm ci
npm run dev
npm test
```

See [CONTRIBUTING.md](CONTRIBUTING.md). Built with Preact, Vite and a Web Worker; about 27 KB gzipped.

## License

[MIT](LICENSE)
