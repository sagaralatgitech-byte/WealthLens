import Dexie from 'dexie'

/**
 * WealthLens IndexedDB schema via Dexie.js
 * All records are stored encrypted (see crypto.js).
 * Dexie only indexes on _id and non-sensitive keys to allow queries;
 * the full record blob is AES-256-GCM encrypted.
 */
export const db = new Dexie('WealthLensDB')

db.version(1).stores({
  // Asset definitions: stocks, MFs, FDs, gold, real estate, crypto, etc.
  assets: '++id, type, isin, ticker, name',

  // Holdings: units/quantity owned for each asset
  holdings: '++id, assetId, purchaseDate',

  // All buy/sell/dividend/interest/sip transactions
  transactions: '++id, assetId, type, date',

  // Financial goals (retirement, house, emergency fund, etc.)
  goals: '++id, name, targetDate',

  // Daily/monthly net worth snapshots
  snapshots: '++id, date',

  // Live price cache — keyed by ticker or ISIN
  prices_cache: 'key, updatedAt',

  // App settings (key-value pairs, some encrypted)
  settings: 'key',
})

/**
 * Helper: get a setting value by key
 */
export async function getSetting(key) {
  const row = await db.settings.get(key)
  return row ? row.value : null
}

/**
 * Helper: set a setting value by key
 */
export async function setSetting(key, value) {
  await db.settings.put({ key, value })
}

/**
 * Helper: delete a setting value by key
 */
export async function deleteSetting(key) {
  await db.settings.delete(key)
}

export default db
