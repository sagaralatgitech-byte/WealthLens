import { useMemo } from 'react'
import { useAssetStore } from '@/stores/assetStore'
import { usePriceStore } from '@/stores/priceStore'
import { useNavStore, PAGES, RETURNS_MODES } from '@/stores/navStore'
import { CATEGORY_META, ASSET_CATEGORIES } from '@/lib/constants'
import { computeCurrentValue, computeXIRR } from '@/lib/portfolio'
import { formatINR, formatPct, formatXIRR, gainClass, isInflowTx } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { PriceRefreshBar } from '@/components/assets/PriceRefreshBar'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'
import {
  TrendingUp, Wallet, ArrowUpRight, Plus, ChevronRight,
  BarChart3, Target, Sparkles, ToggleLeft, ToggleRight,
} from 'lucide-react'

function StatCard({ title, value, sub, icon: Icon, trend, onClick }) {
  return (
    <Card className={onClick ? 'cursor-pointer hover:border-slate-600 transition-colors' : ''} onClick={onClick}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <p className="text-slate-500 text-xs font-medium uppercase tracking-wider">{title}</p>
            <p className="text-white text-2xl font-bold mt-1.5 leading-tight">{value}</p>
            {sub && <p className="text-slate-400 text-xs mt-1">{sub}</p>}
          </div>
          {Icon && (
            <div className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center">
              <Icon className="w-4 h-4 text-slate-400" />
            </div>
          )}
        </div>
        {trend !== undefined && trend !== null && (
          <div className={`flex items-center gap-1 mt-3 text-xs font-medium ${gainClass(trend)}`}>
            <ArrowUpRight className="w-3 h-3" />
            {formatPct(trend)} overall return
          </div>
        )}
      </CardContent>
    </Card>
  )
}

const DONUT_COLORS = Object.fromEntries(
  Object.entries(CATEGORY_META).map(([cat, m]) => [cat, m.color])
)

