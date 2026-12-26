using System;
using System.Collections.Generic;
using System.Text;
using Godot;

namespace DontLookBehind.Network
{
    /// <summary>
    /// Lightweight server-relayed proximity chat. Voice frames are mono PCM16 at the
    /// project's mix rate and are intentionally small enough for ordinary WebSocket use.
    /// Add this node under the local scene, assign Multiplayer, and keep PlayerTransform
    /// updated from the local avatar. Remote positions are supplied via SetSpeakerPosition.
    /// </summary>
    public partial class ProximityVoiceChat : Node
    {
        private const byte ProtocolVersion = 1;
        private const int FramesPerPacket = 960; // 20 ms at 48 kHz
        private const int MaxQueuedFramesPerSpeaker = 12_000;

        [Export] public MultiplayerManager? NetworkManager { get; set; }
        [Export] public Node3D? PlayerTransform { get; set; }
        [Export] public float ProximityRadius { get; set; } = 18f;
        [Export] public float VoiceVolumeDb { get; set; } = 0f;
        [Export] public bool PushToTalk { get; set; } = true;
        [Export] public string PushToTalkAction { get; set; } = "voice_push_to_talk";
        [Export] public string CaptureBusName { get; set; } = "VoiceCapture";

        public bool IsMuted { get; set; }
        public bool IsTalking => _capture != null && !IsMuted && (!PushToTalk || Input.IsActionPressed(PushToTalkAction));
        public event Action<string>? SpeakerStarted;
        public event Action<string>? SpeakerStopped;

        private AudioEffectCapture? _capture;
        private AudioStreamPlayer? _microphone;
        private uint _sequence;
        private readonly Dictionary<string, Speaker> _speakers = new();
        private readonly Dictionary<string, uint> _lastSequence = new();
        private readonly Queue<float> _pendingSamples = new();

        private sealed class Speaker
        {
            public AudioStreamPlayer3D Player = null!;
            public AudioStreamGeneratorPlayback Playback = null!;
            public Vector3 Position;
            public bool Active;
        }

        public override void _Ready()
        {
            if (NetworkManager == null)
            {
                GD.PushError("ProximityVoiceChat requires a MultiplayerManager reference.");
                SetProcess(false);
                return;
            }
            EnsureCaptureBus();
            _microphone = new AudioStreamPlayer { Stream = new AudioStreamMicrophone(), Bus = CaptureBusName };
            AddChild(_microphone);
            _microphone.Play();
            NetworkManager.BinaryMessageReceived += OnBinaryPacket;
        }

        public override void _ExitTree()
        {
            if (NetworkManager != null) NetworkManager.BinaryMessageReceived -= OnBinaryPacket;
            foreach (var speaker in _speakers.Values) speaker.Player.QueueFree();
            _speakers.Clear();
        }

        public override void _Process(double delta)
        {
            if (_capture == null || NetworkManager == null) return;
            if (IsTalking) CaptureMicrophone();
            else
            {
                _pendingSamples.Clear();
                if (_capture.GetFramesAvailable() > 0) _capture.GetBuffer(_capture.GetFramesAvailable());
            }
            SendQueuedFrames();
            foreach (var entry in _speakers)
            {
                var s = entry.Value;
                if (PlayerTransform != null && PlayerTransform.IsInsideTree())
                {
                    float distance = PlayerTransform.GlobalPosition.DistanceTo(s.Position);
                    s.Player.VolumeDb = distance > ProximityRadius ? -80f : VoiceVolumeDb - Mathf.Min(distance * 1.25f, 24f);
                }
            }
        }

        /// <summary>Call from game input (for example, a HUD mute button).</summary>
        public void ToggleMute() => IsMuted = !IsMuted;
        public void SetMuted(bool muted) => IsMuted = muted;

        /// <summary>Feed authoritative/networked remote avatar position for 3D panning.</summary>
        public void SetSpeakerPosition(string playerId, Vector3 worldPosition)
        {
            if (string.IsNullOrWhiteSpace(playerId) || playerId.Length > 40 || NetworkManager?.IsServerConnected != true) return;
            var speaker = GetOrCreateSpeaker(playerId);
            speaker.Position = worldPosition;
            speaker.Player.GlobalPosition = worldPosition;
        }

        public void RemoveSpeaker(string playerId)
        {
            if (!_speakers.Remove(playerId, out var speaker)) return;
            speaker.Player.QueueFree();
            _lastSequence.Remove(playerId);
            SpeakerStopped?.Invoke(playerId);
        }

        private void EnsureCaptureBus()
        {
            int bus = AudioServer.GetBusIndex(CaptureBusName);
            if (bus < 0)
            {
                AudioServer.AddBus();
                bus = AudioServer.BusCount - 1;
                AudioServer.SetBusName(bus, CaptureBusName);
            }
            for (int i = 0; i < AudioServer.GetBusEffectCount(bus); i++)
            {
                if (AudioServer.GetBusEffect(bus, i) is AudioEffectCapture existing)
                {
                    _capture = existing;
                    return;
                }
            }
            _capture = new AudioEffectCapture { BufferLength = 0.2f };
            AudioServer.AddBusEffect(bus, _capture);
        }

