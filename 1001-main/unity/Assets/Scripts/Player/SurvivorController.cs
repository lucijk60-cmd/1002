using DontLookBehind.Core;
using UnityEngine;

namespace DontLookBehind.Player
{
    /// <summary>
    /// Third-person / First-person survival shooter controller with stamina, crouch, sprint,
    /// jump, flashlight battery drain, ADS aiming, reload, raycast hit detection (headshot & anti-ghost multipliers),
    /// and mobile touch joystick/look overrides.
    /// </summary>
    [RequireComponent(typeof(CharacterController))]
    public class SurvivorController : MonoBehaviour
    {
        [Header("References")]
        public Camera playerCamera;
        public Transform cameraPivot;
        public Light flashlight;
        public LayerMask hitMask = ~0;

        [Header("Movement Tuning")]
        public float walkSpeed = 5.2f;
        public float sprintSpeed = 8.4f;
        public float crouchSpeed = 2.9f;
        public float jumpHeight = 1.35f;
        public float gravity = -19.6f;

        [Header("Survival State")]
        public float maxHealth = 100f;
        public float health = 100f;
        public float maxStamina = 100f;
        public float stamina = 100f;
        public float flashlightBattery = 100f;
        public bool flashlightOn = true;

        [Header("Weapon State")]
        public string activeWeaponId = "ash_carbine";
        public int magAmmo = 28;
        public bool isReloading;
        public bool isAiming;
        public bool isCrouching;
        public bool isSprinting;

        // Mobile touch hooks
        [HideInInspector] public Vector2 touchMoveInput;
        [HideInInspector] public Vector2 touchLookDelta;
        [HideInInspector] public bool touchFireHeld;

        private CharacterController controller;
        private Vector3 velocity;
        private float camYaw;
        private float camPitch = 8f;
        private float fireCooldown;
        private float reloadTimer;
        private WeaponDef currentWeapon;

        private void Awake()
        {
            controller = GetComponent<CharacterController>();
            currentWeapon = GameCatalog.GetWeapon(activeWeaponId);
            magAmmo = currentWeapon.magSize;
        }

        private void Update()
        {
            if (health <= 0f) return;

            float dt = Time.deltaTime;
            HandleCameraLook(dt);
            HandleMovement(dt);
            HandleFlashlight(dt);
            HandleWeapon(dt);
        }

        private void HandleCameraLook(float dt)
        {
            float sens = GraphicsAndSettingsManager.Instance != null
                ? GraphicsAndSettingsManager.Instance.cameraSensitivity * (isAiming ? GraphicsAndSettingsManager.Instance.adsSensitivity : 1f)
                : 1f;

            float dx = Input.GetAxis("Mouse X") * 2.2f + touchLookDelta.x * 0.25f;
            float dy = Input.GetAxis("Mouse Y") * 2.2f + touchLookDelta.y * 0.25f;
            touchLookDelta = Vector2.zero;

            camYaw += dx * sens;
            camPitch = Mathf.Clamp(camPitch - dy * sens, -55f, 68f);

            transform.rotation = Quaternion.Euler(0f, camYaw, 0f);
            if (cameraPivot != null)
            {
                cameraPivot.localRotation = Quaternion.Euler(camPitch, 0f, 0f);
            }

            if (playerCamera != null)
            {
                bool firstPerson = GraphicsAndSettingsManager.Instance != null &&
                                   GraphicsAndSettingsManager.Instance.cameraPerspective == CameraPerspective.FirstPerson;
                Vector3 targetLocal = firstPerson
                    ? new Vector3(0f, isCrouching ? 1.15f : 1.55f, 0.1f)
                    : new Vector3(0.55f, isCrouching ? 1.35f : 1.72f, isAiming ? -1.9f : -3.4f);
                playerCamera.transform.localPosition = Vector3.Lerp(playerCamera.transform.localPosition, targetLocal, dt * 12f);
                float targetFov = isAiming ? (currentWeapon.category == "sniper" ? 32f : 48f) : 62f;
                playerCamera.fieldOfView = Mathf.Lerp(playerCamera.fieldOfView, targetFov, dt * 12f);
            }
        }

