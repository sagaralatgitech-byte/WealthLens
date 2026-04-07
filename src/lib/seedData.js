/**
 * Seed 27 realistic dummy assets across all 8 categories.
 * Called from Settings → "Load Demo Data" button.
 * All data is fictional for testing purposes.
 */
import { useAssetStore } from '@/stores/assetStore'
import { ASSET_SUBTYPES } from './constants'

export const DUMMY_ASSETS = [
  // ── Equity – Indian Stocks ───────────────────────────────────────────────────
  {
    asset: { name: 'Reliance Industries', ticker: 'RELIANCE', isin: 'INE002A01018', exchange: 'NSE', sector: 'Energy', broker: 'Zerodha', subtype: ASSET_SUBTYPES.STOCK_NSE_BSE },
    holding: { units: 50, avg_cost: 2450, purchase_date: '2022-03-15' },
  },
  {
    asset: { name: 'HDFC Bank', ticker: 'HDFCBANK', isin: 'INE040A01034', exchange: 'NSE', sector: 'Financials', broker: 'Zerodha', subtype: ASSET_SUBTYPES.STOCK_NSE_BSE },
    holding: { units: 80, avg_cost: 1580, purchase_date: '2021-11-20' },
  },
  {
    asset: { name: 'Infosys', ticker: 'INFY', isin: 'INE009A01021', exchange: 'NSE', sector: 'Information Technology', broker: 'Zerodha', subtype: ASSET_SUBTYPES.STOCK_NSE_BSE },
    holding: { units: 120, avg_cost: 1320, purchase_date: '2021-06-10' },
  },
  {
    asset: { name: 'TCS', ticker: 'TCS', isin: 'INE467B01029', exchange: 'NSE', sector: 'Information Technology', broker: 'Groww', subtype: ASSET_SUBTYPES.STOCK_NSE_BSE },
    holding: { units: 30, avg_cost: 3380, purchase_date: '2022-08-01' },
  },
  {
    asset: { name: 'Wipro', ticker: 'WIPRO', isin: 'INE075A01022', exchange: 'NSE', sector: 'Information Technology', broker: 'Groww', subtype: ASSET_SUBTYPES.STOCK_NSE_BSE },
    holding: { units: 200, avg_cost: 425, purchase_date: '2020-12-05' },
  },
  {
    asset: { name: 'Asian Paints', ticker: 'ASIANPAINT', isin: 'INE021A01026', exchange: 'NSE', sector: 'Consumer Discretionary', broker: 'Zerodha', subtype: ASSET_SUBTYPES.STOCK_NSE_BSE },
    holding: { units: 25, avg_cost: 3100, purchase_date: '2023-01-15' },
  },
  {
    asset: { name: 'Bajaj Finance', ticker: 'BAJFINANCE', isin: 'INE296A01024', exchange: 'NSE', sector: 'Financials', broker: 'Zerodha', subtype: ASSET_SUBTYPES.STOCK_NSE_BSE },
    holding: { units: 20, avg_cost: 6500, purchase_date: '2022-05-10' },
  },
  {
    asset: { name: 'NIFTYBEES ETF', ticker: 'NIFTYBEES', isin: 'INF204KB14I2', exchange: 'NSE', broker: 'Zerodha', subtype: ASSET_SUBTYPES.ETF },
    holding: { units: 500, avg_cost: 218, purchase_date: '2021-01-05' },
  },
  // ── Equity – US Stocks ───────────────────────────────────────────────────────
  {
    asset: { name: 'Apple Inc.', ticker: 'AAPL', exchange: 'NASDAQ', broker: 'INDmoney', subtype: ASSET_SUBTYPES.STOCK_US },
    holding: { units: 5, avg_cost: 145, purchase_date: '2023-02-20' },
  },
  {
    asset: { name: 'Microsoft Corp.', ticker: 'MSFT', exchange: 'NASDAQ', broker: 'INDmoney', subtype: ASSET_SUBTYPES.STOCK_US },
    holding: { units: 3, avg_cost: 310, purchase_date: '2023-03-10' },
  },
  // ── Mutual Funds ─────────────────────────────────────────────────────────────
  {
    // schemeCode 118825 = Mirae Asset Large Cap Fund - Direct Plan - Growth
    asset: { name: 'Mirae Asset Large Cap Fund', isin: 'INF769K01010', schemeCode: 118825, amc: 'Mirae Asset', folio_number: 'MIR123456', plan: 'Direct', option: 'Growth', subtype: ASSET_SUBTYPES.MF_EQUITY },
    holding: { units: 1250.432, avg_cost: 72.50, purchase_date: '2020-06-15' },
  },
  {
    // schemeCode 122639 = Parag Parikh Flexi Cap Fund - Direct Plan - Growth
    asset: { name: 'Parag Parikh Flexi Cap Fund', isin: 'INF879O01019', schemeCode: 122639, amc: 'PPFAS MF', folio_number: 'PPF789012', plan: 'Direct', option: 'Growth', subtype: ASSET_SUBTYPES.MF_EQUITY },
    holding: { units: 820.156, avg_cost: 48.20, purchase_date: '2021-03-01' },
  },
  {
    // schemeCode 120503 = Axis ELSS Tax Saver Fund - Direct Plan - Growth Option
    asset: { name: 'Axis ELSS Tax Saver Fund', isin: 'INF846K01EW2', schemeCode: 120503, amc: 'Axis MF', folio_number: 'AXS345678', plan: 'Direct', option: 'Growth', subtype: ASSET_SUBTYPES.MF_ELSS },
    holding: { units: 450.000, avg_cost: 65.80, purchase_date: '2021-03-28' },
  },
  {
    // schemeCode 119016 = HDFC Short Term Debt Fund - Growth Option - Direct Plan
    asset: { name: 'HDFC Short Duration Fund', isin: 'INF179K01WT8', schemeCode: 119016, amc: 'HDFC MF', folio_number: 'HDFC567890', plan: 'Direct', option: 'Growth', subtype: ASSET_SUBTYPES.MF_DEBT },
    holding: { units: 3200.000, avg_cost: 25.10, purchase_date: '2022-07-01' },
  },
  {
    // schemeCode 149039 = Navi Nifty 50 Index Fund - Direct Plan - Growth
    asset: { name: 'Navi Nifty 50 Index Fund', isin: 'INF959L01882', schemeCode: 149039, amc: 'Navi MF', folio_number: 'NAV901234', plan: 'Direct', option: 'Growth', subtype: ASSET_SUBTYPES.MF_INDEX },
    holding: { units: 980.000, avg_cost: 12.35, purchase_date: '2022-10-05' },
  },
  // ── Fixed Income ─────────────────────────────────────────────────────────────
  {
    asset: { name: 'SBI Fixed Deposit', interest_rate: 7.1, tenure_months: 12, start_date: '2024-01-10', maturity_date: '2025-01-10', compounding: 'Quarterly', subtype: ASSET_SUBTYPES.FD },
    holding: { avg_cost: 200000 },
  },
  {
    asset: { name: 'HDFC Bank RD', monthly_installment: 5000, interest_rate: 6.5, start_date: '2023-06-01', maturity_date: '2025-06-01', subtype: ASSET_SUBTYPES.RD },
    holding: { avg_cost: 120000 },
  },
  {
    // PPF: avg_cost = current balance. annual_contribution stored separately (not used in value calc)
    asset: { name: 'SBI PPF Account', account_number: 'PPFXXXXX001', start_date: '2018-04-01', subtype: ASSET_SUBTYPES.PPF },
    holding: { avg_cost: 650000, annual_contribution: 150000 },
  },
  {
    // EPF: avg_cost = current balance. annual_contribution stored separately
    asset: { name: 'EPFO', uan: '100XXXXXXXX', subtype: ASSET_SUBTYPES.EPF },
    holding: { avg_cost: 980000, annual_contribution: 72000 },
  },
  // ── Gold ─────────────────────────────────────────────────────────────────────
  {
    asset: { name: '24K Gold Coins', purity: '24K (999)', subtype: ASSET_SUBTYPES.GOLD_PHYSICAL },
    holding: { units: 50, avg_cost: 5800, purchase_date: '2021-11-05' },
  },
  {
    asset: { name: 'SGB 2021-22 Series I', interest_rate: 2.5, maturity_date: '2029-06-01', subtype: ASSET_SUBTYPES.SGB },
    holding: { units: 20, avg_cost: 4889, purchase_date: '2021-06-10' },
  },
  {
    // GOLDBEES price is per unit ~₹60-130 (tracks 1/100th gram of gold)
    asset: { name: 'Nippon India ETF Gold BeES', ticker: 'GOLDBEES', isin: 'INF204KB17I7', broker: 'Zerodha', subtype: ASSET_SUBTYPES.GOLD_ETF },
    holding: { units: 150, avg_cost: 56.50, purchase_date: '2022-02-14' },
  },
  // ── Real Estate ──────────────────────────────────────────────────────────────
  {
    // Property: avg_cost = purchase price. current_valuation stored separately for gain calc (Phase 4)
    asset: { name: '2BHK Apartment, Pune', location: 'Wakad, Pune', property_type: 'Residential', area_sqft: 1050, subtype: ASSET_SUBTYPES.PROPERTY },
    holding: { avg_cost: 6500000, current_valuation: 7800000, purchase_date: '2019-03-15' },
  },
  // ── Insurance ────────────────────────────────────────────────────────────────
  {
    asset: { name: 'HDFC Click2Protect', company: 'HDFC Life', policy_number: 'HDFC98765', sum_assured: 10000000, annual_premium: 18000, start_date: '2020-07-01', maturity_date: '2050-07-01', subtype: ASSET_SUBTYPES.INSURANCE_TERM },
    holding: { avg_cost: 72000 },
  },
  // ── Alternatives ─────────────────────────────────────────────────────────────
  {
    asset: { name: 'Bitcoin', ticker: 'BTC', broker: 'CoinDCX', subtype: ASSET_SUBTYPES.CRYPTO },
    holding: { units: 0.025, avg_cost: 2800000, purchase_date: '2023-01-20' },
  },
  {
    // NPS: avg_cost = total contributed. current_value stored separately
    asset: { name: 'SBI Pension Funds NPS', account_number: 'PRANXXXXXX', nps_tier: 'Tier I', subtype: ASSET_SUBTYPES.NPS },
    holding: { avg_cost: 180000, current_value: 210000 },
  },
  // ── Cash ─────────────────────────────────────────────────────────────────────
  {
    asset: { name: 'HDFC Bank Savings', account_number: 'XXXX5678', account_type: 'Savings', subtype: ASSET_SUBTYPES.SAVINGS_ACCOUNT },
    holding: { avg_cost: 85000 },
  },
]

export async function seedDummyData() {
  const store = useAssetStore.getState()

  // Write all assets in parallel — skip loadAll after each one
  const results = await Promise.allSettled(
    DUMMY_ASSETS.map(({ asset, holding }) => store._writeAsset(asset, holding))
  )

  const count = results.filter(r => r.status === 'fulfilled').length
  const errors = results.filter(r => r.status === 'rejected')
  errors.forEach((r, i) => console.warn('Seed error for asset', i, r.reason))

  // Single loadAll after all writes complete
  await store.loadAll()
  return count
}
