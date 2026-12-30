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

export const SPRINT1_SECURITY_SPECS = [
  { id: 13, name: 'Cross-User Journal Read', path: 'users/victimUid/journalEntries/entry-1', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 14, name: 'Cross-User Journal List', path: 'users/victimUid/journalEntries', operation: 'list', expected: 'PERMISSION_DENIED' },
  { id: 15, name: 'Journal Immutable Field Tampering', path: 'users/attackerUid/journalEntries/entry-1', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 16, name: 'Journal Oversized Reflection DoS', path: 'users/attackerUid/journalEntries/entry-1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 17, name: 'Streak Shield Overflow', path: 'users/attackerUid', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 18, name: 'Unsupported Reward Activity Type', path: 'users/attackerUid/rewardClaims/custom__1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 19, name: 'Valid Memory Review Reward Claim (Write-Once)', path: 'users/ownerUid/rewardClaims/memory_review__verse-1', operation: 'create', expected: 'ALLOW' },
  { id: 20, name: 'Memory Review Reward Claim Replay', path: 'users/ownerUid/rewardClaims/memory_review__verse-1', operation: 'update', expected: 'PERMISSION_DENIED' },
];
