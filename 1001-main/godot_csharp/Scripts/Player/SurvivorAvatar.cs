using Godot;

namespace DontLookBehind.Player
{
    /// <summary>
    /// Lightweight original survivor silhouette built from mobile-friendly meshes.
    /// The model is deliberately asset-free and can be replaced by a rigged GLB later.
    /// </summary>
    public partial class SurvivorAvatar : Node3D
    {
        private PlayerController? _owner;
        private Node3D? _torso;
        private Node3D? _leftArm;
        private Node3D? _rightArm;
        private Node3D? _leftLeg;
        private Node3D? _rightLeg;
        private Node3D? _leftShin;
        private Node3D? _rightShin;
        private OmniLight3D? _wardGlow;
        private float _phase;

        public void Bind(PlayerController owner) => _owner = owner;

        public override void _Ready()
        {
            BuildModel();
        }

        public override void _Process(double delta)
        {
            if (_owner == null) return;
            float move = _owner.ControlsEnabled ? Mathf.Clamp(_owner.MoveInput.Length(), 0f, 1f) : 0f;
            bool running = _owner.ControlsEnabled && _owner.WantsSprint && !_owner.Crouching && !_owner.Stamina.Exhausted;
            _phase += (float)delta * (move > 0.04f ? (running ? 11f : 7.2f) : 1.5f);
            float swing = move > 0.04f ? Mathf.Sin(_phase) * (running ? 0.68f : 0.42f) * move : 0f;
            float breathe = Mathf.Sin(_phase * 0.5f) * 0.012f;

            if (_owner.PlayerCamera != null)
                Rotation = new Vector3(0f, _owner.PlayerCamera.Yaw, 0f);
            if (_torso != null)
            {
                _torso.Position = new Vector3(0f, 1.03f + breathe + (running && move > 0.04f ? Mathf.Abs(Mathf.Sin(_phase * 2f)) * 0.035f : 0f), 0f);
                _torso.Rotation = new Vector3(_owner.Aiming ? -0.04f : 0f, 0f, _owner.Crouching ? 0.08f : 0f);
            }
            if (_leftLeg != null) _leftLeg.Rotation = new Vector3(swing, 0f, 0.015f);
            if (_rightLeg != null) _rightLeg.Rotation = new Vector3(-swing, 0f, -0.015f);
            float aimRaise = _owner.Aiming ? 0.84f : 0f;
            if (_leftArm != null) _leftArm.Rotation = new Vector3(-swing * 0.72f + aimRaise * 0.65f, 0f, 0.02f);
            if (_rightArm != null) _rightArm.Rotation = new Vector3(swing * 0.72f + aimRaise, 0f, -0.03f);
            if (_leftShin != null) _leftShin.Rotation = new Vector3(Mathf.Max(0f, -swing) * 0.48f, 0f, 0f);
            if (_rightShin != null) _rightShin.Rotation = new Vector3(Mathf.Max(0f, swing) * 0.48f, 0f, 0f);
            if (_wardGlow != null) _wardGlow.LightEnergy = _owner.Aiming ? 0.85f : 0.36f;
        }

