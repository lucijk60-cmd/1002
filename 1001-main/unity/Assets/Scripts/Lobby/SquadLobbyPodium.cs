using System.Collections.Generic;
using DontLookBehind.Core;
using UnityEngine;

namespace DontLookBehind.Lobby
{
    /// <summary>
    /// Free Fire-style 4-Slot Squad Podium overlooking the Padma River.
    /// Shows ONLY real connected squad members on slots 0..3; empty slots stay empty with dim tactical rings.
    /// </summary>
    public class SquadLobbyPodium : MonoBehaviour
    {
        [Header("4 Physical Squad Slot Anchors")]
        public Transform[] squadSlots = new Transform[4];
        public Renderer[] slotRings = new Renderer[4];

        [Header("Avatar Prefab & Camera")]
        public GameObject survivorAvatarPrefab;
        public Camera lobbyCamera;
        public float soloCameraDistance = 4.65f;
        public float squadCameraDistance = 6.6f;

        private readonly Dictionary<string, GameObject> activeAvatars = new Dictionary<string, GameObject>();
        private float orbitAngle = 0.15f;
        private bool hasRemoteSquad;

        private static readonly Color ColorEmpty = new Color(0.39f, 0.45f, 0.55f, 0.28f);
        private static readonly Color ColorLocal = new Color(0.96f, 0.62f, 0.04f, 0.88f);
        private static readonly Color ColorOccupied = new Color(0.92f, 0.70f, 0.03f, 0.74f);
        private static readonly Color ColorReady = new Color(0.06f, 0.73f, 0.51f, 0.86f);

        private void Awake()
        {
            if (squadSlots == null || squadSlots.Length < 4 || squadSlots[0] == null)
            {
                squadSlots = new Transform[4];
                Vector3[] defaults =
                {
                    new Vector3(0f, 0.24f, 0.28f),
                    new Vector3(-1.82f, 0.24f, -0.32f),
                    new Vector3(1.82f, 0.24f, -0.32f),
                    new Vector3(-3.35f, 0.24f, -0.95f)
                };
                for (int i = 0; i < 4; i++)
                {
                    var go = new GameObject($"SquadSlot_{i}");
                    go.transform.SetParent(transform, false);
                    go.transform.localPosition = defaults[i];
                    squadSlots[i] = go.transform;
                }
            }
        }

        public void SyncSquadRoom(SquadRoomData room, string localPlayerId)
        {
            var seenIds = new HashSet<string>();
            Color[] ringColors = { ColorEmpty, ColorEmpty, ColorEmpty, ColorEmpty };
            int remoteCount = 0;

            if (room != null && room.members != null)
            {
                foreach (var member in room.members)
                {
                    int idx = Mathf.Clamp(member.slotIndex, 0, 3);
                    bool isLocal = !string.IsNullOrEmpty(localPlayerId) && member.playerId == localPlayerId;
                    ringColors[idx] = isLocal ? ColorLocal : (member.ready ? ColorReady : ColorOccupied);
                    if (!isLocal) remoteCount++;

                    seenIds.Add(member.playerId);
                    if (!activeAvatars.TryGetValue(member.playerId, out var avatar))
                    {
                        if (survivorAvatarPrefab != null)
                        {
                            avatar = Instantiate(survivorAvatarPrefab, squadSlots[idx].position, Quaternion.identity, transform);
                        }
                        else
                        {
                            avatar = GameObject.CreatePrimitive(PrimitiveType.Capsule);
                            avatar.transform.SetParent(transform, false);
                            avatar.transform.position = squadSlots[idx].position + Vector3.up * 0.9f;
                        }
                        avatar.name = $"SquadMember_{member.playerName}";
                        activeAvatars[member.playerId] = avatar;
                    }

                    avatar.transform.position = squadSlots[idx].position;
                    avatar.transform.rotation = Quaternion.Euler(0f, idx == 2 ? -12f : 12f, 0f);
                    ApplyCharacterTint(avatar, GameCatalog.GetCharacter(member.characterId));
                }
            }
            else
            {
                ringColors[0] = ColorLocal;
            }

            // Remove disconnected players immediately so empty slots remain truly empty
            var toRemove = new List<string>();
            foreach (var kvp in activeAvatars)
            {
                if (!seenIds.Contains(kvp.Key)) toRemove.Add(kvp.Key);
            }
            foreach (var id in toRemove)
            {
                Destroy(activeAvatars[id]);
                activeAvatars.Remove(id);
            }

            // Update glowing podium rings
            if (slotRings != null)
            {
                for (int i = 0; i < Mathf.Min(4, slotRings.Length); i++)
                {
                    if (slotRings[i] != null)
                    {
                        slotRings[i].material.color = ringColors[i];
                    }
                }
            }
            hasRemoteSquad = remoteCount > 0;
        }

        private static void ApplyCharacterTint(GameObject avatar, CharacterDef def)
        {
            var r = avatar.GetComponentInChildren<Renderer>();
            if (r != null && r.material != null)
            {
                r.material.color = def.coatColor;
            }
        }

        private void LateUpdate()
        {
            if (lobbyCamera == null) return;
            orbitAngle += Time.deltaTime * (hasRemoteSquad ? 0.08f : 0.14f);
            float dist = hasRemoteSquad ? squadCameraDistance : soloCameraDistance;
            float angle = Mathf.Sin(orbitAngle) * (hasRemoteSquad ? 0.35f : 0.72f);
            Vector3 target = hasRemoteSquad ? new Vector3(-0.35f, 1.25f, -0.15f) : new Vector3(0.15f, 1.25f, 0.2f);
            lobbyCamera.transform.position = target + new Vector3(Mathf.Sin(angle) * dist, hasRemoteSquad ? 0.75f : 0.45f, Mathf.Cos(angle) * dist);
            lobbyCamera.transform.LookAt(target);
        }
    }
}
