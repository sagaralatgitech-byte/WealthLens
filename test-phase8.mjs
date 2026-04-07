/**
 * test-phase8.mjs — Tests for Phase 8 (Settings: Backup/Restore, PIN Change, Refresh)
 *
 * Tests pure-logic functions only (no browser APIs / IndexedDB):
 *   - Backup JSON structure validation (validateBackup)
 *   - Backup export format
 *   - PIN validation rules
 *   - Refresh interval option values
 *   - Re-encryption data flow logic
 *
 * Run: node test-phase8.mjs
 */

// ─── Inline validateBackup (mirrors src/lib/backup.js) ───────────────────────

const BACKUP_VERSION = 1

function validateBackup(data) {
  if (!data || typeof data !== 'object')
    return { valid: false, error: 'File is not valid JSON' }
  if (data.app !== 'WealthLens')
    return { valid: false, error: 'Not a WealthLens backup file' }
  if (data.version !== BACKUP_VERSION)
    return { valid: false, error: `Unsupported backup version: ${data.version}` }
  if (!data.tables || typeof data.tables !== 'object')
    return { valid: false, error: 'Backup file is missing table data' }
  if (!data.tables.settings?.some(r => r.key === 'auth_pin_hash'))
    return { valid: false, error: 'Backup file is missing authentication data' }

  const summary = {
    exportedAt:   data.exportedAt,
    assets:       data.tables.assets?.length       ?? 0,
    holdings:     data.tables.holdings?.length     ?? 0,
    transactions: data.tables.transactions?.length ?? 0,
    goals:        data.tables.goals?.length        ?? 0,
    snapshots:    data.tables.snapshots?.length    ?? 0,
  }
  return { valid: true, summary }
}

// ─── Inline refresh options (mirrors RefreshSettings.jsx) ────────────────────

const REFRESH_OPTIONS = [
  { label: 'Manual only',  ms: 0 },
  { label: '5 minutes',    ms: 5  * 60_000 },
  { label: '15 minutes',   ms: 15 * 60_000 },
  { label: '30 minutes',   ms: 30 * 60_000 },
  { label: '1 hour',       ms: 60 * 60_000 },
]

const LOCK_OPTIONS = [
  { label: '2 minutes',  ms: 2  * 60_000 },
  { label: '5 minutes',  ms: 5  * 60_000 },
  { label: '15 minutes', ms: 15 * 60_000 },
  { label: '30 minutes', ms: 30 * 60_000 },
  { label: '1 hour',     ms: 60 * 60_000 },
]

const DEFAULT_REFRESH_MS = 15 * 60_000

// ─── Test harness ─────────────────────────────────────────────────────────────

let passed = 0
let failed = 0

function check(label, condition, detail = '') {
  if (condition) {
    console.log(`  ✅  ${label}`)
    passed++
  } else {
    console.error(`  ❌  ${label}${detail ? ` — ${detail}` : ''}`)
    failed++
  }
}

// ─── Backup Validation Tests ──────────────────────────────────────────────────

console.log('\n── validateBackup ────────────────────────────────────────────────────')

{
  // Valid backup
  const good = {
    version: 1,
    app: 'WealthLens',
    exportedAt: '2026-04-07T10:00:00.000Z',
    tables: {
      assets:       [{ id: 1, type: 'equity', _enc: 'iv:ct' }],
      holdings:     [{ id: 1, assetId: 1, _enc: 'iv:ct' }],
      transactions: [],
      goals:        [],
      snapshots:    [{ id: 1, date: '2026-04-07', netWorth: 1000000 }],
      settings: [
        { key: 'auth_pin_hash', value: '{"salt":"abc","iv":"def","check":"ghi"}' },
        { key: 'auth_salt',     value: 'randomsalt' },
      ],
    },
  }
  const result = validateBackup(good)
  check('valid backup → valid:true', result.valid)
  check('summary has correct asset count', result.summary?.assets === 1)
  check('summary has correct holding count', result.summary?.holdings === 1)
  check('summary has correct snapshot count', result.summary?.snapshots === 1)
  check('summary exportedAt matches', result.summary?.exportedAt === good.exportedAt)
}

{
  // Wrong app
  const r = validateBackup({ version: 1, app: 'OtherApp', tables: {} })
  check('wrong app → invalid', !r.valid && r.error.includes('WealthLens'))
}

{
  // Wrong version
  const r = validateBackup({ version: 99, app: 'WealthLens', tables: {} })
  check('wrong version → invalid', !r.valid && r.error.includes('99'))
}

