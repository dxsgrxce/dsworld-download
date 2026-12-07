# Security Specification — TaigaCraft (Demo 1.20)

## Data Invariants
1. **Default Deny**: Every unmatched path is denied (`allow read, write: if false;`).
2. **Strict Ownership & Email Verification**:
   - `/players/{uid}` contains PII (`email`). Only the authenticated owner (`request.auth.uid == uid`) may read. Writes require `email_verified == true` (`isVerifiedOwner(uid)`).
   - `/players/{uid}/worlds/{worldId}` belongs strictly to `uid`. Only `isOwner(uid)` may read; create/update/delete require `isVerifiedOwner(uid)`.
3. **Immutable Ownership & Creation Metadata**:
   - `PlayerProfile.uid` and `PlayerProfile.createdAt` cannot be changed on update.
   - `SavedWorld.id`, `SavedWorld.ownerId`, `SavedWorld.seed`, and `SavedWorld.createdAt` cannot be changed on update.
4. **Input & Schema Hygiene**:
   - Path IDs (`uid`, `worldId`) match `^[a-zA-Z0-9_-]{1,128}$`.
   - Fixed key whitelists via `keys().hasAll(...)` and `keys().hasOnly(...)`.
   - String length limits (`displayName <= 40`, `email <= 120`, `world.name <= 60`, hex/style strings `<= 16`).
   - Bounded numeric fields (`seed` 1..9999999, `lastPlayedAt > 0`, `lastSavedAt >= 0`, `hp/hunger/oxygen` bounded).
   - Bounded snapshot arrays (`discoveredItems <= 200`, `slots <= 36`, `modifiedBlocks <= 8000`, `stations <= 200`, `buildings <= 400`, `furnaces <= 64`, `chests <= 64`, `totems <= 32`) with no JSON string blobs.

## Dirty Dozen Attack Scenarios (Must FAIL)
1. **Unauthenticated read** on `/players/alice`.
2. **Cross-user read** of `/players/alice` or `/players/alice/worlds/w1` by `bob`.
3. **Unverified email write** creating `/players/bob` when `email_verified == false`.
4. **UID mismatch spoof** where `bob` writes `/players/bob` with `uid: "alice"`.
5. **OwnerId spoof** where `bob` writes `/players/bob/worlds/w1` with `ownerId: "alice"`.
6. **Mass assignment / privilege escalation** injecting `{ role: "admin" }` into `/players/bob`.
7. **Immutable field mutation** altering `createdAt` or `seed` on world update.
8. **Backdated server timestamp** sending fake `updatedAt` != `request.time`.
9. **Oversized string DoS** setting `displayName` > 40 chars or `world.name` > 60 chars.
10. **Invalid gameMode enum** setting `gameMode: "godmode"` on `SavedWorld`.
11. **Array / DoS bomb** pushing > 8000 ints into `snapshot.modifiedBlocks`.
12. **Arbitrary subcollection write** on `/players/bob/secrets/x1`.
