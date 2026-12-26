using System;
using System.Collections.Generic;

namespace DontLookBehind.Core
{
    public interface IWalletSystem
    {
        int DiamondBalance { get; }
        int TotalDiamondsLost { get; }
        void CreditDiamonds(int amount);
        void RecordLostDiamonds(int amount);
    }

    public interface IGhostCoreSystem
    {
        int Balance { get; }
        void AddCores(int amount);
        bool TrySpendCores(int amount);
    }

    public interface IDiamondSystem
    {
        DiamondRunState? ActiveDiamond { get; }
        DiamondRunState SpawnSingleRunDiamond(string runId, string roomId, int baseValue, float rankBonusPct);
        bool CollectDiamond();
    }

    public interface IDiamondExtractionSystem
    {
        ExtractionReceipt SettleRun(bool extracted, int runGhostCores, IReadOnlySet<string> settledIds);
    }

    public interface ISaveSystem
    {
        PlayerSaveData Load();
        void Save(PlayerSaveData data);
    }

    public interface IHealthSystem
    {
        float Current { get; }
        float Max { get; }
        bool IsAlive { get; }
        event Action<float, float>? Changed;
        event Action? Died;
        void ApplyDamage(float amount);
        void Heal(float amount);
    }

    public interface IStaminaSystem
    {
        float Current { get; }
        float Max { get; }
        bool Exhausted { get; }
        void Tick(float dt, bool sprinting);
    }

    /// <summary>Lightweight dependency injection registry for decoupled C# game services.</summary>
    public sealed class ServiceRegistry
    {
        private readonly Dictionary<Type, object> _services = new();

        public void Register<TService>(TService instance) where TService : class
        {
            _services[typeof(TService)] = instance ?? throw new ArgumentNullException(nameof(instance));
        }

        public TService Resolve<TService>() where TService : class
        {
            if (_services.TryGetValue(typeof(TService), out var svc))
                return (TService)svc;
            throw new InvalidOperationException($"Service not registered: {typeof(TService).Name}");
        }

        public bool TryResolve<TService>(out TService? service) where TService : class
        {
            if (_services.TryGetValue(typeof(TService), out var svc))
            {
                service = (TService)svc;
                return true;
            }
            service = null;
            return false;
        }
    }

    /// <summary>Strongly-typed publish/subscribe event bus eliminating tight UI/engine coupling.</summary>
    public sealed class GameEventBus
    {
        public event Action<ExtractionReceipt>? RunSettled;
        public event Action<int>? DiamondBalanceChanged;
        public event Action<int>? GhostCoreBalanceChanged;
        public event Action<GameSettingsData>? SettingsUpdated;
        public event Action<GameModeId>? MatchStartRequested;

        public void PublishRunSettled(ExtractionReceipt receipt) => RunSettled?.Invoke(receipt);
        public void PublishDiamondBalance(int balance) => DiamondBalanceChanged?.Invoke(balance);
        public void PublishGhostCoreBalance(int balance) => GhostCoreBalanceChanged?.Invoke(balance);
        public void PublishSettingsUpdated(GameSettingsData settings) => SettingsUpdated?.Invoke(settings);
        public void PublishMatchStart(GameModeId mode) => MatchStartRequested?.Invoke(mode);
    }
}
