# DON'T LOOK BEHIND — Complete Project Audit & C# Migration Report

## 1. Honest Environment & Compiler Reality
Inspected inside this Linux container on `2026-12-26`:
- Active runtime: **Node.js v22.24.0 + Express + WebSocket (`ws`) + Vite 8 + React 19 + TypeScript + Three.js**.
- Installed C#/Godot/Android SDK check:
  - `dotnet`: **MISSING**
  - `godot` / `godot4`: **MISSING**
  - `mono` / `mcs` / `csc`: **MISSING**
  - `java` / `gradle` / `adb`: **MISSING**
- **Conclusion**:
  - TypeScript/React/Three.js **cannot** execute C# directly.
  - Because no .NET/Godot/Android compiler exists in this sandbox, **no `.cs` file in `/godot_csharp/` or `/unity/` has been compiled or run inside Godot/Unity here**.
  - The **live playable app** on port 3000 remains the verified Node.js + Three.js + React build (now upgraded with Automatic Landscape manifest/orientation attempt, Free Fire-style 3D lobby, Drag-and-Drop Custom HUD Editor with 4 persistent layouts, and the 5-tab Settings Menu).
  - No unrelated external Unity repository (`hidden-100`) was used or modified.

## 2. Full Existing Project Audit
| Area | Files | Language | Role | Status |
|---|---|---|---|---|
| Backend & Multiplayer | `server.ts` | TypeScript (Node.js) | Express API, WebSocket 4-player rooms, WebRTC voice relay, authoritative extraction settlement | Active & Verified |
| Live 3D Engine | `src/game/*.ts` (19 files) | TypeScript + Three.js | Bangladesh open world, Zamindar mansion lobby, BR combat, AI, audio, save, HUD layouts | Active & Verified |
| UI & HUD | `src/components/*.tsx` (17 files) + `src/App.tsx` | React 19 + TypeScript + Tailwind | Free Fire-style lobby, Custom HUD Editor, 5-tab Settings, TouchControls, Modals | Active & Verified |
| Earlier Unity Blueprint | `unity/Assets/Scripts/**/*.cs` (7 files) | C# (Unity reference) | Preserved untouched per request | Uncompiled Blueprint |
| New Godot 4 .NET Blueprint | `godot_csharp/Scripts/**/*.cs` | C# (.NET 8 / Godot 4.3) | Complete modular, interface-driven migration target | Uncompiled Scaffold |

## 3. C# Migration Architecture (`/godot_csharp/Scripts/`)
Every requested game system is cleanly separated with interfaces, events, and dependency injection (`ServiceRegistry`):
- **Core/**: `GameInterfaces.cs`, `GameTypes.cs`, `GameEventBus.cs`, `ServiceRegistry.cs`, `GameSettingsManager.cs`, `PerformanceManager.cs`
- **Economy/**: `WalletSystem.cs`, `DiamondSystem.cs`, `DiamondExtractionSystem.cs` *(exact 100% extract / 50% death / 0% uncollected / idempotent)*, `GhostCoreSystem.cs`, `SaveSystem.cs`
- **Player/**: `PlayerController.cs`, `PlayerMovement.cs`, `ThirdPersonCamera.cs`, `CharacterAnimation.cs`, `HealthSystem.cs`, `StaminaSystem.cs`
- **Combat/**: `CombatSystem.cs`, `WeaponSystem.cs`, `InventorySystem.cs`, `ItemSpawner.cs`
- **AI/**: `GhostAI.cs`, `EnemyController.cs`
- **Network/**: `MultiplayerManager.cs`, `NetworkPlayer.cs`, `LobbyManager.cs`, `SquadManager.cs`, `MatchmakingManager.cs`, `RoomManager.cs`
- **World/**: `GameModeManager.cs`, `AudioManager.cs`, `WeatherManager.cs`, `DayNightCycle.cs`
- **UI/**: `HudLayoutModels.cs`, `MobileInputManager.cs`, `HUDManager.cs`, `UIControlManager.cs`

## 4. What Remains Non-C# (By Technical Necessity)
- **Web/PWA runtime** (`src/`, `server.ts`, `public/manifest.json`, `index.html`, shaders/GLSL): browsers execute JavaScript/WebGL, not native C#.
- **Server-authoritative Node.js backend** (`server.ts`): keeps authoritative extraction reward verification (`POST /api/extraction/settle`), room codes, and WebRTC signaling so clients can never tamper with Diamond balances.
- **Godot project metadata** (`project.godot`, `DontLookBehind.csproj`): engine-specific configuration for sensor-landscape Android orientation and ETC2/ASTC texture compression.

## 5. Exact Steps to Compile & Export Android APK Externally
1. Install **Godot 4.3+ (.NET version)**, **.NET 8 SDK**, **OpenJDK 17**, and **Android SDK / Build-Tools**.
2. Open `/godot_csharp/project.godot` in Godot 4.3 .NET.
3. Run `dotnet build DontLookBehind.csproj` to compile all C# modules.
4. Import your 3D meshes/textures and attach scenes to the exported Node scripts.
5. Configure Android Export Preset (`Landscape` + `Immersive Mode`, **no root permissions**) and export the APK/AAB.


## 6. C# Gameplay Slice Update (2026-12-26)
- Added `Scenes/Main.tscn` and configured it as the Godot startup scene.
- Added `BangladeshHorrorGame.cs`: a procedural 3D delta village with aged homesteads, flooded fields, a ruined zamindar estate, an abandoned clinic, player movement, and a minimal HUD.
- Added `GhostCatalog.cs` with Petni, Shakchunni, Nishi Dak, Aleya marsh light, and other spirit definitions; the scene spawns ghost enemies only.
- Enforced a maximum of four unique real players in the C# squad roster. Empty squad slots are not filled with human combatant bots.
- Validation: `.NET 8` `dotnet build DontLookBehind.csproj` succeeds with 0 warnings and 0 errors. The installed Godot binary is the standard non-.NET build; it cannot load C# scripts, so the Godot scene could not be run here. The `godot_csharp/README.md` documents current scope and remaining work, including live multiplayer synchronization and polished assets.


## 7. Bangladesh Folklore and Zamindar Interior Update (2026-12-26)
Added four folklore archetypes—Mamdo Bhoot, Skondhokata, Brahmadaitya, and Mechho Bhoot—with individual lore, combat stats, silhouettes/colors, and encounter spawns. Expanded the old zamindar estate into connected Durbar Hall and Thakur Dalan spaces plus a portrait gallery, records archive, stairwell, and cellar, with room signage and aged furnishings. The updated C# build is validated separately before commit.
