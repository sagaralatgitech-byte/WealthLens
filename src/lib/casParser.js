/**
 * Mutual Fund Account Statement Parser
 *
 * Supported formats:
 *  1. CAMS individual fund statement  — "ISIN :" in summary table
 *  2. KFintech / Kotak statement      — "Account Summary as on [date]" section
 *  3. Portfolio Valuation Report      — "Portfolio Valuation Report" header (CAMS/KFintech)
 *
 * Password for CDSL CAS PDFs: PAN in uppercase (e.g. ASLPA3519M).
 * Most CAMS/KFintech standalone statements are NOT password-protected.
 */

import * as pdfjsLib from 'pdfjs-dist'

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url,
).href

// ─── PDF Text Extraction ───────────────────────────────────────────────────────
// Groups items by y-coordinate (±3pt tolerance) so each visual row of the PDF
// becomes one line. Items within a row are sorted left→right and joined with \t.
// Rows are sorted top→bottom and joined with \n.

export async function extractPDFPages(file, password = '') {
  const arrayBuffer = await file.arrayBuffer()
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    password: password || undefined,
    useWorkerFetch: false,
    isEvalSupported: false,
  })
  const pdf = await loadingTask.promise
  const pages = []
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    pages.push(itemsToRows(content.items))
  }
  return pages
}

