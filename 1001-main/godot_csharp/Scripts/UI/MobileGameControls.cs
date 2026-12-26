using System;
using System.Collections.Generic;
using Godot;

namespace DontLookBehind.UI
{
    /// <summary>Landscape touchscreen HUD for the mobile horror-game slice.</summary>
    public partial class MobileGameControls : Control
    {
        private MobileJoystick? _joystick;
        private Button? _pauseButton;
        private PanelContainer? _pausePanel;
        private Label? _healthLabel;
        private ProgressBar? _healthBar;
        private Label? _staminaLabel;
        private ProgressBar? _staminaBar;
        private Label? _hint;
        private float _hintTime = 9f;
        private bool _paused;
        private readonly HashSet<string> _heldActions = new();

        public Vector2 MoveAxis => _joystick?.MoveAxis ?? Vector2.Zero;
        public event Action<Vector2>? LookDelta;
        public event Action<string, bool>? ActionChanged;
        public event Action<bool>? PauseChanged;
        public event Action? RestartRequested;

        public override void _Ready()
        {
            ProcessMode = ProcessModeEnum.Always;
            MouseFilter = MouseFilterEnum.Ignore;
            BuildUi();
            LayoutUi();
        }

        public override void _Process(double delta)
        {
            if (_hint == null || !_hint.Visible) return;
            _hintTime -= (float)delta;
            if (_hintTime <= 0f) _hint.Visible = false;
        }

        public override void _Notification(int what)
        {
            if (what == NotificationApplicationFocusOut) ResetTouchState();
        }

        public void SetVitals(float health, float maxHealth, float stamina, float maxStamina)
        {
            if (_healthBar != null) _healthBar.Value = maxHealth <= 0f ? 0f : health / maxHealth * 100f;
            if (_healthLabel != null) _healthLabel.Text = $"HEALTH  {Mathf.CeilToInt(health)} / {Mathf.CeilToInt(maxHealth)}";
            if (_staminaBar != null) _staminaBar.Value = maxStamina <= 0f ? 0f : stamina / maxStamina * 100f;
            if (_staminaLabel != null) _staminaLabel.Text = $"STAMINA  {Mathf.CeilToInt(stamina)} / {Mathf.CeilToInt(maxStamina)}";
        }

        private void BuildUi()
        {
            var lookArea = new LookGestureArea { Name = "Right-side camera look", MouseFilter = MouseFilterEnum.Stop };
            lookArea.Dragged += delta => LookDelta?.Invoke(delta);
            AddChild(lookArea);

            _joystick = new MobileJoystick { Name = "Movement joystick", MouseFilter = MouseFilterEnum.Stop };
            AddChild(_joystick);

            _healthLabel = AddHudLabel("HEALTH  100 / 100");
            _healthBar = AddHudBar(new Color(0.62f, 0.18f, 0.13f));
            _staminaLabel = AddHudLabel("STAMINA  100 / 100");
            _staminaBar = AddHudBar(new Color(0.69f, 0.56f, 0.22f));

            _hint = new Label
            {
                Name = "Touch tutorial", Text = "LEFT STICK · MOVE   DRAG RIGHT · LOOK   TAP JUMP · SKIP DROP",
                HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center,
                MouseFilter = MouseFilterEnum.Ignore, Modulate = new Color(0.92f, 0.86f, 0.68f, 0.9f)
            };
            _hint.AddThemeFontSizeOverride("font_size", 18);
            AddChild(_hint);

            var crosshair = new Label
            {
                Name = "Touch aiming reticle", Text = "⊕", HorizontalAlignment = HorizontalAlignment.Center,
                VerticalAlignment = VerticalAlignment.Center, MouseFilter = MouseFilterEnum.Ignore,
                Modulate = new Color(0.88f, 0.86f, 0.72f, 0.78f)
            };
            crosshair.AddThemeFontSizeOverride("font_size", 28);
            AddChild(crosshair);

            AddHoldButton("FIRE", "fire_ward", new Color(0.62f, 0.22f, 0.16f), out _, true);
            AddHoldButton("AIM", "aim", new Color(0.28f, 0.34f, 0.29f), out _, false);
            AddHoldButton("JUMP", "jump", new Color(0.35f, 0.39f, 0.29f), out _, false);
            AddHoldButton("CROUCH", "crouch", new Color(0.30f, 0.32f, 0.28f), out _, false);
            AddHoldButton("SPRINT", "sprint", new Color(0.47f, 0.38f, 0.20f), out _, false);

            _pauseButton = CreateButton("Ⅱ", new Color(0.17f, 0.20f, 0.18f));
            _pauseButton.Name = "Pause button";
            _pauseButton.Pressed += TogglePause;
            AddChild(_pauseButton);
            BuildPausePanel();
        }

