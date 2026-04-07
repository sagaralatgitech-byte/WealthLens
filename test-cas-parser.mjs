/**
 * CAS / MF Account Statement Parser — comprehensive test
 * Covers: CAMS (Axis MF), KFintech (Kotak), Portfolio Valuation Report
 */
import { readFile } from 'fs/promises'
import { existsSync } from 'fs'
import { pathToFileURL } from 'url'
import { resolve } from 'path'

const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
const pdfjsLib = pdfjs.default ?? pdfjs
pdfjsLib.GlobalWorkerOptions.workerSrc = pathToFileURL(resolve('./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs')).href

let passed = 0, failed = 0
const ok   = (l, v) => { console.log(`  ✓  ${l}: ${v}`); passed++ }
const fail = (l, r) => { console.log(`  ✗  ${l}: ${r}`); failed++ }
const chk  = (l, c, v) => c ? ok(l, v) : fail(l, v)

// ─── Row-aware PDF extraction (mirrors casParser.js) ─────────────────────────

function itemsToRows(items) {
  const buckets = []
  for (const item of items) {
    const y = item.transform[5]
    let bucket = buckets.find(b => Math.abs(b.y - y) <= 3)
    if (!bucket) { bucket = { y, items: [] }; buckets.push(bucket) }
    bucket.items.push({ x: item.transform[4], str: item.str })
  }
  return buckets
    .sort((a, b) => b.y - a.y)
    .map(b => b.items.sort((a, b) => a.x - b.x).map(i => i.str.trim()).filter(Boolean).join('\t'))
    .filter(Boolean)
    .join('\n')
}

async function extractPages(filePath, password) {
  const data = await readFile(filePath)
  const pdf = await pdfjsLib.getDocument({
    data: new Uint8Array(data),
    password: password || undefined,
    useWorkerFetch: false, isEvalSupported: false, disableFontFace: true,
  }).promise
  const pages = []
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    pages.push(itemsToRows(content.items))
  }
  return pages
}

// ─── Inline parsers (mirrors casParser.js logic exactly) ─────────────────────

