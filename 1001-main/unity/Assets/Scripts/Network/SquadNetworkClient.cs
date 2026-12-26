using System;
using System.Collections.Concurrent;
using System.Net.WebSockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using DontLookBehind.Core;
using DontLookBehind.Lobby;
using UnityEngine;
using UnityEngine.Networking;

namespace DontLookBehind.Network
{
    /// <summary>
    /// Real WebSocket + REST client connecting Unity C# directly to the existing Node.js Express server (/ws).
    /// Supports 4-player squad rooms (Create/Join by 6-char code/Matchmake/Ready/Host Start/Chat/WebRTC Signal)
    /// and server-authoritative Diamond extraction settlement (100% extract / 50% death retention).
    /// </summary>
    public class SquadNetworkClient : MonoBehaviour
    {
        [Header("Node.js Server Endpoints")]
        public string wsUrl = "wss://ais-dev-eyyjlbnkt34nnpy2b5673e-260747328566.europe-west2.run.app/ws";
        public string httpBaseUrl = "https://ais-dev-eyyjlbnkt34nnpy2b5673e-260747328566.europe-west2.run.app";

        [Header("Player & Scene Links")]
        public string playerName = "Survivor";
        public string characterId = "vex";
        public SquadLobbyPodium lobbyPodium;

        public string LocalPlayerId { get; private set; }
        public SquadRoomData CurrentRoom { get; private set; }
        public bool IsConnected => socket != null && socket.State == WebSocketState.Open;

        private ClientWebSocket socket;
        private CancellationTokenSource cts;
        private readonly ConcurrentQueue<string> inbox = new ConcurrentQueue<string>();

        private async void Start()
        {
            await ConnectAsync();
        }

        public async Task ConnectAsync()
        {
            Disconnect();
            cts = new CancellationTokenSource();
            socket = new ClientWebSocket();
            try
            {
                await socket.ConnectAsync(new Uri(wsUrl), cts.Token);
                _ = ReceiveLoopAsync(socket, cts.Token);
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[SquadNetworkClient] Connection failed: {ex.Message}");
            }
        }

        private async Task ReceiveLoopAsync(ClientWebSocket ws, CancellationToken token)
        {
            var buffer = new byte[16 * 1024];
            var sb = new StringBuilder();

            while (ws.State == WebSocketState.Open && !token.IsCancellationRequested)
            {
                try
                {
                    WebSocketReceiveResult result;
                    sb.Clear();
                    do
                    {
                        result = await ws.ReceiveAsync(new ArraySegment<byte>(buffer), token);
                        if (result.MessageType == WebSocketMessageType.Close) return;
                        sb.Append(Encoding.UTF8.GetString(buffer, 0, result.Count));
                    } while (!result.EndOfMessage);

                    inbox.Enqueue(sb.ToString());
                }
                catch
                {
                    break;
                }
            }
        }

        private void Update()
        {
            while (inbox.TryDequeue(out var json))
            {
                HandleServerMessage(json);
            }
        }

        [Serializable]
        private class Envelope
        {
            public string type;
            public string playerId;
            public SquadRoomData room;
            public string message;
            public int seed;
            public string diamondRoom;
            public int diamondValue;
        }

        private void HandleServerMessage(string json)
        {
            Envelope env;
            try
            {
                env = JsonUtility.FromJson<Envelope>(json);
            }
            catch
            {
                return;
            }
            if (env == null || string.IsNullOrEmpty(env.type)) return;

            if (env.type == "server:welcome")
            {
                LocalPlayerId = env.playerId;
            }
            else if (env.type == "room:update" && env.room != null)
            {
                CurrentRoom = env.room;
                lobbyPodium?.SyncSquadRoom(CurrentRoom, LocalPlayerId);
            }
            else if (env.type == "match:start" && env.room != null)
            {
                CurrentRoom = env.room;
                Debug.Log($"[SquadNetworkClient] Match started! Seed={env.seed}, Diamond={env.diamondRoom} ({env.diamondValue})");
            }
            else if (env.type == "error")
            {
                Debug.LogWarning($"[SquadNetworkClient] Server error: {env.message}");
            }
        }