        private Label AddHudLabel(string text)
        {
            var label = new Label
            {
                Text = text, MouseFilter = MouseFilterEnum.Ignore,
                Modulate = new Color(0.90f, 0.88f, 0.77f)
            };
            label.AddThemeFontSizeOverride("font_size", 15);
            AddChild(label);
            return label;
        }

        private ProgressBar AddHudBar(Color fill)
        {
            var bar = new ProgressBar
            {
                MinValue = 0, MaxValue = 100, Value = 100, ShowPercentage = false,
                MouseFilter = MouseFilterEnum.Ignore
            };
            var background = new StyleBoxFlat { BgColor = new Color(0.035f, 0.045f, 0.04f, 0.9f) };
            var foreground = new StyleBoxFlat { BgColor = fill };
            bar.AddThemeStyleboxOverride("background", background);
            bar.AddThemeStyleboxOverride("fill", foreground);
            AddChild(bar);
            return bar;
        }

        private void AddHoldButton(string text, string action, Color color, out Button button, bool prominent)
        {
            button = CreateButton(text, color);
            button.Name = $"Touch {action} button";
            button.ButtonDown += () => SetAction(action, true);
            button.ButtonUp += () => SetAction(action, false);
            AddChild(button);
        }

        private Button CreateButton(string text, Color color)
        {
            var button = new Button
            {
                Text = text, FocusMode = FocusModeEnum.None,
                MouseFilter = MouseFilterEnum.Stop
            };
            button.AddThemeFontSizeOverride("font_size", 17);
            button.AddThemeColorOverride("font_color", new Color(0.96f, 0.91f, 0.78f));
            button.AddThemeColorOverride("font_pressed_color", Colors.White);
            button.AddThemeStyleboxOverride("normal", MakeButtonStyle(color, 0.84f));
            button.AddThemeStyleboxOverride("hover", MakeButtonStyle(color.Lightened(0.12f), 0.94f));
            button.AddThemeStyleboxOverride("pressed", MakeButtonStyle(color.Lightened(0.27f), 1f));
            return button;
        }

        private static StyleBoxFlat MakeButtonStyle(Color color, float alpha)
        {
            return new StyleBoxFlat
            {
                BgColor = new Color(color.R, color.G, color.B, alpha),
                BorderColor = new Color(0.77f, 0.68f, 0.48f, 0.75f),
                BorderWidthBottom = 2, BorderWidthLeft = 2, BorderWidthRight = 2, BorderWidthTop = 2,
                CornerRadiusBottomLeft = 22, CornerRadiusBottomRight = 22,
                CornerRadiusTopLeft = 22, CornerRadiusTopRight = 22,
                ContentMarginLeft = 5, ContentMarginRight = 5, ContentMarginTop = 4, ContentMarginBottom = 4
            };
        }

