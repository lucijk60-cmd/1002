using System;
using Godot;
using DontLookBehind.Core;

namespace DontLookBehind.World
{
    public sealed class GameModeManager
    {
        public GameModeId CurrentMode { get; private set; } = GameModeId.BrSquad;
        public event Action<GameModeId>? ModeChanged;

        public void SelectMode(GameModeId mode)
        {
            if (CurrentMode == mode) return;
            CurrentMode = mode;
            ModeChanged?.Invoke(mode);
        }
    }

    public partial class AudioManager : Node
    {
        public void ApplySettings(GameSettingsData settings)
        {
            SetBusVolume("Master", settings.Muted ? 0f : settings.MasterVolume);
            SetBusVolume("Music", settings.MusicVolume);
            SetBusVolume("SFX", settings.SfxVolume);
            SetBusVolume("Ghost", settings.GhostVolume);
            SetBusVolume("Voice", settings.VoiceVolume);
        }

        private static void SetBusVolume(string busName, float linear01)
        {
            int idx = AudioServer.GetBusIndex(busName);
            if (idx < 0) return;
            float clamped = Math.Clamp(linear01, 0.0001f, 1f);
            AudioServer.SetBusVolumeDb(idx, Mathf.LinearToDb(clamped));
            AudioServer.SetBusMute(idx, linear01 <= 0.001f);
        }
    }

    public partial class WeatherManager : Node
    {
        [Export] public WorldEnvironment? EnvironmentNode { get; set; }
        public WeatherMood CurrentMood { get; private set; } = WeatherMood.Night;

        public void ApplyMood(WeatherMood mood)
        {
            CurrentMood = mood;
            if (EnvironmentNode?.Environment == null) return;
            var env = EnvironmentNode.Environment;
            env.FogEnabled = true;
            env.FogDensity = mood switch
            {
                WeatherMood.FoggyDawn => 0.024f,
                WeatherMood.Storm => 0.020f,
                WeatherMood.Night => 0.016f,
                WeatherMood.Dusk => 0.012f,
                _ => 0.006f
            };
        }
    }

    public partial class DayNightCycle : Node
    {
        [Export] public DirectionalLight3D? SunOrMoon { get; set; }
        [Export] public float CycleDurationSeconds { get; set; } = 360f;
        public float TimeOfDay01 { get; private set; } = 0.08f;

        public override void _Process(double delta)
        {
            if (SunOrMoon == null || CycleDurationSeconds <= 1f) return;
            TimeOfDay01 = (TimeOfDay01 + (float)delta / CycleDurationSeconds) % 1f;
            float angleDeg = TimeOfDay01 * 360f - 90f;
            SunOrMoon.RotationDegrees = new Vector3(angleDeg, -35f, 0f);
        }
    }

    public sealed class GameSettingsManager
    {
        private readonly ISaveSystem _save;
        private readonly GameEventBus _bus;
        public PlayerSaveData CurrentSave { get; private set; }

        public GameSettingsManager(ISaveSystem save, GameEventBus bus)
        {
            _save = save;
            _bus = bus;
            CurrentSave = _save.Load();
        }

        public void Apply(GameSettingsData next)
        {
            CurrentSave.Settings = next;
            _save.Save(CurrentSave);
            _bus.PublishSettingsUpdated(next);
        }
    }

    public sealed class PerformanceManager
    {
        public void ApplyQuality(GraphicsQuality quality, int fpsCap, float renderScale)
        {
            Engine.MaxFps = fpsCap <= 0 ? 0 : Math.Clamp(fpsCap, 30, 120);
            var vp = (SceneTree)Engine.GetMainLoop() is var tree ? tree.Root : null;
            if (vp != null)
            {
                float presetScale = quality switch
                {
                    GraphicsQuality.Low => 0.72f,
                    GraphicsQuality.Medium => 0.85f,
                    GraphicsQuality.High => 1.0f,
                    _ => 1.0f
                };
                vp.Scaling3DScale = Math.Clamp(presetScale * renderScale, 0.6f, 1.0f);
            }
        }
    }
}
