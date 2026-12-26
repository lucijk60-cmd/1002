using System;
using Godot;
using DontLookBehind.AI;
using DontLookBehind.Player;

namespace DontLookBehind.World
{
    /// <summary>Small, fully procedural C# vertical slice for the Bangladesh ghost-only co-op game.</summary>
    public partial class BangladeshHorrorGame : Node3D
    {
        private PlayerController? _player;
        private ThirdPersonCamera? _camera;
        private Label? _status;
        private readonly RandomNumberGenerator _rng = new();
        private float _fearPulse;

        public override void _Ready()
        {
            _rng.Randomize();
            ConfigureInput();
            BuildAtmosphere();
            BuildDeltaVillage();
            BuildPlayer();
            BuildGhosts();
            BuildHud();
            Input.MouseMode = Input.MouseModeEnum.Captured;
        }

        public override void _Process(double delta)
        {
            if (_player == null || _camera == null) return;
            _player.MoveInput = new Vector2(
                Input.GetActionStrength("move_right") - Input.GetActionStrength("move_left"),
                Input.GetActionStrength("move_forward") - Input.GetActionStrength("move_back"));
            _player.WantsSprint = Input.IsActionPressed("sprint");
            _player.Crouching = Input.IsActionPressed("crouch");
            _player.Aiming = Input.IsActionPressed("aim");
            if (Input.IsActionJustPressed("jump")) _player.QueueJump();
            _fearPulse = Mathf.MoveToward(_fearPulse, 0f, (float)delta * 0.5f);
            if (_status != null)
                _status.Text = $"BANGLADESH · CURSED DELTA     {(_player.Health.IsAlive ? "SURVIVE" : "DOWN")}\n" +
                               $"{GhostCatalog.All.Count} spirit types  ·  Party: 1–4 real players  ·  No human enemies\n" +
                               $"WASD move  |  Shift sprint  |  Ctrl crouch  |  Mouse aim  |  Click ward shot  |  Esc cursor";
        }

        public override void _UnhandledInput(InputEvent e)
        {
            if (_camera == null || _player == null) return;
            if (e is InputEventMouseMotion motion && Input.MouseMode == Input.MouseModeEnum.Captured)
                _camera.ApplyLookDelta(motion.Relative, _player.Aiming);
            if (e is InputEventKey key && key.Pressed && key.Keycode == Key.Escape)
                Input.MouseMode = Input.MouseMode == Input.MouseModeEnum.Captured ? Input.MouseModeEnum.Visible : Input.MouseModeEnum.Captured;
            if (e is InputEventMouseButton mouse && mouse.Pressed && mouse.ButtonIndex == MouseButton.Left)
                FireWardShot();
        }

        private void ConfigureInput()
        {
            BindKey("move_forward", Key.W); BindKey("move_back", Key.S);
            BindKey("move_left", Key.A); BindKey("move_right", Key.D);
            BindKey("sprint", Key.Shift); BindKey("crouch", Key.Ctrl);
            BindKey("jump", Key.Space);
            if (!InputMap.HasAction("aim")) InputMap.AddAction("aim");
            InputMap.ActionAddEvent("aim", new InputEventMouseButton { ButtonIndex = MouseButton.Right });
        }

        private static void BindKey(string action, Key key)
        {
            if (!InputMap.HasAction(action)) InputMap.AddAction(action);
            var ev = new InputEventKey { PhysicalKeycode = key };
            InputMap.ActionAddEvent(action, ev);
        }

        private void BuildAtmosphere()
        {
            var environment = new Godot.Environment
            {
                BackgroundMode = Godot.Environment.BGMode.Color,
                BackgroundColor = new Color(0.025f, 0.045f, 0.05f),
                AmbientLightSource = Godot.Environment.AmbientSource.Color,
                AmbientLightColor = new Color(0.22f, 0.28f, 0.25f),
                AmbientLightEnergy = 0.55f,
                FogEnabled = true,
                FogLightColor = new Color(0.11f, 0.17f, 0.16f),
                FogDensity = 0.012f
            };
            AddChild(new WorldEnvironment { Environment = environment });
            AddChild(new DirectionalLight3D
            {
                Name = "Moonlight",
                RotationDegrees = new Vector3(-42f, -32f, 0f),
                LightColor = new Color(0.56f, 0.68f, 0.76f),
                LightEnergy = 0.38f,
                ShadowEnabled = true
            });
        }

