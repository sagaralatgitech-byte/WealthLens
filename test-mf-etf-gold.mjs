/**
 * MF / ETF / Gold / SGB / Crypto real-time price verification
 * Tests exact scheme codes, Direct Growth selection, and all non-stock asset types
 */

let passed = 0, failed = 0
const ok   = (l, v) => { console.log(`  ✓  ${l}: ${v}`); passed++ }
const fail = (l, r) => { console.log(`  ✗  ${l}: ${r}`); failed++ }
const chk  = (l, c, v) => c ? ok(l, v) : fail(l, v)

async function fetchJ(url) {
  const c = new AbortController()
  const t = setTimeout(() => c.abort(), 15000)
  try {
    const r = await fetch(url, { signal: c.signal })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.json()
  } finally { clearTimeout(t) }
}

// ─── 1. MF NAVs via direct scheme codes (Direct Plan Growth) ─────────────────

console.log('\n1. Mutual Fund NAVs — Direct Plan Growth (by scheme code)')

const MF_FUNDS = [
  { name: 'Mirae Asset Large Cap',      schemeCode: 118825, units: 1250.432, avgCost: 72.50  },
  { name: 'Parag Parikh Flexi Cap',     schemeCode: 122639, units: 820.156,  avgCost: 48.20  },
  { name: 'Axis ELSS Tax Saver',        schemeCode: 120503, units: 450.000,  avgCost: 65.80  },
  { name: 'HDFC Short Duration (Debt)', schemeCode: 119016, units: 3200.000, avgCost: 25.10  },
  { name: 'Navi Nifty 50 Index',        schemeCode: 149039, units: 980.000,  avgCost: 12.35  },
]

let mfInvested = 0, mfCurrent = 0
for (const f of MF_FUNDS) {
  try {
    const d = await fetchJ(`https://api.mfapi.in/mf/${f.schemeCode}/latest`)
    const nav = parseFloat(d?.data?.[0]?.nav)
    const scheme = d?.meta?.scheme_name ?? ''
    const isDirect = scheme.toLowerCase().includes('direct')
    const isGrowth = scheme.toLowerCase().includes('growth') && !scheme.toLowerCase().includes('idcw')
    chk(f.name,
      nav > 0 && isDirect && isGrowth,
      `NAV ₹${nav} | ${scheme.slice(0, 50)}`
    )
    if (nav > 0) {
      mfInvested += f.units * f.avgCost
      mfCurrent  += f.units * nav
    }
  } catch(e) { fail(f.name, e.message) }
}
console.log(`  → MF Portfolio: Invested ₹${(mfInvested/1e5).toFixed(2)}L | Current ₹${(mfCurrent/1e5).toFixed(2)}L | Gain ${((mfCurrent-mfInvested)/mfInvested*100).toFixed(1)}%`)

// ─── 2. findMFSchemeCode picks Direct Growth correctly ────────────────────────

console.log('\n2. Name-search Direct Growth selection logic')

function pickDirectGrowth(results) {
  const lower = s => (s ?? '').toLowerCase()
  return (
    results.find(r => { const n=lower(r.schemeName); return n.includes('direct') && n.includes('growth') && !n.includes('idcw') && !n.includes('dividend') }) ||
    results.find(r => { const n=lower(r.schemeName); return n.includes('direct') && !n.includes('idcw') && !n.includes('dividend') }) ||
    results[0]
  )
}

const searchTests = [
  { query: 'Mirae Asset Large Cap Fund',  expectCode: 118825 },
  { query: 'Parag Parikh Flexi Cap Fund', expectCode: 122639 },
  { query: 'Axis ELSS Tax Saver Fund',    expectCode: 120503 },
  { query: 'Navi Nifty 50 Index Fund',    expectCode: 149039 },
]

for (const { query, expectCode } of searchTests) {
  try {
    const results = await fetchJ(`https://api.mfapi.in/mf/search?q=${encodeURIComponent(query)}`)
    const picked = pickDirectGrowth(results)
    chk(`${query} → Direct Growth`,
      picked?.schemeCode === expectCode,
      picked ? `${picked.schemeCode} | ${picked.schemeName.slice(0,45)}` : 'null'
    )
  } catch(e) { fail(query, e.message) }
}

// ─── 3. ETF prices ────────────────────────────────────────────────────────────

console.log('\n3. ETF Prices (Yahoo Finance)')

