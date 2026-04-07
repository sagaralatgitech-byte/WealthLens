import { useState, useMemo } from 'react'
import { cn, formatINR, formatPct, formatXIRR, formatDate, gainClass, isInflowTx, txIconColorClass, formatUnits } from '@/lib/utils'
import { CATEGORY_META, getSubtypeLabel } from '@/lib/constants'
import { computeCurrentValue, computeAssetXIRR } from '@/lib/portfolio'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { TransactionModal } from './TransactionModal'
import { useAssetStore } from '@/stores/assetStore'
import { usePriceStore } from '@/stores/priceStore'
import { useNavStore, RETURNS_MODES } from '@/stores/navStore'
import {
  ArrowUpRight, ArrowDownRight, Plus, Trash2,
  ChevronDown, ChevronUp, ArrowLeftRight,
} from 'lucide-react'

/**
 * holding and transactions are passed as props by the parent (Assets page),
 * which computes them once from a Map — avoids O(n) selectors per card.
 */
export function AssetCard({ asset, holding, transactions = [] }) {
  const [expanded, setExpanded]       = useState(false)
  const [showTxModal, setShowTxModal] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const deleteAsset = useAssetStore(s => s.deleteAsset)
  const priceData   = usePriceStore(s => s.prices.get(asset.id) ?? null)
  const usdInrRate  = usePriceStore(s => s.usdInrRate)
  const returnsMode = useNavStore(s => s.returnsMode)

  const meta = CATEGORY_META[asset.category] || {}
  const { currentValue, investedValue, gain, gainPct, hasLivePrice } =
    computeCurrentValue(asset, holding, priceData, usdInrRate)

  const xirr = useMemo(
    () => computeAssetXIRR(transactions, currentValue),
    [transactions, currentValue]
  )

  const handleDelete = async () => {
    await deleteAsset(asset.id)
    setConfirmDelete(false)
  }

  const returnsLabel = (() => {
    if (!hasLivePrice) return null
    if (returnsMode === RETURNS_MODES.XIRR) {
      return xirr != null
        ? { text: formatXIRR(xirr), cls: gainClass(xirr) }
        : { text: formatPct(gainPct) + ' abs', cls: gainClass(gain) }
    }
    return { text: `${formatINR(gain)} (${formatPct(gainPct)})`, cls: gainClass(gain) }
  })()

  return (
    <>
      <div className={cn(
        'rounded-xl border transition-all duration-200',
        meta.borderColor ?? 'border-slate-700/50',
        'bg-slate-900/60 hover:bg-slate-900/80'
      )}>
        <div className="p-4">
          <div className="flex items-start gap-3">
            {/* Icon */}
            <div
              className={cn('w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0', meta.bgColor)}
              style={{ color: meta.color }}
            >
              <span className="text-xs font-bold uppercase">
                {(asset.ticker || asset.name || '?').slice(0, 3)}
              </span>
            </div>

            {/* Name + badges */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-slate-100 font-semibold text-sm truncate">{asset.name}</span>
                {asset.ticker   && <Badge variant="outline" className="text-xs shrink-0">{asset.ticker}</Badge>}
                {asset.exchange && <Badge variant="outline" className="text-xs shrink-0">{asset.exchange}</Badge>}
              </div>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <Badge className={cn('text-xs', meta.bgColor, meta.textColor, meta.borderColor, 'border')}>
                  {getSubtypeLabel(asset.subtype)}
                </Badge>
                {asset.broker && <span className="text-slate-500 text-xs">{asset.broker}</span>}
                {asset.amc    && <span className="text-slate-500 text-xs">{asset.amc}</span>}
                {priceData?.price != null && (
                  <span className="text-slate-400 text-xs">
                    {formatINR(priceData.price)}
                    {priceData.changePct != null && (
                      <span className={cn('ml-1', gainClass(priceData.changePct))}>
                        ({formatPct(priceData.changePct)})
                      </span>
                    )}
                  </span>
                )}
              </div>
            </div>

            {/* Value + returns */}
            <div className="text-right flex-shrink-0">
              <p className="text-slate-100 font-semibold text-sm">{formatINR(currentValue)}</p>
              {returnsLabel ? (
                <p className={cn('text-xs', returnsLabel.cls)}>{returnsLabel.text}</p>
              ) : (
                <p className="text-xs text-slate-600">invested</p>
              )}
            </div>
          </div>

          {/* Holding detail strip */}
          {holding && (
            <div className="flex items-center gap-4 mt-3 pt-3 border-t border-slate-800 flex-wrap">
              {holding.units != null && (
                <div>
                  <p className="text-xs text-slate-500">Units</p>
                  <p className="text-xs text-slate-300 font-medium">{formatUnits(holding.units)}</p>
                </div>
              )}
              {holding.avg_cost != null && (
                <div>
                  <p className="text-xs text-slate-500">Avg Cost</p>
                  <p className="text-xs text-slate-300 font-medium">{formatINR(holding.avg_cost)}</p>
                </div>
              )}
              <div>
                <p className="text-xs text-slate-500">Invested</p>
                <p className="text-xs text-slate-300 font-medium">{formatINR(investedValue)}</p>
              </div>
              {xirr != null && hasLivePrice && (
                <div>
                  <p className="text-xs text-slate-500">XIRR</p>
                  <p className={cn('text-xs font-medium', gainClass(xirr))}>{formatXIRR(xirr)}</p>
                </div>
              )}
              {holding.purchaseDate && (
                <div>
                  <p className="text-xs text-slate-500">Since</p>
                  <p className="text-xs text-slate-300 font-medium">{formatDate(holding.purchaseDate)}</p>
                </div>
              )}
              <div className="ml-auto flex items-center gap-1">
                <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-500 hover:text-emerald-400"
                  onClick={() => setShowTxModal(true)} title="Add Transaction">
                  <Plus className="w-3.5 h-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-500 hover:text-slate-200"
                  onClick={() => setExpanded(e => !e)} title="Transaction History">
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-500 hover:text-red-400"
                  onClick={() => setConfirmDelete(true)} title="Delete Asset">
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-500"
                  onClick={() => setExpanded(e => !e)}>
                  {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Transaction history panel */}
        {expanded && (
          <div className="border-t border-slate-800 px-4 py-3">
            {transactions.length === 0 ? (
              <p className="text-slate-600 text-xs text-center py-2">No transactions recorded</p>
            ) : (
              <div className="space-y-1">
                <p className="text-xs text-slate-500 uppercase tracking-wider font-medium mb-2">Transaction History</p>
                {transactions.slice(0, 10).map((tx, i) => (
                  <div key={tx.id ?? i} className="flex items-center justify-between py-1.5 text-xs">
                    <div className="flex items-center gap-2">
                      <div className={cn('w-5 h-5 rounded-full flex items-center justify-center', txIconColorClass(tx.type))}>
                        {isInflowTx(tx.type) ? <ArrowDownRight className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}
                      </div>
                      <span className="text-slate-400 capitalize">{tx.type}</span>
                      {tx.units && (
                        <span className="text-slate-500">
                          × {formatUnits(tx.units)}{tx.price && ` @ ${formatINR(tx.price)}`}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={cn('font-medium', isInflowTx(tx.type) ? 'text-slate-300' : 'text-emerald-400')}>
                        {formatINR(tx.amount)}
                      </span>
                      <span className="text-slate-600">{formatDate(tx.date)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Delete confirmation */}
        {confirmDelete && (
          <div className="border-t border-red-800/30 bg-red-950/20 px-4 py-3">
            <p className="text-red-400 text-xs mb-2">
              Delete <strong>{asset.name}</strong>? This removes all holdings and transactions permanently.
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="destructive" onClick={handleDelete}>Yes, Delete</Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            </div>
          </div>
        )}
      </div>

      <TransactionModal open={showTxModal} onClose={() => setShowTxModal(false)} asset={asset} />
    </>
  )
}