        private void BuildDeltaVillage()
        {
            var mud = Material(new Color(0.19f, 0.22f, 0.16f));
            var wetEarth = Material(new Color(0.12f, 0.17f, 0.14f));
            var rustyTin = Material(new Color(0.25f, 0.21f, 0.16f), 0.9f);
            var oldBrick = Material(new Color(0.29f, 0.20f, 0.16f));
            var darkWood = Material(new Color(0.12f, 0.11f, 0.085f));
            var water = Material(new Color(0.025f, 0.12f, 0.13f), 0.18f);

            AddBox("Floodplain ground", new Vector3(0f, -0.3f, 0f), new Vector3(180f, 0.6f, 180f), mud, true);
            AddBox("Old river channel", new Vector3(-50f, 0.03f, 3f), new Vector3(20f, 0.08f, 180f), water);
            AddBox("Flooded paddy", new Vector3(48f, 0.02f, -34f), new Vector3(28f, 0.06f, 58f), water);
            AddBox("Raised village path", new Vector3(0f, 0.16f, 0f), new Vector3(5f, 0.3f, 140f), wetEarth);

            // Aged tin-roof village homesteads on raised earthen plinths.
            BuildTinHouse(new Vector3(-18f, 0f, -18f), darkWood, rustyTin, mud);
            BuildTinHouse(new Vector3(17f, 0f, 21f), darkWood, rustyTin, mud);
            BuildTinHouse(new Vector3(27f, 0f, -34f), darkWood, rustyTin, mud);

            BuildZamindarEstate(oldBrick, darkWood, rustyTin, mud);

            // Abandoned rural clinic and railway-side props.
            AddBox("Abandoned clinic", new Vector3(42f, 2.4f, 34f), new Vector3(17f, 4.8f, 13f), oldBrick, true);
            AddBox("Clinic faded sign", new Vector3(42f, 4.2f, 27.35f), new Vector3(8f, 0.6f, 0.12f), rustyTin);
            AddBox("Broken railway sleeper", new Vector3(-8f, 0.15f, 48f), new Vector3(38f, 0.25f, 2f), darkWood);
            AddBox("Broken railway sleeper 2", new Vector3(-8f, 0.15f, 54f), new Vector3(38f, 0.25f, 2f), darkWood);

            for (int i = 0; i < 34; i++)
            {
                float x = _rng.RandfRange(-78f, 78f);
                float z = _rng.RandfRange(-78f, 78f);
                if (MathF.Abs(x) < 6f || MathF.Abs(x + 50f) < 12f || (MathF.Abs(z + 54f) < 14f && MathF.Abs(x) < 18f)) continue;
                var trunk = Material(new Color(0.14f, 0.17f, 0.13f));
                AddBox($"Old tree trunk {i}", new Vector3(x, 2.2f, z), new Vector3(0.7f, 4.4f, 0.7f), trunk);
                var crown = new MeshInstance3D { Name = $"Old tree crown {i}", Mesh = new SphereMesh { Radius = 2.2f, Height = 4.4f }, Position = new Vector3(x, 5f, z), MaterialOverride = Material(new Color(0.07f, 0.13f, 0.1f)) };
                AddChild(crown);
            }
        }

