/**
 * Goals Page — Phase 6
 * Financial goal tracking with progress, SIP calculator, and add/edit/delete.
 */
import { useState, useEffect, useMemo } from 'react'
import {
  Target, Plus, Pencil, Trash2, TrendingUp, Calendar, CheckCircle2,
  AlertCircle, ChevronRight, X, Calculator
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { useGoalStore, GOAL_TYPES, GOAL_TYPE_META, calcSIP, calcGoalProgress } from '@/stores/goalStore'
import { useAssetStore } from '@/stores/assetStore'
import { usePriceStore } from '@/stores/priceStore'
import { computeCurrentValue } from '@/lib/portfolio'
import { formatINR, formatDate, gainClass } from '@/lib/utils'
import { ASSET_CATEGORIES } from '@/lib/constants'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function monthsUntil(dateStr) {
  if (!dateStr) return 0
  const now = new Date()
  const d   = new Date(dateStr)
  return Math.max(0, Math.round((d - now) / (1000 * 60 * 60 * 24 * 30.44)))
}

function formatMonths(months) {
  if (months <= 0) return 'Reached / Past'
  const y = Math.floor(months / 12)
  const m = months % 12
  if (y === 0) return `${m}mo`
  if (m === 0) return `${y}yr`
  return `${y}yr ${m}mo`
}

// ─── Progress Bar ──────────────────────────────────────────────────────────────

function ProgressBar({ pct, onTrack }) {
  const clamped = Math.min(100, Math.max(0, pct))
  return (
    <div className="w-full bg-slate-700 rounded-full h-2 overflow-hidden">
      <div
        className={`h-2 rounded-full transition-all duration-700 ${onTrack ? 'bg-emerald-400' : 'bg-amber-400'}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}

// ─── Goal Card ────────────────────────────────────────────────────────────────

function GoalCard({ goal, currentPortfolioValue, onEdit, onDelete }) {
  const meta = GOAL_TYPE_META[goal.type] || GOAL_TYPE_META[GOAL_TYPES.CUSTOM]
  const targetAmount   = goal.targetAmount || 0
  const monthsLeft     = monthsUntil(goal.targetDate)
  const annualReturn   = goal.expectedReturn || 12

  // Determine relevant current value
  const relevantValue = goal.usePortfolioValue
    ? currentPortfolioValue
    : (goal.currentSaved || 0)

  const { progressPct, onTrack, projectedValue } = calcGoalProgress(
    targetAmount, relevantValue, goal.targetDate, annualReturn
  )

  const sipResult = calcSIP(targetAmount, relevantValue, monthsLeft, annualReturn)
  const shortfall = Math.max(0, targetAmount - relevantValue)

  return (
    <Card className={`border ${meta.border} hover:border-opacity-60 transition-colors`}>
      <CardContent className="p-5 space-y-4">
        {/* Header row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 ${meta.bg}`}>
              {meta.icon}
            </div>
            <div className="min-w-0">
              <h3 className="text-slate-100 font-semibold truncate">{goal.name}</h3>
              <p className={`text-xs mt-0.5 ${meta.color}`}>{meta.label}</p>
            </div>
          </div>
          <div className="flex gap-1.5 shrink-0">
            <button onClick={() => onEdit(goal)} className="p-1.5 text-slate-500 hover:text-slate-300 transition-colors">
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => onDelete(goal.id)} className="p-1.5 text-slate-500 hover:text-red-400 transition-colors">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Target + Time */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-slate-800/60 rounded-lg p-3">
            <p className="text-xs text-slate-500 mb-0.5">Target</p>
            <p className="text-slate-100 font-semibold text-sm">{formatINR(targetAmount, true)}</p>
          </div>
          <div className="bg-slate-800/60 rounded-lg p-3">
            <p className="text-xs text-slate-500 mb-0.5">Time Left</p>
            <p className={`font-semibold text-sm ${monthsLeft <= 0 ? 'text-red-400' : 'text-slate-100'}`}>
              {formatMonths(monthsLeft)}
            </p>
          </div>
        </div>

        {/* Progress */}
        <div className="space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-400">
              {formatINR(relevantValue, true)} saved
            </span>
            <span className={onTrack ? 'text-emerald-400' : 'text-amber-400'}>
              {progressPct.toFixed(0)}%
              {onTrack ? ' · On track' : ' · Needs SIP'}
            </span>
          </div>
          <ProgressBar pct={progressPct} onTrack={onTrack} />
        </div>

        {/* Projected vs Target */}
        {monthsLeft > 0 && (
          <div className="bg-slate-800/40 rounded-lg p-3 grid grid-cols-2 gap-2 text-xs">
            <div>
              <p className="text-slate-500 mb-0.5">Projected @ {annualReturn}% p.a.</p>
              <p className={`font-semibold ${projectedValue >= targetAmount ? 'text-emerald-400' : 'text-amber-400'}`}>
                {formatINR(projectedValue, true)}
              </p>
            </div>
            <div>
              <p className="text-slate-500 mb-0.5">Shortfall</p>
              <p className={`font-semibold ${shortfall <= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {shortfall <= 0 ? 'None ✓' : formatINR(shortfall, true)}
              </p>
            </div>
          </div>
        )}

        {/* SIP recommendation */}
        {sipResult && sipResult.monthlySIP > 0 && monthsLeft > 0 && (
          <div className="flex items-center gap-2 bg-indigo-950/40 border border-indigo-500/20 rounded-lg px-3 py-2">
            <Calculator className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span className="text-xs text-slate-300">
              Invest <span className="text-indigo-300 font-semibold">{formatINR(sipResult.monthlySIP, true)}/mo</span> to reach goal
            </span>
          </div>
        )}

        {/* Target date */}
        {goal.targetDate && (
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Calendar className="w-3 h-3" />
            <span>Target date: {formatDate(goal.targetDate)}</span>
          </div>
        )}

        {/* Notes */}
        {goal.notes && (
          <p className="text-xs text-slate-500 border-t border-slate-800 pt-2">{goal.notes}</p>
        )}
      </CardContent>
    </Card>
  )
}

// ─── Add/Edit Modal ────────────────────────────────────────────────────────────

const EMPTY_FORM = {
  name: '', type: GOAL_TYPES.CUSTOM, targetAmount: '', targetDate: '',
  currentSaved: '', expectedReturn: 12, usePortfolioValue: false, notes: '',
}

function GoalModal({ goal, onSave, onClose }) {
  const [form, setForm] = useState(() => goal ? {
    name: goal.name || '',
    type: goal.type || GOAL_TYPES.CUSTOM,
    targetAmount: goal.targetAmount || '',
    targetDate: goal.targetDate || '',
    currentSaved: goal.currentSaved || '',
    expectedReturn: goal.expectedReturn ?? 12,
    usePortfolioValue: goal.usePortfolioValue || false,
    notes: goal.notes || '',
  } : EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  const set = (field, val) => setForm(f => ({ ...f, [field]: val }))

  const monthsLeft = monthsUntil(form.targetDate)
  const sipCalc = calcSIP(
    Number(form.targetAmount) || 0,
    Number(form.currentSaved) || 0,
    monthsLeft,
    Number(form.expectedReturn) || 12
  )

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.name.trim()) { setErr('Goal name is required'); return }
    if (!form.targetAmount || Number(form.targetAmount) <= 0) { setErr('Target amount is required'); return }
    setSaving(true)
    try {
      await onSave({
        name: form.name.trim(),
        type: form.type,
        targetAmount: Number(form.targetAmount),
        targetDate: form.targetDate || null,
        currentSaved: Number(form.currentSaved) || 0,
        expectedReturn: Number(form.expectedReturn) || 12,
        usePortfolioValue: form.usePortfolioValue,
        notes: form.notes.trim(),
      })
      onClose()
    } catch (e) {
      setErr(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <h2 className="text-slate-100 font-semibold">{goal ? 'Edit Goal' : 'Add Goal'}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {err && <Alert variant="destructive" className="text-sm">{err}</Alert>}

          {/* Goal type */}
          <div>
            <label className="text-xs text-slate-400 mb-2 block">Goal Type</label>
            <div className="grid grid-cols-4 gap-2">
              {Object.entries(GOAL_TYPE_META).map(([type, m]) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => set('type', type)}
                  className={`p-2 rounded-lg border text-center transition-colors ${
                    form.type === type
                      ? `${m.bg} ${m.border} ${m.color}`
                      : 'border-slate-700 text-slate-500 hover:border-slate-600'
                  }`}
                >
                  <div className="text-lg">{m.icon}</div>
                  <div className="text-xs mt-0.5 leading-tight">{m.label.split(' ')[0]}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Name */}
          <div>
            <label className="text-xs text-slate-400 mb-1 block">Goal Name *</label>
            <input
              value={form.name} onChange={e => set('name', e.target.value)}
              placeholder="e.g. Retirement corpus, House down payment"
              className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-800 text-slate-200 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Target amount */}
          <div>
            <label className="text-xs text-slate-400 mb-1 block">Target Amount (₹) *</label>
            <input
              type="number" value={form.targetAmount} onChange={e => set('targetAmount', e.target.value)}
              placeholder="e.g. 5000000"
              className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-800 text-slate-200 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Target date */}
          <div>
            <label className="text-xs text-slate-400 mb-1 block">Target Date</label>
            <input
              type="date" value={form.targetDate} onChange={e => set('targetDate', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-800 text-slate-200 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Current saved */}
          <div>
            <label className="text-xs text-slate-400 mb-1 block">Amount Already Saved (₹)</label>
            <input
              type="number" value={form.currentSaved} onChange={e => set('currentSaved', e.target.value)}
              placeholder="0"
              className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-800 text-slate-200 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Expected return */}
          <div>
            <label className="text-xs text-slate-400 mb-1 block">Expected Annual Return (%)</label>
            <input
              type="number" value={form.expectedReturn} onChange={e => set('expectedReturn', e.target.value)}
              step="0.5" min="0" max="50"
              className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-800 text-slate-200 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs text-slate-400 mb-1 block">Notes (optional)</label>
            <textarea
              value={form.notes} onChange={e => set('notes', e.target.value)}
              rows={2} placeholder="Any notes about this goal…"
              className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-800 text-slate-200 text-sm focus:outline-none focus:border-indigo-500 resize-none"
            />
          </div>

          {/* Live SIP preview */}
          {sipCalc && sipCalc.monthlySIP > 0 && form.targetDate && (
            <div className="bg-indigo-950/40 border border-indigo-500/20 rounded-xl p-3 space-y-1">
              <p className="text-xs text-indigo-400 font-semibold flex items-center gap-1">
                <Calculator className="w-3.5 h-3.5" /> SIP Estimate
              </p>
              <p className="text-sm text-slate-200">
                Monthly SIP required: <span className="text-indigo-300 font-bold">{formatINR(sipCalc.monthlySIP, true)}</span>
              </p>
              <p className="text-xs text-slate-400">
                Over {formatMonths(monthsLeft)} at {form.expectedReturn}% p.a. return
              </p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">Cancel</Button>
            <Button type="submit" disabled={saving} className="flex-1 gap-2">
              {saving ? <Spinner size="sm" /> : <CheckCircle2 className="w-4 h-4" />}
              {goal ? 'Save Changes' : 'Add Goal'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Goals Page ───────────────────────────────────────────────────────────────

export function Goals() {
  const { goals, loading, error, loadGoals, addGoal, updateGoal, deleteGoal } = useGoalStore()
  const assets   = useAssetStore(s => s.assets)
  const holdings = useAssetStore(s => s.holdings)
  const prices   = usePriceStore(s => s.prices)
  const usdInrRate = usePriceStore(s => s.usdInrRate)

  const [showModal, setShowModal]   = useState(false)
  const [editGoal, setEditGoal]     = useState(null)
  const [deleteConfirm, setDeleteConfirm] = useState(null)

  useEffect(() => { loadGoals() }, [loadGoals])

  // Total portfolio current value
  const totalPortfolioValue = useMemo(() => {
    return assets.reduce((sum, asset) => {
      const holding   = holdings.find(h => h.assetId === asset.id)
      const priceData = prices.get(asset.id) ?? null
      if (!holding) return sum
      const { currentValue } = computeCurrentValue(asset, holding, priceData, usdInrRate)
      return sum + (currentValue || 0)
    }, 0)
  }, [assets, holdings, prices, usdInrRate])

  function openAdd() { setEditGoal(null); setShowModal(true) }
  function openEdit(goal) { setEditGoal(goal); setShowModal(true) }

  async function handleSave(data) {
    if (editGoal) {
      await updateGoal(editGoal.id, data)
    } else {
      await addGoal(data)
    }
  }

  async function handleDelete(id) {
    await deleteGoal(id)
    setDeleteConfirm(null)
  }

  // Summary stats
  const goalsOnTrack   = goals.filter(g => g.targetDate && calcGoalProgress(g.targetAmount, g.usePortfolioValue ? totalPortfolioValue : (g.currentSaved || 0), g.targetDate, g.expectedReturn || 12).onTrack).length
  const totalTargeted  = goals.reduce((s, g) => s + (g.targetAmount || 0), 0)

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Goals</h1>
          <p className="text-slate-400 text-sm mt-1">Track your financial milestones and plan your SIPs</p>
        </div>
        <Button onClick={openAdd} className="gap-2">
          <Plus className="w-4 h-4" /> Add Goal
        </Button>
      </div>

      {/* Summary strip */}
      {goals.length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: 'Total Goals',       value: goals.length,                    sub: 'active goals' },
            { label: 'Total Targeted',    value: formatINR(totalTargeted, true),   sub: 'across all goals' },
            { label: 'On Track',          value: `${goalsOnTrack} / ${goals.length}`, sub: 'goals on track' },
          ].map(stat => (
            <Card key={stat.label}>
              <CardContent className="p-4">
                <p className="text-slate-500 text-xs mb-1">{stat.label}</p>
                <p className="text-slate-100 font-bold text-xl">{stat.value}</p>
                <p className="text-slate-500 text-xs mt-0.5">{stat.sub}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Error */}
      {error && <Alert variant="destructive">{error}</Alert>}

      {/* Loading */}
      {loading && (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      )}

      {/* Empty state */}
      {!loading && goals.length === 0 && (
        <Card>
          <CardContent className="py-20 text-center">
            <Target className="w-12 h-12 text-slate-600 mx-auto mb-4" />
            <h3 className="text-slate-300 font-semibold text-lg mb-2">No goals yet</h3>
            <p className="text-slate-500 text-sm mb-6 max-w-sm mx-auto">
              Set financial goals — retirement, house, emergency fund — and get a personalised SIP plan to reach them.
            </p>
            <Button onClick={openAdd} className="gap-2">
              <Plus className="w-4 h-4" /> Set Your First Goal
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Goal cards grid */}
      {!loading && goals.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {goals.map(goal => (
            <GoalCard
              key={goal.id}
              goal={goal}
              currentPortfolioValue={totalPortfolioValue}
              onEdit={openEdit}
              onDelete={id => setDeleteConfirm(id)}
            />
          ))}
        </div>
      )}

      {/* Delete confirm */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-sm space-y-4">
            <h3 className="text-slate-100 font-semibold">Delete Goal?</h3>
            <p className="text-slate-400 text-sm">This cannot be undone.</p>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setDeleteConfirm(null)}>Cancel</Button>
              <Button variant="destructive" className="flex-1" onClick={() => handleDelete(deleteConfirm)}>Delete</Button>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit modal */}
      {showModal && (
        <GoalModal
          goal={editGoal}
          onSave={handleSave}
          onClose={() => setShowModal(false)}
        />
      )}
    </div>
  )
}