        private void HandleMovement(float dt)
        {
            float ix = Input.GetAxisRaw("Horizontal") + touchMoveInput.x;
            float iz = Input.GetAxisRaw("Vertical") + touchMoveInput.y;
            Vector3 inputDir = Vector3.ClampMagnitude(transform.right * ix + transform.forward * iz, 1f);

            if (Input.GetKeyDown(KeyCode.C)) isCrouching = !isCrouching;
            bool wantSprint = (Input.GetKey(KeyCode.LeftShift) || iz > 0.85f) && !isCrouching && inputDir.sqrMagnitude > 0.1f;

            if (wantSprint && stamina > 5f)
            {
                isSprinting = true;
                stamina = Mathf.Max(0f, stamina - 18f * dt);
            }
            else
            {
                isSprinting = false;
                stamina = Mathf.Min(maxStamina, stamina + 14f * dt);
            }

            float moveSpeed = isCrouching ? crouchSpeed : (isSprinting ? sprintSpeed : walkSpeed);
            controller.Move(inputDir * (moveSpeed * dt));
            controller.height = Mathf.Lerp(controller.height, isCrouching ? 1.15f : 1.8f, dt * 10f);

            if (controller.isGrounded && velocity.y < 0f) velocity.y = -2f;
            if (controller.isGrounded && Input.GetButtonDown("Jump"))
            {
                velocity.y = Mathf.Sqrt(jumpHeight * -2f * gravity);
            }
            velocity.y += gravity * dt;
            controller.Move(velocity * dt);
        }

        private void HandleFlashlight(float dt)
        {
            if (Input.GetKeyDown(KeyCode.F)) flashlightOn = !flashlightOn;
            if (flashlight == null) return;

            if (flashlightOn && flashlightBattery > 0f)
            {
                flashlightBattery = Mathf.Max(0f, flashlightBattery - 1.35f * dt);
                flashlight.enabled = true;
            }
            else
            {
                flashlight.enabled = false;
            }
        }

        private void HandleWeapon(float dt)
        {
            isAiming = Input.GetMouseButton(1);
            if (fireCooldown > 0f) fireCooldown -= dt;

            if (isReloading)
            {
                reloadTimer -= dt;
                if (reloadTimer <= 0f)
                {
                    isReloading = false;
                    magAmmo = currentWeapon.magSize;
                }
                return;
            }

            if (Input.GetKeyDown(KeyCode.R) && magAmmo < currentWeapon.magSize)
            {
                StartReload();
                return;
            }

            bool trigger = currentWeapon.autoFire
                ? (Input.GetMouseButton(0) || touchFireHeld)
                : Input.GetMouseButtonDown(0);

            if (trigger && fireCooldown <= 0f && magAmmo > 0)
            {
                FireWeapon();
            }
        }

        public void StartReload()
        {
            if (isReloading) return;
            isReloading = true;
            reloadTimer = currentWeapon.reloadTime;
        }

        public void EquipWeapon(string weaponId)
        {
            activeWeaponId = weaponId;
            currentWeapon = GameCatalog.GetWeapon(weaponId);
            isReloading = false;
            magAmmo = currentWeapon.magSize;
        }

        private void FireWeapon()
        {
            magAmmo = Mathf.Max(0, magAmmo - 1);
            fireCooldown = 1f / Mathf.Max(0.1f, currentWeapon.fireRate);
            camPitch = Mathf.Clamp(camPitch - currentWeapon.recoil * 60f, -55f, 68f);

            int pellets = Mathf.Max(1, currentWeapon.pellets);
            float spread = currentWeapon.spread * (isAiming ? currentWeapon.adsSpreadMult : 1f);
            Ray center = playerCamera != null
                ? playerCamera.ViewportPointToRay(new Vector3(0.5f, 0.5f, 0f))
                : new Ray(transform.position + Vector3.up * 1.5f, transform.forward);

            for (int i = 0; i < pellets; i++)
            {
                Vector3 dir = (center.direction +
                               new Vector3(Random.Range(-spread, spread), Random.Range(-spread, spread), Random.Range(-spread, spread))).normalized;
                if (Physics.Raycast(center.origin, dir, out var hit, currentWeapon.range, hitMask))
                {
                    var enemy = hit.collider.GetComponentInParent<AI.HorrorEnemyAI>();
                    if (enemy != null)
                    {
                        bool headshot = hit.collider.CompareTag("Head");
                        float dmg = currentWeapon.damage * currentWeapon.antiGhostMult * (headshot ? currentWeapon.headshotMult : 1f);
                        enemy.TakeDamage(dmg);
                    }
                }
            }
        }

        public void TakeDamage(float amount)
        {
            if (health <= 0f) return;
            health = Mathf.Max(0f, health - amount);
        }

        public Vector3 NetPosition => transform.position;
        public float NetYawRad => camYaw * Mathf.Deg2Rad;
    }
}
