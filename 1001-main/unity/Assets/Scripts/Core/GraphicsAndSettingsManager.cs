using UnityEngine;

namespace DontLookBehind.Core
{
    /// <summary>
    /// Manages graphics tiers (Low/Medium/High/Ultra), target FPS cap (30/45/60/Unlimited),
    /// mobile resolution scaling, shadow distance, and persistent PlayerPrefs settings.
    /// </summary>
    public class GraphicsAndSettingsManager : MonoBehaviour
    {
        public static GraphicsAndSettingsManager Instance { get; private set; }

        [Header("Active Settings")]
        public GraphicsQualityLevel quality = GraphicsQualityLevel.Medium;
        [Tooltip("0 = Unlimited, otherwise 30 / 45 / 60")]
        public int fpsCap = 60;
        public CameraPerspective cameraPerspective = CameraPerspective.ThirdPerson;
        public DayNightMood dayNightMood = DayNightMood.Night;
        [Range(0.3f, 2.0f)] public float cameraSensitivity = 1.0f;
        [Range(0.3f, 1.5f)] public float adsSensitivity = 0.65f;
        [Range(0f, 1f)] public float masterVolume = 0.75f;

        private const string PrefQuality = "dlb_quality";
        private const string PrefFpsCap = "dlb_fps_cap";
        private const string PrefCamMode = "dlb_cam_mode";
        private const string PrefSens = "dlb_sens";

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
            DontDestroyOnLoad(gameObject);
            LoadSettings();
            ApplyAll();
        }

        public void SetQuality(GraphicsQualityLevel level)
        {
            quality = level;
            PlayerPrefs.SetInt(PrefQuality, (int)level);
            PlayerPrefs.Save();
            ApplyGraphics();
        }

        public void SetFpsCap(int cap)
        {
            fpsCap = (cap == 30 || cap == 45 || cap == 60) ? cap : 0;
            PlayerPrefs.SetInt(PrefFpsCap, fpsCap);
            PlayerPrefs.Save();
            ApplyFpsCap();
        }

        public void SetCameraPerspective(CameraPerspective mode)
        {
            cameraPerspective = mode;
            PlayerPrefs.SetInt(PrefCamMode, (int)mode);
            PlayerPrefs.Save();
        }

        public void ApplyAll()
        {
            ApplyGraphics();
            ApplyFpsCap();
            AudioListener.volume = masterVolume;
        }

        private void ApplyFpsCap()
        {
            QualitySettings.vSyncCount = 0;
            Application.targetFrameRate = fpsCap > 0 ? fpsCap : -1;
        }

        private void ApplyGraphics()
        {
            QualitySettings.SetQualityLevel((int)quality, true);
            bool isMobile = Application.isMobilePlatform;

            switch (quality)
            {
                case GraphicsQualityLevel.Low:
                    QualitySettings.shadows = ShadowQuality.Disable;
                    QualitySettings.shadowDistance = 0f;
                    QualitySettings.antiAliasing = 0;
                    Screen.SetResolution(
                        Mathf.RoundToInt(Display.main.systemWidth * 0.70f),
                        Mathf.RoundToInt(Display.main.systemHeight * 0.70f),
                        FullScreenMode.FullScreenWindow);
                    break;

                case GraphicsQualityLevel.Medium:
                    QualitySettings.shadows = ShadowQuality.HardOnly;
                    QualitySettings.shadowDistance = 60f;
                    QualitySettings.antiAliasing = isMobile ? 0 : 2;
                    break;

                case GraphicsQualityLevel.High:
                    QualitySettings.shadows = ShadowQuality.All;
                    QualitySettings.shadowResolution = ShadowResolution.High;
                    QualitySettings.shadowDistance = 120f;
                    QualitySettings.antiAliasing = isMobile ? 2 : 4;
                    break;

                case GraphicsQualityLevel.Ultra:
                    QualitySettings.shadows = ShadowQuality.All;
                    QualitySettings.shadowResolution = ShadowResolution.VeryHigh;
                    QualitySettings.shadowDistance = 180f;
                    QualitySettings.antiAliasing = isMobile ? 2 : 4;
                    break;
            }
        }

        private void LoadSettings()
        {
            quality = (GraphicsQualityLevel)Mathf.Clamp(
                PlayerPrefs.GetInt(PrefQuality, (int)quality), 0, 3);
            fpsCap = PlayerPrefs.GetInt(PrefFpsCap, 60);
            cameraPerspective = (CameraPerspective)Mathf.Clamp(
                PlayerPrefs.GetInt(PrefCamMode, 0), 0, 1);
            cameraSensitivity = Mathf.Clamp(PlayerPrefs.GetFloat(PrefSens, 1.0f), 0.3f, 2.0f);
        }
    }
}
