/**
 * Goal Store — Zustand store for financial goals.
 *
 * Goal types: retirement, house, emergency_fund, education, custom
 * Each goal has: name, type, targetAmount, targetDate, linkedCategories,
 *                monthlyContribution (optional), notes
 *
 * Goals are stored encrypted in IndexedDB (goals table).
 * Index fields kept plain: name, targetDate
 */

import { create } from 'zustand'
import db from '@/lib/db'
import { encryptRecord, decryptRecord } from '@/lib/crypto'

const GOAL_INDEX_FIELDS = ['name', 'targetDate']

export const GOAL_TYPES = {
  RETIREMENT:      'retirement',
  HOUSE:           'house',
  EMERGENCY_FUND:  'emergency_fund',
  EDUCATION:       'education',
  VEHICLE:         'vehicle',
  VACATION:        'vacation',
  CUSTOM:          'custom',
}

export const GOAL_TYPE_META = {
  [GOAL_TYPES.RETIREMENT]:     { label: 'Retirement',      icon: '🏖️',  color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30' },
  [GOAL_TYPES.HOUSE]:          { label: 'House / Property', icon: '🏠',  color: 'text-violet-400',  bg: 'bg-violet-500/10',  border: 'border-violet-500/30' },
  [GOAL_TYPES.EMERGENCY_FUND]: { label: 'Emergency Fund',  icon: '🛡️',  color: 'text-amber-400',   bg: 'bg-amber-500/10',   border: 'border-amber-500/30' },
  [GOAL_TYPES.EDUCATION]:      { label: 'Education',       icon: '🎓',  color: 'text-blue-400',    bg: 'bg-blue-500/10',    border: 'border-blue-500/30' },
  [GOAL_TYPES.VEHICLE]:        { label: 'Vehicle',         icon: '🚗',  color: 'text-cyan-400',    bg: 'bg-cyan-500/10',    border: 'border-cyan-500/30' },
  [GOAL_TYPES.VACATION]:       { label: 'Vacation / Travel', icon: '✈️', color: 'text-pink-400',   bg: 'bg-pink-500/10',    border: 'border-pink-500/30' },
  [GOAL_TYPES.CUSTOM]:         { label: 'Custom Goal',     icon: '🎯',  color: 'text-slate-400',   bg: 'bg-slate-500/10',   border: 'border-slate-500/30' },
}

export const useGoalStore = create((set, get) => ({
  goals:   [],
  loading: false,
  error:   null,

  // ── Load all goals ────────────────────────────────────────────────────────────
  loadGoals: async () => {
    set({ loading: true, error: null })
    try {
      const raw = await db.goals.toArray()
      const goals = await Promise.all(raw.map(decryptRecord))
      set({ goals, loading: false })
    } catch (err) {
      set({ error: err.message, loading: false })
    }
  },

  // ── Add goal ─────────────────────────────────────────────────────────────────
  addGoal: async (goalData) => {
    try {
      const enc = await encryptRecord(goalData, GOAL_INDEX_FIELDS)
      await db.goals.add(enc)
      await get().loadGoals()
    } catch (err) {
      set({ error: err.message })
      throw err
    }
  },

  // ── Update goal ───────────────────────────────────────────────────────────────
  updateGoal: async (id, goalData) => {
    try {
      const enc = await encryptRecord({ id, ...goalData }, GOAL_INDEX_FIELDS)
      await db.goals.put(enc)
      await get().loadGoals()
    } catch (err) {
      set({ error: err.message })
      throw err
    }
  },

  // ── Delete goal ───────────────────────────────────────────────────────────────
  deleteGoal: async (id) => {
    try {
      await db.goals.delete(id)
      await get().loadGoals()
    } catch (err) {
      set({ error: err.message })
      throw err
    }
  },

  clearError: () => set({ error: null }),
}))

// ─── SIP Calculator ────────────────────────────────────────────────────────────

/**
 * Calculate required monthly SIP to reach a goal.
 * Uses compound interest: FV = P × [((1+r)^n - 1) / r] × (1+r)
 * where r = monthly rate, n = months, P = monthly SIP
 *
 * Solving for P: P = FV × r / [((1+r)^n - 1) × (1+r)]
 *
 * @param {number} targetAmount   — goal target in ₹
 * @param {number} currentSaved   — amount already saved/invested towards this goal
 * @param {number} monthsLeft     — months until target date
 * @param {number} annualReturn   — expected annual return % (e.g. 12 for 12%)
 * @returns {{ monthlySIP, totalInvested, totalGrowth }} or null
 */
export function calcSIP(targetAmount, currentSaved, monthsLeft, annualReturn = 12) {
  if (monthsLeft <= 0 || targetAmount <= 0) return null
  const r = annualReturn / 100 / 12  // monthly rate
  const n = monthsLeft

  // Future value of current savings
  const fvCurrent = currentSaved * Math.pow(1 + r, n)

  // Remaining amount needed via SIP
  const remaining = targetAmount - fvCurrent
  if (remaining <= 0) return { monthlySIP: 0, totalInvested: 0, totalGrowth: 0 }

  let monthlySIP
  if (r === 0) {
    monthlySIP = remaining / n
  } else {
    // SIP FV = P × [((1+r)^n - 1) / r] × (1+r)
    monthlySIP = remaining * r / ((Math.pow(1 + r, n) - 1) * (1 + r))
  }

  const totalInvested = monthlySIP * n
  const totalGrowth   = remaining - totalInvested

  return {
    monthlySIP:   Math.ceil(monthlySIP),
    totalInvested: Math.round(totalInvested),
    totalGrowth:   Math.round(totalGrowth),
  }
}

/**
 * Calculate progress towards a goal given current portfolio value.
 * @param {number} targetAmount
 * @param {number} currentValue   — current value of linked assets / overall portfolio
 * @param {string} targetDate     — ISO date string
 * @returns {{ progressPct, monthsLeft, yearsLeft, onTrack, projectedValue }}
 */
export function calcGoalProgress(targetAmount, currentValue, targetDate, annualReturn = 12) {
  const progressPct = targetAmount > 0 ? Math.min(100, (currentValue / targetAmount) * 100) : 0
  const now = new Date()
  const target = new Date(targetDate)
  const monthsLeft = Math.max(0, Math.round((target - now) / (1000 * 60 * 60 * 24 * 30.44)))
  const yearsLeft  = monthsLeft / 12

  // Project current savings forward at expected return
  const r = annualReturn / 100 / 12
  const projectedValue = currentValue * Math.pow(1 + r, monthsLeft)
  const onTrack = projectedValue >= targetAmount

  return { progressPct, monthsLeft, yearsLeft, onTrack, projectedValue }
}