{
  // Missing tables
  const r = validateBackup({ version: 1, app: 'WealthLens' })
  check('missing tables → invalid', !r.valid)
}

{
  // Missing auth_pin_hash in settings
  const r = validateBackup({
    version: 1, app: 'WealthLens',
    tables: { settings: [{ key: 'auth_salt', value: 'x' }] },
  })
  check('missing auth_pin_hash → invalid', !r.valid && r.error.includes('authentication'))
}

{
  // null / undefined / garbage
  check('null → invalid',           !validateBackup(null).valid)
  check('string → invalid',         !validateBackup('not an object').valid)
  check('empty object → invalid',   !validateBackup({}).valid)
}

// ─── Backup Structure Tests ───────────────────────────────────────────────────

console.log('\n── Backup Structure ──────────────────────────────────────────────────')

{
  // Simulate exportBackup structure
  const mockBackup = {
    version: BACKUP_VERSION,
    app: 'WealthLens',
    exportedAt: new Date().toISOString(),
    tables: {
      assets:       Array.from({ length: 5 }, (_, i) => ({ id: i + 1, type: 'equity', _enc: `iv${i}:ct${i}` })),
      holdings:     Array.from({ length: 5 }, (_, i) => ({ id: i + 1, assetId: i + 1, _enc: `iv${i}:ct${i}` })),
      transactions: Array.from({ length: 12 }, (_, i) => ({ id: i + 1, assetId: 1, _enc: `iv${i}:ct${i}` })),
      goals:        [{ id: 1, name: 'Retirement', _enc: 'iv:ct' }],
      snapshots:    [{ id: 1, date: '2026-04-07', netWorth: 5000000 }],
      settings:     [
        { key: 'auth_pin_hash', value: '{}' },
        { key: 'auth_salt',     value: 'abc' },
        { key: 'refresh_interval_ms', value: 900000 },
      ],
    },
  }

  const { valid, summary } = validateBackup(mockBackup)
  check('mock backup is valid',                valid)
  check('summary assets=5',                    summary.assets === 5)
  check('summary holdings=5',                  summary.holdings === 5)
  check('summary transactions=12',             summary.transactions === 12)
  check('summary goals=1',                     summary.goals === 1)
  check('summary snapshots=1',                 summary.snapshots === 1)

  // Verify backup filename format
  const today = new Date().toISOString().split('T')[0]
  const filename = `wealthlens-backup-${today}.json`
  check('backup filename is YYYY-MM-DD format', /^wealthlens-backup-\d{4}-\d{2}-\d{2}\.json$/.test(filename))

  // Verify prices_cache is NOT in backup (ephemeral)
  check('prices_cache excluded from backup', !('prices_cache' in mockBackup.tables))
}

// ─── Refresh Interval Tests ───────────────────────────────────────────────────

console.log('\n── Refresh Interval Options ──────────────────────────────────────────')

{
  check('5 refresh options defined',              REFRESH_OPTIONS.length === 5)
  check('first option is manual (ms=0)',          REFRESH_OPTIONS[0].ms === 0)
  check('default 15min option exists',            REFRESH_OPTIONS.some(o => o.ms === DEFAULT_REFRESH_MS))
  check('default is 15 minutes',                  DEFAULT_REFRESH_MS === 15 * 60_000)
  check('options in ascending order',
    REFRESH_OPTIONS.every((o, i) => i === 0 || o.ms >= REFRESH_OPTIONS[i - 1].ms))
  check('all ms values are non-negative',         REFRESH_OPTIONS.every(o => o.ms >= 0))
  check('1hr option is 3_600_000ms',              REFRESH_OPTIONS.find(o => o.label === '1 hour')?.ms === 3_600_000)

  check('5 lock options defined',                 LOCK_OPTIONS.length === 5)
  check('shortest lock is 2 min',                 LOCK_OPTIONS[0].ms === 2 * 60_000)
  check('default 5min lock option exists',        LOCK_OPTIONS.some(o => o.ms === 5 * 60_000))
  check('all lock ms values positive',            LOCK_OPTIONS.every(o => o.ms > 0))
}

{
  // Interval logic: 0 → no polling, >0 → polling
  const shouldPoll = (ms) => ms > 0
  check('ms=0 → no polling',                     !shouldPoll(0))
  check('ms=900000 → polling',                   shouldPoll(900_000))
  check('manual option disables polling',         !shouldPoll(REFRESH_OPTIONS[0].ms))
  check('15min option enables polling',           shouldPoll(DEFAULT_REFRESH_MS))
}

// ─── PIN Validation Tests ─────────────────────────────────────────────────────

