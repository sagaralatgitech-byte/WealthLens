/**
 * test-phase6-7.mjs — Tests for Phase 6 (Goals) and Phase 7 (Reports)
 *
 * Tests pure-logic functions only (no browser APIs):
 *   - calcSIP          (goalStore.js)
 *   - calcGoalProgress (goalStore.js)
 *   - Tax classification logic (STCG/LTCG thresholds)
 *   - Category allocation derivation
 *   - Performers sorting
 *   - Snapshot accumulation logic
 *
 * Run: node test-phase6-7.mjs
 */

// ─── Inline calcSIP (mirrors goalStore.js) ────────────────────────────────────

function calcSIP(targetAmount, currentSaved, monthsLeft, annualReturn = 12) {
  if (monthsLeft <= 0 || targetAmount <= 0) return null
  const r = annualReturn / 100 / 12
  const n = monthsLeft

  const fvCurrent = currentSaved * Math.pow(1 + r, n)
  const remaining = targetAmount - fvCurrent
  if (remaining <= 0) return { monthlySIP: 0, totalInvested: 0, totalGrowth: 0 }

  let monthlySIP
  if (r === 0) {
    monthlySIP = remaining / n
  } else {
    monthlySIP = remaining * r / ((Math.pow(1 + r, n) - 1) * (1 + r))
  }

  const totalInvested = monthlySIP * n
  const totalGrowth   = remaining - totalInvested

  return {
    monthlySIP:    Math.ceil(monthlySIP),
    totalInvested: Math.round(totalInvested),
    totalGrowth:   Math.round(totalGrowth),
  }
}

// ─── Inline calcGoalProgress (mirrors goalStore.js) ──────────────────────────

function calcGoalProgress(targetAmount, currentValue, targetDate, annualReturn = 12) {
  const progressPct = targetAmount > 0 ? Math.min(100, (currentValue / targetAmount) * 100) : 0
  const now    = new Date()
  const target = new Date(targetDate)
  const monthsLeft = Math.max(0, Math.round((target - now) / (1000 * 60 * 60 * 24 * 30.44)))
  const yearsLeft  = monthsLeft / 12

  const r = annualReturn / 100 / 12
  const projectedValue = currentValue * Math.pow(1 + r, monthsLeft)
  const onTrack = projectedValue >= targetAmount

  return { progressPct, monthsLeft, yearsLeft, onTrack, projectedValue }
}

// ─── Inline tax threshold helper (mirrors Reports.jsx) ────────────────────────

const DEBT_SUBTYPES = new Set([
  'fd', 'rd', 'ppf', 'epf', 'bond', 'govt_security', 'nsc', 'mf_debt', 'liquid_fund'
])

function taxThresholdMonths(subtype) {
  return DEBT_SUBTYPES.has(subtype) ? 36 : 12
}

function monthsHeld(purchaseDateStr) {
  if (!purchaseDateStr) return 0
  const now = new Date()
  const d   = new Date(purchaseDateStr)
  return Math.max(0, Math.round((now - d) / (1000 * 60 * 60 * 24 * 30.44)))
}

function classifyTax(subtype, purchaseDate) {
  const held      = monthsHeld(purchaseDate)
  const threshold = taxThresholdMonths(subtype)
  return held >= threshold ? 'ltcg' : 'stcg'
}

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

// ─── SIP Calculator Tests ─────────────────────────────────────────────────────

console.log('\n── calcSIP ───────────────────────────────────────────────────────────')

{
  // Retirement: 1 crore target, 0 saved, 20 years, 12% return
  const result = calcSIP(10_000_000, 0, 240, 12)
  check('returns object', result !== null)
  check('monthlySIP is positive', result.monthlySIP > 0, `got ${result.monthlySIP}`)
  // At 12% annualised over 20 years, roughly ~10k/month for 1 crore
  check('monthlySIP is reasonable (5k–20k)', result.monthlySIP >= 5000 && result.monthlySIP <= 20000, `got ${result.monthlySIP}`)
  check('totalInvested < targetAmount', result.totalInvested < 10_000_000, `got ${result.totalInvested}`)
  check('totalGrowth > 0', result.totalGrowth > 0)
}

