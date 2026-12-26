using System;
using System.Collections.Generic;
using Godot;
using DontLookBehind.AI;
using DontLookBehind.Player;
using DontLookBehind.UI;

namespace DontLookBehind.World
{
    /// <summary>Procedural C# horror slice set across a large Comilla-inspired Bangladesh map.</summary>
    public partial class BangladeshHorrorGame : Node3D
    {
        private PlayerController? _player;
        private ThirdPersonCamera? _camera;
        private Label? _status;
        private MobileGameControls? _mobileControls;
        private readonly RandomNumberGenerator _rng = new();
        private float _fearPulse;
        private Node3D? _balloon;
        private float _landingElapsed;
        private const float LandingDuration = 3.2f;
        private bool _landed;
        private float _ambienceClock;
        private readonly System.Collections.Generic.List<(OmniLight3D Light, float Phase, float Energy)> _roomLights = new();
        private readonly System.Collections.Generic.List<(AudioStreamPlayer3D Player, AudioStreamGeneratorPlayback Playback, float Tone)> _roomSounds = new();

        public override void _Ready()
        {
            _rng.Randomize();
            ConfigureInput();
            BuildAtmosphere();
            BuildComillaMap();
            BuildLandingBalloon();
            BuildPlayer();
            BuildGhosts();
            BuildHud();
            if (_player != null && _camera != null)
                _camera.FollowTarget(_player.GlobalPosition, _player.FirstPerson, _player.Aiming);
            Input.MouseMode = IsMobilePlatform() ? Input.MouseModeEnum.Visible : Input.MouseModeEnum.Captured;
        }

        public override void _Process(double delta)
        {
            if (_player == null || _camera == null) return;
            UpdateBalloonLanding((float)delta);
            UpdateEstateEffects((float)delta);
            if (!_landed) _camera.FollowTarget(_player.GlobalPosition, _player.FirstPerson, _player.Aiming);
            Vector2 keyboardMove = new Vector2(
                Input.GetActionStrength("move_right") - Input.GetActionStrength("move_left"),
                Input.GetActionStrength("move_forward") - Input.GetActionStrength("move_back"));
            Vector2 mobileMove = _mobileControls?.MoveAxis ?? Vector2.Zero;
            _player.MoveInput = (keyboardMove + mobileMove).LimitLength(1f);
            _player.WantsSprint = Input.IsActionPressed("sprint");
            _player.Crouching = Input.IsActionPressed("crouch");
            _player.Aiming = Input.IsActionPressed("aim");
            if (Input.IsActionJustPressed("jump"))
            {
                if (!_landed) CompleteBalloonLanding();
                else _player.QueueJump();
            }
            if (Input.IsActionJustPressed("fire_ward")) FireWardShot();
            _fearPulse = Mathf.MoveToward(_fearPulse, 0f, (float)delta * 0.5f);
            _mobileControls?.SetVitals(_player.Health.Current, _player.Health.Max, _player.Stamina.Current, _player.Stamina.Max);
            if (_status != null)
            {
                string matchState = !_player.Health.IsAlive ? "DOWN" :
                    _landed ? "SURVIVE" : $"INSERTION · {Mathf.CeilToInt(Mathf.Max(0f, LandingDuration - _landingElapsed))}s";
                _status.Text = IsMobilePlatform()
                    ? $"CUMILLA · কুমিল্লা  |  {matchState}\n{GhostCatalog.All.Count} spirits · Party 1–4 · Gomti River / Kandirpar / Haunted Estate"
                    : $"CUMILLA · কুমিল্লা     {matchState}\n" +
                      $"{GhostCatalog.All.Count} spirit types  ·  Party: 1–4 real players  ·  No human enemies\n" +
                      "WASD move · Shift run · Space jump/skip · Ctrl crouch · RMB aim · LMB ward";
            }
        }

