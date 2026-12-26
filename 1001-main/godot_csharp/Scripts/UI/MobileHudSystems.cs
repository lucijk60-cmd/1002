using System;
using System.Collections.Generic;
using Godot;
using DontLookBehind.Core;

namespace DontLookBehind.UI
{
    public sealed class HudButtonConfig
    {
        public string Id { get; init; } = string.Empty;
        public string Label { get; init; } = string.Empty;
        public float XPct { get; set; }
        public float YPct { get; set; }
        public float Scale { get; set; } = 1.0f;
        public float Opacity { get; set; } = 0.85f;
        public bool Visible { get; set; } = true;
        public bool LockedVisible { get; init; }

        public void ClampToSafeBounds()
        {
            XPct = Math.Clamp(XPct, 5f, 95f);
            YPct = Math.Clamp(YPct, 10f, 90f);
            Scale = Math.Clamp(Scale, 0.6f, 1.6f);
            Opacity = Math.Clamp(Opacity, 0.2f, 1.0f);
            if (LockedVisible) Visible = true;
        }
    }

    public sealed class HudLayoutProfile
    {
        public HudLayoutSlotId SlotId { get; init; } = HudLayoutSlotId.Default;
        public float CameraAreaSensitivity { get; set; } = 1.0f;
        public Dictionary<string, HudButtonConfig> Controls { get; init; } = new();

        public static HudLayoutProfile CreateDefault(HudLayoutSlotId slotId) => new()
        {
            SlotId = slotId,
            CameraAreaSensitivity = 1.0f,
            Controls = new Dictionary<string, HudButtonConfig>
            {
                ["joystick"] = new() { Id = "joystick", Label = "Joystick", XPct = 12f, YPct = 76f, LockedVisible = true },
                ["fireRight"] = new() { Id = "fireRight", Label = "Fire (R)", XPct = 89f, YPct = 66f, Scale = 1.15f, LockedVisible = true },
                ["fireLeft"] = new() { Id = "fireLeft", Label = "Fire (L)", XPct = 12f, YPct = 48f },
                ["aim"] = new() { Id = "aim", Label = "Aim", XPct = 78f, YPct = 66f },
                ["jump"] = new() { Id = "jump", Label = "Jump", XPct = 81f, YPct = 83f },
                ["crouch"] = new() { Id = "crouch", Label = "Crouch", XPct = 72f, YPct = 82f },
                ["sprint"] = new() { Id = "sprint", Label = "Sprint", XPct = 91f, YPct = 84f },
                ["reload"] = new() { Id = "reload", Label = "Reload", XPct = 91f, YPct = 44f },
                ["switchWeapon"] = new() { Id = "switchWeapon", Label = "Switch", XPct = 82f, YPct = 40f },
                ["interact"] = new() { Id = "interact", Label = "Interact", XPct = 71f, YPct = 62f },
                ["revive"] = new() { Id = "revive", Label = "Revive", XPct = 62f, YPct = 62f },
                ["medkit"] = new() { Id = "medkit", Label = "Medkit", XPct = 22f, YPct = 62f },
                ["grenade"] = new() { Id = "grenade", Label = "Grenade", XPct = 22f, YPct = 78f },
                ["flashlight"] = new() { Id = "flashlight", Label = "Torch", XPct = 76f, YPct = 50f },
                ["backpack"] = new() { Id = "backpack", Label = "Backpack", XPct = 90f, YPct = 22f },
                ["map"] = new() { Id = "map", Label = "Map", XPct = 80f, YPct = 18f }
            }
        };
    }

    public sealed class MobileInputManager
    {
        public Vector2 MoveAxis { get; set; }
        public Vector2 PendingLookDelta { get; private set; }
        public bool IsFiring { get; set; }
        public bool IsSprinting { get; set; }
        public bool IsAiming { get; set; }

        public void AddLookDelta(Vector2 delta, float sensitivity)
        {
            PendingLookDelta += delta * Math.Clamp(sensitivity, 0.3f, 2.0f);
        }

        public Vector2 ConsumeLookDelta()
        {
            var d = PendingLookDelta;
            PendingLookDelta = Vector2.Zero;
            return d;
        }
    }

    public partial class UIControlManager : Control
    {
        private readonly Dictionary<HudLayoutSlotId, HudLayoutProfile> _layouts = new()
        {
            [HudLayoutSlotId.Default] = HudLayoutProfile.CreateDefault(HudLayoutSlotId.Default),
            [HudLayoutSlotId.Custom1] = HudLayoutProfile.CreateDefault(HudLayoutSlotId.Custom1),
            [HudLayoutSlotId.Custom2] = HudLayoutProfile.CreateDefault(HudLayoutSlotId.Custom2),
            [HudLayoutSlotId.Custom3] = HudLayoutProfile.CreateDefault(HudLayoutSlotId.Custom3)
        };

        public HudLayoutSlotId ActiveSlot { get; private set; } = HudLayoutSlotId.Default;

        public HudLayoutProfile GetLayout(HudLayoutSlotId slot) => _layouts[slot];

        public void SaveLayout(HudLayoutSlotId slot, HudLayoutProfile profile)
        {
            foreach (var cfg in profile.Controls.Values) cfg.ClampToSafeBounds();
            _layouts[slot] = profile;
            ActiveSlot = slot;
        }

        public void ResetLayout(HudLayoutSlotId slot)
        {
            _layouts[slot] = HudLayoutProfile.CreateDefault(slot);
        }
    }

    public partial class HUDManager : Control
    {
        [Export] public UIControlManager? ControlManager { get; set; }
        public bool EditMode { get; set; }

        public void ApplyNormalizedPlacement(Control widget, HudButtonConfig cfg, Vector2 viewportSize)
        {
            cfg.ClampToSafeBounds();
            widget.Visible = cfg.Visible || cfg.LockedVisible;
            widget.Modulate = new Color(1f, 1f, 1f, cfg.Opacity);
            widget.Scale = new Vector2(cfg.Scale, cfg.Scale);
            widget.Position = new Vector2(
                viewportSize.X * (cfg.XPct / 100f),
                viewportSize.Y * (cfg.YPct / 100f)
            );
        }
    }
}