        private void BuildZamindarEstate(Material brick, Material wood, Material tin, Material floor)
        {
            AddBox("Zamindar estate plinth", new Vector3(0f, 0.45f, -54f), new Vector3(28f, 0.9f, 20f), brick);
            AddBox("Estate back wall", new Vector3(0f, 5f, -63f), new Vector3(28f, 10f, 1f), brick, true);
            AddBox("Estate left wall", new Vector3(-13.5f, 4f, -54f), new Vector3(1f, 8f, 18f), brick, true);
            AddBox("Estate right wall", new Vector3(13.5f, 4f, -54f), new Vector3(1f, 8f, 18f), brick, true);
            AddBox("Front facade west", new Vector3(-8.2f, 4f, -44.5f), new Vector3(11.5f, 8f, 0.9f), brick, true);
            AddBox("Front facade east", new Vector3(8.2f, 4f, -44.5f), new Vector3(11.5f, 8f, 0.9f), brick, true);
            foreach (float x in new[] { -3.3f, 3.3f, -11.5f, 11.5f })
                AddBox("Cracked carved veranda column", new Vector3(x, 3.7f, -43.9f), new Vector3(0.65f, 7.4f, 0.65f), tin, true);

            // The east and west room partitions leave a 3 m walk-through connection.
            foreach (float z in new[] { -46.4f, -54f })
            {
                AddBox("Durbar partition west", new Vector3(-2.1f, 3.5f, z), new Vector3(0.55f, 7f, 2.6f), brick, true);
                AddBox("Durbar partition east", new Vector3(2.1f, 3.5f, z), new Vector3(0.55f, 7f, 2.6f), brick, true);
            }
            // Open doorways remain at x=-7 and x=+7 into the rear gallery and archive.
            AddBox("Gallery divider west", new Vector3(-10.7f, 3.1f, -58.2f), new Vector3(6.2f, 6.2f, 0.55f), brick, true);
            AddBox("Gallery divider east", new Vector3(10.7f, 3.1f, -58.2f), new Vector3(6.2f, 6.2f, 0.55f), brick, true);
            AddBox("Gallery archive divider", new Vector3(0f, 3.1f, -58.2f), new Vector3(0.45f, 6.2f, 8.4f), brick, true);

            // Thakur Dalan courtyard/altar and carved veranda posts.
            AddBox("Thakur Dalan raised altar", new Vector3(7.7f, 1.18f, -49.5f), new Vector3(5.4f, 0.5f, 2.6f), tin);
            foreach (float x in new[] { 4.6f, 10.8f })
                foreach (float z in new[] { -46.8f, -52.2f })
                    AddBox("Thakur Dalan weathered pillar", new Vector3(x, 2.8f, z), new Vector3(0.45f, 5.6f, 0.45f), brick, true);

            // Decayed durbar furniture, gallery portraits, archive storage and cellar stair.
            AddBox("Durbar dais", new Vector3(-7.5f, 1.45f, -59.4f), new Vector3(4f, 0.7f, 2.4f), wood);
            AddBox("Durbar broken chair", new Vector3(-7.5f, 2.25f, -60f), new Vector3(1.2f, 1.3f, 0.9f), tin);
            AddBox("Archive old cabinet", new Vector3(9.3f, 1.8f, -60.2f), new Vector3(2f, 3.2f, 0.8f), wood);
            AddBox("Archive broken desk", new Vector3(4.5f, 1.25f, -60.5f), new Vector3(2.8f, 0.35f, 1.4f), wood);
            AddBox("Cellar sunken floor", new Vector3(-9.8f, 0.24f, -59.2f), new Vector3(5.4f, 0.35f, 5.5f), floor);
            AddBox("Cellar west wall", new Vector3(-12.25f, 1.7f, -59.2f), new Vector3(0.45f, 3.4f, 5.5f), brick, true);
            AddBox("Cellar rear wall", new Vector3(-9.8f, 1.7f, -61.75f), new Vector3(5.4f, 3.4f, 0.45f), brick, true);
            for (int step = 0; step < 5; step++)
                AddBox($"Cellar stair {step + 1}", new Vector3(-6.4f - step * 0.65f, 0.76f - step * 0.11f, -55.6f - step * 0.42f), new Vector3(1.4f, 0.22f, 1.05f), wood, true);
            AddBox("Gallery portrait frame 1", new Vector3(-8.8f, 3.4f, -62.25f), new Vector3(1.4f, 2f, 0.12f), tin);
            AddBox("Gallery portrait frame 2", new Vector3(8.8f, 3.4f, -62.25f), new Vector3(1.4f, 2f, 0.12f), tin);

            AddEstateRoomLabel("DURBAR HALL", new Vector3(-7.4f, 5.5f, -45.3f));
            AddEstateRoomLabel("THAKUR DALAN", new Vector3(7.5f, 5.5f, -45.3f));
            AddEstateRoomLabel("PORTRAIT GALLERY", new Vector3(-8.4f, 5.3f, -61.7f));
            AddEstateRoomLabel("RECORDS ARCHIVE", new Vector3(8.4f, 5.3f, -61.7f));
            AddEstateRoomLabel("CELLAR", new Vector3(-10f, 1.6f, -58.8f));
        }

        private void AddEstateRoomLabel(string text, Vector3 position)
        {
            var label = new Label3D
            {
                Name = $"Room sign - {text}", Text = text, Position = position,
                FontSize = 30, Modulate = new Color(0.72f, 0.61f, 0.39f),
                OutlineSize = 6, PixelSize = 0.004f
            };
            AddChild(label);
        }

        private void BuildTinHouse(Vector3 at, Material wood, Material tin, Material mud)
        {
            AddBox("Raised mud homestead", at + new Vector3(0f, 0.3f, 0f), new Vector3(10f, 0.6f, 8f), mud);
            AddBox("Old house walls", at + new Vector3(0f, 2.1f, 0f), new Vector3(8f, 3.6f, 6f), wood, true);
            AddBox("Rusty corrugated tin roof", at + new Vector3(0f, 4.2f, 0f), new Vector3(10f, 0.35f, 8f), tin);
            AddBox("Dark doorway", at + new Vector3(0f, 1.5f, -3.05f), new Vector3(1.4f, 2.6f, 0.12f), Material(new Color(0.025f, 0.025f, 0.022f)));
        }