        public override void _UnhandledInput(InputEvent e)
        {
            if (_camera == null || _player == null) return;
            if (e is InputEventMouseMotion motion && Input.MouseMode == Input.MouseModeEnum.Captured)
                _camera.ApplyLookDelta(motion.Relative, _player.Aiming);
            if (e is InputEventKey key && key.Pressed && key.Keycode == Key.Escape)
                Input.MouseMode = Input.MouseMode == Input.MouseModeEnum.Captured ? Input.MouseModeEnum.Visible : Input.MouseModeEnum.Captured;
            if (_mobileControls == null && e is InputEventMouseButton mouse && mouse.Pressed && mouse.ButtonIndex == MouseButton.Left)
                FireWardShot();
        }

        private void ConfigureInput()
        {
            BindKey("move_forward", Key.W); BindKey("move_back", Key.S);
            BindKey("move_left", Key.A); BindKey("move_right", Key.D);
            BindKey("sprint", Key.Shift); BindKey("crouch", Key.Ctrl);
            BindKey("jump", Key.Space);
            if (!InputMap.HasAction("fire_ward")) InputMap.AddAction("fire_ward");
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
                BackgroundColor = new Color(0.015f, 0.025f, 0.055f),
                AmbientLightSource = Godot.Environment.AmbientSource.Color,
                AmbientLightColor = new Color(0.30f, 0.38f, 0.52f),
                AmbientLightEnergy = 0.68f,
                FogEnabled = true,
                FogLightColor = new Color(0.12f, 0.20f, 0.34f),
                FogDensity = 0.008f
            };
            AddChild(new WorldEnvironment { Environment = environment });
            AddChild(new DirectionalLight3D
            {
                Name = "Moonlight",
                RotationDegrees = new Vector3(-42f, -32f, 0f),
                LightColor = new Color(0.49f, 0.62f, 0.88f),
                LightEnergy = 0.56f,
                ShadowEnabled = true
            });
        }

        private void BuildComillaMap()
        {
            var mapFile = Godot.FileAccess.Open("res://Data/CumillaCityMap.json", Godot.FileAccess.ModeFlags.Read);
            if (mapFile == null) { GD.PushError("CumillaCityMap.json is missing; the real city map cannot be loaded."); return; }
            var data = Json.ParseString(mapFile.GetAsText()).AsGodotDictionary();
            var ground = Material(new Color(0.16f, 0.22f, 0.14f));
            var roadsMaterial = Material(new Color(0.12f, 0.14f, 0.17f));
            var majorRoadMaterial = Material(new Color(0.23f, 0.20f, 0.15f));
            var riverMaterial = Material(new Color(0.025f, 0.20f, 0.31f), 0.2f);
            var drainMaterial = Material(new Color(0.045f, 0.15f, 0.20f), 0.3f);
            var landMaterial = Material(new Color(0.27f, 0.25f, 0.13f));
            var buildingMaterial = new StandardMaterial3D { AlbedoColor = new Color(0.34f, 0.26f, 0.19f), Roughness = 0.9f };
            BuildCityGround(data["boundary"].AsGodotArray(), ground);
            BuildBoundaryOutline(data["boundary"].AsGodotArray(), Material(new Color(0.36f, 0.30f, 0.19f)));
            BuildRoadNetwork(data["roads"].AsGodotArray(), roadsMaterial, majorRoadMaterial);
            BuildWaterNetwork(data["water"].AsGodotArray(), riverMaterial, drainMaterial);
            BuildLanduseOutlines(data["landuse"].AsGodotArray(), landMaterial);
            BuildCityBuildings(data["buildings"].AsGodotArray(), buildingMaterial);

            AddMapLabel("CUMILLA CITY CORPORATION / কুমিল্লা", new Vector3(0f, 18f, 0f), 1.2f);
            AddRoadLabel(data["roads"].AsGodotArray(), "Kandirpar", "KANDIRPAR / কান্দিরপাড়");
            AddRoadLabel(data["roads"].AsGodotArray(), "Kotbari", "KOTBARI ROAD");
            AddRoadLabel(data["roads"].AsGodotArray(), "Station Road", "STATION ROAD");

            // Keep authored horror set dressing; mapped streets and real building locations remain GIS-derived.
            var rust = Material(new Color(0.25f, 0.21f, 0.16f), 0.9f);
            var brick = Material(new Color(0.29f, 0.20f, 0.16f));
            var wood = Material(new Color(0.12f, 0.11f, 0.085f));
            BuildZamindarEstate(brick, wood, rust, ground);
            BuildKandirparNightMarket(brick, rust, wood);
        }

