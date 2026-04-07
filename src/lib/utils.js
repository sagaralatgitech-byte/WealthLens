import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

/**
 * Format a number as Indian currency (₹)
 */
export function formatINR(value, compact = false) {
  if (value === null || value === undefined || isNaN(value)) return '—'
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (compact) {
    if (abs >= 1_00_00_000) return `${sign}₹${(abs / 1_00_00_000).toFixed(2)}Cr`
    if (abs >= 1_00_000) return `${sign}₹${(abs / 1_00_000).toFixed(2)}L`
    if (abs >= 1_000) return `${sign}₹${(abs / 1_000).toFixed(1)}K`
  }
  return `${sign}₹${abs.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
}

/**
 * Format percent change with sign
 */
export function formatPct(value, decimals = 2) {
  if (value === null || value === undefined || isNaN(value)) return '—'
  const sign = value >= 0 ? '+' : ''
  return `${sign}${value.toFixed(decimals)}%`
}

/**
 * Format date to DD MMM YYYY
 */
export function formatDate(date) {
  if (!date) return '—'
  return new Date(date).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

/**
 * Color class based on positive/negative value
 */
export function gainClass(value) {
  if (value > 0) return 'text-emerald-400'
  if (value < 0) return 'text-red-400'
  return 'text-slate-400'
}

/** Transaction types that represent money flowing in */
export const INFLOW_TX_TYPES = new Set(['buy', 'sip', 'deposit', 'bonus'])

export function isInflowTx(txType) {
  return INFLOW_TX_TYPES.has(txType)
}

export function txIconColorClass(txType) {
  return isInflowTx(txType)
    ? 'bg-emerald-500/10 text-emerald-400'
    : 'bg-red-500/10 text-red-400'
}

/** Format a unit quantity with Indian locale, up to 4 decimal places */
export function formatUnits(value) {
  if (value === null || value === undefined) return '—'
  return Number(value).toLocaleString('en-IN', { maximumFractionDigits: 4 })
}

/** Format an XIRR rate (decimal) as a signed percentage string */
export function formatXIRR(rate) {
  if (rate === null || rate === undefined || isNaN(rate)) return '—'
  const pct = rate * 100
  const sign = pct >= 0 ? '+' : ''
  return `${sign}${pct.toFixed(1)}% p.a.`
}