        private void CaptureMicrophone()
        {
            int available = _capture!.GetFramesAvailable();
            if (available <= 0) return;
            // Drain only a bounded amount per frame. The capture buffer is stereo float PCM.
            int count = Math.Min(available, 4096);
            var input = _capture.GetBuffer(count);
            foreach (var frame in input)
            {
                _pendingSamples.Enqueue(Math.Clamp((frame.X + frame.Y) * 0.5f, -1f, 1f));
                if (_pendingSamples.Count > MaxQueuedFramesPerSpeaker) _pendingSamples.Dequeue();
            }
        }

        private void SendQueuedFrames()
        {
            while (_pendingSamples.Count >= FramesPerPacket)
            {
                var packet = new byte[5 + FramesPerPacket * 2];
                packet[0] = ProtocolVersion;
                WriteUInt32(packet, 1, _sequence++);
                for (int i = 0; i < FramesPerPacket; i++)
                {
                    float sample = _pendingSamples.Dequeue();
                    short pcm = (short)Math.Clamp((int)MathF.Round(sample * (sample < 0 ? 32768f : 32767f)), short.MinValue, short.MaxValue);
                    packet[5 + i * 2] = (byte)(pcm & 0xff);
                    packet[6 + i * 2] = (byte)((pcm >> 8) & 0xff);
                }
                NetworkManager!.SendBinary(packet);
            }
        }

        private void OnBinaryPacket(byte[] packet)
        {
            // Server envelope: [sender UTF-8 length:1][sender UTF-8 bytes][voice frame].
            if (packet.Length < 1 + 1 + 5 + 2 || packet.Length > 1 + 40 + 5 + FramesPerPacket * 2) return;
            int idLength = packet[0];
            if (idLength is < 1 or > 40 || packet.Length <= 1 + idLength + 5) return;
            string senderId;
            try { senderId = Encoding.UTF8.GetString(packet, 1, idLength); }
            catch { return; }
            if (string.IsNullOrWhiteSpace(senderId)) return;
            int offset = 1 + idLength;
            if (packet[offset] != ProtocolVersion || ((packet.Length - offset - 5) & 1) != 0) return;
            uint sequence = ReadUInt32(packet, offset + 1);
            if (_lastSequence.TryGetValue(senderId, out uint previous) && !IsNewer(sequence, previous)) return;
            _lastSequence[senderId] = sequence;

            var speaker = GetOrCreateSpeaker(senderId);
            int samples = (packet.Length - offset - 5) / 2;
            var buffer = new Vector2[samples];
            for (int i = 0; i < samples; i++)
            {
                int b = offset + 5 + i * 2;
                short pcm = unchecked((short)(packet[b] | packet[b + 1] << 8));
                float value = pcm / 32768f;
                buffer[i] = new Vector2(value, value);
            }
            // Bound the playback queue to limit latency after stalls.
            if (speaker.Playback.GetFramesAvailable() > MaxQueuedFramesPerSpeaker) return;
            speaker.Playback.PushBuffer(buffer);
            if (!speaker.Active)
            {
                speaker.Active = true;
                SpeakerStarted?.Invoke(senderId);
            }
        }

        private Speaker GetOrCreateSpeaker(string playerId)
        {
            if (_speakers.TryGetValue(playerId, out var existing)) return existing;
            var stream = new AudioStreamGenerator { MixRate = 48000, BufferLength = 0.25f };
            var player = new AudioStreamPlayer3D
            {
                Stream = stream,
                UnitSize = 1f,
                MaxDistance = Math.Max(ProximityRadius, 1f),
                AttenuationModel = AudioStreamPlayer3D.AttenuationModelEnum.InverseDistance,
                VolumeDb = VoiceVolumeDb,
            };
            AddChild(player);
            player.Play();
            var speaker = new Speaker { Player = player, Playback = (AudioStreamGeneratorPlayback)player.GetStreamPlayback() };
            _speakers[playerId] = speaker;
            return speaker;
        }

        private static void WriteUInt32(byte[] data, int offset, uint value)
        {
            data[offset] = (byte)value;
            data[offset + 1] = (byte)(value >> 8);
            data[offset + 2] = (byte)(value >> 16);
            data[offset + 3] = (byte)(value >> 24);
        }

        private static uint ReadUInt32(byte[] data, int offset) =>
            (uint)(data[offset] | data[offset + 1] << 8 | data[offset + 2] << 16 | data[offset + 3] << 24);

        private static bool IsNewer(uint value, uint previous) => unchecked((int)(value - previous)) > 0;
    }
}