        private void BuildCityGround(Godot.Collections.Array polygons, Material material)
        {
            foreach (var polygonValue in polygons)
            {
                var polygon = polygonValue.AsGodotArray();
                if (polygon.Count == 0) continue;
                var ring = polygon[0].AsGodotArray();
                var pointList = new List<Vector2>();
                int count = ring.Count;
                if (count > 1 && ring[0].AsGodotArray()[0].AsDouble() == ring[count - 1].AsGodotArray()[0].AsDouble()) count--;
                for (int i = 0; i < count; i++) pointList.Add(ReadMapPoint(ring[i]));
                var points = pointList.ToArray();
                var indices = Geometry2D.TriangulatePolygon(points);
                if (indices.Length < 3) continue;
                var vertices = new List<Vector3>();
                var normals = new List<Vector3>();
                for (int i = 0; i < indices.Length; i += 3)
                {
                    var a = points[indices[i]]; var b = points[indices[i + 1]]; var c = points[indices[i + 2]];
                    AddUpTriangle(vertices, normals, a, b, c, -0.3f);
                }
                var arrays = new Godot.Collections.Array(); arrays.Resize((int)Mesh.ArrayType.Max);
                arrays[(int)Mesh.ArrayType.Vertex] = vertices.ToArray(); arrays[(int)Mesh.ArrayType.Normal] = normals.ToArray();
                var mesh = new ArrayMesh(); mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
                AddChild(new MeshInstance3D { Name = "BBS Cumilla City Corporation terrain", Mesh = mesh, MaterialOverride = material });
                var body = new StaticBody3D { Name = "City ground collision" };
                body.AddChild(new CollisionShape3D { Shape = mesh.CreateTrimeshShape() }); AddChild(body);
            }
        }

        private static void AddUpTriangle(List<Vector3> vertices, List<Vector3> normals, Vector2 a, Vector2 b, Vector2 c, float y)
        {
            float cross = (b.X - a.X) * (c.Y - a.Y) - (b.Y - a.Y) * (c.X - a.X);
            if (cross > 0f) (b, c) = (c, b);
            vertices.Add(new Vector3(a.X, y, a.Y)); vertices.Add(new Vector3(b.X, y, b.Y)); vertices.Add(new Vector3(c.X, y, c.Y));
            normals.Add(Vector3.Up); normals.Add(Vector3.Up); normals.Add(Vector3.Up);
        }

        private void BuildBoundaryOutline(Godot.Collections.Array polygons, Material material)
        {
            var paths = new List<(Godot.Collections.Array Points, float Width)>();
            foreach (var polyValue in polygons)
            {
                var rings = polyValue.AsGodotArray(); if (rings.Count > 0) paths.Add((rings[0].AsGodotArray(), 4f));
            }
            AddPathMesh("Official city boundary", paths, material, 0.02f);
        }

        private void BuildRoadNetwork(Godot.Collections.Array roads, Material localRoad, Material mainRoad)
        {
            var local = new List<(Godot.Collections.Array Points, float Width)>();
            var major = new List<(Godot.Collections.Array Points, float Width)>();
            foreach (var item in roads)
            {
                var road = item.AsGodotDictionary(); string kind = road["kind"].AsString();
                float width = kind switch { "motorway" or "trunk" => 12f, "primary" => 9f, "secondary" => 7f, "tertiary" => 5f, "residential" or "unclassified" => 3.5f, "service" => 2.4f, "track" => 1.8f, _ => 2.6f };
                var entry = (road["points"].AsGodotArray(), width);
                if (kind is "motorway" or "trunk" or "primary" or "secondary") major.Add(entry); else local.Add(entry);
            }
            AddPathMesh("OSM local streets", local, localRoad, 0.0f);
            AddPathMesh("OSM primary and secondary roads", major, mainRoad, 0.04f);
        }

