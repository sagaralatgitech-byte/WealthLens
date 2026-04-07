/**
 * Price Store — Zustand store that fetches, caches, and serves live asset prices.
 *
 * Keys in prices Map: assetId (number)
 * Each entry: { price, currency, changePct, updatedAt, source, name? }
 *
 * Price sources and TTLs:
 *   Yahoo Finance  → 15 min (stocks, ETFs, gold ETF, US stocks)
 *   CoinGecko      → 15 min (crypto)
 *   mfapi.in       → 24 h  (mutual fund NAVs)
 *   Gold (GC=F)    → 15 min (physical gold + SGB)
 *   USD/INR        → 15 min (forex, used for gold + US stocks)
 */

import { create } from 'zustand'
import db from '@/lib/db'
import {
  fetchYahooBatch, fetchYahooQuote,
  fetchMFNav, fetchCryptoPrices,
  fetchGoldPriceINR, fetchUSDINR,
} from '@/lib/priceEngine'
import { ASSET_SUBTYPES } from '@/lib/constants'
import { computeCurrentValue } from '@/lib/portfolio'
import { useAssetStore } from '@/stores/assetStore'

const STOCK_TTL_MS = 15 * 60 * 1_000    // 15 minutes
const MF_TTL_MS    = 24 * 60 * 60 * 1_000  // 24 hours

const YAHOO_SUBTYPES = new Set([
  ASSET_SUBTYPES.STOCK_NSE_BSE,
  ASSET_SUBTYPES.STOCK_US,
  ASSET_SUBTYPES.ETF,
  ASSET_SUBTYPES.GOLD_ETF,
])

const MF_SUBTYPES = new Set([
  ASSET_SUBTYPES.MF_EQUITY,
  ASSET_SUBTYPES.MF_DEBT,
  ASSET_SUBTYPES.MF_HYBRID,
  ASSET_SUBTYPES.MF_ELSS,
  ASSET_SUBTYPES.MF_INDEX,
  ASSET_SUBTYPES.LIQUID_FUND,
])

const GOLD_SUBTYPES = new Set([
  ASSET_SUBTYPES.GOLD_PHYSICAL,
  ASSET_SUBTYPES.SGB,
])

/** Build the Yahoo Finance symbol for an asset. Returns null if not applicable. */
function toYahooSymbol(asset) {
  if (!asset.ticker) return null
  if (asset.subtype === ASSET_SUBTYPES.STOCK_US) return asset.ticker
  // NSE-listed: append .NS
  return `${asset.ticker}.NS`
}

function isStale(updatedAt, ttl) {
  return !updatedAt || Date.now() - updatedAt > ttl
}

