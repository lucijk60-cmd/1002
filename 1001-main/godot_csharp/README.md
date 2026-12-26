# DON'T LOOK BEHIND — Godot C# Prototype

This folder is the native C# / Godot gameplay branch. The project now launches through `Scenes/Main.tscn` and generates a small procedural 3D horror slice set in an abandoned Bangladesh delta village.

## Implemented in this C# slice

- Procedural 3D floodplain, river channel, flooded paddy, tin-roof homesteads, a ruined zamindar estate, and an abandoned rural clinic, using worn, muted materials and night fog. The estate now has a Durbar Hall, Thakur Dalan, portrait gallery, records archive, cellar stairs, and a sunken cellar.
- Third-person movement, mouse look, sprint, crouch, jump, aiming, and a basic ward shot.
- Ghost-only hostile encounters: Petni, Shakchunni, Nishi Dak, Aleya marsh light, Shadow Stalker, Mamdo Bhoot, Skondhokata, Brahmadaitya, and Mechho Bhoot. The catalog also defines the Cursed Nurse, Faceless Patient, Crawling Creature, and Ancient Demon.
- A human-only squad roster capped at four members; it supports parties of one, two, three, or four without filling empty spaces with human AI opponents.

## Controls

- `WASD`: move
- `Shift`: sprint
- `Ctrl`: crouch
- `Space`: jump
- Mouse: look
- Right mouse: aim
- Left mouse: fire ward shot
- `Esc`: release/capture mouse cursor

## Build and run

Use **Godot 4 .NET** with the .NET SDK. Open `project.godot`, build the C# solution, then run the main scene. From the folder, the C# assembly build is:

```bash
dotnet build DontLookBehind.csproj
```

The checked-in `project.godot` points to `res://Scenes/Main.tscn`.

## Important scope note

This is an initial C# playable slice, not a complete port of every screen/system in the browser game. The C# WebSocket class is currently a connection/message shell; authoritative 1–4 player live gameplay synchronization, voice chat, a complete squad lobby, additional Bangladesh districts, polished custom ghost models/animations, mobile touch HUD, and full production-ready assets still need implementation. The existing root web/PWA remains a separate TypeScript/Three.js runtime. To preview this C# scene, a Godot **.NET** build is required; the sandbox's installed Godot executable is the standard non-.NET build.
