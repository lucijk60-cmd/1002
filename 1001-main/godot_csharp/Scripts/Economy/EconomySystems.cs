using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using DontLookBehind.Core;

namespace DontLookBehind.Economy
{
    public sealed class WalletSystem : IWalletSystem
    {
        private readonly GameEventBus _bus;
        public int DiamondBalance { get; private set; }
        public int TotalDiamondsLost { get; private set; }

        public WalletSystem(int initialBalance, int initialLost, GameEventBus bus)
        {
            DiamondBalance = Math.Max(0, initialBalance);
            TotalDiamondsLost = Math.Max(0, initialLost);
            _bus = bus;
        }

        public void CreditDiamonds(int amount)
        {
            if (amount <= 0) return;
            DiamondBalance += amount;
            _bus.PublishDiamondBalance(DiamondBalance);
        }

        public void RecordLostDiamonds(int amount)
        {
            if (amount <= 0) return;
            TotalDiamondsLost += amount;
        }
    }

    public sealed class GhostCoreSystem : IGhostCoreSystem
    {
        private readonly GameEventBus _bus;
        public int Balance { get; private set; }

        public GhostCoreSystem(int initialCores, GameEventBus bus)
        {
            Balance = Math.Max(0, initialCores);
            _bus = bus;
        }

        public void AddCores(int amount)
        {
            if (amount <= 0) return;
            Balance += amount;
            _bus.PublishGhostCoreBalance(Balance);
        }

        public bool TrySpendCores(int amount)
        {
            if (amount <= 0 || Balance < amount) return false;
            Balance -= amount;
            _bus.PublishGhostCoreBalance(Balance);
            return true;
        }
    }

    /// <summary>Guarantees strictly one Diamond spawns per run.</summary>
    public sealed class DiamondSystem : IDiamondSystem
    {
        public DiamondRunState? ActiveDiamond { get; private set; }

        public DiamondRunState SpawnSingleRunDiamond(string runId, string roomId, int baseValue, float rankBonusPct)
        {
            var scaledValue = Math.Max(1, (int)MathF.Round(baseValue * (1f + Math.Max(0f, rankBonusPct) / 100f)));
            ActiveDiamond = new DiamondRunState
            {
                RunId = string.IsNullOrWhiteSpace(runId) ? Guid.NewGuid().ToString("N") : runId,
                SpawnRoomId = string.IsNullOrWhiteSpace(roomId) ? "or_1" : roomId,
                Value = scaledValue,
                Collected = false,
                Settled = false
            };
            return ActiveDiamond;
        }

        public bool CollectDiamond()
        {
            if (ActiveDiamond == null || ActiveDiamond.Collected || ActiveDiamond.Settled) return false;
            ActiveDiamond.Collected = true;
            return true;
        }
    }

    /// <summary>
    /// Enforces exact Diamond extraction rules with duplicate-settlement protection:
    /// - Successful extraction: 100% retained, 0% lost.
    /// - Death before extraction: 50% retained, 50% permanently lost.
    /// - Uncollected Diamond: 0% retained, 0% lost.
    /// </summary>
    public sealed class DiamondExtractionSystem : IDiamondExtractionSystem
    {
        private readonly IDiamondSystem _diamondSystem;
        private readonly IWalletSystem _wallet;
        private readonly IGhostCoreSystem _cores;
        private readonly GameEventBus _bus;

        public DiamondExtractionSystem(
            IDiamondSystem diamondSystem,
            IWalletSystem wallet,
            IGhostCoreSystem cores,
            GameEventBus bus)
        {
            _diamondSystem = diamondSystem;
            _wallet = wallet;
            _cores = cores;
            _bus = bus;
        }

        public ExtractionReceipt SettleRun(bool extracted, int runGhostCores, IReadOnlySet<string> settledIds)
        {
            var active = _diamondSystem.ActiveDiamond ?? new DiamondRunState { Value = 0 };
            if (active.Settled || settledIds.Contains(active.RunId))
            {
                return new ExtractionReceipt
                {
                    RunId = active.RunId,
                    Extracted = extracted,
                    DiamondCollected = active.Collected,
                    DiamondRunValue = active.Value,
                    DuplicateBlocked = true
                };
            }

            active.Settled = true;
            int retained = 0;
            int lost = 0;
            if (active.Collected && active.Value > 0)
            {
                if (extracted)
                {
                    retained = active.Value;
                }
                else
                {
                    retained = active.Value / 2;
                    lost = active.Value - retained;
                }
            }

            if (retained > 0) _wallet.CreditDiamonds(retained);
            if (lost > 0) _wallet.RecordLostDiamonds(lost);

            int safeCores = Math.Max(0, runGhostCores);
            if (safeCores > 0) _cores.AddCores(safeCores);

            var receipt = new ExtractionReceipt
            {
                RunId = active.RunId,
                Extracted = extracted,
                DiamondCollected = active.Collected,
                DiamondRunValue = active.Value,
                DiamondRetained = retained,
                DiamondLost = lost,
                GhostCoresAwarded = safeCores,
                DuplicateBlocked = false
            };
            _bus.PublishRunSettled(receipt);
            return receipt;
        }
    }

    public sealed class SaveSystem : ISaveSystem
    {
        private readonly string _path;
        private static readonly JsonSerializerOptions JsonOpts = new() { WriteIndented = true };

        public SaveSystem(string saveFilePath)
        {
            _path = saveFilePath;
        }

        public PlayerSaveData Load()
        {
            try
            {
                if (!File.Exists(_path)) return new PlayerSaveData();
                var json = File.ReadAllText(_path);
                return JsonSerializer.Deserialize<PlayerSaveData>(json, JsonOpts) ?? new PlayerSaveData();
            }
            catch
            {
                return new PlayerSaveData();
            }
        }

        public void Save(PlayerSaveData data)
        {
            var dir = Path.GetDirectoryName(_path);
            if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir))
                Directory.CreateDirectory(dir);
            var temp = _path + ".tmp";
            File.WriteAllText(temp, JsonSerializer.Serialize(data, JsonOpts));
            File.Move(temp, _path, overwrite: true);
        }
    }
}