        private void BuildWaterNetwork(Godot.Collections.Array water, Material river, Material drain)
        {
            var rivers = new List<(Godot.Collections.Array Points, float Width)>();
            var channels = new List<(Godot.Collections.Array Points, float Width)>();
            foreach (var item in water)
            {
                var feature = item.AsGodotDictionary(); string kind = feature["kind"].AsString();
                float width = kind == "river" ? 24f : kind == "canal" ? 7f : kind == "stream" ? 4f : kind == "drain" ? 1.8f : 3f;
                var entry = (feature["points"].AsGodotArray(), width);
                if (kind == "river") rivers.Add(entry); else channels.Add(entry);
            }
            AddPathMesh("OSM river channels", rivers, river, 0.015f);
            AddPathMesh("OSM streams and drainage", channels, drain, 0.025f);
        }

        private void BuildLanduseOutlines(Godot.Collections.Array land, Material material)
        {
            var paths = new List<(Godot.Collections.Array Points, float Width)>();
            foreach (var item in land) paths.Add((item.AsGodotDictionary()["points"].AsGodotArray(), 1f));
            AddPathMesh("OSM land-use edges", paths, material, 0.035f);
        }

        private void AddPathMesh(string name, List<(Godot.Collections.Array Points, float Width)> paths, Material material, float y)
        {
            var surface = new SurfaceTool(); surface.Begin(Mesh.PrimitiveType.Triangles); int segments = 0;
            foreach (var path in paths)
            {
                for (int i = 0; i + 1 < path.Points.Count; i++)
                {
                    Vector2 a = ReadMapPoint(path.Points[i]), b = ReadMapPoint(path.Points[i + 1]);
                    Vector2 direction = b - a; if (direction.LengthSquared() < 0.01f) continue;
                    direction = direction.Normalized(); Vector2 side = new Vector2(-direction.Y, direction.X) * (path.Width * 0.5f);
                    AddRibbonTriangle(surface, a - side, b - side, b + side, y);
                    AddRibbonTriangle(surface, a - side, b + side, a + side, y); segments++;
                }
            }
            if (segments == 0) return;
            var mesh = surface.Commit(); AddChild(new MeshInstance3D { Name = name, Mesh = mesh, MaterialOverride = material });
        }

        private static void AddRibbonTriangle(SurfaceTool surface, Vector2 a, Vector2 b, Vector2 c, float y)
        {
            float cross = (b.X - a.X) * (c.Y - a.Y) - (b.Y - a.Y) * (c.X - a.X);
            if (cross > 0f) (b, c) = (c, b);
            surface.SetNormal(Vector3.Up); surface.AddVertex(new Vector3(a.X, y, a.Y));
            surface.SetNormal(Vector3.Up); surface.AddVertex(new Vector3(b.X, y, b.Y));
            surface.SetNormal(Vector3.Up); surface.AddVertex(new Vector3(c.X, y, c.Y));
        }

