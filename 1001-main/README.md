# DON'T LOOK BEHIND

A Bangladesh-set 3D survival-horror game repository with an existing browser prototype and a native **Godot C#** gameplay branch.

## Architecture

- **Frontend (`src/`)**: React + TypeScript + Tailwind CSS v4 shell mounting an isolated full-viewport Three.js WebGL renderer (`BattleRoyaleEngine` and `HorrorGameEngine`).
- **3D World (`src/game/`)**: Procedural game-scale Bangladesh open world featuring 13 sectors, 10 rivers, 3 walkable bridges, Bay of Bengal shader, Padma Riverside showcase lobby, custom humanoid rigs, detailed PBR weapon models, and Web Audio synthesis.
- **Backend (`server.ts`)**: Single-port Node.js Express + WebSocket server exposing `/ws` (room sync, 15 Hz coalesced state deltas, rate limiting, origin validation) and REST endpoints (`/api/health`, `/api/rooms`, `/api/leaderboard`).
- **PWA / Mobile Route (`/mobile`)**: Responsive touch-first controls with dual-side firing, drag-to-aim, haptics, safe-area padding, installable PNG manifest icons, and service worker caching (`public/sw.js`).
- **Godot C# game (`godot_csharp/`)**: Native C# gameplay prototype and procedural haunted Bangladesh scene. See [`godot_csharp/README.md`](godot_csharp/README.md) for setup, controls, and current scope. It is the branch to continue for C# gameplay; the browser runtime remains TypeScript.

## Scripts

```bash
# Development server (Express + WebSocket + Vite middleware on port 3000)
npm run dev

# Type check
npm run lint

# Production build & start
npm run build
npm start
```

## Environment Variables

See `.env.example` for optional configuration (`PORT`, `VITE_MP_SERVER_URL`, `APP_URL`, `GEMINI_API_KEY`). No secrets are committed to the repository.

## API & WebSocket Endpoints

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/health` | `GET` | Server runtime, uptime, active room and player counts |
| `/api/rooms` | `GET` | Current active multiplayer room summary |
| `/api/leaderboard` | `GET` | Top recorded match results (max 25 returned) |
| `/api/leaderboard` | `POST` | Submit a validated match result (deduplicated & rate-limited) |
| `/ws` | `WS` | Real-time room membership, 15 Hz player delta sync, and fire events |

## Platform & Scope Notes

- This application is a **Progressive Web App (PWA)** running in desktop and mobile browsers, not a compiled native APK/IPA.
- Connected human players in the same room sync live via `/ws`; remaining match slots are filled with labeled AI combatants.
- All 3D textures, terrain geometry, structures, and audio are generated procedurally at runtime (no external CDN asset dependencies).
