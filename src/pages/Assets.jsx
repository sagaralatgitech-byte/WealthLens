import { useState, useMemo } from 'react'
import { useAssetStore } from '@/stores/assetStore'
import { usePriceStore } from '@/stores/priceStore'
import { useNavStore, RETURNS_MODES } from '@/stores/navStore'
import { ASSET_CATEGORIES, CATEGORY_META } from '@/lib/constants'
import { computeCurrentValue } from '@/lib/portfolio'
import { formatINR, gainClass, formatPct } from '@/lib/utils'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Spinner } from '@/components/ui/spinner'
import { AddAssetModal } from '@/components/assets/AddAssetModal'
import { AssetCard } from '@/components/assets/AssetCard'
import { Plus, Search, Wallet, ToggleLeft, ToggleRight } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

const ALL_TAB = 'all'

export function Assets() {
  const [addOpen, setAddOpen]   = useState(false)
  const [search, setSearch]     = useState('')
  const [activeTab, setActiveTab] = useState(ALL_TAB)

  const assets       = useAssetStore(s => s.assets)
  const holdings     = useAssetStore(s => s.holdings)
  const transactions = useAssetStore(s => s.transactions)
  const loading      = useAssetStore(s => s.loading)
  const prices     = usePriceStore(s => s.prices)
  const usdInrRate = usePriceStore(s => s.usdInrRate)
  const returnsMode    = useNavStore(s => s.returnsMode)
  const setReturnsMode = useNavStore(s => s.setReturnsMode)

  const holdingsMap     = useMemo(() => new Map(holdings.map(h => [h.assetId, h])), [holdings])
  const transactionsMap = useMemo(() => {
    const m = new Map()
    for (const tx of transactions) {
      if (!m.has(tx.assetId)) m.set(tx.assetId, [])
      m.get(tx.assetId).push(tx)
    }
    return m
  }, [transactions])

  const searchLower = search.toLowerCase()
  const filteredAssets = useMemo(() =>
    assets.filter(a => {
      const matchesSearch = !searchLower ||
        a.name?.toLowerCase().includes(searchLower) ||
        a.ticker?.toLowerCase().includes(searchLower) ||
        a.isin?.toLowerCase().includes(searchLower)
      return matchesSearch && (activeTab === ALL_TAB || a.category === activeTab)
    }),
    [assets, searchLower, activeTab]
  )

  // Category totals using live prices
  const { categoryTotals, grandTotal, grandCurrent } = useMemo(() => {
    const totals = {}
    let grandTotal = 0, grandCurrent = 0
    for (const cat of Object.values(ASSET_CATEGORIES)) {
      let invested = 0, current = 0, count = 0
      for (const a of assets) {
        if (a.category !== cat) continue
        const cv = computeCurrentValue(a, holdingsMap.get(a.id), prices.get(a.id) ?? null, usdInrRate)
        invested += cv.investedValue
        current  += cv.currentValue
        count++
      }
      totals[cat] = { invested, current, gain: current - invested, count }
      grandTotal   += invested
      grandCurrent += current
    }
    return { categoryTotals: totals, grandTotal, grandCurrent }
  }, [assets, holdingsMap, prices, usdInrRate])

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen"><Spinner size="xl" /></div>
  }

  const hasLive = grandCurrent !== grandTotal

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Assets</h1>
          <p className="text-slate-400 text-sm mt-0.5">
            {assets.length} assets ·{' '}
            {hasLive
              ? <>{formatINR(grandCurrent, true)} current <span className={cn('text-xs', gainClass(grandCurrent - grandTotal))}>({formatPct((grandCurrent - grandTotal) / grandTotal * 100, 1)})</span></>
              : <>{formatINR(grandTotal, true)} invested</>
            }
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Returns mode toggle */}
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
          <Button onClick={() => setAddOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" /> Add Asset
          </Button>
        </div>
      </div>

      {/* Category summary strip — show top 4 categories by current value */}
      {assets.length > 0 && (
        <div className="grid grid-cols-4 gap-3 mb-6">
          {Object.entries(ASSET_CATEGORIES)
            .filter(([, cat]) => categoryTotals[cat]?.count > 0)
            .sort(([, a], [, b]) => categoryTotals[b].current - categoryTotals[a].current)
            .slice(0, 4)
            .map(([, cat]) => {
              const meta  = CATEGORY_META[cat]
              const { invested, current, gain, count } = categoryTotals[cat]
              const pct   = grandCurrent > 0 ? (current / grandCurrent) * 100 : 0
              const isActive = activeTab === cat
              return (
                <button key={cat} onClick={() => setActiveTab(isActive ? ALL_TAB : cat)}
                  className={cn(
                    'text-left p-3 rounded-xl border transition-all',
                    isActive ? `${meta.bgColor} ${meta.borderColor}` : 'bg-slate-900/50 border-slate-700/50 hover:border-slate-600'
                  )}>
                  <p className={cn('text-xs font-medium', isActive ? meta.textColor : 'text-slate-400')}>{meta.label}</p>
                  <p className="text-white font-semibold text-sm mt-0.5">{formatINR(current, true)}</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-slate-500 text-xs">{count} · {pct.toFixed(1)}%</span>
                    {hasLive && gain !== 0 && (
                      <span className={cn('text-xs', gainClass(gain))}>{gain > 0 ? '+' : ''}{formatINR(gain, true)}</span>
                    )}
                  </div>
                </button>
              )
            })}
        </div>
      )}

      {/* Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <Input placeholder="Search by name, ticker, ISIN…" value={search}
          onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-4 flex-wrap h-auto gap-1">
          <TabsTrigger value={ALL_TAB}>
            All <Badge variant="outline" className="ml-1.5 text-xs">{assets.length}</Badge>
          </TabsTrigger>
          {Object.values(ASSET_CATEGORIES).map(cat => {
            const { count } = categoryTotals[cat]
            if (!count) return null
            return (
              <TabsTrigger key={cat} value={cat}>
                {CATEGORY_META[cat].label}
                <Badge variant="outline" className="ml-1.5 text-xs">{count}</Badge>
              </TabsTrigger>
            )
          })}
        </TabsList>

        <TabsContent value={ALL_TAB}>
          <AssetListContent assets={filteredAssets} holdingsMap={holdingsMap} transactionsMap={transactionsMap} />
        </TabsContent>
        {Object.values(ASSET_CATEGORIES).map(cat => (
          <TabsContent key={cat} value={cat}>
            <AssetListContent assets={filteredAssets} category={cat} holdingsMap={holdingsMap} transactionsMap={transactionsMap} />
          </TabsContent>
        ))}
      </Tabs>

      <AddAssetModal open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  )
}

function AssetListContent({ assets, category, holdingsMap, transactionsMap }) {
  if (!assets.length) {
    return (
      <div className="text-center py-16">
        <div className="w-16 h-16 rounded-2xl bg-slate-800 flex items-center justify-center mx-auto mb-4">
          <Wallet className="w-7 h-7 text-slate-600" />
        </div>
        <h3 className="text-slate-400 font-medium">No assets here yet</h3>
        <p className="text-slate-600 text-sm mt-1">
          {category ? `No ${CATEGORY_META[category]?.label ?? ''} assets added` : 'Click "Add Asset" to start building your portfolio'}
        </p>
      </div>
    )
  }
  return (
    <div className="space-y-3">
      {assets.map(asset => (
        <AssetCard
          key={asset.id}
          asset={asset}
          holding={holdingsMap?.get(asset.id) ?? null}
          transactions={transactionsMap?.get(asset.id) ?? []}
        />
      ))}
    </div>
  )
}
