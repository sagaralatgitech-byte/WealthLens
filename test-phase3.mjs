/**
 * Phase 3 test — verifies the price engine fetches live data
 * for all asset types used in the demo portfolio.
 *
 * Run: node test-phase3.mjs
 * Requires internet connection. Uses same proxy targets as Vite (direct fetch).
 */

const TIMEOUT_MS = 15_000

async function fetchT(url) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const r = await fetch(url, { signal: ctrl.signal })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return await r.json()
  } finally {
    clearTimeout(t)
  }
}

let passed = 0
let failed = 0

function ok(label, value) {
  console.log(`  ✓  ${label}: ${value}`)
  passed++
}

function fail(label, reason) {
  console.log(`  ✗  ${label}: ${reason}`)
  failed++
}

function check(label, condition, value) {
  if (condition) ok(label, value)
  else fail(label, value)
}

// ─── Yahoo Finance ────────────────────────────────────────────────────────────

async function yahooQuote(symbol) {
  const data = await fetchT(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`
  )
  return data?.chart?.result?.[0]?.meta
}

async function yahooBatch(symbols) {
  const joined = symbols.map(encodeURIComponent).join('%2C')
  const data = await fetchT(
    `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${joined}&fields=regularMarketPrice,regularMarketPreviousClose,currency,shortName`
  )
  return data?.quoteResponse?.result ?? []
}

// ─── mfapi.in ────────────────────────────────────────────────────────────────

async function mfNav(isin) {
  const search = await fetchT(`https://api.mfapi.in/mf/search?q=${encodeURIComponent(isin)}`)
  if (!Array.isArray(search) || !search.length) return null
  const code = search[0].schemeCode
  const data = await fetchT(`https://api.mfapi.in/mf/${code}/latest`)
  return { nav: parseFloat(data?.data?.[0]?.nav), scheme: data?.meta?.scheme_name, code }
}

// ─── CoinGecko ───────────────────────────────────────────────────────────────

async function cryptoPrices(ids) {
  return fetchT(
    `https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(',')}&vs_currencies=inr,usd&include_24hr_change=true`
  )
}

// ─── ExchangeRate ─────────────────────────────────────────────────────────────

async function usdInr() {
  const d = await fetchT('https://api.exchangerate-api.com/v4/latest/USD')
  return d?.rates?.INR
}

// ─── Tests ────────────────────────────────────────────────────────────────────

console.log('\n══════════════════════════════════════════════════════')
console.log('  WealthLens Phase 3 — Live Price Engine Test')
console.log('══════════════════════════════════════════════════════\n')

// 1. NSE stocks (Yahoo Finance, parallel v8 calls)
console.log('1. NSE/BSE Stocks (Yahoo Finance v8 parallel)')
try {
  const symbols = ['RELIANCE.NS', 'HDFCBANK.NS', 'INFY.NS', 'TCS.NS', 'WIPRO.NS', 'ASIANPAINT.NS', 'BAJFINANCE.NS']
  const results = await Promise.all(symbols.map(sym =>
    fetchT(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=1d`)
      .then(d => ({ sym, price: d?.chart?.result?.[0]?.meta?.regularMarketPrice }))
      .catch(() => ({ sym, price: null }))
  ))
  for (const { sym, price } of results) {
    check(sym, price > 0, price ? `₹${price}` : 'missing')
  }
} catch (e) { fail('NSE batch', e.message) }

// 2. NSE ETF
console.log('\n2. Indian ETF (Yahoo Finance)')
try {
  const meta = await yahooQuote('NIFTYBEES.NS')
  check('NIFTYBEES.NS', meta?.regularMarketPrice > 0, meta ? `₹${meta.regularMarketPrice}` : 'null')
} catch (e) { fail('NIFTYBEES.NS', e.message) }

// 3. US Stocks
console.log('\n3. US Stocks (Yahoo Finance v8 parallel)')
try {
  const results = await Promise.all(['AAPL', 'MSFT'].map(sym =>
    fetchT(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=1d`)
      .then(d => ({ sym, price: d?.chart?.result?.[0]?.meta?.regularMarketPrice, currency: d?.chart?.result?.[0]?.meta?.currency }))
      .catch(() => ({ sym, price: null }))
  ))
  for (const { sym, price, currency } of results) {
    check(sym, price > 0, price ? `${currency ?? '$'}${price}` : 'missing')
  }
} catch (e) { fail('US Stocks', e.message) }

// 4. Mutual Funds (mfapi.in) — search by fund name (ISIN not supported by mfapi search)
console.log('\n4. Mutual Fund NAVs (mfapi.in — name search)')
const mfTests = [
  { name: 'Mirae Asset Large Cap Fund' },
  { name: 'Parag Parikh Flexi Cap Fund' },
  { name: 'Axis ELSS Tax Saver Fund' },
  { name: 'HDFC Short Duration Fund' },
  { name: 'Navi Nifty 50 Index Fund' },
]

async function mfNavByName(name) {
  const search = await fetchT(`https://api.mfapi.in/mf/search?q=${encodeURIComponent(name)}`)
  if (!Array.isArray(search) || !search.length) return null
  const code = search[0].schemeCode
  const data = await fetchT(`https://api.mfapi.in/mf/${code}/latest`)
  return { nav: parseFloat(data?.data?.[0]?.nav), scheme: data?.meta?.scheme_name, code }
}

for (const { name } of mfTests) {
  try {
    const result = await mfNavByName(name)
    check(name, result?.nav > 0, result ? `NAV ₹${result.nav} (${result.scheme ?? ''})` : 'null')
  } catch (e) { fail(name, e.message) }
}

// 5. Gold (Yahoo Finance GC=F)
console.log('\n5. Gold Price (Yahoo Finance GC=F)')
try {
  const meta = await yahooQuote('GC=F')
  check('GC=F (USD/troy oz)', meta?.regularMarketPrice > 0, meta ? `$${meta.regularMarketPrice}` : 'null')

  // Fetch USD/INR for gold-in-INR calculation
  let rate = 84
  try {
    const q = await yahooQuote('USDINR=X')
    rate = q?.regularMarketPrice ?? 84
  } catch {}
  const goldINRperGram = (meta?.regularMarketPrice * rate) / 31.1035
  check('Gold INR/gram', goldINRperGram > 0, `₹${goldINRperGram?.toFixed(0)}`)
} catch (e) { fail('Gold GC=F', e.message) }

// 6. Gold ETF
console.log('\n6. Gold ETF (Yahoo Finance)')
try {
  const meta = await yahooQuote('GOLDBEES.NS')
  check('GOLDBEES.NS', meta?.regularMarketPrice > 0, meta ? `₹${meta.regularMarketPrice}` : 'null')
} catch (e) { fail('GOLDBEES.NS', e.message) }

// 7. Crypto (CoinGecko)
console.log('\n7. Crypto (CoinGecko)')
try {
  const data = await cryptoPrices(['bitcoin'])
  const btc = data?.bitcoin
  check('BTC/INR', btc?.inr > 0, btc ? `₹${btc.inr.toLocaleString('en-IN')} (${btc.inr_24h_change?.toFixed(2)}% 24h)` : 'null')
} catch (e) { fail('BTC CoinGecko', e.message) }

// 8. USD/INR (Yahoo Finance + ExchangeRate fallback)
console.log('\n8. USD/INR Exchange Rate')
try {
  const meta = await yahooQuote('USDINR=X')
  check('Yahoo USDINR=X', meta?.regularMarketPrice > 80, `₹${meta?.regularMarketPrice}`)
} catch (e) {
  fail('Yahoo USDINR=X', e.message)
  try {
    const rate = await usdInr()
    check('ExchangeRate-API fallback', rate > 80, `₹${rate}`)
  } catch (e2) { fail('ExchangeRate-API', e2.message) }
}

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log('\n══════════════════════════════════════════════════════')
console.log(`  Results: ${passed} passed, ${failed} failed`)
console.log('══════════════════════════════════════════════════════\n')

// Portfolio value estimation (demo)
console.log('── Demo Portfolio P&L Snapshot (approximate) ────────')
try {
  const allSymbols = ['RELIANCE.NS', 'HDFCBANK.NS', 'INFY.NS', 'TCS.NS', 'WIPRO.NS', 'ASIANPAINT.NS', 'BAJFINANCE.NS', 'NIFTYBEES.NS', 'AAPL', 'MSFT']
  const allQuotes = await Promise.all(allSymbols.map(sym =>
    fetchT(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=1d`)
      .then(d => ({ sym, price: d?.chart?.result?.[0]?.meta?.regularMarketPrice }))
      .catch(() => ({ sym, price: null }))
  ))
  const nseMap = new Map(allQuotes.filter(q => q.sym.endsWith('.NS')).map(q => [q.sym, q.price]))
  const usMap  = new Map(allQuotes.filter(q => !q.sym.endsWith('.NS')).map(q => [q.sym, q.price]))

  let usdInrRate = 84
  try { const meta = await yahooQuote('USDINR=X'); usdInrRate = meta?.regularMarketPrice ?? 84 } catch {}

  const HOLDINGS = [
    { sym: 'RELIANCE.NS', units: 50,   cost: 2450  },
    { sym: 'HDFCBANK.NS', units: 80,   cost: 1580  },
    { sym: 'INFY.NS',     units: 120,  cost: 1320  },
    { sym: 'TCS.NS',      units: 30,   cost: 3380  },
    { sym: 'WIPRO.NS',    units: 200,  cost: 425   },
    { sym: 'ASIANPAINT.NS', units: 25, cost: 3100  },
    { sym: 'BAJFINANCE.NS', units: 20, cost: 6500  },
    { sym: 'NIFTYBEES.NS',  units: 500,cost: 218   },
  ]

  let equityInvested = 0, equityCurrent = 0
  for (const { sym, units, cost } of HOLDINGS) {
    const price = nseMap.get(sym)
    if (!price) continue
    equityInvested += units * cost
    equityCurrent  += units * price
  }

  // US stocks — avg cost is in USD
  const USHOLDINGS = [
    { sym: 'AAPL', units: 5, cost: 145 },
    { sym: 'MSFT', units: 3, cost: 310 },
  ]
  let usInvested = 0, usCurrent = 0
  for (const { sym, units, cost } of USHOLDINGS) {
    const price = usMap.get(sym)
    if (!price) continue
    usInvested += units * cost * usdInrRate
    usCurrent  += units * price * usdInrRate
  }

  const totalInvested = equityInvested + usInvested
  const totalCurrent  = equityCurrent  + usCurrent
  const gain = totalCurrent - totalInvested
  const gainPct = (gain / totalInvested) * 100

  console.log(`  NSE/BSE Equity invested:  ₹${(equityInvested / 1e5).toFixed(2)}L`)
  console.log(`  NSE/BSE Equity current:   ₹${(equityCurrent / 1e5).toFixed(2)}L`)
  console.log(`  US Stocks invested (INR):  ₹${(usInvested / 1e5).toFixed(2)}L`)
  console.log(`  US Stocks current (INR):   ₹${(usCurrent / 1e5).toFixed(2)}L`)
  console.log(`  Combined Equity Gain:      ₹${(gain / 1e5).toFixed(2)}L (${gainPct >= 0 ? '+' : ''}${gainPct.toFixed(1)}%)`)
  console.log(`  USD/INR rate used:         ₹${usdInrRate?.toFixed(2)}`)
} catch (e) {
  console.log('  Snapshot skipped:', e.message)
}

console.log('')
process.exit(failed > 0 ? 1 : 0)
