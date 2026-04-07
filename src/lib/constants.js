// ─── Asset Categories ─────────────────────────────────────────────────────────

export const ASSET_CATEGORIES = {
  EQUITY: 'equity',
  MUTUAL_FUND: 'mutual_fund',
  FIXED_INCOME: 'fixed_income',
  GOLD: 'gold',
  REAL_ESTATE: 'real_estate',
  INSURANCE: 'insurance',
  ALTERNATIVES: 'alternatives',
  CASH: 'cash',
}

export const ASSET_SUBTYPES = {
  STOCK_NSE_BSE: 'stock_nse_bse',
  STOCK_US: 'stock_us',
  ETF: 'etf',
  MF_EQUITY: 'mf_equity',
  MF_DEBT: 'mf_debt',
  MF_HYBRID: 'mf_hybrid',
  MF_ELSS: 'mf_elss',
  MF_INDEX: 'mf_index',
  FD: 'fd',
  RD: 'rd',
  BOND: 'bond',
  GOVT_SECURITY: 'govt_security',
  PPF: 'ppf',
  EPF: 'epf',
  NSC: 'nsc',
  GOLD_PHYSICAL: 'gold_physical',
  GOLD_ETF: 'gold_etf',
  SGB: 'sgb',
  PROPERTY: 'property',
  INSURANCE_LIFE: 'insurance_life',
  INSURANCE_ULIP: 'insurance_ulip',
  INSURANCE_TERM: 'insurance_term',
  CRYPTO: 'crypto',
  NPS: 'nps',
  P2P: 'p2p',
  SAVINGS_ACCOUNT: 'savings_account',
  LIQUID_FUND: 'liquid_fund',
}

// ─── NSE Sectors — defined early so field configs can reference it ─────────────

export const SECTORS = [
  'Financials', 'Information Technology', 'Energy', 'Materials',
  'Consumer Discretionary', 'Consumer Staples', 'Healthcare',
  'Industrials', 'Utilities', 'Real Estate', 'Telecom', 'Other',
]

// ─── Shared field templates — defined before SUBTYPE_FIELDS ───────────────────

const MF_BASE = {
  asset: [
    { name: 'name', label: 'Fund Name', type: 'text', required: true, placeholder: 'e.g. Mirae Asset Large Cap Fund' },
    { name: 'isin', label: 'ISIN', type: 'text', required: false, placeholder: 'e.g. INF769K01010' },
    { name: 'amc', label: 'AMC', type: 'text', required: false, placeholder: 'e.g. Mirae Asset' },
    { name: 'folio_number', label: 'Folio Number', type: 'text', required: false, placeholder: 'Optional' },
    { name: 'plan', label: 'Plan', type: 'select', required: false, options: ['Direct', 'Regular'] },
    { name: 'option', label: 'Option', type: 'select', required: false, options: ['Growth', 'IDCW (Dividend)'] },
  ],
  holding: [
    { name: 'units', label: 'Units', type: 'number', required: true, placeholder: '500.000' },
    { name: 'avg_cost', label: 'Avg NAV / Cost per unit (₹)', type: 'number', required: true, placeholder: '75.50' },
    { name: 'purchase_date', label: 'First Purchase Date', type: 'date', required: false },
  ],
}

const INSURANCE_BASE = {
  asset: [
    { name: 'name', label: 'Policy Name', type: 'text', required: true, placeholder: 'e.g. LIC Jeevan Umang' },
    { name: 'company', label: 'Insurance Company', type: 'text', required: true, placeholder: 'e.g. LIC' },
    { name: 'policy_number', label: 'Policy Number', type: 'text', required: false, placeholder: 'Optional' },
    { name: 'sum_assured', label: 'Sum Assured (₹)', type: 'number', required: false, placeholder: '2500000' },
    { name: 'annual_premium', label: 'Annual Premium (₹)', type: 'number', required: true, placeholder: '30000' },
    { name: 'start_date', label: 'Policy Start Date', type: 'date', required: false },
    { name: 'maturity_date', label: 'Maturity Date', type: 'date', required: false },
  ],
  holding: [
    { name: 'avg_cost', label: 'Total Premium Paid (₹)', type: 'number', required: true, placeholder: '150000' },
  ],
}

// ─── Field definitions per subtype ───────────────────────────────────────────

