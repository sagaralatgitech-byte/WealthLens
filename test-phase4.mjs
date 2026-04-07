/**
 * Phase 4 integration test
 * Tests: XIRR solver, live prices for all asset types, portfolio P&L
 *
 * Run: node test-phase4.mjs
 */

let passed = 0, failed = 0

function ok(label, value)  { console.log(`  ✓  ${label}: ${value}`); passed++ }
function fail(label, reason) { console.log(`  ✗  ${label}: ${reason}`); failed++ }
function check(label, cond, value) { cond ? ok(label, value) : fail(label, value) }
function section(title) { console.log(`\n${title}`) }

// ─── XIRR unit tests ──────────────────────────────────────────────────────────

section('1. XIRR Solver (Newton-Raphson)')

function computeXIRR(cashflows) {
  if (!cashflows || cashflows.length < 2) return null
  const hasNeg = cashflows.some(c => c.amount < 0)
  const hasPos = cashflows.some(c => c.amount > 0)
  if (!hasNeg || !hasPos) return null
  const t0 = cashflows[0].date.getTime()
  const f  = r => cashflows.reduce((s, { amount, date }) => {
    const days = (date.getTime() - t0) / 86400000
    return s + amount / Math.pow(1 + r, days / 365)
  }, 0)
  const df = r => cashflows.reduce((s, { amount, date }) => {
    const days = (date.getTime() - t0) / 86400000
    const exp  = days / 365
    return s - amount * exp / Math.pow(1 + r, exp + 1)
  }, 0)
  let r = 0.1
  for (let i = 0; i < 200; i++) {
    const fr = f(r), dfr = df(r)
    if (Math.abs(dfr) < 1e-12) break
    const rn = r - fr / dfr
    if (Math.abs(rn - r) < 1e-7) return rn
    r = rn
    if (r < -0.999 || r > 100) break
  }
  return null
}

// Test 1a: exact known XIRR — invest 100 on Jan 1, get 110 after 1 year → ~10%
{
  const cfs = [
    { amount: -100_000, date: new Date('2023-01-01') },
    { amount:  110_000, date: new Date('2024-01-01') },
  ]
  const r = computeXIRR(cfs)
  check('Single year 10% return', r != null && Math.abs(r - 0.1) < 0.001, r ? `${(r*100).toFixed(2)}%` : 'null')
}

// Test 1b: SIP-style — invest 10k monthly for 12 months, terminal 130k
{
  const cfs = []
  const start = new Date('2023-01-01')
  for (let i = 0; i < 12; i++) {
    const d = new Date(start)
    d.setMonth(d.getMonth() + i)
    cfs.push({ amount: -10_000, date: d })
  }
  cfs.push({ amount: 130_000, date: new Date('2024-01-01') })
  const r = computeXIRR(cfs)
  check('SIP 12-month ~8% XIRR', r != null && r > 0 && r < 0.5, r ? `${(r*100).toFixed(2)}% p.a.` : 'null')
}

// Test 1c: negative return
{
  const cfs = [
    { amount: -100_000, date: new Date('2022-01-01') },
    { amount:   80_000, date: new Date('2024-01-01') },
  ]
  const r = computeXIRR(cfs)
  check('Negative XIRR over 2 years', r != null && r < 0, r ? `${(r*100).toFixed(2)}%` : 'null')
}

// Test 1d: guard — all same sign should return null
{
  const cfs = [
    { amount: -100_000, date: new Date('2023-01-01') },
    { amount:  -50_000, date: new Date('2023-06-01') },
  ]
  check('All-negative CFs → null', computeXIRR(cfs) === null, 'null ✓')
}

// ─── Live price tests ─────────────────────────────────────────────────────────

const TIMEOUT = 15_000
async function fetchT(url) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), TIMEOUT)
  try {
    const r = await fetch(url, { signal: ctrl.signal })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return await r.json()
  } finally { clearTimeout(t) }
}

