import { create } from 'zustand'
import db from '@/lib/db'
import { encryptRecord, decryptRecord } from '@/lib/crypto'
import { getCategoryForSubtype, computeInvestedValue, ASSET_CATEGORIES } from '@/lib/constants'

// Index fields kept plain for Dexie queries (not encrypted)
const ASSET_INDEX_FIELDS = ['type', 'isin', 'ticker', 'name', 'schemeCode']
const HOLDING_INDEX_FIELDS = ['assetId', 'purchaseDate']
const TX_INDEX_FIELDS = ['assetId', 'type', 'date']

export const useAssetStore = create((set, get) => ({
  assets: [],       // decrypted asset records
  holdings: [],     // decrypted holding records
  transactions: [], // decrypted transaction records
  loading: false,
  error: null,

  // ── Load all data ────────────────────────────────────────────────────────────
  loadAll: async () => {
    set({ loading: true, error: null })
    try {
      const [rawAssets, rawHoldings, rawTxs] = await Promise.all([
        db.assets.toArray(),
        db.holdings.toArray(),
        db.transactions.toArray(),
      ])
      const [assets, holdings, transactions] = await Promise.all([
        Promise.all(rawAssets.map(decryptRecord)),
        Promise.all(rawHoldings.map(decryptRecord)),
        Promise.all(rawTxs.map(decryptRecord)),
      ])
      set({ assets, holdings, transactions, loading: false })
    } catch (err) {
      set({ error: err.message, loading: false })
    }
  },

  // ── Add Asset + initial holding ──────────────────────────────────────────────
  addAsset: async (assetData, holdingData) => {
    try {
      await get()._writeAsset(assetData, holdingData)
      await get().loadAll()
    } catch (err) {
      set({ error: err.message })
      throw err
    }
  },

  // ── Internal: write one asset+holding without triggering loadAll ─────────────
  _writeAsset: async (assetData, holdingData) => {
    const category = getCategoryForSubtype(assetData.subtype)
    const fullAsset = { ...assetData, category }
    const encAsset = await encryptRecord(fullAsset, ASSET_INDEX_FIELDS)
    const assetId = await db.assets.add(encAsset)

    const fullHolding = {
      ...holdingData,
      assetId,
      purchaseDate: holdingData.purchase_date || holdingData.purchaseDate || null,
    }

    if (holdingData.avg_cost) {
      const txData = {
        assetId,
        type: 'buy',
        date: holdingData.purchase_date || new Date().toISOString().split('T')[0],
        units: holdingData.units || null,
        price: holdingData.avg_cost,
        amount: computeInvestedValue(holdingData),
        notes: 'Initial holding entry',
      }
      const [encHolding, encTx] = await Promise.all([
        encryptRecord(fullHolding, HOLDING_INDEX_FIELDS),
        encryptRecord(txData, TX_INDEX_FIELDS),
      ])
      await Promise.all([db.holdings.add(encHolding), db.transactions.add(encTx)])
    } else {
      const encHolding = await encryptRecord(fullHolding, HOLDING_INDEX_FIELDS)
      await db.holdings.add(encHolding)
    }
    return assetId
  },

  // ── Update Asset ─────────────────────────────────────────────────────────────
  updateAsset: async (id, assetData) => {
    try {
      const existing = await db.assets.get(id)
      if (!existing) throw new Error('Asset not found')
      const category = getCategoryForSubtype(assetData.subtype)
      const fullAsset = { ...assetData, category }
      const encAsset = await encryptRecord({ id, ...fullAsset }, ASSET_INDEX_FIELDS)
      await db.assets.put(encAsset)
      await get().loadAll()
    } catch (err) {
      set({ error: err.message })
      throw err
    }
  },

  // ── Update Holding (e.g. after price/balance update) ────────────────────────
  updateHolding: async (id, holdingData) => {
    try {
      const existing = await db.holdings.get(id)
      if (!existing) throw new Error('Holding not found')
      const merged = { ...existing, ...holdingData }
      const encHolding = await encryptRecord(merged, HOLDING_INDEX_FIELDS)
      await db.holdings.put(encHolding)
      await get().loadAll()
    } catch (err) {
      set({ error: err.message })
      throw err
    }
  },

  // ── Delete Asset + all its holdings + transactions ───────────────────────────
  deleteAsset: async (assetId) => {
    try {
      await db.transaction('rw', db.assets, db.holdings, db.transactions, async () => {
        await db.assets.delete(assetId)
        const holdingIds = (await db.holdings.where('assetId').equals(assetId).toArray()).map(h => h.id)
        await db.holdings.bulkDelete(holdingIds)
        const txIds = (await db.transactions.where('assetId').equals(assetId).toArray()).map(t => t.id)
        await db.transactions.bulkDelete(txIds)
      })
      await get().loadAll()
    } catch (err) {
      set({ error: err.message })
      throw err
    }
  },

  // ── Add Transaction ──────────────────────────────────────────────────────────
  addTransaction: async (txData) => {
    try {
      const encTx = await encryptRecord(txData, TX_INDEX_FIELDS)
      await db.transactions.add(encTx)

      // If buy/sell, update holding units
      if (txData.type === 'buy' || txData.type === 'sip') {
        await get()._adjustHolding(txData.assetId, txData.units, txData.price, 'add')
      } else if (txData.type === 'sell' || txData.type === 'withdrawal') {
        await get()._adjustHolding(txData.assetId, txData.units, txData.price, 'subtract')
      }

      await get().loadAll()
    } catch (err) {
      set({ error: err.message })
      throw err
    }
  },

  // ── Internal: adjust holding units after transaction ─────────────────────────
  _adjustHolding: async (assetId, units, price, direction) => {
    if (!units || units <= 0) return
    const rawHolding = await db.holdings.where('assetId').equals(assetId).first()
    if (!rawHolding) return
    const holding = await decryptRecord(rawHolding)
    const currentUnits = holding.units || 0
    const currentAvgCost = holding.avg_cost || 0

    let newUnits, newAvgCost
    if (direction === 'add') {
      newUnits = currentUnits + units
      // Weighted average cost
      newAvgCost = ((currentUnits * currentAvgCost) + (units * price)) / newUnits
    } else {
      newUnits = Math.max(0, currentUnits - units)
      newAvgCost = currentAvgCost // avg cost doesn't change on sell
    }

    const updated = { ...holding, units: newUnits, avg_cost: newAvgCost }
    const encHolding = await encryptRecord(updated, HOLDING_INDEX_FIELDS)
    await db.holdings.put(encHolding)
  },

  // ── Computed selectors ────────────────────────────────────────────────────────
  getHoldingForAsset: (assetId) => {
    return get().holdings.find(h => h.assetId === assetId)
  },

  getTransactionsForAsset: (assetId) => {
    return get().transactions
      .filter(t => t.assetId === assetId)
      .sort((a, b) => new Date(b.date) - new Date(a.date))
  },

  getAssetsByCategory: (category) => {
    return get().assets.filter(a => a.category === category)
  },

  // ── Portfolio summary ─────────────────────────────────────────────────────────
  getPortfolioSummary: () => {
    const { assets, holdings } = get()
    let totalInvested = 0
    const byCategory = {}

    for (const cat of Object.values(ASSET_CATEGORIES)) {
      byCategory[cat] = { invested: 0, count: 0 }
    }

    for (const asset of assets) {
      const holding = holdings.find(h => h.assetId === asset.id)
      if (!holding) continue
      const invested = computeInvestedValue(holding)
      totalInvested += invested
      if (byCategory[asset.category]) {
        byCategory[asset.category].invested += invested
        byCategory[asset.category].count += 1
      }
    }

    return { totalInvested, byCategory, totalAssets: assets.length }
  },

  clearError: () => set({ error: null }),
}))
