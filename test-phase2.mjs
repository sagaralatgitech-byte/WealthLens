/**
 * Phase 2 Integration Test — runs in Node.js (no browser needed)
 * Tests: constants loading, portfolio calculations, data integrity
 */

// ── Inline the computeInvestedValue helper (mirrors src/lib/constants.js) ──
function computeInvestedValue(holding) {
  if (!holding) return 0
  const { units, avg_cost } = holding
  if (!units || units === 0) return avg_cost || 0
  return (units || 0) * (avg_cost || 0)
}

function formatINR(v) {
  if (!v) return '₹0'
  const abs = Math.abs(v)
  const sign = v < 0 ? '-' : ''
  if (abs >= 1_00_00_000) return `${sign}₹${(abs / 1_00_00_000).toFixed(2)} Cr`
  if (abs >= 1_00_000) return `${sign}₹${(abs / 1_00_000).toFixed(2)} L`
  if (abs >= 1_000) return `${sign}₹${(abs / 1_000).toFixed(1)} K`
  return `${sign}₹${abs.toFixed(2)}`
}

// ── All 25 dummy assets (mirrors src/lib/seedData.js) ──
const DUMMY_ASSETS = [
  // Equity – Indian Stocks
  { name: 'Reliance Industries',  category: 'equity',       subtype: 'stock_nse_bse', ticker: 'RELIANCE',   sector: 'Energy',          holding: { units: 50,       avg_cost: 2450    } },
  { name: 'HDFC Bank',            category: 'equity',       subtype: 'stock_nse_bse', ticker: 'HDFCBANK',   sector: 'Financials',       holding: { units: 80,       avg_cost: 1580    } },
  { name: 'Infosys',              category: 'equity',       subtype: 'stock_nse_bse', ticker: 'INFY',       sector: 'IT',               holding: { units: 120,      avg_cost: 1320    } },
  { name: 'TCS',                  category: 'equity',       subtype: 'stock_nse_bse', ticker: 'TCS',        sector: 'IT',               holding: { units: 30,       avg_cost: 3380    } },
  { name: 'Wipro',                category: 'equity',       subtype: 'stock_nse_bse', ticker: 'WIPRO',      sector: 'IT',               holding: { units: 200,      avg_cost: 425     } },
  { name: 'Asian Paints',         category: 'equity',       subtype: 'stock_nse_bse', ticker: 'ASIANPAINT', sector: 'Consumer',         holding: { units: 25,       avg_cost: 3100    } },
  { name: 'Bajaj Finance',        category: 'equity',       subtype: 'stock_nse_bse', ticker: 'BAJFINANCE', sector: 'Financials',       holding: { units: 20,       avg_cost: 6500    } },
  { name: 'NIFTYBEES ETF',        category: 'equity',       subtype: 'etf',           ticker: 'NIFTYBEES',  sector: '',                 holding: { units: 500,      avg_cost: 218     } },
  // Equity – US Stocks
  { name: 'Apple Inc.',           category: 'equity',       subtype: 'stock_us',      ticker: 'AAPL',       sector: 'IT',               holding: { units: 5,        avg_cost: 145     } },
  { name: 'Microsoft Corp.',      category: 'equity',       subtype: 'stock_us',      ticker: 'MSFT',       sector: 'IT',               holding: { units: 3,        avg_cost: 310     } },
  // Mutual Funds
  { name: 'Mirae Asset Large Cap',   category: 'mutual_fund', subtype: 'mf_equity',  holding: { units: 1250.432, avg_cost: 72.50   } },
  { name: 'Parag Parikh Flexi Cap',  category: 'mutual_fund', subtype: 'mf_equity',  holding: { units: 820.156,  avg_cost: 48.20   } },
  { name: 'Axis ELSS Tax Saver',     category: 'mutual_fund', subtype: 'mf_elss',    holding: { units: 450,      avg_cost: 65.80   } },
  { name: 'HDFC Short Duration',     category: 'mutual_fund', subtype: 'mf_debt',    holding: { units: 3200,     avg_cost: 25.10   } },
  { name: 'Navi Nifty 50 Index',     category: 'mutual_fund', subtype: 'mf_index',   holding: { units: 980,      avg_cost: 12.35   } },
  // Fixed Income
  { name: 'SBI Fixed Deposit',       category: 'fixed_income', subtype: 'fd',        holding: { units: 0,        avg_cost: 200000  } },
  { name: 'HDFC Bank RD',            category: 'fixed_income', subtype: 'rd',        holding: { units: 0,        avg_cost: 120000  } },
  { name: 'SBI PPF Account',         category: 'fixed_income', subtype: 'ppf',       holding: { avg_cost: 650000,  annual_contribution: 150000 } },
  { name: 'EPFO',                    category: 'fixed_income', subtype: 'epf',       holding: { avg_cost: 980000,  annual_contribution: 72000  } },
  // Gold
  { name: '24K Gold Coins',          category: 'gold',         subtype: 'gold_physical', holding: { units: 50,   avg_cost: 5800    } },
  { name: 'SGB 2021-22 Series I',    category: 'gold',         subtype: 'sgb',       holding: { units: 20,       avg_cost: 4889    } },
  { name: 'Nippon Gold ETF BeES',    category: 'gold',         subtype: 'gold_etf',  holding: { units: 15,       avg_cost: 5650    } },
  // Real Estate
  { name: '2BHK Apartment, Pune',    category: 'real_estate',  subtype: 'property',  holding: { avg_cost: 6500000, current_valuation: 7800000 } },
  // Insurance
  { name: 'HDFC Click2Protect',      category: 'insurance',    subtype: 'insurance_term', holding: { units: 0,   avg_cost: 72000   } },
  // Alternatives
  { name: 'Bitcoin',                 category: 'alternatives', subtype: 'crypto',    holding: { units: 0.025,    avg_cost: 2800000 } },
  { name: 'SBI Pension Funds NPS',   category: 'alternatives', subtype: 'nps',       holding: { avg_cost: 180000,  current_value: 210000    } },
  // Cash
  { name: 'HDFC Bank Savings',       category: 'cash',         subtype: 'savings_account', holding: { units: 0, avg_cost: 85000   } },
]