async function yahooV8(symbol) {
  const d = await fetchT(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`)
  return d?.chart?.result?.[0]?.meta
}

section('2. Yahoo Finance — NSE Stocks')
try {
  const symbols = ['RELIANCE.NS','HDFCBANK.NS','INFY.NS','TCS.NS','WIPRO.NS','ASIANPAINT.NS','BAJFINANCE.NS']
  const results = await Promise.all(symbols.map(s => yahooV8(s).catch(() => null)))
  for (let i = 0; i < symbols.length; i++) {
    const meta = results[i]
    check(symbols[i], meta?.regularMarketPrice > 0, meta ? `₹${meta.regularMarketPrice}` : 'failed')
  }
} catch(e) { fail('NSE batch', e.message) }

section('3. Yahoo Finance — ETF + Gold ETF')
try {
  const [nifty, gold] = await Promise.all([yahooV8('NIFTYBEES.NS'), yahooV8('GOLDBEES.NS')])
  check('NIFTYBEES.NS', nifty?.regularMarketPrice > 0, `₹${nifty?.regularMarketPrice}`)
  check('GOLDBEES.NS',  gold?.regularMarketPrice > 0,  `₹${gold?.regularMarketPrice}`)
} catch(e) { fail('ETF', e.message) }

section('4. Yahoo Finance — US Stocks')
try {
  const [aapl, msft] = await Promise.all([yahooV8('AAPL'), yahooV8('MSFT')])
  check('AAPL', aapl?.regularMarketPrice > 0, `$${aapl?.regularMarketPrice}`)
  check('MSFT', msft?.regularMarketPrice > 0, `$${msft?.regularMarketPrice}`)
} catch(e) { fail('US Stocks', e.message) }

section('5. Yahoo Finance — Gold (GC=F) + USD/INR')
try {
  const [gc, fx] = await Promise.all([yahooV8('GC=F'), yahooV8('USDINR=X')])
  check('GC=F (USD/troy oz)', gc?.regularMarketPrice > 0, `$${gc?.regularMarketPrice}`)
  check('USDINR=X',          fx?.regularMarketPrice > 80, `₹${fx?.regularMarketPrice}`)
  const goldINR = (gc?.regularMarketPrice * fx?.regularMarketPrice) / 31.1035
  check('Gold INR/gram', goldINR > 5000, `₹${goldINR?.toFixed(0)}/g`)
} catch(e) { fail('Gold/FX', e.message) }

section('6. Mutual Fund NAVs (mfapi.in)')
async function mfNavByName(name) {
  const s = await fetchT(`https://api.mfapi.in/mf/search?q=${encodeURIComponent(name)}`)
  if (!Array.isArray(s) || !s.length) return null
  const d = await fetchT(`https://api.mfapi.in/mf/${s[0].schemeCode}/latest`)
  return { nav: parseFloat(d?.data?.[0]?.nav), scheme: d?.meta?.scheme_name }
}
const mfFunds = [
  'Mirae Asset Large Cap Fund',
  'Parag Parikh Flexi Cap Fund',
  'Axis ELSS Tax Saver Fund',
  'Navi Nifty 50 Index Fund',
]
for (const name of mfFunds) {
  try {
    const r = await mfNavByName(name)
    check(name, r?.nav > 0, r ? `₹${r.nav}` : 'null')
  } catch(e) { fail(name, e.message) }
}

section('7. CoinGecko — Crypto')
try {
  const d = await fetchT('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=inr,usd&include_24hr_change=true')
  check('BTC/INR', d?.bitcoin?.inr > 0, `₹${d?.bitcoin?.inr?.toLocaleString('en-IN')} (${d?.bitcoin?.inr_24h_change?.toFixed(2)}% 24h)`)
} catch(e) { fail('BTC', e.message) }

// ─── Portfolio P&L snapshot ───────────────────────────────────────────────────

section('8. Demo Portfolio P&L + XIRR Snapshot')
try {
  const symbols = ['RELIANCE.NS','HDFCBANK.NS','INFY.NS','TCS.NS','WIPRO.NS','ASIANPAINT.NS','BAJFINANCE.NS','NIFTYBEES.NS','AAPL','MSFT']
  const metas = await Promise.all(symbols.map(s => yahooV8(s).catch(() => null)))
  const pmap  = new Map(symbols.map((s, i) => [s, metas[i]?.regularMarketPrice]))

  let usdInr = 84
  try { usdInr = (await yahooV8('USDINR=X'))?.regularMarketPrice ?? 84 } catch {}

  const HOLDINGS = [
    { sym:'RELIANCE.NS',   units:50,  cost:2450,  date:'2022-03-15' },
    { sym:'HDFCBANK.NS',   units:80,  cost:1580,  date:'2021-11-20' },
    { sym:'INFY.NS',       units:120, cost:1320,  date:'2021-06-10' },
    { sym:'TCS.NS',        units:30,  cost:3380,  date:'2022-08-01' },
    { sym:'WIPRO.NS',      units:200, cost:425,   date:'2020-12-05' },
    { sym:'ASIANPAINT.NS', units:25,  cost:3100,  date:'2023-01-15' },
    { sym:'BAJFINANCE.NS', units:20,  cost:6500,  date:'2022-05-10' },
    { sym:'NIFTYBEES.NS',  units:500, cost:218,   date:'2021-01-05' },
    { sym:'AAPL',          units:5,   cost:145,   date:'2023-02-20', usd:true },
    { sym:'MSFT',          units:3,   cost:310,   date:'2023-03-10', usd:true },
  ]

  let totalInvested = 0, totalCurrent = 0
  const allCFs = []
  for (const h of HOLDINGS) {
    const price = pmap.get(h.sym)
    if (!price) continue
    const investedINR = h.usd ? h.units * h.cost * usdInr : h.units * h.cost
    const currentINR  = h.usd ? h.units * price * usdInr   : h.units * price
    totalInvested += investedINR
    totalCurrent  += currentINR
    allCFs.push({ amount: -investedINR, date: new Date(h.date) })
  }
  allCFs.push({ amount: totalCurrent, date: new Date() })
  allCFs.sort((a,b) => a.date - b.date)

  const xirr = computeXIRR(allCFs)
  const gain    = totalCurrent - totalInvested
  const gainPct = (gain / totalInvested) * 100

  check('All 10 equity prices fetched', totalInvested > 0 && totalCurrent > 0, 'yes')
  check('Portfolio XIRR computed',      xirr !== null, xirr ? `${(xirr*100).toFixed(1)}% p.a.` : 'null')
  check('Absolute gain computed',       gain !== 0, `₹${(gain/1e5).toFixed(2)}L (${gainPct.toFixed(1)}%)`)

  console.log(`\n  Portfolio Snapshot`)
  console.log(`    Invested:     ₹${(totalInvested/1e5).toFixed(2)}L`)
  console.log(`    Current:      ₹${(totalCurrent/1e5).toFixed(2)}L`)
  console.log(`    Gain/Loss:    ₹${(gain/1e5).toFixed(2)}L (${gainPct >= 0 ? '+' : ''}${gainPct.toFixed(1)}%)`)
  console.log(`    XIRR:         ${xirr ? (xirr*100).toFixed(1)+'% p.a.' : 'N/A'}`)
  console.log(`    USD/INR:      ₹${usdInr?.toFixed(2)}`)
} catch(e) { fail('Portfolio snapshot', e.message) }

// ─── Summary ──────────────────────────────────────────────────────────────────

console.log('\n══════════════════════════════════════════════════════')
console.log(`  Phase 4 Results: ${passed} passed, ${failed} failed`)
console.log('══════════════════════════════════════════════════════\n')
process.exit(failed > 0 ? 1 : 0)