export const usePriceStore = create((set, get) => ({
  /** Map<assetId, priceEntry> */
  prices: new Map(),
  usdInrRate: null,
  refreshing: false,
  lastRefresh: null,
  /** { yahoo, mf, crypto, gold, forex } — null means OK, string means error message */
  errors: {},

  // ── Load cached prices from IndexedDB on startup ─────────────────────────────
  loadCache: async () => {
    try {
      const rows = await db.prices_cache.toArray()
      const prices = new Map()
      let usdInrRate = null
      for (const row of rows) {
        if (row.key === '__usdInr') {
          usdInrRate = row.data?.rate ?? null
        } else {
          prices.set(Number(row.key), row.data)
        }
      }
      set({ prices, usdInrRate })
    } catch {
      // Cache read failure is non-fatal
    }
  },

  // ── Fetch all live prices for the given asset list ───────────────────────────
  fetchAllPrices: async (assets) => {
    if (get().refreshing) return
    set({ refreshing: true, errors: {} })

    const prices = new Map(get().prices)
    const errors = {}

    // 1. USD / INR rate — needed for gold and US stock P&L
    let usdInrRate = get().usdInrRate ?? 84
    try {
      usdInrRate = await fetchUSDINR()
      await db.prices_cache.put({ key: '__usdInr', data: { rate: usdInrRate }, updatedAt: Date.now() })
      set({ usdInrRate })
    } catch (e) {
      errors.forex = e.message
    }

    // Group assets by data source
    const yahooAssets  = assets.filter(a => YAHOO_SUBTYPES.has(a.subtype) && a.ticker)
    const mfAssets     = assets.filter(a => MF_SUBTYPES.has(a.subtype))
    const cryptoAssets = assets.filter(a => a.subtype === ASSET_SUBTYPES.CRYPTO && a.ticker)
    const goldAssets   = assets.filter(a => GOLD_SUBTYPES.has(a.subtype))

    // 2. Yahoo Finance batch (stocks + ETFs + US stocks + Gold ETF)
    if (yahooAssets.length) {
      try {
        const symbolToId = new Map(
          yahooAssets
            .map(a => [toYahooSymbol(a), a.id])
            .filter(([sym]) => sym != null)
        )
        const symbols = [...symbolToId.keys()]
        const batch = await fetchYahooBatch(symbols)

        for (const [sym, data] of batch) {
          const assetId = symbolToId.get(sym)
          if (assetId != null) {
            prices.set(assetId, { ...data, updatedAt: Date.now() })
          }
        }
      } catch (e) {
        errors.yahoo = e.message
      }
    }

    // 3. Mutual Fund NAVs (mfapi.in) — parallel
    //    Uses schemeCode stored on asset (most reliable), falls back to name search
    //    with Direct Plan Growth selection logic.
    if (mfAssets.length) {
      const failed = []
      await Promise.all(mfAssets.map(async (a) => {
        try {
          const cached = prices.get(a.id)
          if (cached && !isStale(cached.updatedAt, MF_TTL_MS)) return

          // Use stored schemeCode if available, else search by name (Direct Growth)
          const nav = await fetchMFNav(a.schemeCode ?? null, a.name)
          if (nav) {
            prices.set(a.id, {
              price: nav.nav,
              currency: 'INR',
              changePct: 0,
              name: nav.schemeName ?? a.name,
              source: 'mfapi',
              navDate: nav.date,
              updatedAt: Date.now(),
            })
          } else {
            failed.push(a.name)
          }
        } catch {
          failed.push(a.name)
        }
      }))
      if (failed.length) errors.mf = `NAV fetch failed: ${failed.join(', ')}`
    }

    // 4. Crypto (CoinGecko)
    if (cryptoAssets.length) {
      try {
        const tickers = cryptoAssets.map(a => a.ticker)
        const cryptoMap = await fetchCryptoPrices(tickers)
        for (const a of cryptoAssets) {
          const data = cryptoMap.get(a.ticker.toUpperCase())
          if (data) prices.set(a.id, { ...data, updatedAt: Date.now() })
        }
      } catch (e) {
        errors.crypto = e.message
      }
    }

    // 5. Gold price in INR/gram (for physical gold + SGB)
    if (goldAssets.length) {
      try {
        const goldPriceINR = await fetchGoldPriceINR(usdInrRate)
        if (goldPriceINR) {
          const now = Date.now()
          for (const a of goldAssets) {
            prices.set(a.id, {
              price: goldPriceINR,
              currency: 'INR',
              changePct: 0,
              name: 'Gold (INR/g)',
              source: 'yahoo_gc',
              updatedAt: now,
            })
          }
        }
      } catch (e) {
        errors.gold = e.message
      }
    }

    // Persist updated prices to IndexedDB cache + save net worth snapshot
    try {
      await Promise.all(
        [...prices.entries()].map(([assetId, data]) =>
          db.prices_cache.put({ key: String(assetId), data, updatedAt: data.updatedAt })
        )
      )
    } catch {
      // Cache write failure is non-fatal
    }

    // Save daily net worth snapshot
    try {
      const { assets, holdings } = useAssetStore.getState()
      if (assets.length > 0) {
        const holdingsMap = new Map(holdings.map(h => [h.assetId, h]))
        let totalNetWorth = 0
        let totalInvested = 0
        for (const asset of assets) {
          const holding = holdingsMap.get(asset.id)
          if (!holding) continue
          const priceData = prices.get(asset.id)
          const { currentValue, investedValue } = computeCurrentValue(asset, holding, priceData, usdInrRate)
          totalNetWorth += currentValue
          totalInvested += investedValue
        }
        const today = new Date().toISOString().split('T')[0]
        const existing = await db.snapshots.where('date').equals(today).first()
        const snap = { date: today, netWorth: Math.round(totalNetWorth), invested: Math.round(totalInvested) }
        if (existing) {
          await db.snapshots.update(existing.id, snap)
        } else {
          await db.snapshots.add(snap)
        }
      }
    } catch {
      // Snapshot write failure is non-fatal
    }

    set({ prices, refreshing: false, lastRefresh: Date.now(), errors })
  },

  getPriceForAsset: (assetId) => get().prices.get(assetId) ?? null,
}))
