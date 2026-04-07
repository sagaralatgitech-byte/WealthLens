/**
 * Reports & Insights Page — Phase 7
 *
 * Sections:
 *  1. Net Worth Over Time   — line chart from IndexedDB snapshots
 *  2. Category Allocation   — donut + bar breakdown
 *  3. Best / Worst Performers — sorted by gain %
 *  4. Tax Summary           — STCG vs LTCG (equity 1yr, debt 3yr)
 */
import { useEffect, useMemo, useState } from 'react'
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import { TrendingUp, TrendingDown, BarChart3, Receipt, Layers, Award, AlertCircle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAssetStore } from '@/stores/assetStore'
import { usePriceStore } from '@/stores/priceStore'
import { computeCurrentValue } from '@/lib/portfolio'
import { CATEGORY_META, ASSET_SUBTYPES } from '@/lib/constants'
import { formatINR, formatPct, gainClass, formatDate } from '@/lib/utils'
import db from '@/lib/db'

// ─── Helpers ──────────────────────────────────────────────────────────────────

const EQUITY_SUBTYPES = new Set([
  ASSET_SUBTYPES.STOCK_NSE_BSE, ASSET_SUBTYPES.STOCK_US, ASSET_SUBTYPES.ETF,
  ASSET_SUBTYPES.MF_EQUITY, ASSET_SUBTYPES.MF_ELSS, ASSET_SUBTYPES.MF_INDEX,
  ASSET_SUBTYPES.MF_HYBRID, ASSET_SUBTYPES.GOLD_ETF, ASSET_SUBTYPES.SGB,
  ASSET_SUBTYPES.GOLD_PHYSICAL, ASSET_SUBTYPES.CRYPTO,
])

const DEBT_SUBTYPES = new Set([
  ASSET_SUBTYPES.FD, ASSET_SUBTYPES.RD, ASSET_SUBTYPES.PPF, ASSET_SUBTYPES.EPF,
  ASSET_SUBTYPES.BOND, ASSET_SUBTYPES.GOVT_SECURITY, ASSET_SUBTYPES.NSC,
  ASSET_SUBTYPES.MF_DEBT, ASSET_SUBTYPES.LIQUID_FUND,
])

function taxThresholdMonths(subtype) {
  return DEBT_SUBTYPES.has(subtype) ? 36 : 12   // 3yr for debt, 1yr for equity
}

function monthsHeld(purchaseDateStr) {
  if (!purchaseDateStr) return 0
  const now = new Date()
  const d   = new Date(purchaseDateStr)
  return Math.max(0, Math.round((now - d) / (1000 * 60 * 60 * 24 * 30.44)))
}

// ─── Custom Tooltip ───────────────────────────────────────────────────────────

function NetWorthTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs shadow-xl">
      <p className="text-slate-400 mb-1">{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ color: p.color }} className="font-semibold">
          {p.name}: {formatINR(p.value, true)}
        </p>
      ))}
    </div>
  )
}

function AllocationTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs shadow-xl">
      <p className="text-slate-200 font-semibold">{d.name}</p>
      <p className="text-slate-400">{formatINR(d.value, true)} ({d.pct?.toFixed(1)}%)</p>
    </div>
  )
}

// ─── Section: Net Worth Chart ─────────────────────────────────────────────────

