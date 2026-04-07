import { useState } from 'react'
import {
  Dialog, DialogContent, DialogHeader, DialogFooter,
  DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectItem } from '@/components/ui/select'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { useAssetStore } from '@/stores/assetStore'
import {
  TRANSACTION_TYPES, TRANSACTION_TYPE_LABELS,
  ASSET_CATEGORIES, CATEGORY_META, getSubtypeLabel,
} from '@/lib/constants'
import { formatINR } from '@/lib/utils'

// Transaction types that involve units
const UNIT_BASED_TYPES = [
  TRANSACTION_TYPES.BUY, TRANSACTION_TYPES.SELL,
  TRANSACTION_TYPES.SIP, TRANSACTION_TYPES.BONUS, TRANSACTION_TYPES.SPLIT,
]

// Applicable tx types per category
const CATEGORY_TX_TYPES = {
  [ASSET_CATEGORIES.EQUITY]: [
    TRANSACTION_TYPES.BUY, TRANSACTION_TYPES.SELL,
    TRANSACTION_TYPES.DIVIDEND, TRANSACTION_TYPES.BONUS, TRANSACTION_TYPES.SPLIT,
  ],
  [ASSET_CATEGORIES.MUTUAL_FUND]: [
    TRANSACTION_TYPES.BUY, TRANSACTION_TYPES.SELL, TRANSACTION_TYPES.SIP,
    TRANSACTION_TYPES.DIVIDEND,
  ],
  [ASSET_CATEGORIES.FIXED_INCOME]: [
    TRANSACTION_TYPES.DEPOSIT, TRANSACTION_TYPES.WITHDRAWAL, TRANSACTION_TYPES.INTEREST,
  ],
  [ASSET_CATEGORIES.GOLD]: [
    TRANSACTION_TYPES.BUY, TRANSACTION_TYPES.SELL,
  ],
  [ASSET_CATEGORIES.REAL_ESTATE]: [
    TRANSACTION_TYPES.DEPOSIT, TRANSACTION_TYPES.WITHDRAWAL,
  ],
  [ASSET_CATEGORIES.INSURANCE]: [
    TRANSACTION_TYPES.DEPOSIT,
  ],
  [ASSET_CATEGORIES.ALTERNATIVES]: [
    TRANSACTION_TYPES.BUY, TRANSACTION_TYPES.SELL, TRANSACTION_TYPES.DEPOSIT, TRANSACTION_TYPES.WITHDRAWAL,
  ],
  [ASSET_CATEGORIES.CASH]: [
    TRANSACTION_TYPES.DEPOSIT, TRANSACTION_TYPES.WITHDRAWAL,
  ],
}

export function TransactionModal({ open, onClose, asset }) {
  const [txType, setTxType] = useState('')
  const [units, setUnits] = useState('')
  const [price, setPrice] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const addTransaction = useAssetStore(s => s.addTransaction)
  const getHoldingForAsset = useAssetStore(s => s.getHoldingForAsset)

  const holding = asset ? getHoldingForAsset(asset.id) : null
  const availableTxTypes = asset ? (CATEGORY_TX_TYPES[asset.category] || [TRANSACTION_TYPES.BUY, TRANSACTION_TYPES.SELL]) : []
  const isUnitBased = UNIT_BASED_TYPES.includes(txType)

  // Auto-calculate amount
  const computedAmount = isUnitBased && units && price
    ? (Number(units) * Number(price)).toFixed(2)
    : amount

  const reset = () => {
    setTxType('')
    setUnits('')
    setPrice('')
    setAmount('')
    setDate(new Date().toISOString().split('T')[0])
    setNotes('')
    setSaving(false)
    setError(null)
  }

  const handleClose = () => { reset(); onClose() }

  const handleSave = async () => {
    if (!txType) { setError('Select a transaction type'); return }
    if (!date) { setError('Date is required'); return }
    if (isUnitBased && !units) { setError('Units/Quantity is required'); return }
    if (isUnitBased && !price) { setError('Price is required'); return }
    if (!isUnitBased && !amount) { setError('Amount is required'); return }

    setSaving(true)
    setError(null)
    try {
      await addTransaction({
        assetId: asset.id,
        type: txType,
        date,
        units: units ? Number(units) : null,
        price: price ? Number(price) : null,
        amount: Number(computedAmount || amount),
        notes,
      })
      handleClose()
    } catch (err) {
      setError(err.message || 'Failed to save transaction')
    } finally {
      setSaving(false)
    }
  }

  if (!asset) return null

  return (
    <Dialog open={open} onOpenChange={o => !o && handleClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add Transaction</DialogTitle>
          <DialogDescription>
            {asset.name} · {getSubtypeLabel(asset.subtype)}
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 py-4 space-y-4">
          {error && <Alert variant="destructive">{error}</Alert>}

          {/* Current holding info */}
          {holding && (
            <div className="bg-slate-800/50 rounded-xl p-3 grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-slate-500 text-xs">Current Units</span>
                <p className="text-slate-200 font-medium">{holding.units?.toLocaleString('en-IN') ?? '—'}</p>
              </div>
              <div>
                <span className="text-slate-500 text-xs">Avg Cost</span>
                <p className="text-slate-200 font-medium">{formatINR(holding.avg_cost)}</p>
              </div>
            </div>
          )}

          {/* Transaction Type */}
          <div className="space-y-1.5">
            <Label>Transaction Type <span className="text-red-400">*</span></Label>
            <Select value={txType} onValueChange={setTxType} placeholder="Select type...">
              {availableTxTypes.map(type => (
                <SelectItem key={type} value={type}>
                  {TRANSACTION_TYPE_LABELS[type]}
                </SelectItem>
              ))}
            </Select>
          </div>

          {/* Date */}
          <div className="space-y-1.5">
            <Label>Date <span className="text-red-400">*</span></Label>
            <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>

          {/* Unit-based fields */}
          {isUnitBased && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Quantity <span className="text-red-400">*</span></Label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  value={units}
                  onChange={e => setUnits(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Price per unit (₹) <span className="text-red-400">*</span></Label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  value={price}
                  onChange={e => setPrice(e.target.value)}
                  placeholder="0.00"
                />
              </div>
            </div>
          )}

          {/* Total amount */}
          <div className="space-y-1.5">
            <Label>
              {isUnitBased ? 'Total Amount (auto-calculated)' : 'Amount (₹)'}
              {!isUnitBased && <span className="text-red-400 ml-1">*</span>}
            </Label>
            <Input
              type="number"
              min="0"
              step="any"
              value={isUnitBased ? computedAmount : amount}
              onChange={e => !isUnitBased && setAmount(e.target.value)}
              readOnly={isUnitBased}
              placeholder="0.00"
              className={isUnitBased ? 'opacity-60 cursor-not-allowed' : ''}
            />
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label>Notes (optional)</Label>
            <Input
              type="text"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="e.g. SIP auto-debit"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving} className="min-w-24">
            {saving ? <Spinner size="sm" /> : 'Add Transaction'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