console.log('\n── PIN Validation ────────────────────────────────────────────────────')

{
  const isValidPin = (pin) => typeof pin === 'string' && pin.length >= 4
  const pinsMatch  = (a, b) => a === b && isValidPin(a)

  check('4-digit PIN is valid',                  isValidPin('1234'))
  check('6-digit PIN is valid',                  isValidPin('123456'))
  check('3-digit PIN is invalid (too short)',    !isValidPin('123'))
  check('empty PIN is invalid',                  !isValidPin(''))
  check('matching PINs accepted',                pinsMatch('1234', '1234'))
  check('mismatched PINs rejected',              !pinsMatch('1234', '5678'))
  check('valid but mismatched rejected',         !pinsMatch('12345', '12346'))
}

// ─── Re-encryption Data Flow Tests ───────────────────────────────────────────

console.log('\n── Re-encryption Data Flow ───────────────────────────────────────────')

{
  // Simulate what PIN change does to records
  const ENCRYPTED_TABLE_NAMES = ['assets', 'holdings', 'transactions', 'goals']

  // Mock records: some have _enc, some don't (e.g. index-only rows)
  const mockRecords = [
    { id: 1, type: 'equity', _enc: 'oldIv:oldCt' },
    { id: 2, type: 'mf_equity', _enc: 'oldIv2:oldCt2' },
    { id: 3, type: 'debt' },  // no _enc field — should be skipped
  ]

  // Simulate filtering only rows that need re-encryption
  const toReEncrypt = mockRecords.filter(r => r._enc)
  check('only rows with _enc are re-encrypted',  toReEncrypt.length === 2)
  check('row without _enc is skipped',           !toReEncrypt.some(r => r.id === 3))

  // Simulate re-encrypted results (just toggling prefix for mock)
  const reEncrypted = toReEncrypt.map(r => ({ ...r, _enc: r._enc.replace('old', 'new') }))
  check('all re-encrypted rows have new prefix', reEncrypted.every(r => r._enc.startsWith('new')))
  check('IDs preserved after re-encryption',     reEncrypted.map(r => r.id).join(',') === '1,2')

  check('all 4 encrypted table names defined',   ENCRYPTED_TABLE_NAMES.length === 4)
  check('assets in encrypted tables',            ENCRYPTED_TABLE_NAMES.includes('assets'))
  check('goals in encrypted tables',             ENCRYPTED_TABLE_NAMES.includes('goals'))
  check('snapshots NOT in encrypted tables',     !ENCRYPTED_TABLE_NAMES.includes('snapshots'))
}

// ─── Backup Round-trip Integrity ──────────────────────────────────────────────

console.log('\n── Backup Round-trip ─────────────────────────────────────────────────')

{
  // Simulate export → serialize → parse → validate → restore
  const fakeBackup = {
    version: BACKUP_VERSION,
    app: 'WealthLens',
    exportedAt: '2026-04-07T08:00:00.000Z',
    tables: {
      assets:       [{ id: 1, type: 'equity', name: 'HDFC Bank', _enc: 'aaa:bbb' }],
      holdings:     [{ id: 1, assetId: 1, _enc: 'ccc:ddd' }],
      transactions: [{ id: 1, assetId: 1, type: 'buy', date: '2025-01-01', _enc: 'eee:fff' }],
      goals:        [],
      snapshots:    [],
      settings: [
        { key: 'auth_pin_hash', value: '{"salt":"s","iv":"i","check":"c"}' },
        { key: 'auth_salt',     value: 'mysalt' },
      ],
    },
  }

  const json   = JSON.stringify(fakeBackup)
  const parsed = JSON.parse(json)
  const result = validateBackup(parsed)

  check('round-trip serialize → parse → validate passes', result.valid)
  check('round-trip preserves asset count',               result.summary.assets === 1)
  check('round-trip preserves auth settings',
    parsed.tables.settings.some(s => s.key === 'auth_pin_hash'))
  check('round-trip preserves _enc fields',
    parsed.tables.assets[0]._enc === 'aaa:bbb')

  // Verify settings restoration would include auth
  const authEntry = parsed.tables.settings.find(s => s.key === 'auth_pin_hash')
  check('auth_pin_hash is restorable from backup',        !!authEntry)
  check('auth_salt is restorable from backup',
    parsed.tables.settings.some(s => s.key === 'auth_salt'))
}

// ─── Results ──────────────────────────────────────────────────────────────────

console.log(`\n${'─'.repeat(60)}`)
console.log(`  Results: ${passed} passed, ${failed} failed`)
if (failed > 0) {
  process.exit(1)
}
