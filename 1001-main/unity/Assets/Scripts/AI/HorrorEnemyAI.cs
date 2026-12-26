using DontLookBehind.Core;
using DontLookBehind.Player;
using UnityEngine;
using UnityEngine.AI;

namespace DontLookBehind.AI
{
    /// <summary>
    /// Full enemy horror AI finite state machine: Patrol, Search, Chase, Attack, Stunned, Dead.
    /// Supports standard ghosts, bosses (Ancient Demon / Mutated Experiment), and flashlight stun.
    /// </summary>
    public class HorrorEnemyAI : MonoBehaviour
    {
        public EnemyTypeId enemyType = EnemyTypeId.ShadowStalker;
        public EnemyState state = EnemyState.Patrol;
        public Transform[] patrolPoints;
        public float maxHp = 120f;
        public float hp = 120f;
        public float sightRange = 22f;
        public float attackRange = 2.4f;
        public float attackDamage = 18f;
        public float attackCooldown = 1.4f;
        public float patrolSpeed = 2.2f;
        public float chaseSpeed = 4.6f;

        private NavMeshAgent agent;
        private SurvivorController targetPlayer;
        private int patrolIndex;
        private float searchTimer;
        private float stunTimer;
        private float attackTimer;
        private Vector3 lastKnownPlayerPos;

        private void Awake()
        {
            agent = GetComponent<NavMeshAgent>();
            hp = maxHp;
            if (enemyType == EnemyTypeId.AncientDemon)
            {
                maxHp = hp = 680f;
                attackDamage = 34f;
                chaseSpeed = 4.9f;
            }
            else if (enemyType == EnemyTypeId.MutatedExperiment)
            {
                maxHp = hp = 420f;
                attackDamage = 26f;
                chaseSpeed = 5.3f;
            }
        }

        private void Update()
        {
            if (state == EnemyState.Dead) return;
            if (targetPlayer == null) targetPlayer = FindObjectOfType<SurvivorController>();
            float dt = Time.deltaTime;
            if (attackTimer > 0f) attackTimer -= dt;

            if (state == EnemyState.Stunned)
            {
                stunTimer -= dt;
                if (agent != null) agent.isStopped = true;
                if (stunTimer <= 0f) state = EnemyState.Search;
                return;
            }

            if (agent != null) agent.isStopped = false;
            float dist = targetPlayer != null ? Vector3.Distance(transform.position, targetPlayer.transform.position) : 999f;
            bool canSeePlayer = targetPlayer != null && targetPlayer.health > 0f && dist <= sightRange;

            switch (state)
            {
                case EnemyState.Patrol:
                    HandlePatrol();
                    if (canSeePlayer)
                    {
                        lastKnownPlayerPos = targetPlayer.transform.position;
                        state = EnemyState.Chase;
                    }
                    break;

                case EnemyState.Search:
                    searchTimer -= dt;
                    MoveTo(lastKnownPlayerPos, patrolSpeed * 1.15f);
                    if (canSeePlayer) state = EnemyState.Chase;
                    else if (searchTimer <= 0f) state = EnemyState.Patrol;
                    break;

                case EnemyState.Chase:
                    if (!canSeePlayer)
                    {
                        searchTimer = 6.0f;
                        state = EnemyState.Search;
                        break;
                    }
                    lastKnownPlayerPos = targetPlayer.transform.position;
                    MoveTo(lastKnownPlayerPos, chaseSpeed);
                    if (dist <= attackRange) state = EnemyState.Attack;
                    break;

                case EnemyState.Attack:
                    if (dist > attackRange * 1.35f)
                    {
                        state = EnemyState.Chase;
                        break;
                    }
                    if (attackTimer <= 0f && targetPlayer != null)
                    {
                        attackTimer = attackCooldown;
                        targetPlayer.TakeDamage(attackDamage);
                    }
                    break;
            }
        }

        private void HandlePatrol()
        {
            if (patrolPoints == null || patrolPoints.Length == 0) return;
            Transform wp = patrolPoints[patrolIndex];
            if (wp == null) return;
            MoveTo(wp.position, patrolSpeed);
            if (Vector3.Distance(transform.position, wp.position) < 1.5f)
            {
                patrolIndex = (patrolIndex + 1) % patrolPoints.Length;
            }
        }

        private void MoveTo(Vector3 dest, float speed)
        {
            if (agent != null && agent.isOnNavMesh)
            {
                agent.speed = speed;
                agent.SetDestination(dest);
            }
            else
            {
                Vector3 dir = (dest - transform.position);
                dir.y = 0f;
                if (dir.sqrMagnitude > 0.04f)
                {
                    dir.Normalize();
                    transform.position += dir * (speed * Time.deltaTime);
                    transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(dir), Time.deltaTime * 6f);
                }
            }
        }

        public void ApplyStun(float seconds)
        {
            if (state == EnemyState.Dead) return;
            stunTimer = Mathf.Max(stunTimer, seconds);
            state = EnemyState.Stunned;
        }

        public void TakeDamage(float dmg)
        {
            if (state == EnemyState.Dead) return;
            hp = Mathf.Max(0f, hp - dmg);
            if (hp <= 0f)
            {
                state = EnemyState.Dead;
                if (agent != null) agent.enabled = false;
                Destroy(gameObject, 2.0f);
            }
            else if (state == EnemyState.Patrol)
            {
                state = EnemyState.Chase;
            }
        }
    }
}