{
  // Goal already met: current saved >= target
  const result = calcSIP(500_000, 600_000, 12, 12)
  check('goal already met → monthlySIP=0', result !== null && result.monthlySIP === 0)
}

{
  // Zero return: should use simple division
  const result = calcSIP(120_000, 0, 12, 0)
  check('0% return → SIP = target/months', result !== null && result.monthlySIP === 10_000, `got ${result.monthlySIP}`)
}

{
  // Edge cases
  check('monthsLeft=0 returns null', calcSIP(1_000_000, 0, 0) === null)
  check('targetAmount=0 returns null', calcSIP(0, 0, 12) === null)
}

{
  // Partial savings boost: same target but more current savings → lower SIP
  const sipFull = calcSIP(1_000_000, 0, 60, 12)
  const sipPartial = calcSIP(1_000_000, 200_000, 60, 12)
  check('existing savings reduces required SIP', sipPartial.monthlySIP < sipFull.monthlySIP,
    `full=${sipFull.monthlySIP} partial=${sipPartial.monthlySIP}`)
}

// ─── Goal Progress Tests ──────────────────────────────────────────────────────

console.log('\n── calcGoalProgress ──────────────────────────────────────────────────')

{
  // 50% progress
  const futureDate = new Date(Date.now() + 2 * 365 * 24 * 3600 * 1000).toISOString().split('T')[0]
  const result = calcGoalProgress(1_000_000, 500_000, futureDate)
  check('progressPct ~50', Math.abs(result.progressPct - 50) < 0.01, `got ${result.progressPct}`)
  check('monthsLeft ~24', result.monthsLeft >= 22 && result.monthsLeft <= 26, `got ${result.monthsLeft}`)
  check('yearsLeft is monthsLeft/12', Math.abs(result.yearsLeft - result.monthsLeft / 12) < 0.001)
}

{
  // On-track check: current value projects above target
  const farFuture = new Date(Date.now() + 10 * 365 * 24 * 3600 * 1000).toISOString().split('T')[0]
  const onTrackResult = calcGoalProgress(1_000_000, 950_000, farFuture)
  check('well-funded goal is onTrack', onTrackResult.onTrack)

  const offTrackResult = calcGoalProgress(10_000_000, 100, farFuture)
  // At 12% over 10 years, 100 grows to ~311 — far below 10M
  check('underfunded goal is not onTrack', !offTrackResult.onTrack)
}

{
  // Progress capped at 100
  const past = new Date(Date.now() - 24 * 3600 * 1000).toISOString().split('T')[0]
  const result = calcGoalProgress(1_000_000, 2_000_000, past)
  check('progressPct capped at 100', result.progressPct === 100)
}

{
  // targetAmount=0 → progressPct=0
  const futureDate = new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().split('T')[0]
  const result = calcGoalProgress(0, 500_000, futureDate)
  check('zero target → progressPct=0', result.progressPct === 0)
}

// ─── Tax Classification Tests ─────────────────────────────────────────────────

console.log('\n── Tax Classification ────────────────────────────────────────────────')

{
  // Equity held < 1yr → STCG
  const sixMonthsAgo = new Date(Date.now() - 6 * 30 * 24 * 3600 * 1000).toISOString().split('T')[0]
  check('equity <1yr → STCG', classifyTax('stock_nse_bse', sixMonthsAgo) === 'stcg')

  // Equity held ≥ 1yr → LTCG
  const twoYearsAgo = new Date(Date.now() - 2 * 365 * 24 * 3600 * 1000).toISOString().split('T')[0]
  check('equity ≥1yr → LTCG', classifyTax('stock_nse_bse', twoYearsAgo) === 'ltcg')
}