        private void BuildPlayer()
        {
            _player = new PlayerController { Name = "LocalSurvivor", Position = new Vector3(0f, 1.1f, 12f) };
            _player.Movement = new PlayerMovement();
            _player.AddChild(_player.Movement);
            var collision = new CollisionShape3D { Shape = new CapsuleShape3D { Radius = 0.38f, Height = 1.8f } };
            _player.AddChild(collision);
            var body = new MeshInstance3D
            {
                Name = "SurvivorSilhouette",
                Mesh = new CapsuleMesh { Radius = 0.34f, Height = 1.7f },
                Position = new Vector3(0f, 0.85f, 0f),
                MaterialOverride = Material(new Color(0.16f, 0.24f, 0.25f))
            };
            _player.AddChild(body);
            _camera = new ThirdPersonCamera { Name = "ThirdPersonCamera", Current = true };
            _player.PlayerCamera = _camera;
            _player.AddChild(_camera);
            AddChild(_player);
        }

        private void BuildGhosts()
        {
            var archetypes = new[]
            {
                GhostArchetype.Petni, GhostArchetype.Shakchunni, GhostArchetype.Nishi,
                GhostArchetype.Aleya, GhostArchetype.ShadowStalker, GhostArchetype.Mamdo,
                GhostArchetype.Skondhokata, GhostArchetype.Brahmadaitya, GhostArchetype.MechhoBhoot
            };
            var positions = new[]
            {
                new Vector3(-22f, 0f, -10f), new Vector3(20f, 0f, 28f),
                new Vector3(4f, 0f, -45f), new Vector3(53f, 0f, -8f), new Vector3(-37f, 0f, 42f),
                new Vector3(-8f, 0f, -50f), new Vector3(8f, 0f, -60f),
                new Vector3(19f, 0f, -49f), new Vector3(-47f, 0f, 8f)
            };
            for (int i = 0; i < archetypes.Length; i++)
            {
                var ghost = new EnemyController
                {
                    Name = GhostCatalog.Get(archetypes[i]).Name,
                    Archetype = archetypes[i],
                    Position = positions[i]
                };
                ghost.TargetPlayer = _player;
                ghost.PlayerHit += amount => _player?.Health.ApplyDamage(amount);
                ghost.AddChild(new CollisionShape3D { Position = new Vector3(0f, 1f, 0f), Shape = new CapsuleShape3D { Radius = 0.48f, Height = 2f } });
                AddChild(ghost);
            }
        }

        private void BuildHud()
        {
            var layer = new CanvasLayer { Name = "MinimalHUD" };
            _status = new Label
            {
                Name = "MatchStatus",
                Position = new Vector2(20f, 18f),
                Size = new Vector2(820f, 92f),
                Text = "BANGLADESH · CURSED DELTA",
                Modulate = new Color(0.84f, 0.89f, 0.78f),
                Theme = new Theme()
            };
            _status.AddThemeFontSizeOverride("font_size", 16);
            layer.AddChild(_status);
            AddChild(layer);
        }

        private void FireWardShot()
        {
            if (_camera == null || _player == null || !_player.Health.IsAlive) return;
            var from = _camera.GlobalPosition;
            var to = from - _camera.GlobalBasis.Z * 60f;
            var query = PhysicsRayQueryParameters3D.Create(from, to);
            query.Exclude = new Godot.Collections.Array<Rid> { _player.GetRid() };
            var hit = GetWorld3D().DirectSpaceState.IntersectRay(query);
            if (hit.TryGetValue("collider", out var collider) && collider.AsGodotObject() is Node node)
            {
                var enemy = node as EnemyController ?? node.GetParent() as EnemyController;
                enemy?.ApplyDamage(38f);
            }
        }

        private void AddBox(string name, Vector3 position, Vector3 size, Material material, bool collision = false)
        {
            var box = new MeshInstance3D { Name = name, Position = position, Mesh = new BoxMesh { Size = size }, MaterialOverride = material };
            AddChild(box);
            if (!collision) return;
            var body = new StaticBody3D { Name = $"{name}Collision", Position = position };
            body.AddChild(new CollisionShape3D { Shape = new BoxShape3D { Size = size } });
            AddChild(body);
        }

        private static StandardMaterial3D Material(Color color, float roughness = 0.92f) => new()
        {
            AlbedoColor = color,
            Roughness = roughness,
            Metallic = 0f
        };
    }
}