function NetWorthChart({ snapshots }) {
  if (snapshots.length < 2) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <TrendingUp className="w-8 h-8 text-slate-600 mb-3" />
        <p className="text-slate-400 text-sm">Net worth history will appear here</p>
        <p className="text-slate-500 text-xs mt-1">
          Snapshots are saved automatically each time prices refresh. Come back tomorrow!
        </p>
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={snapshots} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
        <XAxis
          dataKey="label"
          tick={{ fill: '#64748b', fontSize: 11 }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          tick={{ fill: '#64748b', fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          tickFormatter={v => formatINR(v, true).replace('₹', '')}
          width={48}
        />
        <Tooltip content={<NetWorthTooltip />} />
        <Line
          type="monotone"
          dataKey="netWorth"
          name="Net Worth"
          stroke="#6366f1"
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4, fill: '#6366f1' }}
        />
        <Line
          type="monotone"
          dataKey="invested"
          name="Invested"
          stroke="#475569"
          strokeWidth={1.5}
          strokeDasharray="4 4"
          dot={false}
          activeDot={{ r: 3, fill: '#475569' }}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}

// ─── Section: Category Allocation ─────────────────────────────────────────────

const PIE_COLORS = Object.fromEntries(
  Object.entries(CATEGORY_META).map(([cat, m]) => [cat, m.color])
)

function CategoryAllocation({ categoryData }) {
  const pieData = categoryData.filter(d => d.value > 0)
  if (!pieData.length) return <p className="text-slate-500 text-sm py-8 text-center">No asset data</p>

  return (
    <div className="flex flex-col lg:flex-row gap-6 items-start">
      {/* Donut */}
      <div className="shrink-0 w-full lg:w-48">
        <ResponsiveContainer width="100%" height={180}>
          <PieChart>
            <Pie
              data={pieData}
              cx="50%" cy="50%"
              innerRadius={55} outerRadius={80}
              paddingAngle={2}
              dataKey="value"
            >
              {pieData.map((d) => (
                <Cell key={d.category} fill={PIE_COLORS[d.category] || '#64748b'} />
              ))}
            </Pie>
            <Tooltip content={<AllocationTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Bar + list */}
      <div className="flex-1 space-y-2 w-full">
        {categoryData.filter(d => d.value > 0).sort((a, b) => b.value - a.value).map(d => {
          const meta = CATEGORY_META[d.category]
          return (
            <div key={d.category} className="flex items-center gap-3">
              <div className={`w-2 h-2 rounded-full shrink-0`} style={{ background: PIE_COLORS[d.category] || '#64748b' }} />
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-center mb-0.5">
                  <span className="text-xs text-slate-300 truncate">{meta?.label || d.category}</span>
                  <span className="text-xs text-slate-400 shrink-0 ml-2">{d.pct?.toFixed(1)}%</span>
                </div>
                <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                  <div
                    className="h-1.5 rounded-full"
                    style={{ width: `${d.pct}%`, background: PIE_COLORS[d.category] || '#64748b' }}
                  />
                </div>
              </div>
              <span className="text-xs text-slate-300 shrink-0 w-20 text-right">{formatINR(d.value, true)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Section: Best/Worst Performers ──────────────────────────────────────────

function PerformersTable({ performers }) {
  const [tab, setTab] = useState('best')
  const sorted = tab === 'best'
    ? [...performers].sort((a, b) => b.gainPct - a.gainPct).slice(0, 8)
    : [...performers].sort((a, b) => a.gainPct - b.gainPct).slice(0, 8)

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {['best', 'worst'].map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              tab === t ? 'bg-slate-700 text-slate-100' : 'text-slate-400 hover:text-slate-300'
            }`}
          >
            {t === 'best' ? '🏆 Best' : '📉 Worst'}
          </button>
        ))}
      </div>

      {sorted.length === 0 && (
        <p className="text-slate-500 text-sm py-4 text-center">No live price data available yet</p>
      )}

      <div className="space-y-1.5">
        {sorted.map((p, i) => (
          <div key={p.id} className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-slate-800/50 hover:bg-slate-800 transition-colors">
            <span className="text-slate-600 text-xs w-4 shrink-0">{i + 1}</span>
            <div className="flex-1 min-w-0">
              <p className="text-slate-200 text-sm truncate">{p.name}</p>
              <p className="text-slate-500 text-xs">{p.category} · {formatINR(p.currentValue, true)}</p>
            </div>
            <div className="text-right shrink-0">
              <p className={`text-sm font-semibold ${gainClass(p.gainPct)}`}>{formatPct(p.gainPct)}</p>
              <p className={`text-xs ${gainClass(p.gain)}`}>{formatINR(p.gain, true)}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Section: Tax Summary ─────────────────────────────────────────────────────

function TaxSummary({ taxData }) {
  const { stcgAssets, ltcgAssets, totalSTCG, totalLTCG } = taxData

  const TaxNote = () => (
    <div className="flex gap-2 bg-amber-950/30 border border-amber-500/20 rounded-lg p-3 text-xs text-amber-300">
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
      <span>
        Indicative only. Equity/MF STCG (held &lt;1yr) taxed at 20%. LTCG (≥1yr) above ₹1.25L at 12.5%.
        Debt STCG at slab rate, LTCG (≥3yr) at 20% with indexation. Consult a tax advisor.
      </span>
    </div>
  )

  if (!stcgAssets.length && !ltcgAssets.length) {
    return (
      <div className="space-y-3">
        <TaxNote />
        <p className="text-slate-500 text-sm py-4 text-center">No gains data — add purchase dates to your holdings</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <TaxNote />
      <div className="grid grid-cols-2 gap-4">
        <div className={`rounded-xl p-4 border ${totalSTCG >= 0 ? 'bg-red-950/20 border-red-500/20' : 'bg-emerald-950/20 border-emerald-500/20'}`}>
          <p className="text-xs text-slate-400 mb-1">Short-Term Gains (STCG)</p>
          <p className={`text-xl font-bold ${gainClass(totalSTCG)}`}>{formatINR(totalSTCG, true)}</p>
          <p className="text-xs text-slate-500 mt-1">{stcgAssets.length} asset(s)</p>
        </div>
        <div className={`rounded-xl p-4 border ${totalLTCG >= 0 ? 'bg-emerald-950/20 border-emerald-500/20' : 'bg-red-950/20 border-red-500/20'}`}>
          <p className="text-xs text-slate-400 mb-1">Long-Term Gains (LTCG)</p>
          <p className={`text-xl font-bold ${gainClass(totalLTCG)}`}>{formatINR(totalLTCG, true)}</p>
          <p className="text-xs text-slate-500 mt-1">{ltcgAssets.length} asset(s)</p>
        </div>
      </div>

      {[
        { label: 'STCG Assets (short-term)', items: stcgAssets, isShort: true },
        { label: 'LTCG Assets (long-term)', items: ltcgAssets, isShort: false },
      ].map(({ label, items }) =>
        items.length > 0 ? (
          <div key={label} className="space-y-1.5">
            <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">{label}</p>
            {items.map(a => (
              <div key={a.id} className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-slate-800/40">
                <div className="flex-1 min-w-0">
                  <p className="text-slate-200 text-sm truncate">{a.name}</p>
                  <p className="text-slate-500 text-xs">{a.monthsHeld}mo held</p>
                </div>
                <p className={`text-sm font-semibold shrink-0 ${gainClass(a.gain)}`}>{formatINR(a.gain, true)}</p>
              </div>
            ))}
          </div>
        ) : null
      )}
    </div>
  )
}

// ─── Reports Page ─────────────────────────────────────────────────────────────

export function Reports() {
  const assets   = useAssetStore(s => s.assets)
  const holdings = useAssetStore(s => s.holdings)
  const prices   = usePriceStore(s => s.prices)
  const usdInrRate = usePriceStore(s => s.usdInrRate)

  const [snapshots, setSnapshots] = useState([])

  // Load snapshots from IndexedDB
  useEffect(() => {
    async function loadSnaps() {
      try {
        const rows = await db.snapshots.orderBy('date').toArray()
        // Group by week/month for chart readability
        const chartData = rows.map(r => ({
          label: new Date(r.date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
          netWorth: r.netWorth || 0,
          invested: r.invested || 0,
        }))
        // Limit to last 60 data points
        setSnapshots(chartData.slice(-60))
      } catch {
        setSnapshots([])
      }
    }
    loadSnaps()
  }, [])

  // Build per-asset metrics
  const assetMetrics = useMemo(() => {
    return assets.map(asset => {
      const holding   = holdings.find(h => h.assetId === asset.id)
      const priceData = prices.get(asset.id) ?? null
      if (!holding) return null
      const { currentValue, investedValue, gain, gainPct, hasLivePrice } =
        computeCurrentValue(asset, holding, priceData, usdInrRate)
      const mHeld = monthsHeld(holding.purchaseDate || holding.purchase_date)
      return {
        id: asset.id, name: asset.name, subtype: asset.subtype, category: asset.category,
        currentValue, investedValue, gain, gainPct, hasLivePrice, monthsHeld: mHeld,
      }
    }).filter(Boolean)
  }, [assets, holdings, prices, usdInrRate])

  const totalCurrent  = assetMetrics.reduce((s, a) => s + a.currentValue, 0)
  const totalInvested = assetMetrics.reduce((s, a) => s + a.investedValue, 0)

  // Category allocation data
  const categoryData = useMemo(() => {
    const map = {}
    for (const a of assetMetrics) {
      map[a.category] = (map[a.category] || 0) + a.currentValue
    }
    return Object.entries(CATEGORY_META).map(([category]) => ({
      category,
      name: CATEGORY_META[category]?.label || category,
      value: map[category] || 0,
      pct: totalCurrent > 0 ? ((map[category] || 0) / totalCurrent * 100) : 0,
    }))
  }, [assetMetrics, totalCurrent])

  // Performers (only assets with live price)
  const performers = useMemo(() =>
    assetMetrics.filter(a => a.hasLivePrice && a.investedValue > 0),
    [assetMetrics]
  )

  // Tax data
  const taxData = useMemo(() => {
    const stcgAssets = [], ltcgAssets = []
    let totalSTCG = 0, totalLTCG = 0

    for (const a of assetMetrics) {
      if (!a.hasLivePrice || a.gain === 0) continue
      const threshold = taxThresholdMonths(a.subtype)
      if (a.monthsHeld > 0 && a.monthsHeld < threshold) {
        stcgAssets.push(a); totalSTCG += a.gain
      } else if (a.monthsHeld >= threshold) {
        ltcgAssets.push(a); totalLTCG += a.gain
      }
    }
    return { stcgAssets, ltcgAssets, totalSTCG, totalLTCG }
  }, [assetMetrics])

  const overallGain    = totalCurrent - totalInvested
  const overallGainPct = totalInvested > 0 ? (overallGain / totalInvested * 100) : 0

  const sections = [
    {
      id: 'networth',
      icon: TrendingUp,
      title: 'Net Worth Over Time',
      subtitle: `${snapshots.length} data points`,
      content: <NetWorthChart snapshots={snapshots} />,
    },
    {
      id: 'allocation',
      icon: Layers,
      title: 'Portfolio Allocation',
      subtitle: `${assets.length} assets`,
      content: <CategoryAllocation categoryData={categoryData} />,
    },
    {
      id: 'performers',
      icon: Award,
      title: 'Best & Worst Performers',
      subtitle: `${performers.length} assets with live prices`,
      content: <PerformersTable performers={performers} />,
    },
    {
      id: 'tax',
      icon: Receipt,
      title: 'Tax Summary',
      subtitle: 'STCG / LTCG estimate for FY',
      content: <TaxSummary taxData={taxData} />,
    },
  ]

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Reports & Insights</h1>
        <p className="text-slate-400 text-sm mt-1">Deep-dive into your portfolio performance and tax position</p>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Value',    value: formatINR(totalCurrent, true),   color: 'text-slate-100' },
          { label: 'Total Invested', value: formatINR(totalInvested, true),  color: 'text-slate-100' },
          { label: 'Total Gain',     value: formatINR(overallGain, true),    color: gainClass(overallGain) },
          { label: 'Overall Return', value: formatPct(overallGainPct, 1),    color: gainClass(overallGainPct) },
        ].map(s => (
          <Card key={s.label}>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500 mb-1">{s.label}</p>
              <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main sections */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {sections.map(sec => (
          <Card key={sec.id}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <sec.icon className="w-4 h-4 text-indigo-400" />
                {sec.title}
                <span className="text-xs text-slate-500 font-normal ml-1">— {sec.subtitle}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>{sec.content}</CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
