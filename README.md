# NEXUS — League of Legends Companion

NEXUS is a Windows desktop companion for League of Legends built with Electron, React and TypeScript. Version 0.3.0 adds a compact always-on-top static champion reference overlay, an improved four-language selector and post-game personal CS/min analysis.

## Current status

**Preview build (v0.3.0).** The desktop app includes a localized champion, item and rune browser, an optional compact overlay for static champion data, Riot account data, ranked profile, personal match history and post-game analysis of the user's own CS/min and champion results.

The overlay is a static reference panel. It is not a live game-state tracker, does not read process memory and does not scout opponents. Live CS/min, objective timers, opponent labels such as "smurf", and live pick recommendations are deliberately not implemented. Riot's League policy does not allow third-party products to create an advantage using previously unavailable or deliberately hidden game information, or to make in-game decisions for the player.

For global patch/role/rank tier lists and champion build statistics, NEXUS links to U.GG rather than copying or scraping third-party statistics. Its values, filters, patch, sample size and win rates are controlled by U.GG.

## Features

- Polish, English, Czech and German interface.
- EUNE default region; region and language are stored locally.
- Data Dragon localized champion list, icons, spell descriptions, items and runes.
- Separate frameless, always-on-top static champion overlay, manually opened for a selected champion and lane.
- Riot account integration using a locally encrypted developer key.
- Own ranked profile, last 20 match records, K/D/A and game results.
- Post-game CS/min and vision score from the user's own Match-V5 match records.
- Personal champion summary (games, win rate and average CS/min) based only on downloaded own matches.
- External links to U.GG global tier lists and champion build pages.
- Windows NSIS installer built by GitHub Actions.

## Run locally

Requirements: Node.js 20+ and npm.

```powershell
npm.cmd install
npm.cmd run dev
```

Build the Windows installer:

```powershell
npm.cmd run typecheck
npm.cmd run dist:win
```

## Riot API and account security

- Register this product in the Riot Developer Portal and use only a key approved for your use case.
- The API key is stored locally using Electron safeStorage. Never commit or share the key, and never put it in renderer source code or a distributable binary.
- Personal developer keys are temporary and expire; the user must refresh them through the Developer Portal.
- Riot Sign On (RSO) is available only with an approved Production API key. The current app uses a Riot ID entered by the user with the locally stored API key; it does not claim RSO account authentication.
- Data Dragon provides static game data; it does not supply aggregate ranked win rates or a global tier list.

## Riot policy and overlay limitations

The overlay provides static champion data available before a match. It does not read game memory or the local client, does not reveal hidden opponent data, and does not provide in-game objective alerts or dynamic recommendations. Personal CS/min is calculated after completed games from the user's own match data.

This product must be registered with Riot and include the Riot legal notice. Approval of a Developer Portal product/key is a separate Riot decision and is not guaranteed by this repository.

NEXUS is independent and is not endorsed by Riot Games.