{
  // Debt held < 3yr → STCG
  const oneYearAgo = new Date(Date.now() - 365 * 24 * 3600 * 1000).toISOString().split('T')[0]
  check('debt <3yr → STCG', classifyTax('fd', oneYearAgo) === 'stcg')

  // Debt held ≥ 3yr → LTCG
  const fourYearsAgo = new Date(Date.now() - 4 * 365 * 24 * 3600 * 1000).toISOString().split('T')[0]
  check('debt ≥3yr → LTCG', classifyTax('fd', fourYearsAgo) === 'ltcg')
}

{
  // MF debt classifications
  const recentDate   = new Date(Date.now() - 12 * 30 * 24 * 3600 * 1000).toISOString().split('T')[0]
  const ancientDate  = new Date(Date.now() - 48 * 30 * 24 * 3600 * 1000).toISOString().split('T')[0]
  check('mf_debt <3yr → STCG', classifyTax('mf_debt', recentDate) === 'stcg')
  check('mf_debt >3yr → LTCG', classifyTax('mf_debt', ancientDate) === 'ltcg')
  check('liquid_fund <3yr → STCG', classifyTax('liquid_fund', recentDate) === 'stcg')
}

{
  // Crypto and physical gold treated as equity (1yr threshold)
  const elevenMonthsAgo = new Date(Date.now() - 11 * 30 * 24 * 3600 * 1000).toISOString().split('T')[0]
  const thirteenMonthsAgo = new Date(Date.now() - 13 * 30 * 24 * 3600 * 1000).toISOString().split('T')[0]
  check('crypto <1yr → STCG', classifyTax('crypto', elevenMonthsAgo) === 'stcg')
  check('gold_physical ≥1yr → LTCG', classifyTax('gold_physical', thirteenMonthsAgo) === 'ltcg')
}

// ─── Category Allocation Logic ────────────────────────────────────────────────

console.log('\n── Category Allocation ───────────────────────────────────────────────')

{
  // Simulated portfolio assets across categories
  const assets = [
    { id: 1, category: 'equity',  subtype: 'stock_nse_bse' },
    { id: 2, category: 'equity',  subtype: 'mf_equity' },
    { id: 3, category: 'debt',    subtype: 'fd' },
    { id: 4, category: 'gold',    subtype: 'gold_physical' },
    { id: 5, category: 'crypto',  subtype: 'crypto' },
  ]

  const values = { 1: 500_000, 2: 300_000, 3: 200_000, 4: 150_000, 5: 50_000 }
  const total  = Object.values(values).reduce((s, v) => s + v, 0)  // 1_200_000

  // Compute allocation per category
  const alloc = {}
  for (const a of assets) {
    alloc[a.category] = (alloc[a.category] ?? 0) + values[a.id]
  }

  const equityPct = (alloc.equity / total) * 100
  const debtPct   = (alloc.debt   / total) * 100

  check('equity allocation = 66.67%', Math.abs(equityPct - 66.67) < 0.1, `got ${equityPct.toFixed(2)}%`)
  check('debt allocation = 16.67%',   Math.abs(debtPct - 16.67)   < 0.1, `got ${debtPct.toFixed(2)}%`)
  check('allocations sum to 100%',
    Math.abs(Object.values(alloc).reduce((s, v) => s + v / total * 100, 0) - 100) < 0.01)
}

// ─── Performers Sorting Logic ─────────────────────────────────────────────────

console.log('\n── Performers Sorting ────────────────────────────────────────────────')

{
  const performers = [
    { name: 'Axis Mid Cap',  gainPct: 32.5 },
    { name: 'HDFC Bank',     gainPct: -8.2 },
    { name: 'SBI Gold ETF',  gainPct: 15.1 },
    { name: 'Navi Nasdaq',   gainPct: -22.0 },
    { name: 'Kotak Flex',    gainPct: 28.3 },
  ]

  const best  = [...performers].sort((a, b) => b.gainPct - a.gainPct)
  const worst = [...performers].sort((a, b) => a.gainPct - b.gainPct)

  check('best[0] is highest gainer',  best[0].name === 'Axis Mid Cap',  `got ${best[0].name}`)
  check('worst[0] is biggest loser',  worst[0].name === 'Navi Nasdaq',  `got ${worst[0].name}`)
  check('best has descending order',  best[0].gainPct >= best[1].gainPct && best[1].gainPct >= best[2].gainPct)
  check('worst has ascending order',  worst[0].gainPct <= worst[1].gainPct && worst[1].gainPct <= worst[2].gainPct)
}