        private void BuildPausePanel()
        {
            _pausePanel = new PanelContainer { Name = "Pause menu", Visible = false, MouseFilter = MouseFilterEnum.Stop };
            var panelStyle = new StyleBoxFlat
            {
                BgColor = new Color(0.035f, 0.045f, 0.04f, 0.96f),
                BorderColor = new Color(0.48f, 0.40f, 0.27f),
                BorderWidthBottom = 2, BorderWidthLeft = 2, BorderWidthRight = 2, BorderWidthTop = 2,
                CornerRadiusBottomLeft = 18, CornerRadiusBottomRight = 18,
                CornerRadiusTopLeft = 18, CornerRadiusTopRight = 18,
                ContentMarginLeft = 24, ContentMarginRight = 24, ContentMarginTop = 22, ContentMarginBottom = 22
            };
            _pausePanel.AddThemeStyleboxOverride("panel", panelStyle);
            var column = new VBoxContainer { Alignment = BoxContainer.AlignmentMode.Center, CustomMinimumSize = new Vector2(300f, 0f) };
            var title = new Label { Text = "PAUSED", HorizontalAlignment = HorizontalAlignment.Center, Modulate = new Color(0.91f, 0.82f, 0.61f) };
            title.AddThemeFontSizeOverride("font_size", 28);
            var help = new Label
            {
                Text = "Left stick: move\nDrag right side: look\nFire: ward shot",
                HorizontalAlignment = HorizontalAlignment.Center, AutowrapMode = TextServer.AutowrapMode.WordSmart,
                Modulate = new Color(0.80f, 0.80f, 0.73f)
            };
            var resume = CreateButton("RESUME", new Color(0.28f, 0.40f, 0.30f));
            resume.CustomMinimumSize = new Vector2(0f, 58f);
            resume.Pressed += TogglePause;
            var restart = CreateButton("RESTART MATCH", new Color(0.42f, 0.24f, 0.18f));
            restart.CustomMinimumSize = new Vector2(0f, 58f);
            restart.Pressed += () => RestartRequested?.Invoke();
            column.AddChild(title); column.AddChild(help); column.AddChild(resume); column.AddChild(restart);
            _pausePanel.AddChild(column); AddChild(_pausePanel);
        }

        private void LayoutUi()
        {
            Vector2 size = GetViewportRect().Size;
            if (size.X < 1f || size.Y < 1f) size = new Vector2(1280f, 720f);
            if (_joystick != null)
            {
                float stickSize = Mathf.Clamp(size.Y * 0.30f, 150f, 230f);
                _joystick.Position = new Vector2(Mathf.Max(22f, size.X * 0.035f), size.Y - stickSize - Mathf.Max(20f, size.Y * 0.045f));
                _joystick.Size = new Vector2(stickSize, stickSize);
            }

            var look = GetNodeOrNull<LookGestureArea>("Right-side camera look");
            if (look != null)
            {
                look.Position = new Vector2(size.X * 0.45f, 0f);
                look.Size = new Vector2(size.X * 0.55f, size.Y);
            }

            float buttonSize = Mathf.Clamp(size.Y * 0.125f, 64f, 96f);
            PlaceButton("Touch fire_ward button", new Vector2(size.X - buttonSize * 1.48f, size.Y - buttonSize * 1.5f), buttonSize * 1.2f);
            PlaceButton("Touch aim button", new Vector2(size.X - buttonSize * 2.55f, size.Y - buttonSize * 0.65f), buttonSize * 0.88f);
            PlaceButton("Touch jump button", new Vector2(size.X - buttonSize * 0.62f, size.Y - buttonSize * 2.62f), buttonSize * 0.88f);
            PlaceButton("Touch crouch button", new Vector2(size.X - buttonSize * 1.78f, size.Y - buttonSize * 2.55f), buttonSize * 0.86f);
            PlaceButton("Touch sprint button", new Vector2(size.X - buttonSize * 2.86f, size.Y - buttonSize * 1.75f), buttonSize * 0.86f);

            float hudX = Mathf.Max(22f, size.X * 0.035f);
            _healthLabel!.Position = new Vector2(hudX, 20f); _healthLabel.Size = new Vector2(210f, 24f);
            _healthBar!.Position = new Vector2(hudX, 45f); _healthBar.Size = new Vector2(210f, 12f);
            _staminaLabel!.Position = new Vector2(hudX, 61f); _staminaLabel.Size = new Vector2(210f, 24f);
            _staminaBar!.Position = new Vector2(hudX, 86f); _staminaBar.Size = new Vector2(210f, 12f);
            _hint!.Position = new Vector2(size.X * 0.30f, 20f); _hint.Size = new Vector2(size.X * 0.46f, 30f);
            var crosshair = GetNode<Control>("Touch aiming reticle");
            crosshair.Position = size * 0.5f - new Vector2(18f, 18f); crosshair.Size = new Vector2(36f, 36f);
            if (_pauseButton != null)
            {
                float pauseSize = Mathf.Clamp(size.Y * 0.09f, 52f, 72f);
                _pauseButton.Position = new Vector2(size.X - pauseSize - 22f, 18f);
                _pauseButton.Size = new Vector2(pauseSize, pauseSize);
            }
            if (_pausePanel != null)
            {
                _pausePanel.Position = size * 0.5f - new Vector2(190f, 180f);
                _pausePanel.Size = new Vector2(380f, 360f);
            }
        }