        private void BuildCityBuildings(Godot.Collections.Array buildings, StandardMaterial3D material)
        {
            var mesh = new BoxMesh { Size = Vector3.One, Material = material };
            var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, Mesh = mesh, InstanceCount = buildings.Count };
            for (int i = 0; i < buildings.Count; i++)
            {
                var row = buildings[i].AsGodotArray(); float x = (float)row[0].AsDouble(), z = (float)row[1].AsDouble();
                float width = (float)row[2].AsDouble(), depth = (float)row[3].AsDouble();
                float height = 5f + (i % 9) * 0.75f;
                var basis = new Basis(Vector3.Up, (i % 4) * Mathf.Pi * 0.5f).Scaled(new Vector3(width, height, depth));
                multi.SetInstanceTransform(i, new Transform3D(basis, new Vector3(x, height * 0.5f, z)));
                float shade = 0.76f + (i % 7) * 0.035f; multi.SetInstanceColor(i, new Color(shade, shade * 0.92f, shade * 0.83f));
            }
            var buildingNode = new MultiMeshInstance3D { Name = "OSM building-center proxies (batched)", Multimesh = multi };
            material.VertexColorUseAsAlbedo = true; AddChild(buildingNode);
        }

        private void AddRoadLabel(Godot.Collections.Array roads, string needle, string label)
        {
            foreach (var item in roads)
            {
                var road = item.AsGodotDictionary();
                if (!road["name"].AsString().Contains(needle, StringComparison.OrdinalIgnoreCase)) continue;
                var points = road["points"].AsGodotArray(); if (points.Count == 0) continue;
                Vector2 p = ReadMapPoint(points[points.Count / 2]); AddMapLabel(label, new Vector3(p.X, 8f, p.Y)); return;
            }
        }

        private static Vector2 ReadMapPoint(Variant value)
        {
            var point = value.AsGodotArray(); return new Vector2((float)point[0].AsDouble(), (float)point[1].AsDouble());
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

            // Each named space gets its own sickly practical light and a spatial drone.
            AddEstateHorrorEffect("Durbar Hall", new Vector3(-7.5f, 3.2f, -49f), new Color(1f, 0.55f, 0.22f), 0.72f, 47f);
            AddEstateHorrorEffect("Thakur Dalan", new Vector3(7.5f, 3.1f, -49f), new Color(0.62f, 0.74f, 0.44f), 0.5f, 61f);
            AddEstateHorrorEffect("Portrait Gallery", new Vector3(-8f, 3.1f, -59.8f), new Color(0.67f, 0.39f, 0.27f), 0.44f, 54f);
            AddEstateHorrorEffect("Records Archive", new Vector3(8f, 3.1f, -59.8f), new Color(0.55f, 0.67f, 0.48f), 0.38f, 39f);
            AddEstateHorrorEffect("Cellar", new Vector3(-9.7f, 1.2f, -59f), new Color(0.28f, 0.58f, 0.65f), 0.62f, 33f);
        }

        private void AddEstateHorrorEffect(string room, Vector3 at, Color tint, float energy, float tone)
        {
            var glow = new OmniLight3D
            {
                Name = $"Haunted lantern - {room}", Position = at + new Vector3(0f, 2.1f, 0f),
                LightColor = tint, LightEnergy = energy, OmniRange = room == "Cellar" ? 8f : 10f,
                ShadowEnabled = true, ShadowOpacity = 0.78f
            };
            AddChild(glow);
            _roomLights.Add((glow, _rng.RandfRange(0f, 20f), energy));

            var generator = new AudioStreamGenerator { MixRate = 22050f, BufferLength = 0.42f };
            var sound = new AudioStreamPlayer3D
            {
                Name = $"Room-tone ambience - {room}", Position = at, Stream = generator,
                VolumeDb = -14f, UnitSize = 1f, MaxDistance = 26f,
                AttenuationModel = AudioStreamPlayer3D.AttenuationModelEnum.InverseDistance
            };
            AddChild(sound);
            sound.Play();
            if (sound.GetStreamPlayback() is AudioStreamGeneratorPlayback playback)
                _roomSounds.Add((sound, playback, tone));
        }

        private void BuildLandingBalloon()
        {
            _balloon = new Node3D { Name = "Cumilla survivor insertion balloon", Position = new Vector3(0f, 38f, 0f) };
            AddChild(_balloon);
            var envelopeMaterial = Material(new Color(0.34f, 0.18f, 0.12f));
            envelopeMaterial.EmissionEnabled = true;
            envelopeMaterial.Emission = new Color(0.11f, 0.025f, 0.008f);
            var envelope = new MeshInstance3D
            {
                Name = "Weathered red-and-saffron balloon envelope",
                Mesh = new SphereMesh { Radius = 1f, Height = 2f, RadialSegments = 24, Rings = 16 },
                Position = new Vector3(0f, 7.2f, 0f), Scale = new Vector3(6.8f, 8.5f, 6.8f),
                MaterialOverride = envelopeMaterial
            };
            _balloon.AddChild(envelope);
            var burner = new OmniLight3D
            {
                Name = "Faint burner glow", Position = new Vector3(0f, 0.5f, 0f),
                LightColor = new Color(1f, 0.35f, 0.08f), LightEnergy = 1.1f, OmniRange = 12f
            };
            _balloon.AddChild(burner);
            for (int rope = 0; rope < 4; rope++)
            {
                float x = rope % 2 == 0 ? -1.3f : 1.3f;
                float z = rope < 2 ? -1.1f : 1.1f;
                var cord = new MeshInstance3D
                {
                    Name = $"Balloon basket rope {rope + 1}", Mesh = new BoxMesh { Size = new Vector3(0.08f, 8.6f, 0.08f) },
                    Position = new Vector3(x, 2.0f, z), MaterialOverride = Material(new Color(0.18f, 0.12f, 0.08f))
                };
                _balloon.AddChild(cord);
            }
            var basket = new MeshInstance3D
            {
                Name = "Woven expedition basket", Mesh = new BoxMesh { Size = new Vector3(3.5f, 1.8f, 3f) },
                Position = new Vector3(0f, -2.15f, 0f), MaterialOverride = Material(new Color(0.24f, 0.15f, 0.08f))
            };
            _balloon.AddChild(basket);
            AddMapLabel("DROP ZONE · CUMILLA", new Vector3(0f, 3f, 0f));
        }

        private void UpdateBalloonLanding(float delta)
        {
            if (_landed || _balloon == null || _player == null) return;
            _landingElapsed += delta;
            float t = Mathf.Clamp(_landingElapsed / LandingDuration, 0f, 1f);
            float eased = t * t * (3f - 2f * t);
            _balloon.Position = new Vector3(Mathf.Sin(_landingElapsed * 0.3f) * 1.2f, Mathf.Lerp(38f, 3.1f, eased), Mathf.Sin(_landingElapsed * 0.18f) * 2f);
            if (t < 1f) return;
            CompleteBalloonLanding();
        }

        private void CompleteBalloonLanding()
        {
            if (_landed || _balloon == null || _player == null) return;
            _landed = true;
            _player.GetParent()?.RemoveChild(_player);
            AddChild(_player);
            _player.GlobalPosition = new Vector3(0f, -0.3f, 0f);
            _player.ControlsEnabled = true;
            _player.SetPhysicsProcess(true);
            _balloon.QueueFree();
            _balloon = null;
            _camera?.FollowTarget(_player.GlobalPosition, _player.FirstPerson, _player.Aiming);
        }

        private void UpdateEstateEffects(float delta)
        {
            _ambienceClock += delta;
            foreach (var (light, phase, energy) in _roomLights)
            {
                float slowPulse = 0.78f + 0.18f * MathF.Sin(_ambienceClock * 2.1f + phase);
                float flicker = MathF.Sin(_ambienceClock * 17f + phase * 2f) > 0.985f ? 0.08f : 1f;
                light.LightEnergy = energy * slowPulse * flicker;
            }
            foreach (var (_, playback, tone) in _roomSounds)
            {
                int frames = Math.Min(playback.GetFramesAvailable(), 1024);
                if (frames <= 0) continue;
                var audio = new Vector2[frames];
                for (int i = 0; i < frames; i++)
                {
                    double time = _ambienceClock + i / 22050.0;
                    float breath = 0.55f + 0.45f * MathF.Sin((float)time * 0.23f);
                    float rumble = MathF.Sin((float)time * tone * Mathf.Tau) * 0.045f;
                    float overtone = MathF.Sin((float)time * tone * 1.47f * Mathf.Tau) * 0.014f;
                    float distantWhine = MathF.Sin((float)time * 713f * Mathf.Tau) * 0.0015f;
                    float sample = (rumble + overtone + distantWhine) * breath;
                    audio[i] = new Vector2(sample, sample);
                }
                playback.PushBuffer(audio);
            }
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

        private void AddMapLabel(string text, Vector3 position, float scale = 1f)
        {
            var label = new Label3D
            {
                Name = $"Map landmark - {text}", Text = text, Position = position,
                FontSize = 42, Modulate = new Color(0.76f, 0.69f, 0.49f),
                OutlineSize = 8, PixelSize = 0.01f, Scale = Vector3.One * scale,
                Billboard = BaseMaterial3D.BillboardModeEnum.Enabled
            };
            AddChild(label);
        }

        private void BuildKandirparNightMarket(Material brick, Material tin, Material wood)
        {
            var sign = Material(new Color(0.56f, 0.40f, 0.22f));
            for (int row = 0; row < 2; row++)
            for (int shop = 0; shop < 8; shop++)
            {
                float x = 66f + shop * 25f;
                float z = row == 0 ? -142f : -69f;
                var wall = shop % 3 == 0 ? brick : wood;
                AddBox($"Kandirpar shuttered shop {row}-{shop}", new Vector3(x, 2.2f, z), new Vector3(17f, 4.4f, 13f), wall, true);
                AddBox($"Kandirpar rusted awning {row}-{shop}", new Vector3(x, 4.25f, z + (row == 0 ? 7f : -7f)), new Vector3(18f, 0.32f, 5.5f), tin);
                AddBox($"Kandirpar shop sign {row}-{shop}", new Vector3(x, 3.65f, z + (row == 0 ? 6.65f : -6.65f)), new Vector3(8f, 0.9f, 0.14f), sign);
            }
            AddMapLabel("KANDIRPAR BAZAR / কান্দিরপাড়", new Vector3(158f, 7f, -102f));
            AddBox("Abandoned Comilla bus shelter", new Vector3(310f, 1.6f, 235f), new Vector3(17f, 3.2f, 6f), wood, true);
            AddMapLabel("COMILLA BUS STAND", new Vector3(310f, 5f, 225f));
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
            _player = new PlayerController { Name = "LocalSurvivor", Position = new Vector3(0f, -2.05f, 0f) };
            _player.ControlsEnabled = false;
            _player.Movement = new PlayerMovement();
            _player.AddChild(_player.Movement);
            var collision = new CollisionShape3D
            {
                Name = "Feet-aligned humanoid collision",
                Position = new Vector3(0f, 0.9f, 0f),
                Shape = new CapsuleShape3D { Radius = 0.36f, Height = 1.8f }
            };
            _player.AddChild(collision);
            var avatar = new SurvivorAvatar { Name = "Original Humanoid Survivor" };
            avatar.Bind(_player);
            _player.AddChild(avatar);
            _camera = new ThirdPersonCamera { Name = "ThirdPersonCamera", Current = true };
            _player.PlayerCamera = _camera;
            _player.AddChild(_camera);
            if (_balloon != null)
            {
                _balloon.AddChild(_player);
                _player.SetPhysicsProcess(false);
            }
            else
            {
                _player.Position = new Vector3(0f, 1.15f, 0f);
                AddChild(_player);
            }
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
            _status.MouseFilter = Control.MouseFilterEnum.Ignore;
            if (IsMobilePlatform())
            {
                _status.Position = new Vector2(270f, 18f);
                _status.Size = new Vector2(560f, 72f);
                _status.AddThemeFontSizeOverride("font_size", 14);
            }
            layer.AddChild(_status);
            if (IsMobilePlatform())
            {
                _mobileControls = new MobileGameControls { Name = "MobileTouchHUD" };
                _mobileControls.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
                _mobileControls.LookDelta += delta => _camera?.ApplyLookDelta(delta, _player?.Aiming ?? false);
                _mobileControls.ActionChanged += (action, pressed) =>
                {
                    if (pressed) Input.ActionPress(action);
                    else Input.ActionRelease(action);
                };
                _mobileControls.PauseChanged += paused => GetTree().Paused = paused;
                _mobileControls.RestartRequested += () =>
                {
                    GetTree().Paused = false;
                    GetTree().ReloadCurrentScene();
                };
                layer.AddChild(_mobileControls);
            }
            AddChild(layer);
        }

        private static bool IsMobilePlatform() => OS.GetName() is "Android" or "iOS";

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
