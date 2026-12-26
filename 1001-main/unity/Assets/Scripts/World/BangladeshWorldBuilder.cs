using System;
using System.Collections.Generic;
using DontLookBehind.Core;
using UnityEngine;

namespace DontLookBehind.World
{
    [Serializable]
    public struct BridgeDef
    {
        public string id;
        public string displayName;
        public Vector3 center;
        public float angleRad;
        public float length;
        public float width;
        public float deckHeight;
        public int piers;
        public bool isSteelTruss;
    }

    /// <summary>
    /// Procedural Bangladesh open-world terrain, Padma/Jamuna/Meghna river coordinate converter,
    /// steel-truss Padma Bridge builder, and atmospheric mood lighting controller.
    /// Ports the exact lat/lon projection from src/game/bangladeshGeo.ts.
    /// </summary>
    public class BangladeshWorldBuilder : MonoBehaviour
    {
        public const float WaterLevelY = 0.0f;

        [Header("Terrain & Atmosphere")]
        public int terrainResolution = 160;
        public float worldHalfWidth = 160f;
        public float worldHalfDepth = 190f;
        public Light directionalSun;
        public Material landMaterial;
        public Material waterMaterial;
        public Material bridgeSteelMaterial;
        public Material concreteMaterial;

        public readonly List<BridgeDef> Bridges = new List<BridgeDef>();

        /// <summary>
        /// Converts Bangladesh lat/lon (20.6°N–26.6°N, 88.0°E–92.7°E) into Unity world XZ meters.
        /// Mirrors ll(lat, lon) in bangladeshGeo.ts.
        /// </summary>
        public static Vector2 LatLonToWorld(float lat, float lon)
        {
            float x = ((lon - 90.35f) / 2.45f) * 138f;
            float z = ((23.68f - lat) / 3.05f) * 172f;
            return new Vector2(x, z);
        }

        private void Start()
        {
            InitializeBridges();
            BuildBridgeMeshes();
            if (GraphicsAndSettingsManager.Instance != null)
            {
                ApplyMood(GraphicsAndSettingsManager.Instance.dayNightMood);
            }
        }

        private void InitializeBridges()
        {
            Bridges.Clear();
            AddBridge("padma_bridge", "Padma Bridge", 23.45f, 90.26f, Mathf.PI * 0.5f - 0.12f, 30f, 6.4f, 4.2f, 5, true);
            AddBridge("jamuna_bridge", "Bangabandhu Jamuna Bridge", 24.38f, 89.78f, 0.06f, 26f, 5.8f, 3.8f, 5, false);
            AddBridge("meghna_bridge", "Meghna Bridge", 23.62f, 90.66f, -0.25f, 24f, 5.4f, 3.6f, 4, false);
            AddBridge("buriganga_bridge", "Postogola Bridge", 23.70f, 90.39f, Mathf.PI * 0.5f + 0.35f, 14f, 4.8f, 2.9f, 3, false);
            AddBridge("karnaphuli_bridge", "Shah Amanat Bridge", 22.34f, 91.86f, Mathf.PI * 0.5f - 0.35f, 16f, 5.0f, 3.4f, 3, false);
        }

        private void AddBridge(string id, string displayName, float lat, float lon, float angle, float len, float wid, float deckY, int piers, bool steelTruss)
        {
            Vector2 p = LatLonToWorld(lat, lon);
            Bridges.Add(new BridgeDef
            {
                id = id,
                displayName = displayName,
                center = new Vector3(p.x, 0f, p.y),
                angleRad = angle,
                length = len,
                width = wid,
                deckHeight = deckY,
                piers = piers,
                isSteelTruss = steelTruss
            });
        }

