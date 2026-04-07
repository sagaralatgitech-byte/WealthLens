import { usePriceStore } from '@/stores/priceStore'
import { useAssetStore } from '@/stores/assetStore'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { RefreshCw, Wifi, WifiOff } from 'lucide-react'

function ago(ms) {
  if (!ms) return null
  const secs = Math.floor((Date.now() - ms) / 1000)
  if (secs < 60) return 'just now'
  const mins = Math.floor(secs / 60)
  if (mins < 60) return `${mins}m ago`
  return `${Math.floor(mins / 60)}h ago`
}

const SOURCE_LABELS = {
  yahoo:  'Stocks',
  mf:     'Mutual Funds',
  crypto: 'Crypto',
  gold:   'Gold',
  forex:  'USD/INR',
}

export function PriceRefreshBar({ className }) {
  const refreshing   = usePriceStore(s => s.refreshing)
  const lastRefresh  = usePriceStore(s => s.lastRefresh)
  const errors       = usePriceStore(s => s.errors)
  const fetchAllPrices = usePriceStore(s => s.fetchAllPrices)
  const assets       = useAssetStore(s => s.assets)

  const errorSources = Object.keys(errors).filter(k => errors[k])
  const hasErrors    = errorSources.length > 0

  return (
    <div className={cn(
      'flex items-center justify-between gap-4 px-4 py-2 rounded-xl',
      'bg-slate-900/60 border border-slate-800',
      className
    )}>
      {/* Left: status */}
      <div className="flex items-center gap-3">
        {hasErrors ? (
          <WifiOff className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
        ) : (
          <Wifi className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
        )}
        <span className="text-xs text-slate-400">
          {refreshing
            ? 'Fetching live prices…'
            : lastRefresh
              ? `Prices updated ${ago(lastRefresh)}`
              : 'Prices not yet loaded'}
        </span>

        {/* Per-source error pills */}
        {hasErrors && errorSources.map(src => (
          <span
            key={src}
            className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20"
            title={errors[src]}
          >
            {SOURCE_LABELS[src] ?? src} unavailable
          </span>
        ))}
      </div>

      {/* Right: refresh button */}
      <Button
        variant="ghost"
        size="sm"
        className="h-7 gap-1.5 text-xs text-slate-400 hover:text-slate-200"
        onClick={() => fetchAllPrices(assets)}
        disabled={refreshing}
      >
        <RefreshCw className={cn('w-3 h-3', refreshing && 'animate-spin')} />
        {refreshing ? 'Refreshing…' : 'Refresh Prices'}
      </Button>
    </div>
  )
}
