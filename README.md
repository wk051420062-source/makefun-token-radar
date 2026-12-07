[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/wk051420062-source/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/wk051420062-source/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

# Token Radar — build the best token launch radar

Entry for the make.fun bounty [Build the best token launch radar](https://make.fun/bounty/token-radar-01): a sealed snapshot of every protocol DefiLlama tracks, ranked by what a token launch would be worth, with a farm plan for each one.

## What it does

`main.ts` (Node 22, standard library only) reads `/input/snapshot.json`, scores every pre-token protocol with the radar-2 model in `lib/model.ts`, and writes the ranked board to `/output/board.json`, the dashboard's data to `/output/data.js`, and `/output/dossier.json`.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json|directory>
```

## The model (radar-2)

```
implied = round( tvl_usd x category_multiple
  x (1 + clamp(change_7d, -60, 120) / 100 x 0.5)
  x (0.6 + min(age_days, 1095) / 1095 x 0.4)
  x (1 + 0.03 x min(chains - 1, 5)) )
```

- **Category multiple**: the median market-cap-to-TVL ratio of the live-token protocols in the same category, read off the snapshot itself when at least 3 of them report both figures, clamped to 0.05x–1.00x; a category with too few live peers uses the 0.25x fallback. A lending protocol and a bridge do not trade at the same multiple of TVL, and the snapshot itself says so.
- **Growth**: the seven-day TVL change, clamped to -60%..+120%, half-weighted.
- **Maturity**: how long the protocol has run with no token on record, 0.6x at day zero rising to 1.0x at three years; an unlisted age counts as 365 days.
- **Chain breadth**: each extra chain adds 3%, up to five extra chains.
- No protocol name is special-cased: the same function scores every row.

## The board

- **226 rows**: all 40 watchlist protocols (TVL ≥ $50M, no token on record, not a wrapped, staked or bridged product) plus all 186 rankable pre-token protocols below the floor.
- **24 live-token protocols** set aside with their market caps, which also calibrate the category multiples.
- Every row carries a **seven-step farm plan** with what each step costs and how long it takes, derived from the protocol's category, chains, TVL and age. Nothing here promises a token, an airdrop or a price: a protocol records no token when its DefiLlama record carries none, which is not proof it has none.

## The dashboard

`dashboard/` is a static page with no network: a top-five spotlight, a sortable board, search, category, chain and scope (watchlist / early) filters, a live-token view, a detail dialog for every protocol with its model breakdown, its live-category comparables and its farm plan, and the model with its category-multiples table.

## Files

| Path | What it is |
| --- | --- |
| `main.ts` | The program: reads the snapshot, writes board.json, data.js, dashboard, screenshots and dossier.json |
| `lib/model.ts` | The radar-2 model: calibration, scoring, farm plans, board checks |
| `dashboard/index.html` | Page shell |
| `dashboard/app.css` | Dark navy + amber theme |
| `dashboard/app.js` | Board, filters, spotlight, detail dialog, model panel |
| `vendor/makefun-board.ts` | make.fun library, copied from the kit unchanged |
| `screenshots/` | Three renders of the dashboard: the board, a detail view, a filtered view |
| `LICENSE` | MIT |

## Play it

```sh
cd out && python3 -m http.server 8080
```

Open http://localhost:8080/dashboard/ in a desktop browser. The page is static files only: `dashboard/` plus `data.js`, no build step, no network.
