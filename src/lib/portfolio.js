/**
 * Portfolio calculations — current value, absolute P&L, and XIRR per asset.
 *
 * computeCurrentValue(asset, holding, priceData, usdInrRate)
 *   → { currentValue, investedValue, gain, gainPct, hasLivePrice }
 *
 * computeXIRR(cashflows)  — standard XIRR via Newton-Raphson
 *   cashflows: Array<{ amount: number, date: Date }>
 *   Negative amount = cash out (buy/invest), Positive = cash in (sell/current value)
 *   Returns annualised rate as a decimal (e.g. 0.18 = 18%) or null if not computable.
 *
 * computeAssetXIRR(transactions, currentValue, currentDate)
 *   Builds cashflows from transaction history + today's current value, runs XIRR.
 */

import { computeInvestedValue, ASSET_SUBTYPES } from './constants'

// ─── XIRR ─────────────────────────────────────────────────────────────────────

const DAYS_IN_YEAR = 365.0
const MAX_ITER     = 200
const TOLERANCE    = 1e-7

/**
 * Compute XIRR given an array of { amount, date } cashflows.
 * Returns annualised rate (decimal) or null on failure.
 */
export function computeXIRR(cashflows) {
  if (!cashflows || cashflows.length < 2) return null

  // Need at least one negative and one positive cashflow
  const hasNeg = cashflows.some(c => c.amount < 0)
  const hasPos = cashflows.some(c => c.amount > 0)
  if (!hasNeg || !hasPos) return null

  const t0 = cashflows[0].date.getTime()

  // f(r)  = Σ  amount_i / (1+r)^(days_i/365)
  function f(r) {
    return cashflows.reduce((sum, { amount, date }) => {
      const days = (date.getTime() - t0) / (1000 * 60 * 60 * 24)
      return sum + amount / Math.pow(1 + r, days / DAYS_IN_YEAR)
    }, 0)
  }

  // f'(r) = Σ  -amount_i * (days_i/365) / (1+r)^(days_i/365+1)
  function df(r) {
    return cashflows.reduce((sum, { amount, date }) => {
      const days = (date.getTime() - t0) / (1000 * 60 * 60 * 24)
      const exp  = days / DAYS_IN_YEAR
      return sum - amount * exp / Math.pow(1 + r, exp + 1)
    }, 0)
  }

  let r = 0.1 // initial guess: 10%
  for (let i = 0; i < MAX_ITER; i++) {
    const fr  = f(r)
    const dfr = df(r)
    if (Math.abs(dfr) < 1e-12) break
    const rNext = r - fr / dfr
    if (Math.abs(rNext - r) < TOLERANCE) return rNext
    r = rNext
    // Guard against runaway
    if (r < -0.999 || r > 100) break
  }
  return null
}

/**
 * Build cashflows from transaction history + current portfolio value,
 * then compute XIRR.
 *
 * @param {Array} transactions  - decrypted tx records for this asset
 * @param {number} currentValue - current market value (INR)
 * @param {Date}   asOf         - date to attach the terminal cashflow (today)
 * @returns {number|null}       - XIRR as decimal, or null
 */
export function computeAssetXIRR(transactions, currentValue, asOf = new Date()) {
  if (!transactions?.length || currentValue == null) return null

  const cashflows = []

  for (const tx of transactions) {
    if (!tx.date || tx.amount == null) continue
    const date   = new Date(tx.date)
    const amount = Number(tx.amount)
    if (isNaN(amount) || isNaN(date.getTime())) continue

    // Buys/SIPs/deposits are cash OUT (negative)
    // Sells/withdrawals are cash IN (positive)
    const isInflow = ['buy', 'sip', 'deposit', 'bonus'].includes(tx.type)
    cashflows.push({ amount: isInflow ? -amount : amount, date })
  }

  if (!cashflows.length) return null

  // Terminal cashflow: today's market value is cash IN
  cashflows.push({ amount: currentValue, date: asOf })

  // Sort chronologically (Newton-Raphson needs t0 = earliest)
  cashflows.sort((a, b) => a.date - b.date)

  return computeXIRR(cashflows)
}

// ─── Current value + absolute P&L ─────────────────────────────────────────────

/** Subtypes where current value = units × live price (INR) */
const UNIT_PRICE_INR_SUBTYPES = new Set([
  ASSET_SUBTYPES.STOCK_NSE_BSE,
  ASSET_SUBTYPES.ETF,
  ASSET_SUBTYPES.GOLD_ETF,
  ASSET_SUBTYPES.MF_EQUITY,
  ASSET_SUBTYPES.MF_DEBT,
  ASSET_SUBTYPES.MF_HYBRID,
  ASSET_SUBTYPES.MF_ELSS,
  ASSET_SUBTYPES.MF_INDEX,
  ASSET_SUBTYPES.LIQUID_FUND,
  ASSET_SUBTYPES.GOLD_PHYSICAL,
  ASSET_SUBTYPES.SGB,
  ASSET_SUBTYPES.CRYPTO,
])

/**
 * Compute current value, gain, and return % for a single asset + holding.
 *
 * @param {object}      asset
 * @param {object}      holding
 * @param {object|null} priceData   - from priceStore ({ price, currency, changePct, ... })
 * @param {number|null} usdInrRate
 * @returns {{ currentValue, investedValue, gain, gainPct, hasLivePrice }}
 */
export function computeCurrentValue(asset, holding, priceData, usdInrRate) {
  const investedValue = computeInvestedValue(holding)

  if (asset.subtype === ASSET_SUBTYPES.PROPERTY) {
    const cv = holding?.current_valuation ?? investedValue
    return _result(cv, investedValue, cv !== investedValue)
  }

  if (asset.subtype === ASSET_SUBTYPES.NPS || asset.subtype === ASSET_SUBTYPES.P2P) {
    const cv = holding?.current_value ?? investedValue
    return _result(cv, investedValue, cv !== investedValue)
  }

  if (asset.subtype === ASSET_SUBTYPES.STOCK_US) {
    const rate = usdInrRate ?? 84
    if (priceData?.price != null && holding?.units) {
      const currentValue = holding.units * priceData.price * rate
      const investedINR  = investedValue * rate
      return _result(currentValue, investedINR, true)
    }
    return _result(investedValue * rate, investedValue * rate, false)
  }

  if (UNIT_PRICE_INR_SUBTYPES.has(asset.subtype) && priceData?.price != null && holding?.units) {
    return _result(holding.units * priceData.price, investedValue, true)
  }

  return _result(investedValue, investedValue, false)
}

function _result(currentValue, investedValue, hasLivePrice) {
  const gain    = currentValue - investedValue
  const gainPct = investedValue ? (gain / investedValue) * 100 : 0
  return { currentValue, investedValue, gain, gainPct, hasLivePrice }
}
