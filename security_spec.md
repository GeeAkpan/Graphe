# GRAPHĒ Security Specification

## 1. Data Invariants
1. **Owner-Isolated Progress**: A `users/{userId}` document may only be read or modified by its owner (`request.auth.uid == userId`) or a verified admin, and `role` cannot be escalated by the user (`role == 'learner'` on create, immutable on update unless admin).
2. **PII Isolation**: User email is stored solely under `users/{userId}/private/profile` and is never readable by other users or present in `leaderboard/{userId}`.
3. **No Duplicate XP**: Every XP-granting activity creates a deterministic `users/{userId}/rewardClaims/{claimId}` document (`allow create` only when absent; `allow update, delete: if false`). Updates to `users/{userId}.totalXp` are bounded (`<= existing().totalXp + 150`) and atomic with the claim creation.
4. **Strict Timestamps & Bounds**: All `createdAt`/`updatedAt` timestamps must equal `request.time`. All string fields enforce `.size()` bounds, IDs enforce `^[a-zA-Z0-9_\-]+$`, and lists enforce `.size()` limits.
5. **Opt-In Leaderboard Privacy**: `leaderboard/{userId}` list queries only expose documents where `resource.data.showOnLeaderboard == true`.

## 2. The "Dirty Dozen" Payloads
1. **Identity Spoofing**: Create `users/victimUid` as `attackerUid` (`uid: 'victimUid'`). -> `PERMISSION_DENIED`.
2. **Self-Admin Escalation**: Create `users/attackerUid` with `role: 'admin'`. -> `PERMISSION_DENIED`.
3. **Role Update Escalation**: Update `users/attackerUid` changing `role` from `'learner'` to `'admin'`. -> `PERMISSION_DENIED`.
4. **Shadow Ghost Field**: Create `users/attackerUid` with an undeclared field `isSuperUser: true`. -> `PERMISSION_DENIED`.
5. **Duplicate XP Claim Replay**: Update or overwrite an existing `users/{uid}/rewardClaims/lesson__foundations-1`. -> `PERMISSION_DENIED`.
6. **Inflated XP Injection**: Update `users/{uid}` jumping `totalXp` by `+5000` in one write. -> `PERMISSION_DENIED`.
7. **Timestamp Forgery**: Create `rewardClaims/{id}` with a backdated `createdAt` not equal to `request.time`. -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Create `rewardClaims/../../evil` or a 500-char document ID. -> `PERMISSION_DENIED`.
9. **PII Scraping**: Read `users/{otherUid}/private/profile` as a different signed-in user. -> `PERMISSION_DENIED`.
10. **Blanket User List Scraping**: List `/users` collection as a non-admin learner. -> `PERMISSION_DENIED`.
11. **Hidden Leaderboard Scraping**: List `/leaderboard` documents where `showOnLeaderboard == false`. -> `PERMISSION_DENIED`.
12. **Admin Config Tampering**: Write `/appConfig/challenges` as a non-admin user (or unverified email). -> `PERMISSION_DENIED`.