/** Convert raw pdfjs items → row-structured text (tab-separated columns, newline-separated rows) */
function itemsToRows(items) {
  // Group by y position (±3pt tolerance)
  const buckets = []
  for (const item of items) {
    const y = item.transform[5]
    let bucket = buckets.find(b => Math.abs(b.y - y) <= 3)
    if (!bucket) { bucket = { y, items: [] }; buckets.push(bucket) }
    bucket.items.push({ x: item.transform[4], str: item.str })
  }
  return buckets
    .sort((a, b) => b.y - a.y)                         // top → bottom
    .map(b => b.items
      .sort((a, b) => a.x - b.x)                       // left → right
      .map(i => i.str.trim())
      .filter(Boolean)
      .join('\t')
    )
    .filter(Boolean)
    .join('\n')
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseNum(s) {
  if (!s) return null
  const n = parseFloat(String(s).replace(/[,\s₹`]/g, ''))
  return isNaN(n) ? null : n
}

function classifyMFSubtype(name) {
  const n = (name || '').toLowerCase()
  if (n.includes('elss') || n.includes('tax saver') || n.includes('tax saving')) return 'mf_elss'
  if (n.includes('index') || n.includes('nifty') || n.includes('sensex')) return 'mf_index'
  if (n.includes('liquid') || n.includes('overnight') || n.includes('money market')) return 'liquid_fund'
  if (n.includes('debt') || n.includes('bond') || n.includes('gilt') || n.includes('income') ||
      n.includes('duration') || n.includes('corporate') || n.includes('banking and psu')) return 'mf_debt'
  if (n.includes('hybrid') || n.includes('balanced') || n.includes('arbitrage') ||
      n.includes('multi asset')) return 'mf_hybrid'
  return 'mf_equity'
}

function extractPlanOption(name) {
  const n = (name || '').toLowerCase()
  return {
    plan: n.includes('direct') ? 'Direct' : n.includes('regular') ? 'Regular' : 'Direct',
    option: (n.includes('idcw') || n.includes('dividend')) ? 'IDCW (Dividend)' : 'Growth',
  }
}

function cleanName(s) {
  return s
    .replace(/\s{2,}/g, ' ')
    .replace(/\(Erstwhile[^)]+\)/gi, '')   // remove "(Erstwhile ...)" suffixes
    .replace(/[*]+/g, '')
    .trim()
    .replace(/\s*-\s*$/, '')              // trailing dash
    .trim()
}

// ─── Format 1: CAMS individual statement ─────────────────────────────────────
// Summary row: "[Name] (CODE) - : ISIN : INF...  [NAV]  [Units]  [Invested]  [Value]"
// Works on both space-joined AND tab-joined text

function parseCamsISINFormat(text) {
  const holdings = []
  // Use the flat joined text for this regex (works on space-joined version)
  const flat = text.replace(/\t/g, ' ').replace(/\n/g, ' ')
  const re = /([A-Za-z][A-Za-z\s\-,().]+?)\s*-\s*:\s*ISIN\s*:\s*(IN[A-Z0-9]{10})\s+([\d.]+)\s+([\d,]+\.\d+)\s+([\d,]+\.\d+)\s+([\d,]+\.\d+)/g
  let m
  while ((m = re.exec(flat)) !== null) {
    const rawName = m[1].replace(/\s*\([A-Z0-9\-]{2,8}\)\s*$/, '').trim()
    const isin    = m[2]
    const nav     = parseNum(m[3])
    const units   = parseNum(m[4])
    const invested = parseNum(m[5])
    const value   = parseNum(m[6])
    if (!nav || !units || units <= 0) continue
    const name = cleanName(rawName)
    const { plan, option } = extractPlanOption(name)
    holdings.push({
      asset: { name, isin, plan, option, subtype: classifyMFSubtype(name) },
      holding: {
        units: parseFloat(units.toFixed(3)),
        avg_cost: invested && units ? parseFloat((invested / units).toFixed(4)) : nav,
      },
      _nav: nav, _currentValue: value, _invested: invested,
    })
  }
  return holdings
}

// ─── Format 2: KFintech "Account Summary as on [date]" ────────────────────────
// Row-structured text (tab-separated). Each fund row looks like:
//   [Fund Name - Dir Gr] \t [Mode] \t [Date] \t [NAV] \t [Units] \t [Cost] \t [Value]
// OR in flat text (with spaces):
//   Kotak Flexicap Fund - Dir   Gr   Systematic Transactions  02-Jan-2026  99.557  1,689.126  ...

function parseKFintechFormat(text) {
  const holdings = []
  const flat = text.replace(/\t/g, ' ').replace(/\n/g, ' ')

  // Locate Account Summary sections
  const summaryRe = /Account\s+Summary\s+as\s+on\s+[\w\-]+/gi
  let sm
  while ((sm = summaryRe.exec(flat)) !== null) {
    const start = sm.index
    // Slice from summary start to "SEF /" or "Grand Total" (end of summary table)
    const endSearch = flat.slice(start)
    const endOffset = endSearch.search(/\bSEF\s*\/|\bGrand\s+Total\b|\bTotal\s+for\b/)
    const chunk = endOffset >= 0 ? flat.slice(start, start + endOffset) : flat.slice(start, start + 5000)

    // Anchor: only parse data that appears AFTER the "Value (INR)" column header
    const headerEnd = chunk.lastIndexOf('Value (INR)')
    const dataSection = headerEnd >= 0 ? chunk.slice(headerEnd + 'Value (INR)'.length) : chunk

    // Fund row regex — anchored to start after table headers
    // Name: starts with Capital word, ends with "- Dir[ect] [Gr[owth]|IDCW]"
    // Then: optional Maturity Date, then Mode (Lump sum / Systematic / etc.)
    // Then: NAV Date, NAV, Units, Cost, Value
    const rowRe = /([A-Z][a-zA-Z][\w\s,().&'/-]*?(?:Fund|Scheme|ETF|FoF)[a-zA-Z\s,().&'/-]*?-\s*(?:Dir|Direct|Reg|Regular)(?:\s+(?:Gr|Growth|IDCW|Dividend))?)\s+(?:(?:\d{2}-[A-Za-z]{3}-\d{4})\s+)?(?:Lump\s+sum|Systematic\s+Transactions?|STP|SWP|SIP|Mandate)[^\d]*?(\d{2}-[A-Za-z]{3}-\d{4})\s+([\d]+\.[\d]+)\s+([\d,]+\.[\d]{3})\s+([\d,]+\.[\d]{2})\s+([\d,]+\.[\d]{2})/g

    const seen = new Map()
    let row
    while ((row = rowRe.exec(dataSection)) !== null) {
      const rawName = row[1].trim()
      const nav   = parseNum(row[3])
      const units = parseNum(row[4])
      const cost  = parseNum(row[5])
      const val   = parseNum(row[6])
      if (!nav || !units || units <= 0) continue

      // Validate: name must look like a real fund (not table header artifact)
      if (rawName.length < 5 || /^(Value|Cost|Units|NAV|Scheme|Market)\b/i.test(rawName)) continue

      const name = cleanName(expandAbbr(rawName))
      const { plan, option } = extractPlanOption(name)
      const key = name.toLowerCase().slice(0, 35)

      if (seen.has(key)) {
        // Aggregate lump sum + SIP rows for same fund
        const ex = seen.get(key)
        ex.holding.units = parseFloat((ex.holding.units + units).toFixed(3))
        ex._invested = (ex._invested || 0) + (cost || 0)
        ex._currentValue = (ex._currentValue || 0) + (val || 0)
        ex.holding.avg_cost = ex._invested && ex.holding.units
          ? parseFloat((ex._invested / ex.holding.units).toFixed(4)) : nav
      } else {
        seen.set(key, {
          asset: { name, plan, option, subtype: classifyMFSubtype(name) },
          holding: {
            units: parseFloat(units.toFixed(3)),
            avg_cost: cost && units ? parseFloat((cost / units).toFixed(4)) : nav,
          },
          _nav: nav, _currentValue: val, _invested: cost,
        })
      }
    }
    holdings.push(...seen.values())
  }
  return holdings
}

function expandAbbr(name) {
  return name
    .replace(/\bDir\b/gi, 'Direct')
    .replace(/\bReg\b/gi, 'Regular')
    .replace(/\bGr\b/gi, 'Growth')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

// ─── Format 3: Portfolio Valuation Report (CAMS) ─────────────────────────────
// Row: "[FolioNo/Seq]  [Fund Name - Direct]  DIRECT  [DD-MON-YYYY]  [NAV]  [Units]  [Value]  [Cost]  ..."
// The fund name may be split across tab columns, reconstructed by joining.

function parsePortfolioValuation(text) {
  const holdings = []
  const flat = text.replace(/\t/g, ' ').replace(/\n/g, ' ')

  if (!/Portfolio\s+Valuation/i.test(flat)) return holdings

  // Matches: FolioNo  Fund Name (up to "Direct" or "Regular")  DIRECT/REGULAR  Date  NAV  Units  Value  Cost
  const re = /(\d+\/\d+)\s+([A-Z][a-zA-Z\s\-,().&']+?(?:Direct|Regular)(?:\s+Growth)?)\s+(?:DIRECT|REGULAR)\s+(\d{2}-[A-Z]{3}-\d{4})\s+([\d.]+)\s+([\d,]+\.\d{3})\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})/g

  let m
  while ((m = re.exec(flat)) !== null) {
    const folio     = m[1]
    const rawName   = m[2].trim()
    const nav       = parseNum(m[4])
    const units     = parseNum(m[5])
    const value     = parseNum(m[6])
    const cost      = parseNum(m[7])
    if (!nav || !units || units <= 0) continue

    const name = cleanName(rawName)
    const { plan, option } = extractPlanOption(name)
    holdings.push({
      asset: { name, folio_number: folio, plan, option, subtype: classifyMFSubtype(name) },
      holding: {
        units: parseFloat(units.toFixed(3)),
        avg_cost: cost && units ? parseFloat((cost / units).toFixed(4)) : nav,
      },
      _nav: nav, _currentValue: value, _invested: cost,
    })
  }
  return holdings
}

// ─── Format 4: KFintech row-by-row (tab-based) ───────────────────────────────
// After extracting row-structured text, each summary table row is a tab-separated line.
// Row format: [Fund Name - Dir\tGr]\t[Mode]\t[Date]\t[NAV]\t[Units]\t[Cost]\t[Value]

function parseKFintechTabular(pages) {
  const holdings = []

  for (const pageText of pages) {
    const lines = pageText.split('\n')
    let inSummary = false
    let pastHeader = false

    for (const line of lines) {
      const cols = line.split('\t').map(c => c.trim()).filter(Boolean)
      const joined = cols.join(' ')

      // Detect start of Account Summary section
      if (/Account\s+Summary\s+as\s+on/i.test(joined)) {
        inSummary = true
        pastHeader = false
        continue
      }
      // Section ends at transaction data start
      if (inSummary && /^SEF\s*\/|^Opening Balance|^Closing Balance/i.test(joined)) {
        inSummary = false
        continue
      }
      // Skip header rows
      if (inSummary && /\bNAV\b.*\bUnits\b|\bCost\s*\(INR\)/i.test(joined)) {
        pastHeader = true
        continue
      }
      if (!inSummary || !pastHeader) continue

      // Data row: must have ≥5 columns, last few must be numbers
      if (cols.length < 5) continue
      const last4 = cols.slice(-4)
      if (!last4.every(c => /^[\d,]+\.\d+$/.test(c))) continue

      // Numbers (last 4 cols: date?, NAV, Units, Cost, Value — but variable columns)
      // Find the date column
      const dateIdx = cols.findIndex(c => /^\d{2}-[A-Za-z]{3}-\d{4}$/.test(c))
      if (dateIdx < 0) continue

      const nav   = parseNum(cols[dateIdx + 1])
      const units = parseNum(cols[dateIdx + 2])
      const cost  = parseNum(cols[dateIdx + 3])
      const val   = parseNum(cols[dateIdx + 4])
      if (!nav || !units || units <= 0) continue

      // Fund name is everything before the mode word
      const modeIdx = cols.findIndex(c => /^(?:Lump\s+sum|Systematic|STP|SWP|SIP|Mandate)/i.test(c))
      const nameParts = modeIdx > 0 ? cols.slice(0, modeIdx) : cols.slice(0, dateIdx - 1)
      const rawName = nameParts.join(' ')
      if (!rawName || rawName.length < 5) continue
      if (!/Fund|Scheme|ETF/i.test(rawName)) continue

      const name = cleanName(expandAbbr(rawName))
      const { plan, option } = extractPlanOption(name)
      const key = name.toLowerCase().slice(0, 35)

      const existing = holdings.find(h => h.asset.name.toLowerCase().slice(0, 35) === key)
      if (existing) {
        existing.holding.units = parseFloat((existing.holding.units + units).toFixed(3))
        existing._invested = (existing._invested || 0) + (cost || 0)
        existing._currentValue = (existing._currentValue || 0) + (val || 0)
        existing.holding.avg_cost = existing._invested && existing.holding.units
          ? parseFloat((existing._invested / existing.holding.units).toFixed(4)) : nav
      } else {
        holdings.push({
          asset: { name, plan, option, subtype: classifyMFSubtype(name) },
          holding: {
            units: parseFloat(units.toFixed(3)),
            avg_cost: cost && units ? parseFloat((cost / units).toFixed(4)) : nav,
          },
          _nav: nav, _currentValue: val, _invested: cost,
        })
      }
    }
  }
  return holdings
}

// ─── Main entry ───────────────────────────────────────────────────────────────

export function parseCASPages(pages) {
  const flatText = pages.join('\n')

  // Try all parsers, pick whichever gives the most holdings
  const candidates = [
    parseCamsISINFormat(flatText),
    parseKFintechFormat(flatText),
    parsePortfolioValuation(flatText),
    parseKFintechTabular(pages),
  ]

  let best = []
  for (const result of candidates) {
    if (result.length > best.length) best = result
  }

  return deduplicateHoldings(best)
}

function deduplicateHoldings(holdings) {
  const seen = new Map()
  for (const h of holdings) {
    const key = h.asset.isin || h.asset.name?.toLowerCase().slice(0, 40)
    if (!seen.has(key) || h.holding.units > seen.get(key).holding.units) seen.set(key, h)
  }
  return [...seen.values()].filter(h => h.holding.units > 0 && h.asset.name?.length > 3)
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function parseCASPDF(file, password = '') {
  try {
    const pages = await extractPDFPages(file, password)
    const fullText = pages.join('\n')

    // Extract investor metadata
    const nameMatch = fullText.match(/(?:INVESTOR\s+NAME\s*:\s*|(?:First|Joint)\s+Holder\s*[12]?\s*:\s*)([A-Z][A-Z\s]{5,40}?)(?:\s*\n|\s{3,}|Email|Mobile)/i)
    const investorName = nameMatch?.[1]?.replace(/\s+/g, ' ').trim() || ''
    const panMatch = fullText.match(/\b([A-Z]{5}\d{4}[A-Z])\b/)
    const pan = panMatch?.[1] || ''
    const periodMatch = fullText.match(/(?:From|period|for\s+the\s+period)\s+(\d{2}[-\s][A-Za-z\d]+[-\s]\d{4})\s+(?:To|to)\s+(\d{2}[-\s][A-Za-z\d]+[-\s]\d{4})/i)
    const period = periodMatch ? `${periodMatch[1]} – ${periodMatch[2]}` : ''

    const holdings = parseCASPages(pages)
    return { holdings, investorName, period, pan, pageCount: pages.length }
  } catch (err) {
    if (err?.name === 'PasswordException' || err?.message?.toLowerCase().includes('password')) {
      throw new Error('Incorrect password. For CDSL CAS, try your PAN in uppercase (e.g. ASLPA3519M). For CAMS/KFintech statements, try leaving the password blank.')
    }
    throw err
  }
}
