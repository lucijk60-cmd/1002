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
        [Export] public float MaxHealth { get; set; } = 120f;
        [Export] public float AttackDamage { get; set; } = 18f;
        [Export] public Node3D? TargetPlayer { get; set; }

        public float Health { get; private set; }
        public GhostAI Brain { get; } = new();
        public event Action<float>? PlayerHit;
        public event Action? Defeated;

        private float _attackCooldown;

        public override void _Ready()
        {
            Health = MaxHealth;
        }

        public void ApplyDamage(float amount)
        {
            if (Brain.State == EnemyState.Dead || amount <= 0f) return;
            Health = MathF.Max(0f, Health - amount);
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
