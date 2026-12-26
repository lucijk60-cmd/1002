using System;
using Godot;
using DontLookBehind.Core;

namespace DontLookBehind.AI
{
    public sealed class GhostAI
    {
        public EnemyState State { get; private set; } = EnemyState.Patrol;
        public float DetectionRange { get; set; } = 22f;
        public float AttackRange { get; set; } = 2.4f;
        public float MoveSpeed { get; set; } = 3.8f;

        private float _staggerTimer;

        public void Stagger(float seconds)
        {
            if (State == EnemyState.Dead) return;
            _staggerTimer = MathF.Max(_staggerTimer, seconds);
            State = EnemyState.Staggered;
        }

        public void MarkDead() => State = EnemyState.Dead;

        public EnemyState Evaluate(float distanceToPlayer, bool playerLookingAtGhost, float dt)
        {
            if (State == EnemyState.Dead) return EnemyState.Dead;
            if (_staggerTimer > 0f)
            {
                _staggerTimer -= dt;
                return EnemyState.Staggered;
            }

            if (distanceToPlayer <= AttackRange)
                State = EnemyState.Attack;
            else if (distanceToPlayer <= DetectionRange)
                State = playerLookingAtGhost ? EnemyState.Alert : EnemyState.Chase;
            else
                State = EnemyState.Patrol;

            return State;
        }
    }

    public partial class EnemyController : CharacterBody3D
    {
        [Export] public GhostArchetype Archetype { get; set; } = GhostArchetype.ShadowStalker;
        [Export] public float MaxHealth { get; set; } = 120f;
        [Export] public float AttackDamage { get; set; } = 18f;
        [Export] public Node3D? TargetPlayer { get; set; }

        public float Health { get; private set; }
        public GhostAI Brain { get; } = new();
        private float _wardResistance = 1f;
        public event Action<float>? PlayerHit;
        public event Action? Defeated;

        private float _attackCooldown;

        public override void _Ready()
        {
            var definition = GhostCatalog.Get(Archetype);
            MaxHealth = definition.MaxHealth;
            AttackDamage = definition.AttackDamage;
            Brain.MoveSpeed = definition.MoveSpeed;
            Brain.DetectionRange = definition.DetectionRange;
            Brain.AttackRange = definition.AttackRange;
            _wardResistance = MathF.Max(0.1f, definition.WardResistance);
            Health = MaxHealth;
            if (GetNodeOrNull<MeshInstance3D>("SpiritMesh") == null)
            {
                var color = Archetype switch
                {
                    GhostArchetype.Petni => new Color(0.68f, 0.74f, 0.8f),
                    GhostArchetype.Shakchunni => new Color(0.46f, 0.08f, 0.12f),
                    GhostArchetype.Nishi => new Color(0.24f, 0.2f, 0.38f),
                    GhostArchetype.Aleya => new Color(0.38f, 0.75f, 0.56f),
                    GhostArchetype.AncientDemon => new Color(0.36f, 0.12f, 0.1f),
                    _ => new Color(0.17f, 0.2f, 0.23f)
                };
                var visual = new MeshInstance3D
                {
                    Name = "SpiritMesh",
                    Mesh = new CapsuleMesh { Radius = Archetype == GhostArchetype.AncientDemon ? 0.72f : 0.42f, Height = Archetype == GhostArchetype.AncientDemon ? 3.2f : 2.0f },
                    Position = new Vector3(0f, Archetype == GhostArchetype.AncientDemon ? 1.6f : 1f, 0f),
                    MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(color.R, color.G, color.B, 0.8f), EmissionEnabled = true, Emission = color * 0.35f, Transparency = BaseMaterial3D.TransparencyEnum.Alpha }
                };
                AddChild(visual);
                var eyeLight = new OmniLight3D { Name = "SpiritGlow", LightColor = color, LightEnergy = 0.7f, OmniRange = 3.5f, Position = new Vector3(0f, 1.5f, -0.3f) };
                AddChild(eyeLight);
            }
        }

        public void ApplyDamage(float amount)
        {
            if (Brain.State == EnemyState.Dead || amount <= 0f) return;
            Health = MathF.Max(0f, Health - amount / _wardResistance);
            if (Health <= 0f)
            {
                Brain.MarkDead();
                Defeated?.Invoke();
                QueueFree();
            }
        }

        public override void _PhysicsProcess(double delta)
        {
            float dt = (float)delta;
            if (TargetPlayer == null || Brain.State == EnemyState.Dead) return;

            var deltaPos = TargetPlayer.GlobalPosition - GlobalPosition;
            deltaPos.Y = 0f;
            float dist = deltaPos.Length();
            var state = Brain.Evaluate(dist, false, dt);

            if (state == EnemyState.Chase && dist > 0.1f)
            {
                var dir = deltaPos / dist;
                Velocity = dir * Brain.MoveSpeed;
                MoveAndSlide();
                LookAt(TargetPlayer.GlobalPosition, Vector3.Up);
            }
            else if (state == EnemyState.Attack)
            {
                _attackCooldown -= dt;
                if (_attackCooldown <= 0f)
                {
                    _attackCooldown = 1.25f;
                    PlayerHit?.Invoke(AttackDamage);
                }
            }
        }
    }
}