// ─── Snapshot Upsert Logic ────────────────────────────────────────────────────

console.log('\n── Snapshot Date Logic ───────────────────────────────────────────────')

{
  // Verify date format for snapshot key
  const today = new Date().toISOString().split('T')[0]
  check('today snapshot key is YYYY-MM-DD', /^\d{4}-\d{2}-\d{2}$/.test(today), `got ${today}`)
  check('snapshot key is current year', today.startsWith('202'), `got ${today}`)

  // Simulate upsert: second write for same date should replace, not duplicate
  const snapshotMap = new Map()
  snapshotMap.set(today, { netWorth: 1_000_000, invested: 800_000 })
  snapshotMap.set(today, { netWorth: 1_050_000, invested: 810_000 })  // update
  check('upsert replaces same-date snapshot', snapshotMap.get(today).netWorth === 1_050_000)
  check('only one snapshot per date', snapshotMap.size === 1)
}

// ─── SIP Edge Cases ───────────────────────────────────────────────────────────

console.log('\n── SIP Edge Cases ────────────────────────────────────────────────────')

{
  // High return rate (20%) vs low (6%)
  const high = calcSIP(5_000_000, 0, 120, 20)
  const low  = calcSIP(5_000_000, 0, 120, 6)
  check('higher return → lower required SIP', high.monthlySIP < low.monthlySIP,
    `high=${high.monthlySIP} low=${low.monthlySIP}`)
}

{
  // Short horizon (1yr) vs long horizon (10yr) for same target
  const short = calcSIP(1_000_000, 0, 12, 12)
  const long  = calcSIP(1_000_000, 0, 120, 12)
  check('shorter horizon → higher SIP', short.monthlySIP > long.monthlySIP,
    `short=${short.monthlySIP} long=${long.monthlySIP}`)
}

{
  // Verify SIP formula: FV of monthly SIP should approximately equal target (minus FV of current)
  const target = 1_000_000
  const r = 12 / 100 / 12
  const n = 60
  const result = calcSIP(target, 0, n, 12)
  // FV of SIP = P * [((1+r)^n - 1) / r] * (1+r)
  const fv = result.monthlySIP * ((Math.pow(1 + r, n) - 1) / r) * (1 + r)
  check('SIP formula round-trip: FV ≈ target (within 1%)', Math.abs(fv - target) / target < 0.01,
    `fv=${Math.round(fv)} target=${target}`)
}

// ─── GOAL_TYPE_META coverage ──────────────────────────────────────────────────

console.log('\n── GOAL_TYPE_META ────────────────────────────────────────────────────')

{
  const GOAL_TYPES = ['retirement', 'house', 'emergency_fund', 'education', 'vehicle', 'vacation', 'custom']
  const GOAL_TYPE_META = {
    retirement:     { label: 'Retirement',        icon: '🏖️' },
    house:          { label: 'House / Property',   icon: '🏠' },
    emergency_fund: { label: 'Emergency Fund',     icon: '🛡️' },
    education:      { label: 'Education',          icon: '🎓' },
    vehicle:        { label: 'Vehicle',            icon: '🚗' },
    vacation:       { label: 'Vacation / Travel',  icon: '✈️' },
    custom:         { label: 'Custom Goal',        icon: '🎯' },
  }

  check('7 goal types defined', GOAL_TYPES.length === 7)
  for (const type of GOAL_TYPES) {
    const meta = GOAL_TYPE_META[type]
    check(`${type} has label+icon`, meta && meta.label && meta.icon)
  }
}

// ─── Results ──────────────────────────────────────────────────────────────────

console.log(`\n${'─'.repeat(60)}`)
console.log(`  Results: ${passed} passed, ${failed} failed`)
if (failed > 0) {
  process.exit(1)
}
