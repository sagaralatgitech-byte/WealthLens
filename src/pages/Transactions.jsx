import { useState, useMemo } from 'react'
import { useAssetStore } from '@/stores/assetStore'
import { formatINR, formatDate, gainClass, isInflowTx, txIconColorClass, formatUnits, formatPct } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import {
  ArrowUpRight, ArrowDownRight, Search, TrendingUp,
  TrendingDown, ArrowLeftRight, Filter,
} from 'lucide-react'

const TX_TYPES = ['all', 'buy', 'sell', 'sip', 'deposit', 'withdrawal', 'dividend', 'interest', 'bonus']

const TYPE_COLORS = {
  buy:        'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  sip:        'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  deposit:    'bg-blue-500/10 text-blue-400 border-blue-500/20',
  bonus:      'bg-purple-500/10 text-purple-400 border-purple-500/20',
  sell:       'bg-red-500/10 text-red-400 border-red-500/20',
  withdrawal: 'bg-red-500/10 text-red-400 border-red-500/20',
  dividend:   'bg-amber-500/10 text-amber-400 border-amber-500/20',
  interest:   'bg-amber-500/10 text-amber-400 border-amber-500/20',
}

export function Transactions() {
  const [search, setSearch]       = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [showFilters, setShowFilters] = useState(false)

  const assets       = useAssetStore(s => s.assets)
  const transactions = useAssetStore(s => s.transactions)

  const assetNameMap = useMemo(() => new Map(assets.map(a => [a.id, { name: a.name, ticker: a.ticker, category: a.category }])), [assets])

  const searchLower = search.toLowerCase()

  const filtered = useMemo(() => {
    return [...transactions]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .filter(tx => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false
        if (searchLower) {
          const assetInfo = assetNameMap.get(tx.assetId)
          const name = assetInfo?.name?.toLowerCase() ?? ''
          const ticker = assetInfo?.ticker?.toLowerCase() ?? ''
          if (!name.includes(searchLower) && !ticker.includes(searchLower)) return false
        }
        return true
      })
  }, [transactions, typeFilter, searchLower, assetNameMap])

  // Summary stats
  const summary = useMemo(() => {
    let totalIn = 0, totalOut = 0
    for (const tx of filtered) {
      if (isInflowTx(tx.type)) totalIn += Number(tx.amount ?? 0)
      else totalOut += Number(tx.amount ?? 0)
    }
    return { totalIn, totalOut, net: totalIn - totalOut, count: filtered.length }
  }, [filtered])

  // Group by month
  const grouped = useMemo(() => {
    const groups = new Map()
    for (const tx of filtered) {
      const d = new Date(tx.date)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const label = d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
      if (!groups.has(key)) groups.set(key, { label, txs: [] })
      groups.get(key).txs.push(tx)
    }
    return [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [filtered])

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Transactions</h1>
          <p className="text-slate-400 text-sm mt-0.5">
            {transactions.length} total transactions across {assets.length} assets
          </p>
        </div>
        <Button variant="outline" size="sm" className="gap-2" onClick={() => setShowFilters(f => !f)}>
          <Filter className="w-3.5 h-3.5" />
          Filters
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-slate-500 text-xs uppercase tracking-wider">Total Invested</p>
            <p className="text-white font-bold text-xl mt-1">{formatINR(summary.totalIn, true)}</p>
            <p className="text-slate-500 text-xs mt-0.5">Buys · SIPs · Deposits</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-slate-500 text-xs uppercase tracking-wider">Total Withdrawn</p>
            <p className="text-white font-bold text-xl mt-1">{formatINR(summary.totalOut, true)}</p>
            <p className="text-slate-500 text-xs mt-0.5">Sells · Withdrawals</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-slate-500 text-xs uppercase tracking-wider">Net Deployed</p>
            <p className={cn('font-bold text-xl mt-1', gainClass(summary.net))}>{formatINR(summary.net, true)}</p>
            <p className="text-slate-500 text-xs mt-0.5">Invested − Withdrawn</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-slate-500 text-xs uppercase tracking-wider">Showing</p>
            <p className="text-white font-bold text-xl mt-1">{summary.count}</p>
            <p className="text-slate-500 text-xs mt-0.5">of {transactions.length} transactions</p>
          </CardContent>
        </Card>
      </div>

      {/* Search + type filter */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <Input
            placeholder="Search by asset name or ticker…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {/* Type filter pills */}
        <div className="flex gap-1.5 flex-wrap">
          {TX_TYPES.map(type => (
            <button
              key={type}
              onClick={() => setTypeFilter(type)}
              className={cn(
                'px-3 py-1 rounded-full text-xs font-medium border transition-colors capitalize',
                typeFilter === type
                  ? type === 'all'
                    ? 'bg-slate-200 text-slate-900 border-slate-200'
                    : cn(TYPE_COLORS[type] ?? 'bg-slate-700 text-slate-300 border-slate-600', 'border')
                  : 'bg-slate-900 text-slate-500 border-slate-700 hover:border-slate-500 hover:text-slate-300'
              )}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {/* Transaction list grouped by month */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <ArrowLeftRight className="w-8 h-8 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400 font-medium">No transactions found</p>
            <p className="text-slate-600 text-sm mt-1">Try adjusting your filters</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {grouped.map(([key, { label, txs }]) => {
            const monthIn  = txs.filter(t => isInflowTx(t.type)).reduce((s, t) => s + Number(t.amount ?? 0), 0)
            const monthOut = txs.filter(t => !isInflowTx(t.type)).reduce((s, t) => s + Number(t.amount ?? 0), 0)
            return (
              <Card key={key}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm text-slate-300 font-semibold">{label}</CardTitle>
                    <div className="flex items-center gap-3 text-xs">
                      {monthIn > 0 && (
                        <span className="flex items-center gap-1 text-emerald-400">
                          <TrendingDown className="w-3 h-3" /> {formatINR(monthIn, true)}
                        </span>
                      )}
                      {monthOut > 0 && (
                        <span className="flex items-center gap-1 text-red-400">
                          <TrendingUp className="w-3 h-3" /> {formatINR(monthOut, true)}
                        </span>
                      )}
                      <Badge variant="outline" className="text-[10px]">{txs.length}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="space-y-0.5">
                    {txs.map((tx, i) => {
                      const assetInfo = assetNameMap.get(tx.assetId)
                      const isIn = isInflowTx(tx.type)
                      return (
                        <div key={tx.id ?? i}
                          className="flex items-center justify-between py-2.5 border-b border-slate-800/50 last:border-0">
                          <div className="flex items-center gap-3">
                            <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0', txIconColorClass(tx.type))}>
                              {isIn
                                ? <ArrowDownRight className="w-4 h-4" />
                                : <ArrowUpRight className="w-4 h-4" />}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="text-slate-200 text-sm font-medium">
                                  {assetInfo?.name ?? 'Unknown Asset'}
                                </p>
                                {assetInfo?.ticker && (
                                  <Badge variant="outline" className="text-[10px] px-1.5 py-0">{assetInfo.ticker}</Badge>
                                )}
                                <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full border capitalize', TYPE_COLORS[tx.type] ?? 'bg-slate-700 text-slate-400 border-slate-600')}>
                                  {tx.type}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500">
                                <span>{formatDate(tx.date)}</span>
                                {tx.units != null && <span>· {formatUnits(tx.units)} units</span>}
                                {tx.price != null && <span>@ {formatINR(tx.price)}</span>}
                                {tx.notes && <span>· {tx.notes}</span>}
                              </div>
                            </div>
                          </div>
                          <p className={cn('text-sm font-semibold flex-shrink-0', isIn ? 'text-slate-200' : 'text-red-400')}>
                            {isIn ? '' : '−'}{formatINR(tx.amount)}
                          </p>
                        </div>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
