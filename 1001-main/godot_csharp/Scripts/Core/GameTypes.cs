using System;
using System.Collections.Generic;

namespace DontLookBehind.Core
{
    public enum GameModeId
    {
        BrSolo,
        BrDuo,
        BrSquad,
        RankedSurvival,
        GhostHunt,
        BossSurvival,
        Training,
        HospitalExtraction
    }

    public enum CharacterId { Vex, Mara, Kael, Dante }
    public enum GraphicsQuality { Low, Medium, High, Ultra }
    public enum ShadowQualityLevel { Off, Low, Medium, High }
    public enum WeatherMood { Night, Dusk, FoggyDawn, Day, Storm }
    public enum HudLayoutSlotId { Default, Custom1, Custom2, Custom3 }
    public enum EnemyState { Idle, Patrol, Alert, Chase, Attack, Staggered, Dead }

    public sealed class DiamondRunState
    {
        public string RunId { get; init; } = Guid.NewGuid().ToString("N");
        public string SpawnRoomId { get; init; } = "or_1";
        public int Value { get; init; }
        public bool Collected { get; set; }
        public bool Settled { get; set; }
    }

    public sealed class ExtractionReceipt
    {
        public string RunId { get; init; } = string.Empty;
        public bool Extracted { get; init; }
        public bool DiamondCollected { get; init; }
        public int DiamondRunValue { get; init; }
        public int DiamondRetained { get; init; }
        public int DiamondLost { get; init; }
        public int GhostCoresAwarded { get; init; }
        public bool DuplicateBlocked { get; init; }
    }

    public sealed class SquadMemberState
    {
        public string PlayerId { get; init; } = string.Empty;
        public string PlayerName { get; set; } = "Survivor";
        public CharacterId Character { get; set; } = CharacterId.Vex;
        public int SlotIndex { get; set; }
        public bool Ready { get; set; }
        public bool IsHost { get; set; }
        public float Health { get; set; } = 100f;
        public float MaxHealth { get; set; } = 100f;
        public bool Alive { get; set; } = true;
    }

    public sealed class PlayerSaveData
    {
        public int Version { get; set; } = 2;
        public string PlayerName { get; set; } = "Subject 09";
        public int Xp { get; set; }
        public int Rank { get; set; } = 1;
        public int DiamondWallet { get; set; }
        public int TotalDiamondsLost { get; set; }
        public int GhostCores { get; set; } = 40;
        public CharacterId SelectedCharacter { get; set; } = CharacterId.Vex;
        public GameModeId SelectedMode { get; set; } = GameModeId.BrSquad;
        public List<string> SettledRunIds { get; set; } = new();
        public GameSettingsData Settings { get; set; } = new();
    }

    public sealed class GameSettingsData
    {
        // General
        public string Language { get; set; } = "en";
        public bool NotificationsEnabled { get; set; } = true;
        public bool PrivacyOnlineVisible { get; set; } = true;
        // Graphics
        public GraphicsQuality Quality { get; set; } = GraphicsQuality.Medium;
        public int FpsCap { get; set; } = 60;
        public ShadowQualityLevel ShadowQuality { get; set; } = ShadowQualityLevel.Medium;
        public string TextureQuality { get; set; } = "medium";
        public bool AntiAliasing { get; set; } = true;
        public float RenderResolution { get; set; } = 1.0f;
        // Controls
        public float CameraSensitivity { get; set; } = 1.0f;
        public float AdsSensitivity { get; set; } = 0.65f;
        public bool GyroscopeEnabled { get; set; }
        public float GlobalTouchScale { get; set; } = 1.0f;
        public HudLayoutSlotId ActiveHudLayout { get; set; } = HudLayoutSlotId.Default;
        // Audio
        public bool Muted { get; set; }
        public float MasterVolume { get; set; } = 0.75f;
        public float MusicVolume { get; set; } = 0.6f;
        public float SfxVolume { get; set; } = 0.85f;
        public float GhostVolume { get; set; } = 0.9f;
        public float VoiceVolume { get; set; } = 0.85f;
        public float MicVolume { get; set; } = 0.9f;
        // Gameplay
        public bool FirstPerson { get; set; }
        public bool AutoPickup { get; set; } = true;
        public bool AimAssist { get; set; } = true;
        public bool QuickInteract { get; set; } = true;
        public WeatherMood Weather { get; set; } = WeatherMood.Night;
    }
}
