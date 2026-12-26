# DON'T LOOK BEHIND — Godot C# Prototype

This folder is the native C# / Godot gameplay branch. The project now launches through `Scenes/Main.tscn` and generates a small procedural 3D horror slice set in an abandoned Bangladesh delta village.

## Implemented in this C# slice

- Procedural 3D floodplain, river channel, flooded paddy, tin-roof homesteads, a ruined zamindar estate, and an abandoned rural clinic, using worn, muted materials and night fog. The estate now has a Durbar Hall, Thakur Dalan, portrait gallery, records archive, cellar stairs, and a sunken cellar.
- Third-person movement, mouse look, sprint, crouch, jump, aiming, and a basic ward shot.
- Ghost-only hostile encounters: Petni, Shakchunni, Nishi Dak, Aleya marsh light, Shadow Stalker, Mamdo Bhoot, Skondhokata, Brahmadaitya, and Mechho Bhoot. The catalog also defines the Cursed Nurse, Faceless Patient, Crawling Creature, and Ancient Demon.
- A human-only squad roster capped at four members; it supports parties of one, two, three, or four without filling empty spaces with human AI opponents.
- Server-relayed proximity voice chat: push-to-talk or open-mic mode, mute controls, mono PCM16 voice frames, per-speaker 3D playback, sequence checks, and same-room server-side distance filtering.

## Controls

- `WASD`: move
- `Shift`: sprint
- `Ctrl`: crouch
- `Space`: jump
- Mouse: look
- Right mouse: aim
- `Left mouse`: fire ward shot
- Voice: create the `voice_push_to_talk` Input Map action and bind a key/button; set `PushToTalk = true` (or false for open mic). Call `ToggleMute()`/`SetMuted(bool)` for a mute button.
- `Esc`: release/capture mouse cursor

## Build and run

Use **Godot 4 .NET** with the .NET SDK. Open `project.godot`, build the C# solution, then run the main scene. From the folder, the C# assembly build is:

```bash
dotnet build DontLookBehind.csproj
```

The checked-in `project.godot` points to `res://Scenes/Main.tscn`.

## Proximity voice setup

Add a `ProximityVoiceChat` node to the local player's scene (or another persistent gameplay node), assign its exported `NetworkManager` to the active `MultiplayerManager`, and assign `PlayerTransform` to the local avatar. Call `SetSpeakerPosition(playerId, worldPosition)` as remote player transforms update, and `RemoveSpeaker(playerId)` when a player leaves. The component creates/uses an `AudioEffectCapture` bus named `VoiceCapture`, starts an `AudioStreamMicrophone`, and captures while the push-to-talk action is held. Microphone permission and device availability remain platform/OS responsibilities.

The server accepts only the versioned 20 ms PCM16 voice binary packet format, applies separate size/rate limits, derives the sender ID from the authenticated WebSocket session, and relays only to other sockets in the same room whose server-known player position is within 18 game units. Keep network movement updates flowing: the relay uses the server's most recently received positions. This is unencrypted raw voice over the existing WebSocket transport; deploy behind TLS (`wss://`) and consider a dedicated WebRTC/SFU service for production scale, codec compression, packet-loss handling, and privacy requirements. The current voice frame sequence check drops stale/reordered frames but is not a full jitter buffer.

## Important scope note

This is an initial C# playable slice, not a complete port of every screen/system in the browser game. Authoritative 1–4 player live gameplay synchronization, a complete squad lobby, additional Bangladesh districts, polished custom ghost models/animations, mobile touch HUD, and full production-ready assets still need implementation. Voice chat code is implemented but must be wired into a multiplayer scene and exercised on target hardware with microphone permission. The existing root web/PWA remains a separate TypeScript/Three.js runtime. To preview this C# scene, a Godot **.NET** build is required; the sandbox's installed Godot executable is the standard non-.NET build.
