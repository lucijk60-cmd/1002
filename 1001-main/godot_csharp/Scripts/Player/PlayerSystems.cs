using System;
using Godot;
using DontLookBehind.Core;

namespace DontLookBehind.Player
{
    public sealed class HealthSystem : IHealthSystem
    {
        public float Current { get; private set; }
        public float Max { get; private set; }
        public bool IsAlive => Current > 0f;

        public event Action<float, float>? Changed;
        public event Action? Died;

        public HealthSystem(float maxHealth = 100f)
        {
            Max = MathF.Max(1f, maxHealth);
            Current = Max;
        }

        public void ApplyDamage(float amount)
        {
            if (!IsAlive || amount <= 0f) return;
            Current = MathF.Max(0f, Current - amount);
            Changed?.Invoke(Current, Max);
            if (Current <= 0f) Died?.Invoke();
        }

        public void Heal(float amount)
        {
            if (!IsAlive || amount <= 0f) return;
            Current = MathF.Min(Max, Current + amount);
            Changed?.Invoke(Current, Max);
        }
    }

    public sealed class StaminaSystem : IStaminaSystem
    {
        public float Current { get; private set; }
        public float Max { get; private set; }
        public bool Exhausted { get; private set; }

        public StaminaSystem(float maxStamina = 100f)
        {
            Max = MathF.Max(1f, maxStamina);
            Current = Max;
        }

        public void Tick(float dt, bool sprinting)
        {
            if (sprinting && !Exhausted)
            {
                Current = MathF.Max(0f, Current - 22f * dt);
                if (Current <= 0.1f) Exhausted = true;
            }
            else
            {
                Current = MathF.Min(Max, Current + 16f * dt);
                if (Exhausted && Current >= Max * 0.25f) Exhausted = false;
            }
        }
    }

    public partial class PlayerMovement : Node
    {
        [Export] public float WalkSpeed { get; set; } = 4.6f;
        [Export] public float SprintSpeed { get; set; } = 7.2f;
        [Export] public float CrouchSpeed { get; set; } = 2.6f;
        [Export] public float JumpVelocity { get; set; } = 5.4f;
        [Export] public float Gravity { get; set; } = 14.5f;

        public Vector3 ComputeVelocity(
            CharacterBody3D body,
            Vector2 moveInput,
            float yawRad,
            bool sprint,
            bool crouch,
            bool jumpRequested,
            float dt)
        {
            var velocity = body.Velocity;
            var speed = crouch ? CrouchSpeed : sprint ? SprintSpeed : WalkSpeed;
            var forward = new Vector3(-MathF.Sin(yawRad), 0f, -MathF.Cos(yawRad));
            var right = new Vector3(MathF.Cos(yawRad), 0f, -MathF.Sin(yawRad));
            var wish = (right * moveInput.X + forward * moveInput.Y);
            if (wish.LengthSquared() > 1f) wish = wish.Normalized();

            velocity.X = wish.X * speed;
            velocity.Z = wish.Z * speed;

            if (!body.IsOnFloor())
                velocity.Y -= Gravity * dt;
            else if (jumpRequested)
                velocity.Y = JumpVelocity;

            return velocity;
        }
    }

    public partial class ThirdPersonCamera : Camera3D
    {
        [Export] public float Distance { get; set; } = 4.2f;
        [Export] public float Height { get; set; } = 1.95f;
        [Export] public float ShoulderOffset { get; set; } = 0.52f;
        [Export] public float Sensitivity { get; set; } = 1.0f;
        [Export] public float AdsSensitivity { get; set; } = 0.65f;

        public float Yaw { get; private set; }
        public float Pitch { get; private set; } = -0.15f;

        public void ApplyLookDelta(Vector2 delta, bool aiming)
        {
            var mult = 0.0045f * Sensitivity * (aiming ? AdsSensitivity : 1f);
            Yaw -= delta.X * mult;
            Pitch = Math.Clamp(Pitch - delta.Y * mult, -1.1f, 0.85f);
        }

        public void FollowTarget(Vector3 targetPos, bool firstPerson, bool aiming)
        {
            if (firstPerson)
            {
                GlobalPosition = targetPos + new Vector3(0f, 1.62f, 0f);
                Rotation = new Vector3(Pitch, Yaw, 0f);
                Fov = aiming ? 48f : 72f;
                return;
            }

            var dist = aiming ? Distance * 0.6f : Distance;
            var basis = Basis.FromEuler(new Vector3(Pitch, Yaw, 0f));
            var offset = basis * new Vector3(ShoulderOffset, 0f, dist);
            GlobalPosition = targetPos + new Vector3(0f, Height, 0f) + offset;
            LookAt(targetPos + new Vector3(0f, 1.45f, 0f), Vector3.Up);
            Fov = aiming ? 46f : 65f;
        }
    }

    public partial class CharacterAnimation : Node
    {
        [Export] public AnimationTree? Tree { get; set; }
        [Export] public string MoveSpeedParam { get; set; } = "parameters/locomotion/blend_position";
        [Export] public string CrouchParam { get; set; } = "parameters/crouch/blend_amount";

        public void UpdateLocomotion(float horizontalSpeed, bool crouching)
        {
            if (Tree == null) return;
            Tree.Set(MoveSpeedParam, Math.Clamp(horizontalSpeed / 7.2f, 0f, 1f));
            Tree.Set(CrouchParam, crouching ? 1f : 0f);
        }
    }

    public partial class PlayerController : CharacterBody3D
    {
        [Export] public PlayerMovement? Movement { get; set; }
        [Export] public ThirdPersonCamera? PlayerCamera { get; set; }
        [Export] public CharacterAnimation? Animator { get; set; }

        public IHealthSystem Health { get; private set; } = new HealthSystem(100f);
        public IStaminaSystem Stamina { get; private set; } = new StaminaSystem(100f);
        public Vector2 MoveInput { get; set; }
        public bool WantsSprint { get; set; }
        public bool Crouching { get; set; }
        public bool Aiming { get; set; }
        public bool FirstPerson { get; set; }
        private bool _jumpQueued;

        public void QueueJump() => _jumpQueued = true;

        public override void _PhysicsProcess(double delta)
        {
            float dt = (float)delta;
            if (!Health.IsAlive || Movement == null || PlayerCamera == null) return;

            bool sprinting = WantsSprint && !Crouching && !Stamina.Exhausted && MoveInput.LengthSquared() > 0.05f;
            Stamina.Tick(dt, sprinting);

            Velocity = Movement.ComputeVelocity(
                this,
                MoveInput,
                PlayerCamera.Yaw,
                sprinting,
                Crouching,
                _jumpQueued,
                dt
            );
            _jumpQueued = false;
            MoveAndSlide();

            float hSpeed = new Vector2(Velocity.X, Velocity.Z).Length();
            Animator?.UpdateLocomotion(hSpeed, Crouching);
            PlayerCamera.FollowTarget(GlobalPosition, FirstPerson, Aiming);
        }
    }
}