        public void CreateSquadRoom(string mode = "br_squad", int maxPlayers = 4)
        {
            SendRaw($"{{\"type\":\"room:create\",\"mode\":\"{Escape(mode)}\",\"playerName\":\"{Escape(playerName)}\",\"characterId\":\"{Escape(characterId)}\",\"maxPlayers\":{maxPlayers}}}");
        }

        public void JoinRoomByCode(string roomCode)
        {
            SendRaw($"{{\"type\":\"room:join\",\"roomCode\":\"{Escape(roomCode.ToUpperInvariant())}\",\"playerName\":\"{Escape(playerName)}\",\"characterId\":\"{Escape(characterId)}\"}}");
        }

        public void RandomMatchmake(string mode = "br_squad")
        {
            SendRaw($"{{\"type\":\"room:matchmake\",\"mode\":\"{Escape(mode)}\",\"playerName\":\"{Escape(playerName)}\",\"characterId\":\"{Escape(characterId)}\"}}");
        }

        public void SetReady(bool ready)
        {
            SendRaw($"{{\"type\":\"room:ready\",\"ready\":{(ready ? "true" : "false")}}}");
        }

        public void StartSquadMatch()
        {
            SendRaw("{\"type\":\"room:start\"}");
        }

        public void SendMove(int seq, Vector3 pos, float yawRad, bool crouch, bool sprint, bool ads, float hp, string weaponId)
        {
            SendRaw($"{{\"type\":\"input:move\",\"seq\":{seq},\"x\":{pos.x:F2},\"y\":{pos.y:F2},\"z\":{pos.z:F2},\"yaw\":{yawRad:F3},\"crouch\":{(crouch ? "true" : "false")},\"sprint\":{(sprint ? "true" : "false")},\"ads\":{(ads ? "true" : "false")},\"hp\":{Mathf.RoundToInt(hp)},\"weaponId\":\"{Escape(weaponId)}\"}}");
        }

        public async void SendRaw(string json)
        {
            if (!IsConnected) return;
            var bytes = Encoding.UTF8.GetBytes(json);
            try
            {
                await socket.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, cts.Token);
            }
            catch
            {
                // Ignore transient send error on disconnect
            }
        }

        /// <summary>
        /// Calls Node.js POST /api/extraction/settle enforcing exact 100% / 50% / 0% Diamond rules.
        /// </summary>
        public async Task<ExtractionSettlementReceipt> SettleExtractionAsync(
            string runId, string outcome, bool diamondCollected, int diamondValue, int ghostCoresEarned)
        {
            string url = $"{httpBaseUrl.TrimEnd('/')}/api/extraction/settle";
            string body = $"{{\"runId\":\"{Escape(runId)}\",\"outcome\":\"{Escape(outcome)}\",\"diamondCollected\":{(diamondCollected ? "true" : "false")},\"diamondValue\":{diamondValue},\"ghostCoresEarned\":{ghostCoresEarned}}}";
            using var req = new UnityWebRequest(url, "POST");
            req.uploadHandler = new UploadHandlerRaw(Encoding.UTF8.GetBytes(body));
            req.downloadHandler = new DownloadHandlerBuffer();
            req.SetRequestHeader("Content-Type", "application/json");
            var op = req.SendWebRequest();
            while (!op.isDone) await Task.Yield();

            if (req.responseCode == 409)
            {
                return new ExtractionSettlementReceipt { ok = false, duplicate = true, runId = runId };
            }
            if (req.result != UnityWebRequest.Result.Success) return null;
            return JsonUtility.FromJson<ExtractionSettlementReceipt>(req.downloadHandler.text);
        }

        private static string Escape(string s) => (s ?? string.Empty).Replace("\\", "").Replace("\"", "");

        public void Disconnect()
        {
            try
            {
                cts?.Cancel();
                socket?.Dispose();
            }
            catch { }
            socket = null;
            cts = null;
        }

        private void OnDestroy()
        {
            Disconnect();
        }
    }
}
