# Synthetic Beauty Campaign Dashboard

Interactive, Vercel-ready campaign analytics dashboard built from synthetic beauty campaign CSVs. The app is designed for demo, QA, and planning conversations where the dashboard story should feel realistic without exposing confidential campaign data.

## What This Project Contains

- A Vite, React, and TypeScript dashboard app in `dashboard_app/`.
- Clean dummy TikTok and Facebook campaign CSVs bundled under `dashboard_app/public/data/`.
- A local-only synthetic data generator in `tools/` for regenerating dummy CSVs from confidential source CSVs.
- Vercel-safe root and app configs so the dashboard can be deployed from either the repo root or the app folder.
- A Planning simulator tab for budget, goal, and creative forecast scenarios.

## Privacy And Data Safety

This repository is structured around one rule: deployed output must use dummy data only.

- The dashboard app reads only CSVs from `dashboard_app/public/data/`.
- There is no backend, upload flow, database, or external API call.
- Confidential source CSVs are ignored by Git and deployment ignore rules.
- Compatibility CSVs and local generated artifacts outside the clean dashboard data path are excluded from deployment.
- The synthetic generator is local tooling. It should not be part of a Vercel runtime.
- Dummy CSVs use fictional beauty brands, fictional creative names, shifted dates, and perturbed metrics.

Before sharing or deploying, run the privacy check below:

```bash
rg -n "private|confidential|source spreadsheet|sheet url|import formula" dashboard_app/dist
```

The command should return no sensitive app output. Use your own internal search terms if you know project-specific private strings.

## Repository Layout