export function Dashboard() {
  const navigate     = useNavStore(s => s.navigate)
  const returnsMode  = useNavStore(s => s.returnsMode)
  const setReturnsMode = useNavStore(s => s.setReturnsMode)
  const assets       = useAssetStore(s => s.assets)
  const holdings     = useAssetStore(s => s.holdings)
  const transactions = useAssetStore(s => s.transactions)
  const prices       = usePriceStore(s => s.prices)
  const usdInrRate   = usePriceStore(s => s.usdInrRate)

  const holdingsMap  = useMemo(() => new Map(holdings.map(h => [h.assetId, h])), [holdings])
  const assetNameMap = useMemo(() => new Map(assets.map(a => [a.id, a.name])), [assets])

  // Portfolio-level computed values
  const { totalInvested, totalCurrent, totalGain, byCategoryData } = useMemo(() => {
    let invested = 0, current = 0
    const data = []
    for (const cat of Object.values(ASSET_CATEGORIES)) {
      let catInvested = 0, catCurrent = 0
      for (const a of assets) {
        if (a.category !== cat) continue
        const cv = computeCurrentValue(a, holdingsMap.get(a.id), prices.get(a.id) ?? null, usdInrRate)
        catInvested += cv.investedValue
        catCurrent  += cv.currentValue
      }
      if (catInvested > 0 || catCurrent > 0) {
        invested += catInvested
        current  += catCurrent
        data.push({ cat, invested: catInvested, current: catCurrent, gain: catCurrent - catInvested, name: CATEGORY_META[cat].label })
      }
    }
    return { totalInvested: invested, totalCurrent: current, totalGain: current - invested, byCategoryData: data }
  }, [assets, holdingsMap, prices, usdInrRate])

  const totalGainPct = totalInvested ? (totalGain / totalInvested) * 100 : 0

  // Portfolio XIRR — all transactions in + today's total current value as terminal
  const portfolioXIRR = useMemo(() => {
    if (!transactions.length || totalCurrent === 0) return null
    const cashflows = []
    for (const tx of transactions) {
      if (!tx.date || tx.amount == null) continue
      const isInflow = ['buy', 'sip', 'deposit', 'bonus'].includes(tx.type)
      cashflows.push({ amount: isInflow ? -Number(tx.amount) : Number(tx.amount), date: new Date(tx.date) })
    }
    cashflows.push({ amount: totalCurrent, date: new Date() })
    cashflows.sort((a, b) => a.date - b.date)
    return computeXIRR(cashflows)
  }, [transactions, totalCurrent])

  const hasLivePrices = totalCurrent !== totalInvested

  const recentTx = useMemo(() =>
    [...transactions]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 5)
      .map(tx => ({ ...tx, assetName: assetNameMap.get(tx.assetId) ?? 'Unknown' })),
    [transactions, assetNameMap]
  )

  const topHoldings = useMemo(() =>
    assets
      .map(a => ({ asset: a, currentValue: computeCurrentValue(a, holdingsMap.get(a.id), prices.get(a.id) ?? null, usdInrRate).currentValue }))
      .sort((a, b) => b.currentValue - a.currentValue)
      .slice(0, 5),
    [assets, holdingsMap, prices, usdInrRate]
  )

  const isEmpty = assets.length === 0

  // What the gain/returns card shows depends on mode
  const gainCardValue = (() => {
    if (!hasLivePrices) return '—'
    if (returnsMode === RETURNS_MODES.XIRR) {
      return portfolioXIRR != null ? formatXIRR(portfolioXIRR) : formatPct(totalGainPct)
    }
    return formatINR(totalGain, true)
  })()

  const gainCardSub = (() => {
    if (!hasLivePrices) return 'Requires live prices'
    if (returnsMode === RETURNS_MODES.XIRR) {
      return portfolioXIRR != null ? `${formatPct(totalGainPct)} absolute` : 'Based on absolute gain'
    }
    return `${formatPct(totalGainPct)} return · ${portfolioXIRR != null ? formatXIRR(portfolioXIRR) + ' XIRR' : 'XIRR N/A'}`
  })()

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Portfolio Overview</h1>
          <p className="text-slate-400 text-sm mt-0.5">
            {assets.length > 0
              ? `${assets.length} assets across ${byCategoryData.length} categories`
              : 'Start building your portfolio'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Returns mode toggle */}
          {!isEmpty && (
            <button
              onClick={() => setReturnsMode(returnsMode === RETURNS_MODES.ABSOLUTE ? RETURNS_MODES.XIRR : RETURNS_MODES.ABSOLUTE)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-300 hover:border-slate-500 transition-colors"
              title="Toggle between Absolute and XIRR returns"
            >
              {returnsMode === RETURNS_MODES.XIRR
                ? <ToggleRight className="w-4 h-4 text-emerald-400" />
                : <ToggleLeft className="w-4 h-4 text-slate-500" />}
              {returnsMode === RETURNS_MODES.XIRR ? 'XIRR' : 'Absolute'}
            </button>
          )}
          <Button onClick={() => navigate(PAGES.ASSETS)} className="gap-2">
            <Plus className="w-4 h-4" /> Add Asset
          </Button>
        </div>
      </div>

      {isEmpty && (
        <Card>
          <CardContent className="py-16 text-center">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center mx-auto mb-4">
              <Sparkles className="w-7 h-7 text-emerald-400" />
            </div>
            <h3 className="text-slate-200 font-semibold text-lg">Welcome to WealthLens</h3>
            <p className="text-slate-500 text-sm mt-2 max-w-sm mx-auto">
              Your encrypted local finance vault is ready. Start by adding your first asset.
            </p>
            <Button className="mt-6 gap-2" onClick={() => navigate(PAGES.ASSETS)}>
              <Plus className="w-4 h-4" /> Add Your First Asset
            </Button>
          </CardContent>
        </Card>
      )}

      {!isEmpty && (
        <>
          <PriceRefreshBar />

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Total Invested"
              value={formatINR(totalInvested, true)}
              sub={`${assets.length} assets`}
              icon={Wallet}
              onClick={() => navigate(PAGES.ASSETS)}
            />
            <StatCard
              title="Current Value"
              value={formatINR(totalCurrent, true)}
              sub={hasLivePrices ? 'With live prices' : 'Refresh to load prices'}
              icon={TrendingUp}
            />
            <StatCard
              title={returnsMode === RETURNS_MODES.XIRR ? 'Portfolio XIRR' : 'Total Gain / Loss'}
              value={gainCardValue}
              sub={gainCardSub}
              icon={BarChart3}
              trend={hasLivePrices ? totalGainPct : null}
            />
            <StatCard
              title="Transactions"
              value={transactions.length}
              sub={`Across ${assets.length} assets`}
              icon={Target}
              onClick={() => navigate(PAGES.TRANSACTIONS)}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Allocation donut */}
            <Card>
              <CardHeader><CardTitle>Asset Allocation</CardTitle></CardHeader>
              <CardContent>
                <div className="flex items-center gap-6">
                  <ResponsiveContainer width={160} height={160}>
                    <PieChart>
                      <Pie data={byCategoryData} dataKey="current" nameKey="name"
                        innerRadius={50} outerRadius={75} paddingAngle={2}>
                        {byCategoryData.map(({ cat }) => (
                          <Cell key={cat} fill={DONUT_COLORS[cat]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => formatINR(v, true)} contentStyle={{
                        background: '#1e293b', border: '1px solid #334155',
                        borderRadius: '8px', color: '#e2e8f0', fontSize: '12px',
                      }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex-1 space-y-2">
                    {byCategoryData.map(({ cat, current, gain, name }) => {
                      const pct  = totalCurrent > 0 ? (current / totalCurrent) * 100 : 0
                      const meta = CATEGORY_META[cat]
                      return (
                        <div key={cat} className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: meta.color }} />
                          <span className="text-slate-300 text-xs flex-1 truncate">{name}</span>
                          {hasLivePrices && gain !== 0 && (
                            <span className={`text-[10px] ${gainClass(gain)}`}>{formatPct((gain / (current - gain)) * 100, 1)}</span>
                          )}
                          <span className="text-slate-400 text-xs">{pct.toFixed(1)}%</span>
                          <span className="text-slate-300 text-xs font-medium">{formatINR(current, true)}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Top Holdings */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Top Holdings</CardTitle>
                  <Button variant="ghost" size="sm" className="gap-1 text-slate-400 hover:text-slate-200 text-xs"
                    onClick={() => navigate(PAGES.ASSETS)}>
                    View All <ChevronRight className="w-3 h-3" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {topHoldings.map(({ asset, currentValue }, i) => {
                    const meta = CATEGORY_META[asset.category]
                    const pct  = totalCurrent > 0 ? (currentValue / totalCurrent) * 100 : 0
                    return (
                      <div key={asset.id} className="flex items-center gap-3">
                        <span className="text-slate-600 text-xs w-4">{i + 1}</span>
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${meta.bgColor} text-[10px] font-bold flex-shrink-0`}
                          style={{ color: meta.color }}>
                          {(asset.ticker || asset.name || '?').slice(0, 3).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-slate-200 text-xs font-medium truncate">{asset.name}</p>
                          <div className="w-full bg-slate-800 rounded-full h-1 mt-1">
                            <div className="h-1 rounded-full" style={{ width: `${pct}%`, background: meta.color }} />
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="text-slate-200 text-xs font-medium">{formatINR(currentValue, true)}</p>
                          <p className="text-slate-500 text-xs">{pct.toFixed(1)}%</p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Recent Transactions */}
          {recentTx.length > 0 && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Recent Transactions</CardTitle>
                  <Button variant="ghost" size="sm" className="gap-1 text-slate-400 hover:text-slate-200 text-xs"
                    onClick={() => navigate(PAGES.TRANSACTIONS)}>
                    View All <ChevronRight className="w-3 h-3" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {recentTx.map((tx, i) => (
                    <div key={tx.id ?? i} className="flex items-center justify-between py-1.5">
                      <div className="flex items-center gap-3">
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${isInflowTx(tx.type) ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                          {tx.type.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-slate-200 text-sm font-medium">{tx.assetName}</p>
                          <p className="text-slate-500 text-xs capitalize">{tx.type} · {tx.date}</p>
                        </div>
                      </div>
                      <p className="text-slate-200 text-sm font-medium">{formatINR(tx.amount)}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
