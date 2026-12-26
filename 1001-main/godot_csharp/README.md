# DON'T LOOK BEHIND — Godot C# Prototype

This folder is the native C# / Godot gameplay branch. The project launches through `Scenes/Main.tscn` and builds a large, old-world 3D horror map from real Cumilla City Corporation GIS street, waterway, land-use and building-location data.

## Implemented in this C# slice

- City-scale map geometry clipped to the BBS-sourced Cumilla City Corporation admin-3 polygon; projected OSM roads, rivers/drainage, land-use edges and 46,299 in-boundary building centers are rendered in batched meshes/instances. The old horror atmosphere, ruined zamindar estate and night-market set dressing remain game-authored rather than OSM-mapped.
- Hot-air-balloon insertion: the player rides in a suspended basket through a 12-second descent before control is enabled at the Comilla drop zone.
- Estate-room horror treatment: distinct warm/green/blue lanterns flicker in each named room, with spatial procedural low-frequency room tones to suggest wind, distant resonance and cellar dread.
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

The city layout follows actual GIS geometry in local metres (anchor 23.4615392°N, 91.1811161°E), but it is not an exact photographic 1:1 recreation. The current Overpass extract contains building centers only, not building footprints, so buildings use small gameplay proxy shapes and generated heights; these proxies are visual-only and do not yet have per-building collision. Fictional horror props are deliberately placed by hand. The BBS/HDX boundary geometry reports 52.31 km², while the City Corporation's [FY2025–26 plan](https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-cocc/2026/3/10f574bf-faf0-4a06-a6bd-34e2066a2fb9.pdf) reports 53.04 km²; the official polygon is used for clipping. Rendering still uses primitive meshes, not production AAA assets. The OSM source timestamp is 2026-12-26T14:44:04Z. Rebuild the compact map file by running `python3 Tools/import_cumilla_osm.py [osm.json] [bgd_admin_boundaries.geojson.zip] [output.json]` from this folder; the default inputs are the temporary `/tmp` downloads used for this import.

## Map data, sources and attribution

The imported map uses [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) data, retrieved through Overpass for bbox 23.415,91.125,23.510,91.255, and the [OCHA/HDX Bangladesh COD administrative boundaries](https://data.humdata.org/dataset/cod-ab-bgd), sourced from BBS; the selected feature is Cumilla City Corporation (`BGD.002.005.018`, admin level 3). The compact, projected game data is in `Data/CumillaCityMap.json`; the importer is in `Tools/import_cumilla_osm.py`.

**© OpenStreetMap contributors. OSM data is available under the Open Database License (ODbL) 1.0:** https://www.openstreetmap.org/copyright and https://opendatacommons.org/licenses/odbl/1-0/. The boundary source is OCHA/HDX COD-AB-BGD, based on BBS administrative boundaries, under [CC BY-IGO](https://data.humdata.org/dataset/cod-ab-bgd). Preserve these notices and the licenses when redistributing the game or its derived map data; review ODbL share-alike obligations for any public data/database distribution.