        private void BuildModel()
        {
            var jacket = MakeMaterial(new Color(0.07f, 0.28f, 0.27f));
            var jacketLight = MakeMaterial(new Color(0.12f, 0.42f, 0.37f));
            var shirt = MakeMaterial(new Color(0.18f, 0.20f, 0.18f));
            var trousers = MakeMaterial(new Color(0.085f, 0.12f, 0.17f));
            var bootLeather = MakeMaterial(new Color(0.16f, 0.085f, 0.045f));
            var skin = MakeMaterial(new Color(0.54f, 0.31f, 0.20f));
            var hair = MakeMaterial(new Color(0.035f, 0.028f, 0.025f));
            var scarf = MakeMaterial(new Color(0.58f, 0.19f, 0.075f));
            var brass = MakeMaterial(new Color(0.82f, 0.48f, 0.12f), 0.15f);
            var darkGear = MakeMaterial(new Color(0.075f, 0.07f, 0.055f));

            _torso = new Node3D { Name = "Torso and head", Position = new Vector3(0f, 1.03f, 0f) };
            AddChild(_torso);
            AddPart(_torso, new CapsuleMesh { Radius = 0.235f, Height = 0.74f, RadialSegments = 12, Rings = 6 }, Vector3.Zero, jacket);
            AddPart(_torso, new BoxMesh { Size = new Vector3(0.38f, 0.46f, 0.19f) }, new Vector3(0f, 0.035f, -0.045f), shirt);
            AddPart(_torso, new BoxMesh { Size = new Vector3(0.075f, 0.38f, 0.035f) }, new Vector3(0f, 0.04f, -0.15f), jacketLight);
            AddPart(_torso, new BoxMesh { Size = new Vector3(0.055f, 0.25f, 0.025f) }, new Vector3(-0.135f, 0.04f, -0.145f), brass);
            AddPart(_torso, new CapsuleMesh { Radius = 0.09f, Height = 0.17f, RadialSegments = 10, Rings = 4 }, new Vector3(0f, 0.47f, 0f), skin);
            AddPart(_torso, new SphereMesh { Radius = 0.155f, Height = 0.32f, RadialSegments = 16, Rings = 8 }, new Vector3(0f, 0.66f, -0.005f), skin);
            AddPart(_torso, new SphereMesh { Radius = 0.165f, Height = 0.12f, RadialSegments = 16, Rings = 6 }, new Vector3(0f, 0.765f, 0.005f), hair, new Vector3(1f, 0.9f, 1f));
            AddPart(_torso, new BoxMesh { Size = new Vector3(0.09f, 0.032f, 0.018f) }, new Vector3(0f, 0.695f, -0.15f), hair);
            AddPart(_torso, new BoxMesh { Size = new Vector3(0.026f, 0.016f, 0.012f) }, new Vector3(-0.053f, 0.71f, -0.153f), darkGear);
            AddPart(_torso, new BoxMesh { Size = new Vector3(0.026f, 0.016f, 0.012f) }, new Vector3(0.053f, 0.71f, -0.153f), darkGear);
            AddPart(_torso, new BoxMesh { Size = new Vector3(0.29f, 0.10f, 0.22f) }, new Vector3(0f, 0.43f, -0.005f), scarf);
            AddPart(_torso, new BoxMesh { Size = new Vector3(0.09f, 0.27f, 0.055f) }, new Vector3(0.16f, 0.30f, -0.012f), scarf);
            AddPart(_torso, new BoxMesh { Size = new Vector3(0.34f, 0.43f, 0.17f) }, new Vector3(0f, -0.06f, 0.19f), darkGear);
            AddPart(_torso, new BoxMesh { Size = new Vector3(0.30f, 0.055f, 0.19f) }, new Vector3(0f, -0.05f, 0.105f), brass);

            AddShoulder(_torso, -0.265f, jacketLight);
            AddShoulder(_torso, 0.265f, jacketLight);
            _leftArm = BuildArm("Left arm", -0.285f, jacket, jacketLight, skin);
            _rightArm = BuildArm("Right arm", 0.285f, jacket, jacketLight, skin);
            _torso.AddChild(_leftArm);
            _torso.AddChild(_rightArm);

            _leftLeg = BuildLeg("Left leg", -0.125f, trousers, bootLeather);
            _rightLeg = BuildLeg("Right leg", 0.125f, trousers, bootLeather);
            AddChild(_leftLeg);
            AddChild(_rightLeg);
            _leftShin = _leftLeg.GetNode<Node3D>("ShinPivot");
            _rightShin = _rightLeg.GetNode<Node3D>("ShinPivot");

            var wardCharm = new MeshInstance3D
            {
                Name = "Saffron ward charm", Mesh = new SphereMesh { Radius = 0.055f, Height = 0.11f, RadialSegments = 10, Rings = 5 },
                Position = new Vector3(0.285f, 0.47f, -0.08f), MaterialOverride = brass
            };
            _torso.AddChild(wardCharm);
            _wardGlow = new OmniLight3D
            {
                Name = "Ward ember light", Position = wardCharm.Position + new Vector3(0f, 0f, -0.08f),
                LightColor = new Color(1f, 0.31f, 0.075f), LightEnergy = 0.36f, OmniRange = 1.5f
            };
            _torso.AddChild(_wardGlow);
        }

        private Node3D BuildArm(string name, float side, Material sleeve, Material cuff, Material hand)
        {
            var pivot = new Node3D { Name = name, Position = new Vector3(side, 0.38f, 0f) };
            AddPart(pivot, new CapsuleMesh { Radius = 0.085f, Height = 0.40f, RadialSegments = 10, Rings = 4 }, new Vector3(0f, -0.19f, 0f), sleeve);
            AddPart(pivot, new CapsuleMesh { Radius = 0.067f, Height = 0.34f, RadialSegments = 10, Rings = 4 }, new Vector3(0f, -0.49f, -0.005f), cuff);
            AddPart(pivot, new SphereMesh { Radius = 0.073f, Height = 0.14f, RadialSegments = 10, Rings = 5 }, new Vector3(0f, -0.69f, -0.025f), hand);
            return pivot;
        }

        private Node3D BuildLeg(string name, float side, Material cloth, Material leather)
        {
            var hip = new Node3D { Name = name, Position = new Vector3(side, 0.88f, 0f) };
            AddPart(hip, new CapsuleMesh { Radius = 0.11f, Height = 0.43f, RadialSegments = 10, Rings = 4 }, new Vector3(0f, -0.22f, 0f), cloth);
            var shin = new Node3D { Name = "ShinPivot", Position = new Vector3(0f, -0.42f, 0f) };
            AddPart(shin, new CapsuleMesh { Radius = 0.078f, Height = 0.43f, RadialSegments = 10, Rings = 4 }, new Vector3(0f, -0.20f, 0f), cloth);
            AddPart(shin, new BoxMesh { Size = new Vector3(0.17f, 0.11f, 0.27f) }, new Vector3(0f, -0.42f, -0.045f), leather);
            hip.AddChild(shin);
            return hip;
        }

        private static void AddShoulder(Node3D parent, float side, Material material)
        {
            AddPart(parent, new SphereMesh { Radius = 0.12f, Height = 0.19f, RadialSegments = 10, Rings = 5 }, new Vector3(side, 0.30f, 0f), material);
        }

        private static void AddPart(Node3D parent, Mesh mesh, Vector3 position, Material material, Vector3? scale = null)
        {
            var part = new MeshInstance3D { Mesh = mesh, Position = position, MaterialOverride = material };
            if (scale.HasValue) part.Scale = scale.Value;
            parent.AddChild(part);
        }

        private static StandardMaterial3D MakeMaterial(Color color, float metallic = 0f)
        {
            return new StandardMaterial3D { AlbedoColor = color, Roughness = 0.78f, Metallic = metallic };
        }
    }
}
