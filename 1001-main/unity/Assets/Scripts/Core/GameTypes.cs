using System;
using System.Collections.Generic;
using UnityEngine;

namespace DontLookBehind.Core
{
    public enum GraphicsQualityLevel
    {
        Low = 0,
        Medium = 1,
        High = 2,
        Ultra = 3
    }

    public enum CameraPerspective
    {
        ThirdPerson = 0,
        FirstPerson = 1
    }

    public enum DayNightMood
    {
        Night,
        Dusk,
        FoggyDawn,
        Day,
        Storm
    }

    public enum EnemyTypeId
    {
        ShadowStalker,
        CursedNurse,
        FacelessPatient,
        CrawlingCreature,
        InvisibleEntity,
        AncientDemon,
        MutatedExperiment,
        TheWatcher
    }

    public enum EnemyState
    {
        Patrol,
        Search,
        Chase,
        Attack,
        Stunned,
        Dead
    }

    [Serializable]
    public struct CharacterDef
    {
        public string id;
        public string displayName;
        public string role;
        public string skillName;
        public float skillCooldown;
        public Color coatColor;
        public Color accentColor;
        public Color skinColor;
        public float baseHpBonus;
        public float baseSpeedBonus;
        public int unlockCostCores;
    }

    [Serializable]
    public struct WeaponDef
    {
        public string id;
        public string displayName;
        public string category;
        public float damage;
        public float headshotMult;
        public float antiGhostMult;
        public float fireRate;
        public float reloadTime;
        public int magSize;
        public float recoil;
        public float range;
        public float spread;
        public float adsSpreadMult;
        public int pellets;
        public bool autoFire;
        public string ammoType;
    }

    [Serializable]
    public class SquadMemberData
    {
        public string playerId;
        public string playerName;
        public string characterId;
        public int slotIndex;
        public bool ready;
        public float hp = 100f;
        public float maxHp = 100f;
        public bool alive = true;
    }

    [Serializable]
    public class SquadRoomData
    {
        public string roomId;
        public string roomCode;
        public string mode;
        public string hostId;
        public bool inMatch;
        public int maxPlayers = 4;
        public int seed;
        public string diamondRoom;
        public int diamondValue;
        public List<SquadMemberData> members = new List<SquadMemberData>();
    }

    [Serializable]
    public class ExtractionSettlementReceipt
    {
        public bool ok;
        public bool duplicate;
        public string runId;
        public string outcome;
        public bool diamondCollected;
        public int diamondRunValue;
        public int diamondRetained;
        public int diamondLost;
        public int ghostCoresEarned;
    }

    public static class GameCatalog
    {
        public static readonly CharacterDef[] Characters =
        {
            new CharacterDef
            {
                id = "vex", displayName = "Vex Morales", role = "Exorcist Hunter",
                skillName = "Ward Pulse", skillCooldown = 18f,
                coatColor = new Color32(0x26, 0x32, 0x3f, 255),
                accentColor = new Color32(0x22, 0xd3, 0xee, 255),
                skinColor = new Color32(0xb0, 0x8d, 0x76, 255),
                baseHpBonus = 0f, baseSpeedBonus = 0.04f, unlockCostCores = 0
            },
            new CharacterDef
            {
                id = "mara", displayName = "Mara Vance", role = "Field Medic",
                skillName = "Trauma Surge", skillCooldown = 22f,
                coatColor = new Color32(0x3b, 0x2c, 0x32, 255),
                accentColor = new Color32(0x4a, 0xde, 0x80, 255),
                skinColor = new Color32(0xc2, 0x9c, 0x88, 255),
                baseHpBonus = 15f, baseSpeedBonus = 0f, unlockCostCores = 0
            },
            new CharacterDef
            {
                id = "kael", displayName = "Kael Sato", role = "Shadow Recon",
                skillName = "Spectral Scan", skillCooldown = 16f,
                coatColor = new Color32(0x1f, 0x28, 0x26, 255),
                accentColor = new Color32(0xf5, 0x9e, 0x0b, 255),
                skinColor = new Color32(0xcc, 0xa9, 0x8e, 255),
                baseHpBonus = 0f, baseSpeedBonus = 0.08f, unlockCostCores = 120
            },
            new CharacterDef
            {
                id = "dante", displayName = "Dante Rook", role = "Heavy Breacher",
                skillName = "Iron Overdrive", skillCooldown = 24f,
                coatColor = new Color32(0x2d, 0x24, 0x24, 255),
                accentColor = new Color32(0xef, 0x44, 0x44, 255),
                skinColor = new Color32(0x8d, 0x69, 0x54, 255),
                baseHpBonus = 25f, baseSpeedBonus = -0.02f, unlockCostCores = 180
            }
        };

