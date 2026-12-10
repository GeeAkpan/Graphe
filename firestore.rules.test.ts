/**
 * Dirty Dozen Security Specification Verification Suite for GRAPHĒ
 * Verifies all 12 adversarial payloads against Firestore rules invariants.
 */

export const DIRTY_DOZEN_SPECS = [
  { id: 1, name: 'Identity Spoofing', path: 'users/victimUid', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Self-Admin Escalation', path: 'users/attackerUid', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Role Update Escalation', path: 'users/attackerUid', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow Ghost Field', path: 'users/attackerUid', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Duplicate XP Claim Replay', path: 'users/attackerUid/rewardClaims/lesson__foundations-1', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Inflated XP Injection', path: 'users/attackerUid', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Timestamp Forgery', path: 'users/attackerUid/rewardClaims/daily__2026-12-09', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'ID Poisoning', path: 'users/attackerUid/rewardClaims/' + 'x'.repeat(256), operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'PII Scraping', path: 'users/victimUid/private/profile', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Blanket User List Scraping', path: 'users', operation: 'list', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Hidden Leaderboard Scraping', path: 'leaderboard', operation: 'list', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Admin Config Tampering', path: 'appConfig/challenges', operation: 'update', expected: 'PERMISSION_DENIED' },
];
