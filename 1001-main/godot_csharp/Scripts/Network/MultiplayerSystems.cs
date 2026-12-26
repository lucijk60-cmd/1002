using System;
using System.Collections.Generic;
using System.Linq;
using Godot;
using DontLookBehind.Core;

namespace DontLookBehind.Network
{
    public sealed class RoomManager
    {
        public string? ActiveRoomCode { get; private set; }
        public int MaxPlayers { get; } = 4;
        public bool IsInRoom => !string.IsNullOrEmpty(ActiveRoomCode);
        public static int MinimumPlayers { get; } = 1;
        public static int MaximumPlayers { get; } = 4;

        public string CreateRoomCode()
        {
            const string chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
            var rng = new Random();
            ActiveRoomCode = new string(Enumerable.Range(0, 6).Select(_ => chars[rng.Next(chars.Length)]).ToArray());
            return ActiveRoomCode;
        }

        public void SetJoinedRoom(string code) => ActiveRoomCode = code.Trim().ToUpperInvariant();
        public void LeaveRoom() => ActiveRoomCode = null;
    }

    public sealed class SquadManager
    {
        private readonly SquadMemberState?[] _slots = new SquadMemberState?[4];
        public event Action<IReadOnlyList<SquadMemberState?>>? RosterChanged;

        public IReadOnlyList<SquadMemberState?> Slots => _slots;
        public int PlayerCount => _slots.Count(member => member != null);
        public bool CanStartMatch => PlayerCount is >= 1 and <= 4;

        public void SetMember(SquadMemberState member)
        {
            if (!TrySetMember(member))
                throw new InvalidOperationException("Squad slots accept one unique real player each, with a maximum of four members.");
        }

        public bool TrySetMember(SquadMemberState member)
        {
            if (member == null || string.IsNullOrWhiteSpace(member.PlayerId) || member.SlotIndex < 0 || member.SlotIndex >= _slots.Length)
                return false;
            if (_slots.Any(existing => existing?.PlayerId == member.PlayerId && existing.SlotIndex != member.SlotIndex))
                return false;
            var occupiedByOther = _slots[member.SlotIndex];
            if (occupiedByOther != null && occupiedByOther.PlayerId != member.PlayerId)
                return false;
            _slots[member.SlotIndex] = member;
            RosterChanged?.Invoke(_slots);
            return true;
        }

        public void RemoveMember(string playerId)
        {
            for (int i = 0; i < _slots.Length; i++)
            {
                if (_slots[i]?.PlayerId == playerId)
                    _slots[i] = null;
            }
            RosterChanged?.Invoke(_slots);
        }

        public void Clear()
        {
            Array.Clear(_slots, 0, _slots.Length);
            RosterChanged?.Invoke(_slots);
        }
    }

    public sealed class MatchmakingManager
    {
        public bool IsSearching { get; private set; }
        public GameModeId TargetMode { get; private set; } = GameModeId.BrSquad;

        public void StartQueue(GameModeId mode)
        {
            TargetMode = mode;
            IsSearching = true;
        }

        public void CancelQueue() => IsSearching = false;
    }

    public sealed class LobbyManager
    {
        public RoomManager Rooms { get; } = new();
        public SquadManager Squad { get; } = new();
        public MatchmakingManager Matchmaking { get; } = new();
        public GameModeId SelectedMode { get; set; } = GameModeId.BrSquad;
        public bool LocalReady { get; set; }
    }

    public partial class NetworkPlayer : Node3D
    {
        public string PlayerId { get; set; } = string.Empty;
        public CharacterId Character { get; set; } = CharacterId.Vex;
        public Vector3 TargetPosition { get; set; }
        public float TargetYaw { get; set; }

        public override void _Process(double delta)
        {
            float t = Math.Clamp((float)delta * 12f, 0f, 1f);
            GlobalPosition = GlobalPosition.Lerp(TargetPosition, t);
            Rotation = new Vector3(0f, Mathf.LerpAngle(Rotation.Y, TargetYaw, t), 0f);
        }
    }

    public partial class MultiplayerManager : Node
    {
        [Export] public string WebSocketUrl { get; set; } = "ws://127.0.0.1:3000/ws";
        private readonly WebSocketPeer _socket = new();
        public bool IsServerConnected => _socket.GetReadyState() == WebSocketPeer.State.Open;

        public event Action<string>? MessageReceived;
        public event Action<byte[]>? BinaryMessageReceived;

        public Error ConnectToServer() => _socket.ConnectToUrl(WebSocketUrl);

        public void SendJson(string json)
        {
            if (IsServerConnected) _socket.SendText(json);
        }

        public Error SendBinary(byte[] packet)
        {
            if (!IsServerConnected) return Error.Failed;
            return _socket.PutPacket(packet);
        }

        public override void _Process(double delta)
        {
            _socket.Poll();
            while (_socket.GetReadyState() == WebSocketPeer.State.Open && _socket.GetAvailablePacketCount() > 0)
            {
                var pkt = _socket.GetPacket();
                if (_socket.WasStringPacket()) MessageReceived?.Invoke(pkt.GetStringFromUtf8());
                else BinaryMessageReceived?.Invoke(pkt);
            }
        }
    }
}