```text
.
|-- dashboard_app/
|   |-- public/
|   |   `-- data/
|   |       |-- Data For Dashboard - DUMMY_FB.csv
|   |       `-- Data For Dashboard - DUMMY_TT.csv
|   |-- src/
|   |   |-- App.tsx
|   |   |-- main.tsx
|   |   `-- styles.css
|   |-- package.json
|   |-- vite.config.ts
|   `-- vercel.json
|-- dummy_data/
|   `-- clean/
|-- tools/
|   `-- generate_dummy_campaign_data.py
|-- package.json
|-- vercel.json
`-- README.md
```

## Quick Start

From the repository root:

```bash
npm install --prefix dashboard_app
npm run dev
```

The root `npm run dev` delegates into `dashboard_app/`.

You can also work directly inside the app:

```bash
cd dashboard_app
npm install
npm run dev
```

Default local Vite URL:

```text
http://localhost:5173
```

## Build And Preview

From the repository root:

```bash
npm run build
npm run preview
```

Or from `dashboard_app/`:

```bash
npm run build
npm run preview
```

The production build is written to:

```text
dashboard_app/dist
```

## Vercel Deployment

Recommended Vercel project root:

```text
dashboard_app/
```

Dashboard app settings:

- Framework: Vite
- Build command: `npm run build`
- Output directory: `dist`

If the repository root is selected by accident, the root `vercel.json` delegates to the dashboard app build and outputs `dashboard_app/dist`.

## Dashboard Features

The dashboard opens directly into the analytics experience. There is no marketing landing page.

Global controls:

- Language toggle: English and Vietnamese.
- Date range.
- Platform.
- Brand.
- Objective.
- Campaign type.
- Creative search.
- Metric selector for spend, impressions, clicks, views, engagements, actions, CPM, CPC, CTR, and VTR.

Tabs:

- Story Board: campaign narrative, KPI cards, monthly momentum, platform split, and analyst callouts.
- Executive Overview: high-level scale, traffic, video, engagement, action, and efficiency views.
- Platform Deep Dive: TikTok vs Facebook pacing, objective mix, and trend comparison.
- Brand & Objective: brand contribution, objective distribution, and heatmap views.
- Creative Lab: searchable creative leaderboard, scatter plot, and top or bottom performers.
- Planning: next-campaign simulation for budget, goal, and creative planning.

## Planning Simulator

The Planning tab is designed to support campaign planning conversations using dummy historical benchmarks only.

Planning modes:

- Budget: start from a campaign budget and estimate delivery.
- Goal: choose a target KPI and calculate the required budget.
- Creative: inspect creative sufficiency, fatigue pressure, and pacing risk.

Benchmark sources:

- Current filtered slice.
- All dummy history.

Simulation controls:

- Budget.
- Duration.
- Start date.
- Platform split.
- Objective mix.
- Creative count.
- CPM, CTR, VTR, engagement, and action lift assumptions.
- Risk level.
- Optional platform x objective advanced overrides.

Outputs:

- Realtime KPI cards.
- Daily spend, platform mix, goal confidence, and creative sufficiency pulse cards.
- Downside, base, and upside scenario ranges.
- Monte Carlo P10, P50, P90, and target-hit probability.
- Forecast trend chart.
- Platform and objective breakdown.
- Goal gap.
- Analyst recommendations.
- PNG export for the planning board.
- CSV export for forecast rows and summary values.

The simulator is for planning support, not a statistical guarantee.

## Synthetic Data Generator

The generator lives at:

```text
tools/generate_dummy_campaign_data.py
```

It reads local confidential source CSVs, models only non-sensitive structure and aggregate trend patterns, then writes sanitized dummy CSVs.

Run from the repository root:

```bash
python tools/generate_dummy_campaign_data.py --input-dir . --output-dir dummy_data --seed 20260527
```

Generated outputs:

```text
dummy_data/clean/
dummy_data/compat/
```

Only the clean dummy CSVs should be copied into:

```text
dashboard_app/public/data/
```

Do not commit confidential source CSVs. Do not deploy generator inputs. Do not point the dashboard app at local private files.

## Data Model

Both platform CSVs are normalized in the app into a shared campaign record:

- `platform`
- `date`
- `month`
- `brand`
- `objective`
- `creativeName`
- `campaignType`
- `spend`
- `impressions`
- `clicks`
- `views6s`
- `views15s`
- `thruPlays`
- `engagements`
- `messages`
- `pageLikes`
- `paidFollows`

Derived metrics:

- CPM
- CPC
- CTR
- VTR
- Engagement rate
- Cost per engagement
- Cost per action

Facebook blanks are treated as missing values where rate calculations require accuracy. TikTok metric columns are expected to be populated in the dummy dataset.

## Development Checklist

Before committing dashboard changes:

```bash
npm run build
rg -n "private|confidential|source spreadsheet|sheet url|import formula" dashboard_app/dist
git status --short
```

Before deploying:

- Confirm the build passes.
- Confirm only dummy CSVs are present in `dashboard_app/public/data/`.
- Confirm Vercel root is `dashboard_app/`, or that root deployment uses the included root config.
- Confirm no `.env` files or confidential source CSVs are tracked.

## Troubleshooting

If the dashboard loads but charts are empty:

- Check that the clean dummy CSVs exist in `dashboard_app/public/data/`.
- Check that the date filters include the dummy data period.
- Reset filters in the dashboard.

If Vercel deploys but data does not load:

- Confirm the CSVs are inside `dashboard_app/public/data/`.
- Confirm filenames match the app paths exactly.
- Confirm the Vercel project root is `dashboard_app/`.

If local preview works but a tunnel returns a blocked-host message:

- The Vite config already allows common temporary tunnel hosts.
- Restart the dev or preview server after config changes.

## Tech Stack

- React
- TypeScript
- Vite
- Recharts
- PapaParse
- lucide-react
- html-to-image

## Notes For Collaborators

- Treat the clean dummy CSVs as the only deployable data source.
- Keep the dashboard self-contained and frontend-only unless there is a deliberate privacy review.
- Do not add upload features for real campaign data.
- Do not add runtime connections to spreadsheets, private drives, or external analytics APIs.
- Keep dashboard copy bilingual through the small EN/VI dictionary in `App.tsx`.