        private void BuildBridgeMeshes()
        {
            var container = new GameObject("Bangladesh_Bridges").transform;
            container.SetParent(transform, false);

            foreach (var b in Bridges)
            {
                var root = new GameObject(b.id).transform;
                root.SetParent(container, false);
                root.position = b.center;
                root.rotation = Quaternion.Euler(0f, -b.angleRad * Mathf.Rad2Deg, 0f);

                // Road deck
                var deck = GameObject.CreatePrimitive(PrimitiveType.Cube);
                deck.name = "Deck";
                deck.transform.SetParent(root, false);
                deck.transform.localPosition = new Vector3(0f, b.deckHeight, 0f);
                deck.transform.localScale = new Vector3(b.length, 0.55f, b.width);
                if (concreteMaterial != null) deck.GetComponent<Renderer>().sharedMaterial = concreteMaterial;

                // Concrete river piers
                for (int i = 0; i < b.piers; i++)
                {
                    float t = b.piers == 1 ? 0f : (i / (float)(b.piers - 1)) - 0.5f;
                    var pier = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    pier.name = $"Pier_{i}";
                    pier.transform.SetParent(root, false);
                    pier.transform.localPosition = new Vector3(t * (b.length - 3f), b.deckHeight * 0.5f - 1.2f, 0f);
                    pier.transform.localScale = new Vector3(1.1f, b.deckHeight + 2.4f, b.width * 0.72f);
                    if (concreteMaterial != null) pier.GetComponent<Renderer>().sharedMaterial = concreteMaterial;
                }

                // Steel truss arches for Padma Bridge
                if (b.isSteelTruss)
                {
                    for (int side = -1; side <= 1; side += 2)
                    {
                        var topChord = GameObject.CreatePrimitive(PrimitiveType.Cube);
                        topChord.transform.SetParent(root, false);
                        topChord.transform.localPosition = new Vector3(0f, b.deckHeight + 3.2f, side * (b.width * 0.48f));
                        topChord.transform.localScale = new Vector3(b.length, 0.28f, 0.28f);
                        if (bridgeSteelMaterial != null) topChord.GetComponent<Renderer>().sharedMaterial = bridgeSteelMaterial;
                    }
                }
            }
        }

        public float SampleHeight(float x, float z)
        {
            // Check if standing on any bridge deck
            foreach (var b in Bridges)
            {
                float dx = x - b.center.x;
                float dz = z - b.center.z;
                float cos = Mathf.Cos(b.angleRad);
                float sin = Mathf.Sin(b.angleRad);
                float lx = dx * cos + dz * sin;
                float lz = -dx * sin + dz * cos;
                if (Mathf.Abs(lx) <= b.length * 0.52f && Mathf.Abs(lz) <= b.width * 0.55f)
                {
                    return b.deckHeight + 0.28f;
                }
            }

            // Base terrain contour: plains ~0.6m rising toward SE Chattogram hills
            float normDist = Mathf.Clamp01(new Vector2(x / worldHalfWidth, z / worldHalfDepth).magnitude);
            float baseHeight = Mathf.Lerp(1.1f, 0.1f, Mathf.SmoothStep(0.72f, 1.05f, normDist));
            float hillMask = Mathf.Clamp01((x - 55f) / 70f) * Mathf.Clamp01((z + 10f) / 110f);
            float noise = Mathf.PerlinNoise(x * 0.025f + 10f, z * 0.025f + 10f) * 1.4f;
            return Mathf.Max(0f, baseHeight + noise * 0.65f + hillMask * 14f);
        }

        public void ApplyMood(DayNightMood mood)
        {
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.ExponentialSquared;

            switch (mood)
            {
                case DayNightMood.Day:
                    RenderSettings.fogColor = new Color(0.72f, 0.80f, 0.86f);
                    RenderSettings.fogDensity = 0.0045f;
                    if (directionalSun) { directionalSun.intensity = 1.6f; directionalSun.color = new Color(1f, 0.96f, 0.88f); }
                    break;
                case DayNightMood.FoggyDawn:
                    RenderSettings.fogColor = new Color(0.55f, 0.61f, 0.66f);
                    RenderSettings.fogDensity = 0.0095f;
                    if (directionalSun) { directionalSun.intensity = 0.95f; directionalSun.color = new Color(0.95f, 0.82f, 0.72f); }
                    break;
                case DayNightMood.Dusk:
                    RenderSettings.fogColor = new Color(0.32f, 0.24f, 0.28f);
                    RenderSettings.fogDensity = 0.0082f;
                    if (directionalSun) { directionalSun.intensity = 0.78f; directionalSun.color = new Color(1f, 0.64f, 0.44f); }
                    break;
                case DayNightMood.Storm:
                    RenderSettings.fogColor = new Color(0.08f, 0.11f, 0.15f);
                    RenderSettings.fogDensity = 0.012f;
                    if (directionalSun) { directionalSun.intensity = 0.42f; directionalSun.color = new Color(0.65f, 0.76f, 0.92f); }
                    break;
                default: // Night
                    RenderSettings.fogColor = new Color(0.04f, 0.06f, 0.09f);
                    RenderSettings.fogDensity = 0.0105f;
                    if (directionalSun) { directionalSun.intensity = 0.55f; directionalSun.color = new Color(0.62f, 0.74f, 0.92f); }
                    break;
            }
        }
    }
}