        public static readonly WeaponDef[] Weapons =
        {
            new WeaponDef { id = "ash_carbine", displayName = "ASH-17 Carbine", category = "ar", damage = 26f, headshotMult = 1.75f, antiGhostMult = 1.0f, fireRate = 7.5f, reloadTime = 1.9f, magSize = 28, recoil = 0.016f, range = 72f, spread = 0.028f, adsSpreadMult = 0.35f, pellets = 1, autoFire = true, ammoType = "light" },
            new WeaponDef { id = "nightfall_ar", displayName = "Nightfall M4", category = "ar", damage = 32f, headshotMult = 1.85f, antiGhostMult = 1.15f, fireRate = 8.6f, reloadTime = 1.65f, magSize = 32, recoil = 0.013f, range = 82f, spread = 0.02f, adsSpreadMult = 0.28f, pellets = 1, autoFire = true, ammoType = "heavy" },
            new WeaponDef { id = "viper_smg", displayName = "Viper-9 SMG", category = "smg", damage = 19f, headshotMult = 1.55f, antiGhostMult = 1.0f, fireRate = 12.2f, reloadTime = 1.35f, magSize = 36, recoil = 0.011f, range = 42f, spread = 0.044f, adsSpreadMult = 0.45f, pellets = 1, autoFire = true, ammoType = "light" },
            new WeaponDef { id = "grim_shotty", displayName = "Grimlock 12G", category = "shotgun", damage = 16f, headshotMult = 1.45f, antiGhostMult = 1.25f, fireRate = 1.35f, reloadTime = 2.3f, magSize = 8, recoil = 0.055f, range = 24f, spread = 0.095f, adsSpreadMult = 0.68f, pellets = 7, autoFire = false, ammoType = "shell" },
            new WeaponDef { id = "raven_sniper", displayName = "Raven-50 Bolt", category = "sniper", damage = 98f, headshotMult = 2.25f, antiGhostMult = 1.4f, fireRate = 0.85f, reloadTime = 2.5f, magSize = 6, recoil = 0.068f, range = 145f, spread = 0.018f, adsSpreadMult = 0.08f, pellets = 1, autoFire = false, ammoType = "sniper" },
            new WeaponDef { id = "ward_pistol", displayName = "Ward-45 Sidearm", category = "pistol", damage = 22f, headshotMult = 1.75f, antiGhostMult = 1.15f, fireRate = 4.5f, reloadTime = 1.15f, magSize = 12, recoil = 0.018f, range = 40f, spread = 0.032f, adsSpreadMult = 0.4f, pellets = 1, autoFire = false, ammoType = "light" },
            new WeaponDef { id = "exorcist_coil", displayName = "Arc Exorcist Rifle", category = "anti_ghost", damage = 44f, headshotMult = 1.9f, antiGhostMult = 2.25f, fireRate = 5.8f, reloadTime = 2.1f, magSize = 22, recoil = 0.019f, range = 86f, spread = 0.016f, adsSpreadMult = 0.25f, pellets = 1, autoFire = true, ammoType = "spectral" },
            new WeaponDef { id = "spectral_minigun", displayName = "Salt Shredder LMG", category = "heavy", damage = 29f, headshotMult = 1.6f, antiGhostMult = 1.65f, fireRate = 11.0f, reloadTime = 3.1f, magSize = 65, recoil = 0.022f, range = 70f, spread = 0.048f, adsSpreadMult = 0.52f, pellets = 1, autoFire = true, ammoType = "heavy" },
            new WeaponDef { id = "ritual_blade", displayName = "Ritual Cleaver", category = "melee", damage = 62f, headshotMult = 1.25f, antiGhostMult = 1.85f, fireRate = 2.1f, reloadTime = 0.1f, magSize = 1, recoil = 0f, range = 3.4f, spread = 0f, adsSpreadMult = 1f, pellets = 1, autoFire = false, ammoType = "none" },
            new WeaponDef { id = "frag_grenade", displayName = "Warding Frag", category = "explosive", damage = 110f, headshotMult = 1.0f, antiGhostMult = 1.7f, fireRate = 1.0f, reloadTime = 0.4f, magSize = 1, recoil = 0f, range = 28f, spread = 0f, adsSpreadMult = 1f, pellets = 1, autoFire = false, ammoType = "none" }
        };

        public static CharacterDef GetCharacter(string id)
        {
            foreach (var c in Characters)
            {
                if (c.id == id) return c;
            }
            return Characters[0];
        }

        public static WeaponDef GetWeapon(string id)
        {
            foreach (var w in Weapons)
            {
                if (w.id == id) return w;
            }
            return Weapons[0];
        }
    }
}
