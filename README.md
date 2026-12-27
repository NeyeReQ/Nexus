# NEXUS — League of Legends Companion

NEXUS is a Windows desktop companion for League of Legends, built with Electron, React and TypeScript. The visual direction is a dark, premium League-inspired interface with black, red and white accents.

## Current status

**Preview scaffold (v0.1.0).** The desktop shell and navigation are in place. The current build intentionally labels data as preview/demo; it does not fabricate live win rates, match history or matchup recommendations.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Build distributable assets:

```bash
npm run build
```

## Planned integration

- Riot Developer Portal registration and production API key.
- Account lookup through Riot Account-V1 and platform routing.
- Match history ingestion through Match-V5 with rate-limit-aware caching.
- Rank and league data through League-V4.
- Champion, item, rune and spell assets from Data Dragon.
- Statistical aggregation for pick rate, win rate, bans, builds and matchup data.
- Live game / champion-select features only where permitted by Riot policy and supported APIs.
- Windows installer and signed release pipeline.

## Important data and policy notes

- Never commit a Riot API key. Production secrets belong on a secure backend, not in the renderer or public repository.
- Data Dragon provides static game assets and definitions; it does not provide ready-made rank-filtered win rates or best builds.
- Matchup and build recommendations must be computed from an adequate sample of match data and clearly show patch, rank, region and sample size.
- Local League Client API endpoints are not an officially supported public integration. Do not rely on them for a public release without checking Riot's current policies.
- NEXUS is an independent community project and is not endorsed by or affiliated with Riot Games.

## Roadmap

1. Desktop shell and premium UI.
2. Riot account and regional API integration.
3. Player profile, ranked overview and match history.
4. Champion statistics and build explorer.
5. Draft / matchup recommendation engine.
6. In-game companion and permitted overlay features.
7. Installer, automatic updates, QA and release.