export const SUBTYPE_FIELDS = {
  [ASSET_SUBTYPES.STOCK_NSE_BSE]: {
    asset: [
      { name: 'name', label: 'Company Name', type: 'text', required: true, placeholder: 'e.g. Reliance Industries' },
      { name: 'ticker', label: 'Ticker Symbol', type: 'text', required: true, placeholder: 'e.g. RELIANCE' },
      { name: 'isin', label: 'ISIN', type: 'text', required: false, placeholder: 'e.g. INE002A01018' },
      { name: 'exchange', label: 'Exchange', type: 'select', required: true, options: ['NSE', 'BSE'] },
      { name: 'sector', label: 'Sector', type: 'select', required: false, options: SECTORS },
      { name: 'broker', label: 'Broker', type: 'text', required: false, placeholder: 'e.g. Zerodha' },
    ],
    holding: [
      { name: 'units', label: 'Quantity (Shares)', type: 'number', required: true, placeholder: '100' },
      { name: 'avg_cost', label: 'Avg Buy Price (₹)', type: 'number', required: true, placeholder: '2500.00' },
      { name: 'purchase_date', label: 'First Purchase Date', type: 'date', required: true },
    ],
  },
  [ASSET_SUBTYPES.STOCK_US]: {
    asset: [
      { name: 'name', label: 'Company Name', type: 'text', required: true, placeholder: 'e.g. Apple Inc.' },
      { name: 'ticker', label: 'Ticker Symbol', type: 'text', required: true, placeholder: 'e.g. AAPL' },
      { name: 'exchange', label: 'Exchange', type: 'select', required: true, options: ['NYSE', 'NASDAQ', 'AMEX'] },
      { name: 'broker', label: 'Broker / Platform', type: 'text', required: false, placeholder: 'e.g. INDmoney' },
    ],
    holding: [
      { name: 'units', label: 'Quantity (Shares)', type: 'number', required: true, placeholder: '10' },
      { name: 'avg_cost', label: 'Avg Buy Price (USD)', type: 'number', required: true, placeholder: '150.00' },
      { name: 'purchase_date', label: 'First Purchase Date', type: 'date', required: true },
    ],
  },
  [ASSET_SUBTYPES.ETF]: {
    asset: [
      { name: 'name', label: 'ETF Name', type: 'text', required: true, placeholder: 'e.g. Nippon India ETF Nifty 50' },
      { name: 'ticker', label: 'Ticker Symbol', type: 'text', required: true, placeholder: 'e.g. NIFTYBEES' },
      { name: 'isin', label: 'ISIN', type: 'text', required: false, placeholder: 'INF204KB14I2' },
      { name: 'exchange', label: 'Exchange', type: 'select', required: true, options: ['NSE', 'BSE'] },
      { name: 'broker', label: 'Broker', type: 'text', required: false, placeholder: 'e.g. Zerodha' },
    ],
    holding: [
      { name: 'units', label: 'Units', type: 'number', required: true, placeholder: '500' },
      { name: 'avg_cost', label: 'Avg Buy Price (₹)', type: 'number', required: true, placeholder: '220.50' },
      { name: 'purchase_date', label: 'First Purchase Date', type: 'date', required: true },
    ],
  },
  [ASSET_SUBTYPES.MF_EQUITY]: MF_BASE,
  [ASSET_SUBTYPES.MF_DEBT]: MF_BASE,
  [ASSET_SUBTYPES.MF_HYBRID]: MF_BASE,
  [ASSET_SUBTYPES.MF_ELSS]: MF_BASE,
  [ASSET_SUBTYPES.MF_INDEX]: MF_BASE,
  [ASSET_SUBTYPES.FD]: {
    asset: [
      { name: 'name', label: 'Bank / NBFC Name', type: 'text', required: true, placeholder: 'e.g. SBI' },
      { name: 'account_number', label: 'FD Account / Receipt No.', type: 'text', required: false, placeholder: 'Optional' },
      { name: 'interest_rate', label: 'Interest Rate (% p.a.)', type: 'number', required: true, placeholder: '7.1' },
      { name: 'tenure_months', label: 'Tenure (months)', type: 'number', required: true, placeholder: '12' },
      { name: 'start_date', label: 'Start Date', type: 'date', required: true },
      { name: 'maturity_date', label: 'Maturity Date', type: 'date', required: true },
      { name: 'compounding', label: 'Compounding', type: 'select', required: false, options: ['Monthly', 'Quarterly', 'Half-yearly', 'Annually', 'At Maturity'] },
    ],
    holding: [
      { name: 'avg_cost', label: 'Principal Amount (₹)', type: 'number', required: true, placeholder: '100000' },
    ],
  },
  [ASSET_SUBTYPES.RD]: {
    asset: [
      { name: 'name', label: 'Bank Name', type: 'text', required: true, placeholder: 'e.g. HDFC Bank' },
      { name: 'account_number', label: 'RD Account Number', type: 'text', required: false, placeholder: 'Optional' },
      { name: 'monthly_installment', label: 'Monthly Installment (₹)', type: 'number', required: true, placeholder: '5000' },
      { name: 'interest_rate', label: 'Interest Rate (% p.a.)', type: 'number', required: true, placeholder: '6.5' },
      { name: 'start_date', label: 'Start Date', type: 'date', required: true },
      { name: 'maturity_date', label: 'Maturity Date', type: 'date', required: true },
    ],
    holding: [
      { name: 'avg_cost', label: 'Total Invested So Far (₹)', type: 'number', required: true, placeholder: '60000' },
    ],
  },
  [ASSET_SUBTYPES.PPF]: {
    asset: [
      { name: 'name', label: 'Bank / Post Office', type: 'text', required: true, placeholder: 'e.g. SBI' },
      { name: 'account_number', label: 'PPF Account Number', type: 'text', required: false, placeholder: 'Optional' },
      { name: 'start_date', label: 'Account Opening Date', type: 'date', required: false },
    ],
    holding: [
      { name: 'avg_cost', label: 'Current Balance (₹)', type: 'number', required: true, placeholder: '500000' },
      { name: 'annual_contribution', label: 'Annual Contribution (₹)', type: 'number', required: false, placeholder: '150000' },
    ],
  },
  [ASSET_SUBTYPES.EPF]: {
    asset: [
      { name: 'name', label: 'Employer / EPFO', type: 'text', required: true, placeholder: 'e.g. EPFO' },
      { name: 'uan', label: 'UAN Number', type: 'text', required: false, placeholder: 'Optional' },
    ],
    holding: [
      { name: 'avg_cost', label: 'Current Balance (₹)', type: 'number', required: true, placeholder: '800000' },
      { name: 'annual_contribution', label: 'Annual Contribution (₹)', type: 'number', required: false, placeholder: '60000' },
    ],
  },
  [ASSET_SUBTYPES.BOND]: {
    asset: [
      { name: 'name', label: 'Bond Name', type: 'text', required: true, placeholder: 'e.g. 7.26% GOI 2033' },
      { name: 'isin', label: 'ISIN', type: 'text', required: false, placeholder: 'Optional' },
      { name: 'issuer', label: 'Issuer', type: 'text', required: false, placeholder: 'e.g. Government of India' },
      { name: 'interest_rate', label: 'Coupon Rate (% p.a.)', type: 'number', required: false, placeholder: '7.26' },
      { name: 'maturity_date', label: 'Maturity Date', type: 'date', required: false },
    ],
    holding: [
      { name: 'units', label: 'Quantity (Bonds)', type: 'number', required: true, placeholder: '10' },
      { name: 'avg_cost', label: 'Purchase Price (₹ per bond)', type: 'number', required: true, placeholder: '1000' },
      { name: 'purchase_date', label: 'Purchase Date', type: 'date', required: true },
    ],
  },
  [ASSET_SUBTYPES.GOVT_SECURITY]: {
    asset: [
      { name: 'name', label: 'Security Name', type: 'text', required: true, placeholder: 'e.g. 91-Day T-Bill' },
      { name: 'isin', label: 'ISIN', type: 'text', required: false, placeholder: 'Optional' },
      { name: 'interest_rate', label: 'Yield (% p.a.)', type: 'number', required: false, placeholder: '6.9' },
      { name: 'maturity_date', label: 'Maturity Date', type: 'date', required: false },
    ],
    holding: [
      { name: 'units', label: 'Face Value Units (₹)', type: 'number', required: true, placeholder: '10000' },
      { name: 'avg_cost', label: 'Purchase Price (₹)', type: 'number', required: true, placeholder: '9750' },
      { name: 'purchase_date', label: 'Purchase Date', type: 'date', required: true },
    ],
  },
  [ASSET_SUBTYPES.NSC]: {
    asset: [
      { name: 'name', label: 'NSC Series', type: 'text', required: true, placeholder: 'e.g. NSC VIII Issue' },
      { name: 'interest_rate', label: 'Interest Rate (% p.a.)', type: 'number', required: false, placeholder: '7.7' },
      { name: 'start_date', label: 'Purchase Date', type: 'date', required: false },
      { name: 'maturity_date', label: 'Maturity Date', type: 'date', required: false },
    ],
    holding: [
      { name: 'avg_cost', label: 'Invested Amount (₹)', type: 'number', required: true, placeholder: '50000' },
    ],
  },
  [ASSET_SUBTYPES.GOLD_PHYSICAL]: {
    asset: [
      { name: 'name', label: 'Description', type: 'text', required: true, placeholder: 'e.g. 24K Gold Coins' },
      { name: 'purity', label: 'Purity', type: 'select', required: false, options: ['24K (999)', '22K (916)', '18K (750)', 'Other'] },
    ],
    holding: [
      { name: 'units', label: 'Quantity (grams)', type: 'number', required: true, placeholder: '50' },
      { name: 'avg_cost', label: 'Avg Buy Price (₹/gram)', type: 'number', required: true, placeholder: '6200' },
      { name: 'purchase_date', label: 'Purchase Date', type: 'date', required: false },
    ],
  },
  [ASSET_SUBTYPES.GOLD_ETF]: {
    asset: [
      { name: 'name', label: 'ETF Name', type: 'text', required: true, placeholder: 'e.g. SBI Gold ETF' },
      { name: 'ticker', label: 'Ticker Symbol', type: 'text', required: false, placeholder: 'e.g. SBIGETS' },
      { name: 'isin', label: 'ISIN', type: 'text', required: false, placeholder: 'Optional' },
      { name: 'broker', label: 'Broker', type: 'text', required: false, placeholder: 'e.g. Zerodha' },
    ],
    holding: [
      { name: 'units', label: 'Units', type: 'number', required: true, placeholder: '10' },
      { name: 'avg_cost', label: 'Avg Buy Price (₹)', type: 'number', required: true, placeholder: '5800' },
      { name: 'purchase_date', label: 'Purchase Date', type: 'date', required: true },
    ],
  },
  [ASSET_SUBTYPES.SGB]: {
    asset: [
      { name: 'name', label: 'SGB Series', type: 'text', required: true, placeholder: 'e.g. SGB 2021-22 Series I' },
      { name: 'interest_rate', label: 'Coupon Rate (% p.a.)', type: 'number', required: false, placeholder: '2.5' },
      { name: 'maturity_date', label: 'Maturity Date', type: 'date', required: false },
    ],
    holding: [
      { name: 'units', label: 'Units (1 unit = 1 gram)', type: 'number', required: true, placeholder: '10' },
      { name: 'avg_cost', label: 'Issue Price (₹/unit)', type: 'number', required: true, placeholder: '4889' },
      { name: 'purchase_date', label: 'Issue Date', type: 'date', required: false },
    ],
  },
  [ASSET_SUBTYPES.PROPERTY]: {
    asset: [
      { name: 'name', label: 'Property Name', type: 'text', required: true, placeholder: 'e.g. 2BHK Apartment, Pune' },
      { name: 'location', label: 'Location', type: 'text', required: false, placeholder: 'e.g. Pune, Maharashtra' },
      { name: 'property_type', label: 'Type', type: 'select', required: false, options: ['Residential', 'Commercial', 'Plot / Land', 'Other'] },
      { name: 'area_sqft', label: 'Area (sq. ft.)', type: 'number', required: false, placeholder: '1200' },
    ],
    holding: [
      { name: 'avg_cost', label: 'Purchase Price (₹)', type: 'number', required: true, placeholder: '5000000' },
      { name: 'current_valuation', label: 'Current Valuation (₹)', type: 'number', required: false, placeholder: '6500000' },
      { name: 'purchase_date', label: 'Purchase Date', type: 'date', required: false },
    ],
  },
  [ASSET_SUBTYPES.INSURANCE_LIFE]: INSURANCE_BASE,
  [ASSET_SUBTYPES.INSURANCE_ULIP]: {
    asset: [
      { name: 'name', label: 'Policy Name', type: 'text', required: true, placeholder: 'e.g. LIC Jeevan Anand' },
      { name: 'company', label: 'Insurance Company', type: 'text', required: true, placeholder: 'e.g. LIC' },
      { name: 'policy_number', label: 'Policy Number', type: 'text', required: false, placeholder: 'Optional' },
      { name: 'sum_assured', label: 'Sum Assured (₹)', type: 'number', required: false, placeholder: '5000000' },
      { name: 'annual_premium', label: 'Annual Premium (₹)', type: 'number', required: true, placeholder: '50000' },
      { name: 'start_date', label: 'Policy Start Date', type: 'date', required: false },
      { name: 'maturity_date', label: 'Maturity Date', type: 'date', required: false },
    ],
    holding: [
      { name: 'avg_cost', label: 'Total Premium Paid (₹)', type: 'number', required: true, placeholder: '200000' },
      { name: 'current_value', label: 'Current Fund Value (₹)', type: 'number', required: false, placeholder: '250000' },
    ],
  },
  [ASSET_SUBTYPES.INSURANCE_TERM]: {
    asset: [
      { name: 'name', label: 'Policy Name', type: 'text', required: true, placeholder: 'e.g. HDFC Click2Protect' },
      { name: 'company', label: 'Insurance Company', type: 'text', required: true, placeholder: 'e.g. HDFC Life' },
      { name: 'policy_number', label: 'Policy Number', type: 'text', required: false, placeholder: 'Optional' },
      { name: 'sum_assured', label: 'Sum Assured (₹)', type: 'number', required: true, placeholder: '10000000' },
      { name: 'annual_premium', label: 'Annual Premium (₹)', type: 'number', required: true, placeholder: '15000' },
      { name: 'start_date', label: 'Policy Start Date', type: 'date', required: false },
      { name: 'maturity_date', label: 'Policy End Date', type: 'date', required: false },
    ],
    holding: [
      { name: 'avg_cost', label: 'Total Premium Paid (₹)', type: 'number', required: true, placeholder: '45000' },
    ],
  },
  [ASSET_SUBTYPES.CRYPTO]: {
    asset: [
      { name: 'name', label: 'Coin / Token Name', type: 'text', required: true, placeholder: 'e.g. Bitcoin' },
      { name: 'ticker', label: 'Symbol', type: 'text', required: true, placeholder: 'e.g. BTC' },
      { name: 'broker', label: 'Exchange / Wallet', type: 'text', required: false, placeholder: 'e.g. CoinDCX' },
    ],
    holding: [
      { name: 'units', label: 'Quantity', type: 'number', required: true, placeholder: '0.05' },
      { name: 'avg_cost', label: 'Avg Buy Price (₹)', type: 'number', required: true, placeholder: '2500000' },
      { name: 'purchase_date', label: 'First Purchase Date', type: 'date', required: false },
    ],
  },
  [ASSET_SUBTYPES.NPS]: {
    asset: [
      { name: 'name', label: 'Fund Manager', type: 'text', required: true, placeholder: 'e.g. SBI Pension Funds' },
      { name: 'account_number', label: 'PRAN Number', type: 'text', required: false, placeholder: 'Optional' },
      { name: 'nps_tier', label: 'Tier', type: 'select', required: false, options: ['Tier I', 'Tier II'] },
    ],
    holding: [
      { name: 'avg_cost', label: 'Total Contributed (₹)', type: 'number', required: true, placeholder: '300000' },
      { name: 'current_value', label: 'Current Value (₹)', type: 'number', required: false, placeholder: '380000' },
    ],
  },
  [ASSET_SUBTYPES.P2P]: {
    asset: [
      { name: 'name', label: 'Platform Name', type: 'text', required: true, placeholder: 'e.g. Faircent' },
      { name: 'account_number', label: 'Account ID', type: 'text', required: false, placeholder: 'Optional' },
      { name: 'interest_rate', label: 'Expected Return (% p.a.)', type: 'number', required: false, placeholder: '12' },
    ],
    holding: [
      { name: 'avg_cost', label: 'Amount Invested (₹)', type: 'number', required: true, placeholder: '100000' },
      { name: 'current_value', label: 'Current Value (₹)', type: 'number', required: false, placeholder: '110000' },
    ],
  },
  [ASSET_SUBTYPES.SAVINGS_ACCOUNT]: {
    asset: [
      { name: 'name', label: 'Bank Name', type: 'text', required: true, placeholder: 'e.g. HDFC Bank' },
      { name: 'account_number', label: 'Account Number (last 4 digits)', type: 'text', required: false, placeholder: 'e.g. XXXX1234' },
      { name: 'account_type', label: 'Account Type', type: 'select', required: false, options: ['Savings', 'Current', 'Salary'] },
    ],
    holding: [
      { name: 'avg_cost', label: 'Current Balance (₹)', type: 'number', required: true, placeholder: '50000' },
    ],
  },
  [ASSET_SUBTYPES.LIQUID_FUND]: {
    asset: [
      { name: 'name', label: 'Fund Name', type: 'text', required: true, placeholder: 'e.g. Parag Parikh Liquid Fund' },
      { name: 'isin', label: 'ISIN', type: 'text', required: false, placeholder: 'Optional' },
      { name: 'amc', label: 'AMC', type: 'text', required: false, placeholder: 'e.g. PPFAS MF' },
      { name: 'folio_number', label: 'Folio Number', type: 'text', required: false, placeholder: 'Optional' },
    ],
    holding: [
      { name: 'units', label: 'Units', type: 'number', required: true, placeholder: '1234.567' },
      { name: 'avg_cost', label: 'Avg NAV (₹)', type: 'number', required: true, placeholder: '1000.50' },
      { name: 'purchase_date', label: 'First Purchase Date', type: 'date', required: false },
    ],
  },
}