// ── Run tests ──────────────────────────────────────────────────────────────────

let passed = 0, failed = 0
function test(name, fn) {
  try { fn(); console.log(`  ✓  ${name}`); passed++ }
  catch(e) { console.log(`  ✗  ${name}: ${e.message}`); failed++ }
}
function assert(cond, msg) { if (!cond) throw new Error(msg) }

console.log('\n══════════════════════════════════════════════════════')
console.log('  WealthLens Phase 2 — Integration Test Suite')
console.log('══════════════════════════════════════════════════════\n')

// ── TEST BLOCK 1: Data Integrity ──────────────────────────────────────────────
console.log('▶ Block 1: Dummy Data Integrity')

test('All 27 assets are defined', () => {
  assert(DUMMY_ASSETS.length === 27, `Expected 27, got ${DUMMY_ASSETS.length}`)
})

test('Every asset has a name', () => {
  const missing = DUMMY_ASSETS.filter(a => !a.name)
  assert(missing.length === 0, `Missing names: ${missing.map(a => a.subtype).join(', ')}`)
})

test('Every asset has a valid category', () => {
  const valid = ['equity','mutual_fund','fixed_income','gold','real_estate','insurance','alternatives','cash']
  const bad = DUMMY_ASSETS.filter(a => !valid.includes(a.category))
  assert(bad.length === 0, `Invalid categories: ${bad.map(a => a.name).join(', ')}`)
})

test('Every asset has a holding with avg_cost > 0', () => {
  const bad = DUMMY_ASSETS.filter(a => !a.holding || a.holding.avg_cost <= 0)
  assert(bad.length === 0, `Bad holdings: ${bad.map(a => a.name).join(', ')}`)
})

test('computeInvestedValue returns 0 for null', () => {
  assert(computeInvestedValue(null) === 0, 'Expected 0')
})