function parseNum(s) {
  const n = parseFloat(String(s || '').replace(/[,\s₹`]/g, ''))
  return isNaN(n) ? null : n
}
function classifyMFSubtype(n) {
  n = (n || '').toLowerCase()
  if (n.includes('elss') || n.includes('tax saver')) return 'mf_elss'
  if (n.includes('index') || n.includes('nifty') || n.includes('sensex')) return 'mf_index'
  if (n.includes('liquid') || n.includes('overnight')) return 'liquid_fund'
  if (n.includes('debt') || n.includes('bond') || n.includes('gilt') || n.includes('income') || n.includes('duration')) return 'mf_debt'
  if (n.includes('hybrid') || n.includes('balanced') || n.includes('arbitrage')) return 'mf_hybrid'
  return 'mf_equity'
}
function extractPlanOption(name) {
  const n = (name || '').toLowerCase()
  return {
    plan: n.includes('direct') ? 'Direct' : n.includes('regular') ? 'Regular' : 'Direct',
    option: (n.includes('idcw') || n.includes('dividend')) ? 'IDCW' : 'Growth',
  }
}
function cleanName(s) {
  return s.replace(/\s{2,}/g, ' ').replace(/\(Erstwhile[^)]+\)/gi, '').replace(/[*]+/g, '').trim().replace(/\s*-\s*$/, '').trim()
}
function expandAbbr(name) {
  return name.replace(/\bDir\b/gi, 'Direct').replace(/\bReg\b/gi, 'Regular').replace(/\bGr\b/gi, 'Growth').replace(/\s{2,}/g, ' ').trim()
}

function parseCamsISINFormat(text) {
  const holdings = []
  const flat = text.replace(/\t/g, ' ').replace(/\n/g, ' ')
  const re = /([A-Za-z][A-Za-z\s\-,().]+?)\s*-\s*:\s*ISIN\s*:\s*(IN[A-Z0-9]{10})\s+([\d.]+)\s+([\d,]+\.\d+)\s+([\d,]+\.\d+)\s+([\d,]+\.\d+)/g
  let m
  while ((m = re.exec(flat)) !== null) {
    const rawName = m[1].replace(/\s*\([A-Z0-9\-]{2,8}\)\s*$/, '').trim()
    const isin = m[2], nav = parseNum(m[3]), units = parseNum(m[4]), invested = parseNum(m[5]), value = parseNum(m[6])
    if (!nav || !units || units <= 0) continue
    const name = cleanName(rawName)
    const { plan, option } = extractPlanOption(name)
    holdings.push({ asset: { name, isin, plan, option, subtype: classifyMFSubtype(name) }, holding: { units: parseFloat(units.toFixed(3)), avg_cost: invested && units ? parseFloat((invested/units).toFixed(4)) : nav }, _nav: nav, _currentValue: value, _invested: invested })
  }
  return holdings
}

function parseKFintechFormat(text) {
  const holdings = []
  const flat = text.replace(/\t/g, ' ').replace(/\n/g, ' ')
  const summaryRe = /Account\s+Summary\s+as\s+on\s+[\w\-]+/gi
  let sm
  while ((sm = summaryRe.exec(flat)) !== null) {
    const start = sm.index
    const endOffset = flat.slice(start).search(/\bSEF\s*\/|\bGrand\s+Total\b|\bTotal\s+for\b/)
    const chunk = endOffset >= 0 ? flat.slice(start, start + endOffset) : flat.slice(start, start + 5000)
    const headerEnd = chunk.lastIndexOf('Value (INR)')
    const dataSection = headerEnd >= 0 ? chunk.slice(headerEnd + 'Value (INR)'.length) : chunk
    const rowRe = /([A-Z][a-zA-Z][\w\s,().&'/-]*?(?:Fund|Scheme|ETF|FoF)[a-zA-Z\s,().&'/-]*?-\s*(?:Dir|Direct|Reg|Regular)(?:\s+(?:Gr|Growth|IDCW|Dividend))?)\s+(?:(?:\d{2}-[A-Za-z]{3}-\d{4})\s+)?(?:Lump\s+sum|Systematic\s+Transactions?|STP|SWP|SIP|Mandate)[^\d]*?(\d{2}-[A-Za-z]{3}-\d{4})\s+([\d]+\.[\d]+)\s+([\d,]+\.[\d]{3})\s+([\d,]+\.[\d]{2})\s+([\d,]+\.[\d]{2})/g
    const seen = new Map()
    let row
    while ((row = rowRe.exec(dataSection)) !== null) {
      const rawName = row[1].trim()
      const nav = parseNum(row[3]), units = parseNum(row[4]), cost = parseNum(row[5]), val = parseNum(row[6])
      if (!nav || !units || units <= 0) continue
      if (rawName.length < 5 || /^(Value|Cost|Units|NAV|Scheme|Market)\b/i.test(rawName)) continue
      const name = cleanName(expandAbbr(rawName))
      const { plan, option } = extractPlanOption(name)
      const key = name.toLowerCase().slice(0, 35)
      if (seen.has(key)) {
        const ex = seen.get(key)
        ex.holding.units = parseFloat((ex.holding.units + units).toFixed(3))
        ex._invested = (ex._invested || 0) + (cost || 0)
        ex._currentValue = (ex._currentValue || 0) + (val || 0)
        ex.holding.avg_cost = ex._invested && ex.holding.units ? parseFloat((ex._invested / ex.holding.units).toFixed(4)) : nav
      } else {
        seen.set(key, { asset: { name, plan, option, subtype: classifyMFSubtype(name) }, holding: { units: parseFloat(units.toFixed(3)), avg_cost: cost && units ? parseFloat((cost/units).toFixed(4)) : nav }, _nav: nav, _currentValue: val, _invested: cost })
      }
    }
    holdings.push(...seen.values())
  }
  return holdings
}

function parsePortfolioValuation(text) {
  const holdings = []
  const flat = text.replace(/\t/g, ' ').replace(/\n/g, ' ')
  if (!/Portfolio\s+Valuation/i.test(flat)) return holdings
  const re = /(\d+\/\d+)\s+([A-Z][a-zA-Z\s\-,().&']+?(?:Direct|Regular)(?:\s+Growth)?)\s+(?:DIRECT|REGULAR)\s+(\d{2}-[A-Z]{3}-\d{4})\s+([\d.]+)\s+([\d,]+\.\d{3})\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})/g
  let m
  while ((m = re.exec(flat)) !== null) {
    const folio = m[1], rawName = m[2].trim()
    const nav = parseNum(m[4]), units = parseNum(m[5]), value = parseNum(m[6]), cost = parseNum(m[7])
    if (!nav || !units || units <= 0) continue
    const name = cleanName(rawName)
    const { plan, option } = extractPlanOption(name)
    holdings.push({ asset: { name, folio_number: folio, plan, option, subtype: classifyMFSubtype(name) }, holding: { units: parseFloat(units.toFixed(3)), avg_cost: cost && units ? parseFloat((cost/units).toFixed(4)) : nav }, _nav: nav, _currentValue: value, _invested: cost })
  }
  return holdings
}

function parseKFintechTabular(pages) {
  const holdings = []
  for (const pageText of pages) {
    const lines = pageText.split('\n')
    let inSummary = false, pastHeader = false
    for (const line of lines) {
      const cols = line.split('\t').map(c => c.trim()).filter(Boolean)
      const joined = cols.join(' ')
      if (/Account\s+Summary\s+as\s+on/i.test(joined)) { inSummary = true; pastHeader = false; continue }
      if (inSummary && /^SEF\s*\/|^Opening Balance/i.test(joined)) { inSummary = false; continue }
      if (inSummary && /\bNAV\b.*\bUnits\b|\bCost\s*\(INR\)/i.test(joined)) { pastHeader = true; continue }
      if (!inSummary || !pastHeader) continue
      if (cols.length < 5) continue
      const last4 = cols.slice(-4)
      if (!last4.every(c => /^[\d,]+\.\d+$/.test(c))) continue
      const dateIdx = cols.findIndex(c => /^\d{2}-[A-Za-z]{3}-\d{4}$/.test(c))
      if (dateIdx < 0) continue
      const nav = parseNum(cols[dateIdx + 1]), units = parseNum(cols[dateIdx + 2]), cost = parseNum(cols[dateIdx + 3]), val = parseNum(cols[dateIdx + 4])
      if (!nav || !units || units <= 0) continue
      const modeIdx = cols.findIndex(c => /^(?:Lump|Systematic|STP|SWP|SIP|Mandate)/i.test(c))
      const nameParts = modeIdx > 0 ? cols.slice(0, modeIdx) : cols.slice(0, dateIdx - 1)
      const rawName = nameParts.join(' ')
      if (!rawName || rawName.length < 5 || !/Fund|Scheme|ETF/i.test(rawName)) continue
      const name = cleanName(expandAbbr(rawName))
      const { plan, option } = extractPlanOption(name)
      const key = name.toLowerCase().slice(0, 35)
      const existing = holdings.find(h => h.asset.name.toLowerCase().slice(0, 35) === key)
      if (existing) {
        existing.holding.units = parseFloat((existing.holding.units + units).toFixed(3))
        existing._invested = (existing._invested || 0) + (cost || 0)
        existing._currentValue = (existing._currentValue || 0) + (val || 0)
        existing.holding.avg_cost = existing._invested && existing.holding.units ? parseFloat((existing._invested / existing.holding.units).toFixed(4)) : nav
      } else {
        holdings.push({ asset: { name, plan, option, subtype: classifyMFSubtype(name) }, holding: { units: parseFloat(units.toFixed(3)), avg_cost: cost && units ? parseFloat((cost/units).toFixed(4)) : nav }, _nav: nav, _currentValue: val, _invested: cost })
      }
    }
  }
  return holdings
}

function parseAll(pages) {
  const flatText = pages.join('\n')
  const candidates = [parseCamsISINFormat(flatText), parseKFintechFormat(flatText), parsePortfolioValuation(flatText), parseKFintechTabular(pages)]
  let best = []
  for (const r of candidates) { if (r.length > best.length) best = r }
  const seen = new Map()
  for (const h of best) {
    const key = h.asset.isin || h.asset.name?.toLowerCase().slice(0, 40)
    if (!seen.has(key) || h.holding.units > seen.get(key).holding.units) seen.set(key, h)
  }
  return [...seen.values()].filter(h => h.holding.units > 0 && h.asset.name?.length > 3)
}

// ─── Test cases ────────────────────────────────────────────────────────────────

const TEST_CASES = [
  {
    label: 'CAMS — Axis Mid Cap single folio (8pp)',
    path: 'C:/Users/rashm/Downloads/account_statement.pdf',
    password: '',
    expect: { minFunds: 1, nameIncludes: ['Axis Mid Cap'], noGarbage: true },
  },
  {
    label: 'CAMS — Axis Mid Cap 2nd folio (2pp)',
    path: 'C:/Users/rashm/Downloads/account_statement-1.pdf',
    password: '',
    expect: { minFunds: 1, nameIncludes: ['Axis Mid Cap'], noGarbage: true },
  },
  {
    label: 'KFintech — Kotak Flexicap (19pp, Lump sum + SIP)',
    path: 'C:/Users/rashm/Downloads/AccountStatement (1).pdf',
    password: '',
    expect: { minFunds: 1, nameIncludes: ['Kotak Flexicap'], noGarbage: true, minUnits: 12000 },
  },
  {
    label: 'KFintech — Kotak Flexicap (5pp, single mode)',
    path: 'C:/Users/rashm/Downloads/AccountStatement.pdf',
    password: '',
    expect: { minFunds: 1, nameIncludes: ['Kotak Flexicap'], noGarbage: true },
  },
  {
    label: 'KFintech — Kotak Flexicap (18pp, most recent Jan 2026)',
    path: 'C:/Users/rashm/Downloads/AccountStatement (2).pdf',
    password: '',
    expect: { minFunds: 1, nameIncludes: ['Kotak Flexicap'], noGarbage: true },
  },
  {
    label: 'CAMS Portfolio Valuation Report (1pp)',
    path: 'C:/Users/rashm/Downloads/PanStatement.pdf',
    password: '',
    expect: { minFunds: 1, nameIncludes: ['Kotak Flexicap'], noGarbage: true },
  },
]

console.log('\n══════════════════════════════════════════════════════')
console.log('  CAS / MF Statement Parser — Full Test Suite')
console.log('══════════════════════════════════════════════════════\n')

let totalFunds = 0, totalValue = 0, totalInvested = 0

for (const tc of TEST_CASES) {
  const exists = existsSync(tc.path.replace(/\//g, '/'))
  if (!exists) { console.log(`  ⊘  SKIP: ${tc.label}`); continue }

  console.log(`\n▸ ${tc.label}`)
  try {
    const pages = await extractPages(tc.path, tc.password)
    chk('PDF opened', pages.length > 0, `${pages.length} pages`)

    const holdings = parseAll(pages)
    const { minFunds = 1, nameIncludes = [], noGarbage = false, minUnits } = tc.expect

    chk(`Min ${minFunds} fund(s)`, holdings.length >= minFunds, `${holdings.length} found`)

    for (const expected of nameIncludes) {
      const found = holdings.some(h => h.asset.name.toLowerCase().includes(expected.toLowerCase()))
      chk(`Fund "${expected}" found`, found, found ? holdings.find(h => h.asset.name.toLowerCase().includes(expected.toLowerCase()))?.asset.name : 'NOT FOUND')
    }

    if (noGarbage) {
      const garbage = holdings.filter(h => h.asset.name.length > 80 || /^(Value|Cost|Units|Market|INR|CRS|UBO|PAN|Not applicable)/i.test(h.asset.name))
      chk('No garbage names', garbage.length === 0, garbage.length === 0 ? 'clean' : `GARBAGE: ${garbage.map(h => h.asset.name.slice(0,40)).join(', ')}`)
    }

    if (minUnits) {
      const total = holdings.reduce((s, h) => s + h.holding.units, 0)
      chk(`Total units ≥ ${minUnits}`, total >= minUnits, total.toFixed(3))
    }

    // Print holdings detail
    for (const h of holdings) {
      const val = h._currentValue ?? (h.holding.units * (h._nav ?? 0))
      totalFunds++; totalValue += val || 0; totalInvested += h._invested || 0
      console.log(`  ┌─ ${h.asset.name}`)
      console.log(`  │  ${h.asset.plan} · ${h.asset.option} · ${h.asset.subtype}`)
      if (h.asset.isin) console.log(`  │  ISIN: ${h.asset.isin}`)
      if (h.asset.folio_number) console.log(`  │  Folio: ${h.asset.folio_number}`)
      console.log(`  │  Units: ${h.holding.units} | NAV: ₹${h._nav?.toFixed(2) ?? '?'} | Avg Cost: ₹${h.holding.avg_cost?.toFixed(2) ?? '?'}`)
      const gain = val && h._invested ? ((val - h._invested) / h._invested * 100).toFixed(1) : '?'
      console.log(`  │  Invested: ₹${(h._invested||0).toLocaleString('en-IN')} | Value: ₹${(val||0).toLocaleString('en-IN')} | Gain: ${gain}%`)
      console.log(`  └─`)
    }
  } catch (e) { fail('Parse', e.message) }
}

// Robustness
console.log('\n▸ Robustness')
chk('Empty → 0', parseAll(['']).length === 0, 'yes')
chk('Garbled → 0', parseAll(['random text with no fund info']).length === 0, 'yes')

// Summary
console.log(`\n  Combined portfolio across all statements:`)
console.log(`  Funds: ${totalFunds} | Invested: ₹${totalInvested.toLocaleString('en-IN')} | Value: ₹${totalValue.toLocaleString('en-IN')}`)
console.log(`\n══════════════════════════════════════════════════════`)
console.log(`  Results: ${passed} passed, ${failed} failed`)
console.log(`══════════════════════════════════════════════════════\n`)
process.exit(failed > 0 ? 1 : 0)