        private void PlaceButton(string name, Vector2 center, float size)
        {
            var button = GetNodeOrNull<Button>(name);
            if (button == null) return;
            button.Size = new Vector2(size, size);
            button.Position = center - button.Size * 0.5f;
        }

        private void SetAction(string action, bool pressed)
        {
            bool changed = pressed ? _heldActions.Add(action) : _heldActions.Remove(action);
            if (changed) ActionChanged?.Invoke(action, pressed);
        }

        private void ReleaseAllActions()
        {
            foreach (string action in _heldActions) ActionChanged?.Invoke(action, false);
            _heldActions.Clear();
        }

        private void ResetTouchState()
        {
            ReleaseAllActions();
            _joystick?.Reset();
            GetNodeOrNull<LookGestureArea>("Right-side camera look")?.Reset();
        }

        private void TogglePause()
        {
            _paused = !_paused;
            if (_paused) ResetTouchState();
            if (_pausePanel != null) _pausePanel.Visible = _paused;
            PauseChanged?.Invoke(_paused);
        }
    }

    public partial class LookGestureArea : Control
    {
        private int _activeTouch = -1;
        public event Action<Vector2>? Dragged;

        public void Reset() => _activeTouch = -1;

        public override void _GuiInput(InputEvent @event)
        {
            if (@event is InputEventScreenTouch touch)
            {
                if (touch.Pressed && _activeTouch == -1) _activeTouch = touch.Index;
                else if (!touch.Pressed && touch.Index == _activeTouch) _activeTouch = -1;
                AcceptEvent();
            }
            else if (@event is InputEventScreenDrag drag && drag.Index == _activeTouch)
            {
                Dragged?.Invoke(drag.Relative);
                AcceptEvent();
            }
        }
    }

    public partial class MobileJoystick : Control
    {
        private int _activeTouch = -1;
        public Vector2 MoveAxis { get; private set; }

        public void Reset()
        {
            _activeTouch = -1;
            MoveAxis = Vector2.Zero;
            QueueRedraw();
        }

        public override void _Draw()
        {
            Vector2 center = Size * 0.5f;
            float radius = Mathf.Min(Size.X, Size.Y) * 0.46f;
            DrawCircle(center, radius, new Color(0.055f, 0.07f, 0.06f, 0.38f));
            DrawArc(center, radius, 0f, Mathf.Tau, 64, new Color(0.76f, 0.67f, 0.47f, 0.78f), 3f, true);
            DrawCircle(center, radius * 0.46f, new Color(0.42f, 0.39f, 0.30f, 0.30f));
            DrawCircle(center + new Vector2(MoveAxis.X, -MoveAxis.Y) * radius * 0.55f, radius * 0.32f, new Color(0.69f, 0.59f, 0.40f, 0.84f));
        }

        public override void _GuiInput(InputEvent @event)
        {
            if (@event is InputEventScreenTouch touch)
            {
                if (touch.Pressed && _activeTouch == -1)
                {
                    _activeTouch = touch.Index;
                    UpdateAxis(touch.Position);
                }
                else if (!touch.Pressed && touch.Index == _activeTouch)
                {
                    _activeTouch = -1; MoveAxis = Vector2.Zero; QueueRedraw();
                }
                AcceptEvent();
            }
            else if (@event is InputEventScreenDrag drag && drag.Index == _activeTouch)
            {
                UpdateAxis(drag.Position);
                AcceptEvent();
            }
        }

        private void UpdateAxis(Vector2 position)
        {
            Vector2 center = Size * 0.5f;
            float radius = Mathf.Min(Size.X, Size.Y) * 0.42f;
            Vector2 axis = new Vector2((position.X - center.X) / radius, (center.Y - position.Y) / radius);
            if (axis.LengthSquared() > 1f) axis = axis.Normalized();
            MoveAxis = axis;
            QueueRedraw();
        }
    }
}