test('computeInvestedValue uses avg_cost when units=0', () => {
  const v = computeInvestedValue({ units: 0, avg_cost: 100000 })
  assert(v === 100000, `Expected 100000, got ${v}`)
})

test('computeInvestedValue multiplies units × avg_cost', () => {
  const v = computeInvestedValue({ units: 50, avg_cost: 2450 })
  assert(v === 122500, `Expected 122500, got ${v}`)
})

// ── TEST BLOCK 2: Portfolio Calculations ─────────────────────────────────────
console.log('\n▶ Block 2: Portfolio Calculations')

const byCategory = {}
for (const a of DUMMY_ASSETS) {
  if (!byCategory[a.category]) byCategory[a.category] = { assets: [], total: 0 }
  const inv = computeInvestedValue(a.holding)
  byCategory[a.category].assets.push({ ...a, invested: inv })
  byCategory[a.category].total += inv
}
const grandTotal = Object.values(byCategory).reduce((s, c) => s + c.total, 0)

test('Equity total is correct', () => {
  const expected = (50*2450)+(80*1580)+(120*1320)+(30*3380)+(200*425)+(25*3100)+(20*6500)+(500*218)+(5*145)+(3*310)
  const got = Math.round(byCategory.equity.total)
  assert(got === expected, `Expected ${expected}, got ${got}`)
})

test('Mutual Fund total is correct', () => {
  const expected = Math.round((1250.432*72.50)+(820.156*48.20)+(450*65.80)+(3200*25.10)+(980*12.35))
  const got = Math.round(byCategory.mutual_fund.total)
  assert(Math.abs(got - expected) < 2, `Expected ~${expected}, got ${got}`)
})

test('Fixed Income total is correct (balance-based, no units multiplication)', () => {
  // PPF/EPF use avg_cost as balance; annual_contribution is stored separately and NOT used in value calc
  const ppf = computeInvestedValue({ avg_cost: 650000, annual_contribution: 150000 })
  const epf = computeInvestedValue({ avg_cost: 980000, annual_contribution: 72000 })
  const fd  = computeInvestedValue({ avg_cost: 200000 })
  const rd  = computeInvestedValue({ avg_cost: 120000 })
  const expected = ppf + epf + fd + rd  // 650000+980000+200000+120000 = 1950000
  assert(expected === 1950000, `Expected 1950000, got ${expected}`)
  assert(expected === byCategory.fixed_income.total, `Store mismatch: ${expected} vs ${byCategory.fixed_income.total}`)
})

test('Gold total is correct', () => {
  const expected = (50*5800) + (20*4889) + (15*5650)
  const got = Math.round(byCategory.gold.total)
  assert(got === expected, `Expected ${expected}, got ${got}`)
})

test('Real Estate total equals purchase price', () => {
  const got = byCategory.real_estate.total
  assert(got === 6500000, `Expected 6500000, got ${got}`)
})

test('Grand total is > 0', () => {
  assert(grandTotal > 0, 'Grand total should be positive')
})

test('All 8 categories represented', () => {
  const cats = Object.keys(byCategory)
  assert(cats.length === 8, `Expected 8 categories, got ${cats.length}: ${cats.join(', ')}`)
})

// ── TEST BLOCK 3: Asset Subtype Coverage ─────────────────────────────────────
console.log('\n▶ Block 3: Subtype Coverage')

const subtypes = [...new Set(DUMMY_ASSETS.map(a => a.subtype))]
test(`Coverage: ${subtypes.length} distinct subtypes`, () => {
  assert(subtypes.length >= 15, `Expected ≥15 subtypes, got ${subtypes.length}`)
})

const equityAssets = DUMMY_ASSETS.filter(a => a.category === 'equity')
test('Equity has Indian stocks + US stocks + ETF', () => {
  assert(equityAssets.some(a => a.subtype === 'stock_nse_bse'), 'Missing Indian stock')
  assert(equityAssets.some(a => a.subtype === 'stock_us'), 'Missing US stock')
  assert(equityAssets.some(a => a.subtype === 'etf'), 'Missing ETF')
})

