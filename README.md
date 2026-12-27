# NEXUS — League of Legends Companion

NEXUS 0.4.0 is a Windows desktop companion inspired by the automatic workflow of Porofessor and Blitz.gg. It does not require the user's Riot API key, Riot ID, account password or account login.

## What it does

- Detects the local League of Legends client automatically on Windows.
- Detects the client game-flow phase and reads champion selections and assigned lane roles from the local League Client API.
- Opens a separate always-on-top game overlay automatically when champion select starts (can be disabled in Settings).
- Shows both teams' available champion picks, the detected lane matchup and public champion statistics.
- Fetches lane meta, win rate, pick rate, ban rate, tier and champion/build analysis from OP.GG's public MCP service.
- During an active game, reads the player's own CS and game time from Riot's Live Client Data API and calculates live CS/min.
- Uses Data Dragon for champion portraits and current patch version.
- Supports Polish, English, Czech and German. Meta data is global, current-patch OP.GG data using the source's default rank bracket.

## Data sources and architecture

- Local game detection: on Windows, NEXUS reads the League Client UX process command line to discover the local League Client API port and authentication token. It then calls local game-flow and champion-select endpoints over localhost HTTPS. It does not read process memory or inspect game files.
- Live game stats: NEXUS uses the documented Live Client Data API on localhost for the active player's current CS and game clock.
- Public meta: NEXUS connects to the OP.GG MCP endpoint at https://mcp-api.op.gg/mcp using Streamable HTTP and discovers available tools dynamically. Meta results are cached briefly to avoid repeated requests.
- Static assets: champion portraits and current patch version come from Riot Data Dragon.

The OP.GG service is an external dependency. If it is unavailable or changes its tool schema, NEXUS will show that statistics are unavailable rather than generating or guessing values.

## Important limitations

The League Client API is not a supported public API and Riot does not guarantee its stability. Endpoints and their use should be disclosed when registering the product in the Riot Developer Portal. This preview build has not been represented as approved or endorsed by Riot Games. Check Riot's current third-party application policy and obtain any required approval before distributing the app publicly.

NEXUS only displays champion selections and other information exposed by the local client. It does not attempt to reveal hidden champion picks, identify players hidden by the game, read game memory, inject into the game, automate gameplay, or issue actions on the player's behalf. It does not currently attach player-specific smurf / good-CS labels to opponents.

## Run locally

Requirements: Node.js 22+ and npm.

Install dependencies with npm install, then run npm run dev.

Build and type-check with npm run typecheck and npm run dist:win.

A Windows NSIS installer is also built by GitHub Actions on pushes to main.

## License and affiliation

NEXUS is an independent community project and is not affiliated with, endorsed, sponsored or specifically approved by Riot Games, OP.GG or U.GG. League of Legends and Riot Games are trademarks or registered trademarks of Riot Games, Inc.
