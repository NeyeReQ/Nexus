# NEXUS — League of Legends Companion

NEXUS is a Windows desktop companion for League of Legends, built with Electron, React and TypeScript. Version 0.2.0 brings a more expressive League-inspired interface with animated gradients and four interface languages: Polish, English, Czech and German.

## Current status

**Preview build (v0.2.0).** The desktop shell, navigation, localized interface, champion explorer and static item/rune browser are implemented. The app downloads the current public Data Dragon version and localized champion, item and rune definitions. The manual matchup picker is a UI preview only; it does not calculate counters or win rates.

The dashboard, ranked profile, match history, automatic game detection and statistically grounded matchup/build recommendations are not active yet because the Riot API integration is not configured. No live match statistics are fabricated.

## Run locally

Requirements: Node.js 20+ and npm.

PowerShell may block the npm.ps1 script depending on its execution policy. On Windows PowerShell, use the .cmd shim:

```powershell
npm.cmd install
npm.cmd run dev
```

Build distributable assets:

```powershell
npm.cmd run build
npm.cmd run dist:win
```

## Current features

- Interface in Polish, English, Czech and German; language choice is saved locally.
- EUNE default region; region choice is saved locally.
- Champion roster and portraits from Data Dragon, including localized champion names.
- Searchable item catalog with official item icons, descriptions and shop prices.
- Rune trees and rune descriptions from Data Dragon.
- Manual champion matchup preview, clearly marked as non-statistical.
- Local-only Riot ID field; the ID is not sent to Riot or any server in this preview.
- Windows NSIS installer build through GitHub Actions.

## Planned integration

- Riot Developer Portal registration and an approved production API key.
- Secure account lookup through Riot Account-V1 and platform routing.
- Match history ingestion through Match-V5 with caching and rate-limit handling.
- Rank and league data through League-V4.
- Aggregated champion statistics, builds and matchup data with patch, rank, region and sample size.
- Live game / champion-select features only where permitted by Riot policy and supported APIs.
- Automated updates, signing, accessibility and release QA.

## Data and policy notes

- Never commit a Riot API key. Production secrets belong on a secure backend, not in the renderer or public repository.
- Data Dragon provides static game assets and definitions; it does not provide ranked win rates or best builds.
- Matchup and build recommendations must be computed from an adequate sample of match data and clearly show patch, rank, region and sample size.
- Local League Client API endpoints are not an officially supported public integration. Do not rely on them for a public release without checking Riot's current policies.
- NEXUS is an independent community project and is not endorsed by or affiliated with Riot Games.