// ─── Category metadata ────────────────────────────────────────────────────────

export const CATEGORY_META = {
  [ASSET_CATEGORIES.EQUITY]: {
    label: 'Equity',
    description: 'Stocks, ETFs, US Stocks',
    color: '#10b981',
    bgColor: 'bg-emerald-500/10',
    textColor: 'text-emerald-400',
    borderColor: 'border-emerald-500/30',
    subtypes: [
      { value: ASSET_SUBTYPES.STOCK_NSE_BSE, label: 'Indian Stock (NSE/BSE)' },
      { value: ASSET_SUBTYPES.STOCK_US, label: 'US Stock' },
      { value: ASSET_SUBTYPES.ETF, label: 'ETF' },
    ],
  },
  [ASSET_CATEGORIES.MUTUAL_FUND]: {
    label: 'Mutual Funds',
    description: 'Equity, Debt, Hybrid, ELSS',
    color: '#6366f1',
    bgColor: 'bg-indigo-500/10',
    textColor: 'text-indigo-400',
    borderColor: 'border-indigo-500/30',
    subtypes: [
      { value: ASSET_SUBTYPES.MF_EQUITY, label: 'Equity MF' },
      { value: ASSET_SUBTYPES.MF_DEBT, label: 'Debt MF' },
      { value: ASSET_SUBTYPES.MF_HYBRID, label: 'Hybrid MF' },
      { value: ASSET_SUBTYPES.MF_ELSS, label: 'ELSS (Tax Saving)' },
      { value: ASSET_SUBTYPES.MF_INDEX, label: 'Index Fund' },
    ],
  },
  [ASSET_CATEGORIES.FIXED_INCOME]: {
    label: 'Fixed Income',
    description: 'FD, RD, PPF, EPF, Bonds',
    color: '#f59e0b',
    bgColor: 'bg-amber-500/10',
    textColor: 'text-amber-400',
    borderColor: 'border-amber-500/30',
    subtypes: [
      { value: ASSET_SUBTYPES.FD, label: 'Fixed Deposit (FD)' },
      { value: ASSET_SUBTYPES.RD, label: 'Recurring Deposit (RD)' },
      { value: ASSET_SUBTYPES.PPF, label: 'PPF' },
      { value: ASSET_SUBTYPES.EPF, label: 'EPF / PF' },
      { value: ASSET_SUBTYPES.BOND, label: 'Bond' },
      { value: ASSET_SUBTYPES.GOVT_SECURITY, label: 'Govt Security / T-Bill' },
      { value: ASSET_SUBTYPES.NSC, label: 'NSC' },
    ],
  },
  [ASSET_CATEGORIES.GOLD]: {
    label: 'Gold',
    description: 'Physical, Gold ETF, SGBs',
    color: '#eab308',
    bgColor: 'bg-yellow-500/10',
    textColor: 'text-yellow-400',
    borderColor: 'border-yellow-500/30',
    subtypes: [
      { value: ASSET_SUBTYPES.GOLD_PHYSICAL, label: 'Physical Gold' },
      { value: ASSET_SUBTYPES.GOLD_ETF, label: 'Gold ETF' },
      { value: ASSET_SUBTYPES.SGB, label: 'Sovereign Gold Bond (SGB)' },
    ],
  },
  [ASSET_CATEGORIES.REAL_ESTATE]: {
    label: 'Real Estate',
    description: 'Property with manual valuation',
    color: '#8b5cf6',
    bgColor: 'bg-violet-500/10',
    textColor: 'text-violet-400',
    borderColor: 'border-violet-500/30',
    subtypes: [
      { value: ASSET_SUBTYPES.PROPERTY, label: 'Property' },
    ],
  },
  [ASSET_CATEGORIES.INSURANCE]: {
    label: 'Insurance',
    description: 'Life, ULIP, Term policies',
    color: '#ec4899',
    bgColor: 'bg-pink-500/10',
    textColor: 'text-pink-400',
    borderColor: 'border-pink-500/30',
    subtypes: [
      { value: ASSET_SUBTYPES.INSURANCE_LIFE, label: 'Life Insurance' },
      { value: ASSET_SUBTYPES.INSURANCE_ULIP, label: 'ULIP' },
      { value: ASSET_SUBTYPES.INSURANCE_TERM, label: 'Term Insurance' },
    ],
  },
  [ASSET_CATEGORIES.ALTERNATIVES]: {
    label: 'Alternatives',
    description: 'Crypto, NPS, P2P Lending',
    color: '#06b6d4',
    bgColor: 'bg-cyan-500/10',
    textColor: 'text-cyan-400',
    borderColor: 'border-cyan-500/30',
    subtypes: [
      { value: ASSET_SUBTYPES.CRYPTO, label: 'Cryptocurrency' },
      { value: ASSET_SUBTYPES.NPS, label: 'NPS' },
      { value: ASSET_SUBTYPES.P2P, label: 'P2P Lending' },
    ],
  },
  [ASSET_CATEGORIES.CASH]: {
    label: 'Cash & Equivalents',
    description: 'Savings accounts, Liquid funds',
    color: '#64748b',
    bgColor: 'bg-slate-500/10',
    textColor: 'text-slate-400',
    borderColor: 'border-slate-500/30',
    subtypes: [
      { value: ASSET_SUBTYPES.SAVINGS_ACCOUNT, label: 'Savings Account' },
      { value: ASSET_SUBTYPES.LIQUID_FUND, label: 'Liquid Fund' },
    ],
  },
}