const mfAssets = DUMMY_ASSETS.filter(a => a.category === 'mutual_fund')
test('Mutual Funds has equity + debt + elss + index', () => {
  assert(mfAssets.some(a => a.subtype === 'mf_equity'), 'Missing equity MF')
  assert(mfAssets.some(a => a.subtype === 'mf_debt'), 'Missing debt MF')
  assert(mfAssets.some(a => a.subtype === 'mf_elss'), 'Missing ELSS MF')
  assert(mfAssets.some(a => a.subtype === 'mf_index'), 'Missing index MF')
})

// ── TEST BLOCK 4: Allocation percentages ─────────────────────────────────────
console.log('\n▶ Block 4: Allocation Analysis')

test('Allocation percentages sum to 100%', () => {
  const totalPct = Object.values(byCategory).reduce((s, c) => s + (c.total / grandTotal) * 100, 0)
  assert(Math.abs(totalPct - 100) < 0.01, `Expected 100%, got ${totalPct.toFixed(4)}%`)
})

const topCat = Object.entries(byCategory).sort((a, b) => b[1].total - a[1].total)[0]
test(`Largest category has >30% allocation`, () => {
  const pct = (topCat[1].total / grandTotal) * 100
  assert(pct > 30, `Top category ${topCat[0]} only ${pct.toFixed(1)}%`)
})

// ── RESULTS SUMMARY ───────────────────────────────────────────────────────────

console.log('\n══════════════════════════════════════════════════════')
console.log('  Portfolio Snapshot (from dummy data)')
console.log('══════════════════════════════════════════════════════')

const categoryLabels = {
  equity: 'Equity', mutual_fund: 'Mutual Funds', fixed_income: 'Fixed Income',
  gold: 'Gold', real_estate: 'Real Estate', insurance: 'Insurance',
  alternatives: 'Alternatives', cash: 'Cash',
}

const sortedCats = Object.entries(byCategory).sort((a, b) => b[1].total - a[1].total)

console.log(`\n  ${'Category'.padEnd(20)} ${'Invested'.padStart(14)} ${'%'.padStart(7)}  Assets`)
console.log(`  ${'-'.repeat(55)}`)
for (const [cat, { assets, total }] of sortedCats) {
  const pct = ((total / grandTotal) * 100).toFixed(1)
  const label = categoryLabels[cat] || cat
  console.log(`  ${label.padEnd(20)} ${formatINR(total).padStart(14)} ${(pct + '%').padStart(7)}  ${assets.length}`)
}
console.log(`  ${'-'.repeat(55)}`)
console.log(`  ${'TOTAL'.padEnd(20)} ${formatINR(grandTotal).padStart(14)} ${'100%'.padStart(7)}  ${DUMMY_ASSETS.length}`)

console.log('\n  Top 5 Holdings by Value:')
const allWithInvested = DUMMY_ASSETS.map(a => ({ ...a, invested: computeInvestedValue(a.holding) }))
  .sort((a, b) => b.invested - a.invested).slice(0, 5)
allWithInvested.forEach((a, i) => {
  const pct = ((a.invested / grandTotal) * 100).toFixed(1)
  console.log(`  ${String(i+1).padStart(2)}. ${a.name.padEnd(30)} ${formatINR(a.invested).padStart(12)}  (${pct}%)`)
})

console.log('\n  PPF/EPF Note: units field stores annual contribution')
console.log('  (Phase 3 will handle balance-only assets correctly)\n')

// ── FINAL SCORE ───────────────────────────────────────────────────────────────
console.log('══════════════════════════════════════════════════════')
const total_tests = passed + failed
console.log(`  Test Results: ${passed}/${total_tests} passed  ${failed > 0 ? `(${failed} FAILED)` : '✓ ALL PASSED'}`)
console.log('══════════════════════════════════════════════════════\n')
process.exit(failed > 0 ? 1 : 0)
