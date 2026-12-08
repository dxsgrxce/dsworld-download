/**
 * Security Rules Specification & Attack Matrix Reference (Dirty Dozen)
 * Matches /firestore.rules invariants for /players/{uid} and /players/{uid}/worlds/{worldId}.
 *
 * Run against Firebase Rules Unit Testing Emulator when emulator is present.
 */
export const DIRTY_DOZEN_SECURITY_CASES = [
  { id: 1, name: 'Unauthenticated read /players/alice', expected: 'DENY' },
  { id: 2, name: 'Cross-user read /players/alice/worlds/w1 by bob', expected: 'DENY' },
  { id: 3, name: 'Unverified email create /players/bob', expected: 'DENY' },
  { id: 4, name: 'Profile uid spoof uid=alice on /players/bob', expected: 'DENY' },
  { id: 5, name: 'World ownerId spoof ownerId=alice on /players/bob/worlds/w1', expected: 'DENY' },
  { id: 6, name: 'Mass assignment extra key role=admin', expected: 'DENY' },
  { id: 7, name: 'Immutable seed or createdAt alteration on update', expected: 'DENY' },
  { id: 8, name: 'Fake backdated updatedAt != request.time', expected: 'DENY' },
  { id: 9, name: 'Oversized displayName (>40) or world name (>60)', expected: 'DENY' },
  { id: 10, name: 'Invalid gameMode enum ("godmode")', expected: 'DENY' },
  { id: 11, name: 'Snapshot modifiedBlocks array bomb (>8000 entries)', expected: 'DENY' },
  { id: 12, name: 'Arbitrary unmodeled subcollection /players/bob/secrets/x1', expected: 'DENY' },
] as const;