// ─── Transaction types ────────────────────────────────────────────────────────

export const TRANSACTION_TYPES = {
  BUY: 'buy',
  SELL: 'sell',
  DIVIDEND: 'dividend',
  INTEREST: 'interest',
  SIP: 'sip',
  BONUS: 'bonus',
  SPLIT: 'split',
  DEPOSIT: 'deposit',
  WITHDRAWAL: 'withdrawal',
}

export const TRANSACTION_TYPE_LABELS = {
  [TRANSACTION_TYPES.BUY]: 'Buy',
  [TRANSACTION_TYPES.SELL]: 'Sell',
  [TRANSACTION_TYPES.DIVIDEND]: 'Dividend',
  [TRANSACTION_TYPES.INTEREST]: 'Interest / Coupon',
  [TRANSACTION_TYPES.SIP]: 'SIP',
  [TRANSACTION_TYPES.BONUS]: 'Bonus / Rights',
  [TRANSACTION_TYPES.SPLIT]: 'Stock Split',
  [TRANSACTION_TYPES.DEPOSIT]: 'Deposit / Contribution',
  [TRANSACTION_TYPES.WITHDRAWAL]: 'Withdrawal / Redemption',
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function getCategoryForSubtype(subtype) {
  for (const [cat, meta] of Object.entries(CATEGORY_META)) {
    if (meta.subtypes.some(s => s.value === subtype)) return cat
  }
  return null
}

export function getSubtypeLabel(subtype) {
  for (const meta of Object.values(CATEGORY_META)) {
    const found = meta.subtypes.find(s => s.value === subtype)
    if (found) return found.label
  }
  return subtype
}

export function getCategoryLabel(category) {
  return CATEGORY_META[category]?.label ?? category
}

export function computeInvestedValue(holding) {
  if (!holding) return 0
  const { units, avg_cost } = holding
  if (!units || units === 0) return avg_cost || 0
  return (units || 0) * (avg_cost || 0)
}
