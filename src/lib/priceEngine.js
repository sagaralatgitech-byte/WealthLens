/**
 * Price Engine — fetches live prices from free public APIs via Vite proxy.
 *
 * Sources:
 *   Yahoo Finance  → NSE/BSE stocks, ETFs, US stocks, gold futures, USD/INR
 *   mfapi.in       → Indian Mutual Fund NAVs (by ISIN or scheme code)
 *   CoinGecko      → Cryptocurrency prices in INR + USD
 *   ExchangeRate   → USD → INR fallback rate
 *
 * All calls go through /api/* proxy routes (see vite.config.js).
 * Returns null on any failure — callers must handle gracefully.
 */

const TIMEOUT_MS = 10_000

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(url, { ...options, signal: controller.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

// ─── Yahoo Finance ─────────────────────────────────────────────────────────────

/**
 * Fetch a single Yahoo Finance quote.
 * Returns { price, prevClose, change, changePct, currency, name } or null.
 */
export async function fetchYahooQuote(symbol) {
  try {
    const data = await fetchWithTimeout(
      `/api/yahoo/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`
    )
    const meta = data?.chart?.result?.[0]?.meta
    if (!meta) return null
    const price = meta.regularMarketPrice
    const prevClose = meta.chartPreviousClose ?? meta.previousClose ?? price
    const change = price - prevClose
    const changePct = prevClose ? (change / prevClose) * 100 : 0
    return {
      price,
      prevClose,
      change,
      changePct,
      currency: meta.currency ?? 'INR',
      name: meta.shortName ?? symbol,
      source: 'yahoo',
    }
  } catch {
    return null
  }
}

/**
 * Batch-fetch multiple Yahoo symbols using parallel v8/chart calls.
 * Returns Map<symbol, quoteData> — missing symbols are absent from the map.
 *
 * Note: Yahoo Finance v7/quote now requires authentication (HTTP 401).
 * We use v8/chart (same endpoint as fetchYahooQuote) with concurrency.
 */
export async function fetchYahooBatch(symbols) {
  const result = new Map()
  if (!symbols.length) return result
  await Promise.all(symbols.map(async (symbol) => {
    const q = await fetchYahooQuote(symbol)
    if (q) result.set(symbol, q)
  }))
  return result
}

// ─── USD / INR exchange rate ───────────────────────────────────────────────────

/** Returns current USD→INR rate, or 84 as a safe fallback. */
export async function fetchUSDINR() {
  // Try Yahoo Finance first (USDINR=X)
  const q = await fetchYahooQuote('USDINR=X')
  if (q?.price) return q.price

  // Fallback: ExchangeRate-API (free, no key needed)
  try {
    const data = await fetchWithTimeout('/api/exchangerate/v4/latest/USD')
    return data?.rates?.INR ?? 84
  } catch {
    return 84
  }
}

// ─── Gold price ────────────────────────────────────────────────────────────────

/**
 * Returns current gold price in INR per gram.
 * Uses Yahoo Finance GC=F (gold futures, USD/troy oz) + USD/INR.
 */
export async function fetchGoldPriceINR(usdInrRate) {
  const q = await fetchYahooQuote('GC=F')
  if (!q?.price) return null
  const rate = usdInrRate ?? (await fetchUSDINR())
  // GC=F is in USD per troy oz; 1 troy oz = 31.1035 grams
  return (q.price * rate) / 31.1035
}

// ─── Mutual Fund NAVs (mfapi.in) ───────────────────────────────────────────────

/**
 * Search mfapi.in by fund name and pick the Direct Plan – Growth scheme.
 * Priority: Direct + Growth (no IDCW/Dividend) → Direct (any) → first result.
 * Returns schemeCode or null.
 */
export async function findMFSchemeCode(query) {
  try {
    const data = await fetchWithTimeout(
      `/api/mfapi/mf/search?q=${encodeURIComponent(query)}`
    )
    if (!Array.isArray(data) || !data.length) return null

    const lower = (s) => (s ?? '').toLowerCase()
    const q = lower(query)

    // Score each result — prefer: query words present > direct > growth > not IDCW
    function score(r) {
      const n = lower(r.schemeName)
      let s = 0
      // Each significant query word that appears in the scheme name adds points
      const queryWords = q.split(/\s+/).filter(w => w.length > 3)
      for (const w of queryWords) { s += n.includes(w) ? 2 : -10 }
      if (n.includes('direct'))  s += 4
      if (n.includes('growth'))  s += 3
      if (n.includes('idcw'))    s -= 5
      if (n.includes('dividend'))s -= 5
      if (n.includes('regular')) s -= 2
      if (n.includes('next'))    s -= 3  // avoid "nifty next 50" when querying "nifty 50"
      return s
    }

    const sorted = [...data].sort((a, b) => score(b) - score(a))
    return sorted[0].schemeCode
  } catch {
    return null
  }
}

/**
 * Fetch latest NAV for a mutual fund.
 * Accepts schemeCode directly, or falls back to ISIN/name search.
 * Returns { nav, date, schemeName } or null.
 */
export async function fetchMFNav(schemeCode, fallbackQuery) {
  // Resolve scheme code if not provided
  let code = schemeCode
  if (!code && fallbackQuery) {
    code = await findMFSchemeCode(fallbackQuery)
  }
  if (!code) return null

  try {
    const data = await fetchWithTimeout(`/api/mfapi/mf/${code}/latest`)
    const latest = data?.data?.[0]
    if (!latest) return null
    return {
      nav: parseFloat(latest.nav),
      date: latest.date,
      schemeName: data.meta?.scheme_name,
      schemeCode: code,
      source: 'mfapi',
    }
  } catch {
    return null
  }
}

// ─── CoinGecko (Crypto) ────────────────────────────────────────────────────────

/** Map of common ticker symbols → CoinGecko IDs */
export const COINGECKO_ID_MAP = {
  BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana', BNB: 'binancecoin',
  XRP: 'ripple', ADA: 'cardano', DOGE: 'dogecoin', MATIC: 'matic-network',
  DOT: 'polkadot', LINK: 'chainlink', AVAX: 'avalanche-2', UNI: 'uniswap',
  SHIB: 'shiba-inu', LTC: 'litecoin', ATOM: 'cosmos', NEAR: 'near',
  APT: 'aptos', SUI: 'sui', INJ: 'injective-protocol', TRX: 'tron',
  USDT: 'tether', USDC: 'usd-coin',
}

/**
 * Fetch prices for multiple crypto tickers.
 * Returns Map<ticker, { priceINR, priceUSD, changePct24h }>.
 */
export async function fetchCryptoPrices(tickers) {
  const result = new Map()
  if (!tickers.length) return result

  const ids = tickers
    .map(t => COINGECKO_ID_MAP[t.toUpperCase()] ?? t.toLowerCase())
    .filter(Boolean)
    .join(',')

  try {
    const data = await fetchWithTimeout(
      `/api/coingecko/api/v3/simple/price?ids=${ids}&vs_currencies=inr,usd&include_24hr_change=true`
    )
    for (const ticker of tickers) {
      const id = COINGECKO_ID_MAP[ticker.toUpperCase()] ?? ticker.toLowerCase()
      const coin = data?.[id]
      if (!coin) continue
      result.set(ticker.toUpperCase(), {
        price: coin.inr,
        priceUSD: coin.usd,
        changePct: coin.inr_24h_change ?? 0,
        currency: 'INR',
        source: 'coingecko',
      })
    }
  } catch {
    // returns empty map
  }
  return result
}

// ─── Market Indices ────────────────────────────────────────────────────────────

export async function fetchMarketIndices() {
  const symbols = ['^NSEI', '^BSESN', '^GSPC']   // Nifty50, Sensex, S&P500
  const quotes = await fetchYahooBatch(symbols)
  return {
    nifty50: quotes.get('^NSEI') ?? null,
    sensex: quotes.get('^BSESN') ?? null,
    sp500: quotes.get('^GSPC') ?? null,
  }
}