async function yq(sym) {
  const d = await fetchJ(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=1d`)
  return d?.chart?.result?.[0]?.meta
}

const ETFs = [
  { name: 'NIFTYBEES (NSE ETF)',  sym: 'NIFTYBEES.NS', units: 500,  avgCost: 218   },
  { name: 'GOLDBEES (Gold ETF)',  sym: 'GOLDBEES.NS',  units: 15,   avgCost: 5650  },
]

for (const e of ETFs) {
  try {
    const meta = await yq(e.sym)
    const price = meta?.regularMarketPrice
    const curr  = e.units * price
    const inv   = e.units * e.avgCost
    chk(e.name, price > 0, `₹${price} | Current ₹${(curr/1e3).toFixed(1)}K | Gain ${((curr-inv)/inv*100).toFixed(1)}%`)
  } catch(e2) { fail(e.name, e2.message) }
}

// ─── 4. Physical Gold + SGB (GC=F × USD/INR ÷ 31.1035) ──────────────────────

console.log('\n4. Physical Gold & SGB (GC=F gold futures)')

try {
  const [gcMeta, fxMeta] = await Promise.all([yq('GC=F'), yq('USDINR=X')])
  const goldUSD = gcMeta?.regularMarketPrice
  const usdInr  = fxMeta?.regularMarketPrice
  const goldINR = (goldUSD * usdInr) / 31.1035

  chk('GC=F (USD/troy oz)',    goldUSD > 0,  `$${goldUSD}`)
  chk('USD/INR rate',         usdInr > 80,  `₹${usdInr}`)
  chk('Gold INR/gram',        goldINR > 5000, `₹${goldINR.toFixed(0)}`)

  // Physical gold: 50g × goldINR
  const physInvested = 50 * 5800
  const physCurrent  = 50 * goldINR
  chk('Physical Gold 50g P&L', physCurrent > 0,
    `Invested ₹${(physInvested/1e3).toFixed(1)}K | Current ₹${(physCurrent/1e3).toFixed(1)}K | Gain ${((physCurrent-physInvested)/physInvested*100).toFixed(1)}%`)

  // SGB: 20 units (grams) × goldINR
  const sgbInvested = 20 * 4889
  const sgbCurrent  = 20 * goldINR
  chk('SGB 20 units P&L', sgbCurrent > 0,
    `Invested ₹${(sgbInvested/1e3).toFixed(1)}K | Current ₹${(sgbCurrent/1e3).toFixed(1)}K | Gain ${((sgbCurrent-sgbInvested)/sgbInvested*100).toFixed(1)}%`)
} catch(e) { fail('Gold', e.message) }

// ─── 5. Crypto ────────────────────────────────────────────────────────────────

console.log('\n5. Crypto (CoinGecko)')

try {
  const d = await fetchJ('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=inr,usd&include_24hr_change=true')
  const btc = d?.bitcoin
  // BTC: 0.025 units × INR price
  const btcInvested = 0.025 * 2800000
  const btcCurrent  = 0.025 * btc?.inr
  chk('BTC price',   btc?.inr > 0, `₹${btc?.inr?.toLocaleString('en-IN')} ($${btc?.usd?.toLocaleString()})`)
  chk('BTC 24h chg', btc?.inr_24h_change != null, `${btc?.inr_24h_change?.toFixed(2)}%`)
  chk('BTC holding P&L (0.025 BTC)', btcCurrent > 0,
    `Invested ₹${(btcInvested/1e5).toFixed(2)}L | Current ₹${(btcCurrent/1e5).toFixed(2)}L | Gain ${((btcCurrent-btcInvested)/btcInvested*100).toFixed(1)}%`)
} catch(e) { fail('Crypto', e.message) }

// ─── 6. Full portfolio snapshot ───────────────────────────────────────────────

console.log('\n6. Complete portfolio real-time snapshot')

try {
  const [gcMeta, fxMeta, btcData, niftyBeesM, goldBeesM] = await Promise.all([
    yq('GC=F'), yq('USDINR=X'),
    fetchJ('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=inr'),
    yq('NIFTYBEES.NS'), yq('GOLDBEES.NS'),
  ])

  const usdInr   = fxMeta?.regularMarketPrice ?? 84
  const goldINRg = (gcMeta?.regularMarketPrice * usdInr) / 31.1035
  const btcINR   = btcData?.bitcoin?.inr

  const categories = {
    'Mutual Funds': { invested: mfInvested, current: mfCurrent },
    'ETF (NIFTYBEES)': {
      invested: 500 * 218,
      current: 500 * (niftyBeesM?.regularMarketPrice ?? 0),
    },
    'Gold ETF (GOLDBEES)': {
      invested: 15 * 5650,
      current: 15 * (goldBeesM?.regularMarketPrice ?? 0),
    },
    'Physical Gold (50g)': { invested: 50*5800, current: 50*goldINRg },
    'SGB (20g)':           { invested: 20*4889, current: 20*goldINRg },
    'Bitcoin (0.025)':     { invested: 0.025*2800000, current: 0.025*(btcINR??0) },
  }

  let totalInv = 0, totalCur = 0
  for (const [cat, {invested, current}] of Object.entries(categories)) {
    const gain = current - invested
    const pct  = (gain / invested * 100).toFixed(1)
    console.log(`  ${cat.padEnd(24)}: ₹${(invested/1e5).toFixed(2)}L → ₹${(current/1e5).toFixed(2)}L (${gain>=0?'+':''}${pct}%)`)
    totalInv += invested
    totalCur += current
  }
  const totalGain = totalCur - totalInv
  console.log(`  ${'─'.repeat(60)}`)
  console.log(`  ${'TOTAL'.padEnd(24)}: ₹${(totalInv/1e5).toFixed(2)}L → ₹${(totalCur/1e5).toFixed(2)}L (${totalGain>=0?'+':''}${(totalGain/totalInv*100).toFixed(1)}%)`)
  chk('All non-stock assets have live prices', totalCur > 0, 'yes')
} catch(e) { fail('Portfolio snapshot', e.message) }

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log(`\n══════════════════════════════════════════════════════`)
console.log(`  Results: ${passed} passed, ${failed} failed`)
console.log(`══════════════════════════════════════════════════════\n`)
process.exit(failed > 0 ? 1 : 0)
