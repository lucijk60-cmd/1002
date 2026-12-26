using System.Collections.Generic;
using System.Linq;
using DontLookBehind.Core;

namespace DontLookBehind.AI
{
    public enum GhostArchetype
    {
        ShadowStalker,
        CursedNurse,
        FacelessPatient,
        CrawlingCreature,
        Petni,
        Shakchunni,
        Nishi,
        Aleya,
        Mamdo,
        Skondhokata,
        Brahmadaitya,
        MechhoBhoot,
        AncientDemon
    }

    public sealed record GhostDefinition(
        GhostArchetype Archetype,
        string Name,
        string BangladeshLegend,
        float MaxHealth,
        float AttackDamage,
        float MoveSpeed,
        float DetectionRange,
        float AttackRange,
        float WardResistance);

    public static class GhostCatalog
    {
        private static readonly IReadOnlyDictionary<GhostArchetype, GhostDefinition> Definitions =
            new Dictionary<GhostArchetype, GhostDefinition>
            {
                [GhostArchetype.ShadowStalker] = new(GhostArchetype.ShadowStalker, "Shadow Stalker", "A silhouette stalking old village lanes.", 135f, 18f, 4.5f, 22f, 2.4f, 1.0f),
                [GhostArchetype.CursedNurse] = new(GhostArchetype.CursedNurse, "Cursed Nurse", "A restless spirit haunting an abandoned district clinic.", 115f, 15f, 3.7f, 20f, 2.2f, 1.1f),
                [GhostArchetype.FacelessPatient] = new(GhostArchetype.FacelessPatient, "Faceless Patient", "A silent presence wandering the ruined hospital.", 105f, 14f, 4.1f, 18f, 2.0f, 0.9f),
                [GhostArchetype.CrawlingCreature] = new(GhostArchetype.CrawlingCreature, "Crawling Creature", "A low ambusher beneath the flooded floorboards.", 95f, 16f, 5f, 16f, 1.8f, 0.8f),
                [GhostArchetype.Petni] = new(GhostArchetype.Petni, "Petni", "A riverbank apparition drifting through flooded homesteads.", 150f, 18f, 4.2f, 25f, 2.3f, 1.0f),
                [GhostArchetype.Shakchunni] = new(GhostArchetype.Shakchunni, "Shakchunni", "A red-veiled spirit said to haunt abandoned courtyards.", 185f, 21f, 3.8f, 26f, 2.5f, 1.2f),
                [GhostArchetype.Nishi] = new(GhostArchetype.Nishi, "Nishi Dak", "A night-calling presence that lures wanderers into the fog.", 165f, 19f, 4.6f, 30f, 2.1f, 1.0f),
                [GhostArchetype.Aleya] = new(GhostArchetype.Aleya, "Aleya Marsh Light", "A wavering marsh-light over the delta wetlands.", 120f, 13f, 5.2f, 28f, 2.0f, 0.7f),
                [GhostArchetype.Mamdo] = new(GhostArchetype.Mamdo, "Mamdo Bhoot", "A wandering village ghost seen near deserted courtyards after dusk.", 130f, 17f, 4.0f, 21f, 2.2f, 0.9f),
                [GhostArchetype.Skondhokata] = new(GhostArchetype.Skondhokata, "Skondhokata", "A headless apparition haunting abandoned roads and railway sidings.", 175f, 23f, 4.3f, 24f, 2.5f, 1.1f),
                [GhostArchetype.Brahmadaitya] = new(GhostArchetype.Brahmadaitya, "Brahmadaitya", "A towering spirit bound to an ancient banyan beside the estate.", 240f, 25f, 3.1f, 32f, 3.0f, 1.25f),
                [GhostArchetype.MechhoBhoot] = new(GhostArchetype.MechhoBhoot, "Mechho Bhoot", "A fish-haunting river spirit that prowls the flooded kitchen and ghat.", 145f, 18f, 4.7f, 23f, 2.1f, 0.85f),
                [GhostArchetype.AncientDemon] = new(GhostArchetype.AncientDemon, "Ancient Demon", "An old curse bound beneath a zamindar estate.", 950f, 32f, 3.3f, 35f, 3.4f, 1.4f)
            };

        public static IReadOnlyCollection<GhostDefinition> All => Definitions.Values.ToArray();
        public static GhostDefinition Get(GhostArchetype archetype) => Definitions[archetype];
    }
}
