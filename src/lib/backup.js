/**
 * WealthLens Backup & Restore
 *
 * Backup format (JSON):
 * {
 *   version: 1,
 *   app: "WealthLens",
 *   exportedAt: "<ISO string>",
 *   tables: {
 *     assets: [...raw encrypted records],
 *     holdings: [...],
 *     transactions: [...],
 *     goals: [...],
 *     snapshots: [...],
 *     settings: [...],   // includes auth_pin_hash + auth_salt
 *   }
 * }
 *
 * Records are stored as-is (already AES-256-GCM encrypted blobs).
 * prices_cache is excluded — it is ephemeral and re-fetched on next load.
 *
 * Restore replaces ALL local data and auth settings, then forces re-lock
 * so the user must enter the backup's PIN to unlock.
 */

import db from '@/lib/db'

export const BACKUP_VERSION = 1
const BACKUP_TABLES = ['assets', 'holdings', 'transactions', 'goals', 'snapshots']

// ─── Export ───────────────────────────────────────────────────────────────────

/**
 * Collect all encrypted records from IndexedDB and return a backup object.
 * @returns {Promise<object>} backup payload
 */
export async function exportBackup() {
  const tables = {}
  await Promise.all(
    BACKUP_TABLES.map(async (name) => {
      tables[name] = await db[name].toArray()
    })
  )
  // Include auth + settings rows so restore is self-contained
  tables.settings = await db.settings.toArray()

  return {
    version:    BACKUP_VERSION,
    app:        'WealthLens',
    exportedAt: new Date().toISOString(),
    tables,
  }
}

/**
 * Trigger a browser download of the backup JSON.
 * @param {object} backupData — result of exportBackup()
 */
export function downloadBackup(backupData) {
  const json = JSON.stringify(backupData, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href     = url
  a.download = `wealthlens-backup-${new Date().toISOString().split('T')[0]}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// ─── Validate ─────────────────────────────────────────────────────────────────

/**
 * Validate a parsed backup object without touching IndexedDB.
 * @returns {{ valid: boolean, error?: string, summary?: object }}
 */
export function validateBackup(data) {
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

// ─── Restore ──────────────────────────────────────────────────────────────────

/**
 * Replace all local IndexedDB data with backup data.
 * After this call the vault is effectively locked (session key no longer
 * matches the restored auth settings), so the caller must trigger a re-lock.
 *
 * @param {object} backupData — validated backup payload
 */
export async function importBackup(backupData) {
  const { tables } = backupData

  // 1. Clear all tables (except prices_cache — irrelevant)
  await Promise.all([
    db.assets.clear(),
    db.holdings.clear(),
    db.transactions.clear(),
    db.goals.clear(),
    db.snapshots.clear(),
    db.prices_cache.clear(),
    db.settings.clear(),
  ])

  // 2. Restore each data table preserving original IDs
  await Promise.all(
    BACKUP_TABLES.map(async (name) => {
      const rows = tables[name]
      if (rows?.length) await db[name].bulkPut(rows)
    })
  )

  // 3. Restore settings (auth_pin_hash, auth_salt, etc.)
  if (tables.settings?.length) {
    await db.settings.bulkPut(tables.settings)
  }
}
