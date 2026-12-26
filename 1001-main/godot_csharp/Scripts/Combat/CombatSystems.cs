using System;
using System.Collections.Generic;
using Godot;

namespace DontLookBehind.Combat
{
    public sealed class WeaponDefinition
    {
        public string Id { get; init; } = string.Empty;
        public string Name { get; init; } = string.Empty;
        public float Damage { get; init; } = 24f;
        public float AntiGhostMultiplier { get; init; } = 1.0f;
        public float FireRate { get; init; } = 7.5f;
        public float ReloadTime { get; init; } = 1.8f;
        public int MagSize { get; init; } = 30;
        public float Range { get; init; } = 90f;
    }

    public sealed class WeaponSystem
    {
        public WeaponDefinition ActiveWeapon { get; private set; }
        public int AmmoInMag { get; private set; }
        public int ReserveAmmo { get; private set; } = 120;
        public bool IsReloading { get; private set; }

        private float _cooldown;
        private float _reloadTimer;

        public WeaponSystem(WeaponDefinition starter)
        {
            ActiveWeapon = starter;
            AmmoInMag = starter.MagSize;
        }

        public void Equip(WeaponDefinition next)
        {
            ActiveWeapon = next;
            AmmoInMag = next.MagSize;
            IsReloading = false;
            _reloadTimer = 0f;
        }

        public bool TryFire()
        {
            if (IsReloading || _cooldown > 0f || AmmoInMag <= 0) return false;
            AmmoInMag -= 1;
            _cooldown = 1f / MathF.Max(0.5f, ActiveWeapon.FireRate);
            return true;
        }

        public void BeginReload()
        {
            if (IsReloading || AmmoInMag >= ActiveWeapon.MagSize || ReserveAmmo <= 0) return;
            IsReloading = true;
            _reloadTimer = ActiveWeapon.ReloadTime;
        }

        public void Tick(float dt)
        {
            if (_cooldown > 0f) _cooldown = MathF.Max(0f, _cooldown - dt);
            if (!IsReloading) return;

            _reloadTimer -= dt;
            if (_reloadTimer <= 0f)
            {
                int needed = ActiveWeapon.MagSize - AmmoInMag;
                int loaded = Math.Min(needed, ReserveAmmo);
                AmmoInMag += loaded;
                ReserveAmmo -= loaded;
                IsReloading = false;
            }
        }
    }

    public sealed class InventorySystem
    {
        private readonly Dictionary<string, int> _items = new(StringComparer.OrdinalIgnoreCase);

        public void AddItem(string itemId, int quantity = 1)
        {
            if (quantity <= 0) return;
            _items[itemId] = GetCount(itemId) + quantity;
        }

        public bool ConsumeItem(string itemId, int quantity = 1)
        {
            int have = GetCount(itemId);
            if (have < quantity || quantity <= 0) return false;
            _items[itemId] = have - quantity;
            return true;
        }

        public int GetCount(string itemId) => _items.TryGetValue(itemId, out var c) ? c : 0;
        public IReadOnlyDictionary<string, int> Snapshot() => _items;
    }

    public partial class CombatSystem : Node
    {
        public WeaponSystem Weapons { get; } = new(new WeaponDefinition
        {
            Id = "ash_carbine",
            Name = "Ash Carbine",
            Damage = 26f,
            AntiGhostMultiplier = 1.2f,
            FireRate = 8.2f,
            ReloadTime = 1.75f,
            MagSize = 30
        });

        public event Action<Node3D, float>? HitConfirmed;

        public bool FireRaycast(PhysicsDirectSpaceState3D spaceState, Vector3 origin, Vector3 direction)
        {
            if (!Weapons.TryFire()) return false;
            var query = PhysicsRayQueryParameters3D.Create(origin, origin + direction.Normalized() * Weapons.ActiveWeapon.Range);
            var hit = spaceState.IntersectRay(query);
            if (hit.Count > 0 && hit.TryGetValue("collider", out var col) && col.AsGodotObject() is Node3D node)
            {
                HitConfirmed?.Invoke(node, Weapons.ActiveWeapon.Damage);
            }
            return true;
        }
    }

    public partial class ItemSpawner : Node3D
    {
        [Export] public PackedScene[]? LootScenes { get; set; }
        [Export] public Node3D[]? SpawnPoints { get; set; }

        public void SpawnAll()
        {
            if (LootScenes == null || LootScenes.Length == 0 || SpawnPoints == null) return;
            var rng = new RandomNumberGenerator();
            rng.Randomize();
            foreach (var pt in SpawnPoints)
            {
                var scene = LootScenes[rng.RandiRange(0, LootScenes.Length - 1)];
                var instance = scene.Instantiate<Node3D>();
                AddChild(instance);
                instance.GlobalPosition = pt.GlobalPosition;
            }
        }
    }
}
