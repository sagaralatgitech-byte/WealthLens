# WealthLens — Claude Development Guide

## Project Overview
Local-first, encrypted personal finance dashboard. All data in IndexedDB, zero cloud.
Working directory: `c:/Sagar/WealthLens`

---

## Architecture

| Layer | Tech | Notes |
|---|---|---|
| UI | React 18 + Vite 8 + Tailwind v4 | `@tailwindcss/vite` plugin — no PostCSS config needed |
| State | Zustand v5 | assetStore, priceStore, navStore, authStore, goalStore |
| Storage | Dexie.js (IndexedDB) | All data local, encrypted |
| Crypto | Web Crypto API | AES-256-GCM, PBKDF2 (310k iter, SHA-256) |
| PDF | pdfjs-dist v5 | CAS statement parsing; worker via `new URL(...)` import |
| Charts | Recharts + D3 | |
| Path alias | `@/` → `src/` | |

**Encryption**: Index fields stored plain (for Dexie queries); all other fields AES-256-GCM encrypted.
`ASSET_INDEX_FIELDS = ['type', 'isin', 'ticker', 'name', 'schemeCode']`

---

## Phase Plan & Status

### ✅ Phase 1 — Auth + DB
- PIN-based auth with PBKDF2 key derivation
- Dexie schema: assets, holdings, transactions, goals, snapshots, prices_cache, settings
- AES-256-GCM encrypt/decrypt with per-record IV
- Auto-lock after 5 min inactivity
- Key files: `src/lib/crypto.js`, `src/lib/db.js`, `src/stores/authStore.js`

### ✅ Phase 2 — Asset Registry
- 8 asset categories, 27 subtypes (STOCK_NSE_BSE, ETF, MF_EQUITY…SAVINGS_ACCOUNT)
- Full CRUD: Add Asset modal, Edit, Delete
- Holding management (units, avg_cost, purchase_date)
- Key files: `src/lib/constants.js`, `src/stores/assetStore.js`, `src/components/assets/`

### ✅ Phase 3 — Real-time Price Engine
- Yahoo Finance v8/chart (parallel per-symbol; v7 batch returns 401)
- mfapi.in with scoring algo to pick Direct+Growth scheme
- CoinGecko for crypto in INR + USD
- Gold via GC=F (USD/troy oz) × USD/INR ÷ 31.1035
- All via Vite proxy `/api/*` (CORS)
- 15-min TTL for stocks/ETFs/crypto/gold; 24h for MF NAVs
- Key files: `src/lib/priceEngine.js`, `src/stores/priceStore.js`

### ✅ Phase 4 — Analytics + Transactions
- XIRR via Newton-Raphson (200 iter, 1e-7 tolerance)
- Returns mode toggle: Absolute (₹ gain + %) ↔ XIRR (% p.a.)
- Transactions page: full history, monthly groups, filter by type, search
- Assets page: O(1) holdingsMap/transactionsMap via useMemo (avoids O(n²) per-card selectors)
- Dashboard: portfolio XIRR, category allocation, gain/XIRR toggle
- Key files: `src/lib/portfolio.js`, `src/pages/Transactions.jsx`, `src/pages/Assets.jsx`, `src/pages/Dashboard.jsx`

### ✅ Phase 5 — CAS PDF Import
- Password-protected PDF support via pdfjs-dist
- Supported formats:
  - **CAMS individual** (Axis MF etc.): ISIN-anchored summary table rows
  - **KFintech/Kotak**: "Account Summary as on [date]" section, data rows after "Value (INR)" header
  - **Portfolio Valuation Report** (CAMS): folio-number-anchored rows
- Resolves mfapi.in scheme codes in background after extraction
- UI: Settings → Import CAS Statement (file picker, password field, review table, select+import)
- Key files: `src/lib/casParser.js`, `src/components/settings/CASImport.jsx`
- Test: `test-cas-parser.mjs`

**Known PDF passwords:**
- CDSL CAS: PAN in uppercase (e.g. `ASLPA3519M`)
- CAMS/KFintech standalone statements: usually no password

**User's actual holdings from CAS:**
- Axis Mid Cap Fund - Direct Growth (CAMS): ~6,359 units (folio 91016224412) + 1,073 units (folio 9049953206)
- Kotak Flexicap Fund - Direct Growth (KFintech): ~12,956 units (folio 5487350)

### ✅ Phase 6 — Goals Tracker
- 7 goal types: Retirement, House, Emergency Fund, Education, Vehicle, Vacation, Custom
- Target amount + target date + current saved + expected return %
- SIP calculator: how much monthly SIP to reach goal (compound FV formula)
- Progress: projects current savings forward at expected return → onTrack bool
- Goal cards with progress bar (green=onTrack, amber=needs SIP), shortfall, projected value
- Add/Edit modal with live SIP preview; Delete confirm
- Summary strip: total goals, total targeted, on-track count
- Net worth snapshot saved daily to `db.snapshots` on each price refresh
- Key files: `src/pages/Goals.jsx`, `src/stores/goalStore.js`

### ✅ Phase 7 — Reports & Insights
- Net worth over time — Recharts LineChart (netWorth=indigo, invested=dashed grey) from `db.snapshots`
- Category allocation — donut PieChart + horizontal bar list with %
- Best/worst performers — tab switcher, sorted by gain%, shows rank/name/value/gain
- Tax summary — STCG (<1yr equity, <3yr debt) vs LTCG breakdown with asset lists + disclaimer
- Summary strip: total value, invested, gain, return%
- Key files: `src/pages/Reports.jsx`

### ✅ Phase 8 — Settings Enhancements
- Backup: export encrypted JSON blob (all tables, auth settings, no decryption needed)
- Restore: validate + preview backup summary → replace all local data → force re-lock
- PIN change: verify old PIN → derive new key → re-encrypt all records → activate new key
- Configurable price refresh interval (Manual / 5min / 15min / 30min / 1hr)
- Configurable auto-lock timeout (2 / 5 / 15 / 30min / 1hr)
- AppLayout reads refresh_interval_ms from settings and drives setInterval polling
- Key files: `src/lib/backup.js`, `src/components/settings/BackupRestore.jsx`,
             `src/components/settings/PinChange.jsx`, `src/components/settings/RefreshSettings.jsx`

---

## Critical Architecture Patterns

### O(1) Data Access in Lists
**Never** use Zustand selectors inside list-item components — causes O(n²) re-renders.
```js
// ✅ Parent builds Maps once
const holdingsMap = useMemo(() => new Map(holdings.map(h => [h.assetId, h])), [holdings])
// Pass as prop to each card
<AssetCard holding={holdingsMap.get(asset.id)} ... />
```

### Seeding / Bulk Writes
Use `_writeAsset` (skips loadAll) + `Promise.allSettled` + single `loadAll()` at end.
```js
await Promise.allSettled(assets.map(({asset, holding}) => store._writeAsset(asset, holding)))
await store.loadAll()
```

### AppLayout Initialization
Must await `loadAll()`, `loadCache()`, AND `loadGoals()` before fetching prices, then read `getState()` directly:
```js
await Promise.all([loadAll(), loadCache(), loadGoals()])
const freshAssets = useAssetStore.getState().assets
if (freshAssets.length > 0) fetchAllPrices(freshAssets)
```

### Price Store Reactivity
Select `s.prices` (Map reference changes on each fetch), NOT `getPriceForAsset` (stable fn ref):
```js
const prices = usePriceStore(s => s.prices)  // ✅ reactive
const getPrice = usePriceStore(s => s.getPriceForAsset)  // ❌ never re-renders
```

### schemeCode stored as plain index field
`ASSET_INDEX_FIELDS` includes `'schemeCode'` so priceStore can use it directly without decrypting.

---

## Key Files Reference

```
src/
├── lib/
│   ├── crypto.js          — AES-256-GCM, PBKDF2, key management
│   ├── db.js              — Dexie schema (8 tables)
│   ├── constants.js       — ASSET_CATEGORIES, ASSET_SUBTYPES, SUBTYPE_FIELDS, helpers
│   ├── priceEngine.js     — Yahoo/mfapi/CoinGecko/gold price fetchers
│   ├── portfolio.js       — XIRR Newton-Raphson, computeCurrentValue per subtype
│   ├── casParser.js       — CAS/CAMS/KFintech PDF parser
│   ├── seedData.js        — 27 demo assets with verified scheme codes
│   ├── utils.js           — formatINR, formatPct, formatXIRR, gainClass
│   └── backup.js          — exportBackup, downloadBackup, validateBackup, importBackup
├── stores/
│   ├── authStore.js       — PIN auth, setInactivityTimeout
│   ├── assetStore.js      — CRUD, _writeAsset, getPortfolioSummary
│   ├── priceStore.js      — fetchAllPrices, loadCache, TTL logic, daily snapshot
│   ├── goalStore.js       — goal CRUD encrypted, calcSIP, calcGoalProgress
│   └── navStore.js        — page navigation, returnsMode (absolute/xirr)
├── pages/
│   ├── Dashboard.jsx      — portfolio XIRR, category cards, gain toggle
│   ├── Assets.jsx         — category groups, AssetCards with O(1) maps
│   ├── Transactions.jsx   — full tx history, monthly groups, filter/search
│   ├── Goals.jsx          — goal cards, progress, SIP calculator, add/edit/delete
│   ├── Reports.jsx        — net worth chart, allocation, performers, tax summary
│   └── Placeholder.jsx    — SettingsPage (seed, wipe, CAS import, backup, PIN, timers)
└── components/
    ├── assets/
    │   ├── AssetCard.jsx        — individual asset with price, gain, XIRR pill
    │   └── AddAssetModal.jsx    — multi-step add flow per subtype
    ├── settings/
    │   ├── CASImport.jsx        — PDF upload, parse, review table, import
    │   ├── BackupRestore.jsx    — export/import encrypted JSON backup
    │   ├── PinChange.jsx        — verify old PIN → re-encrypt all → activate new key
    │   └── RefreshSettings.jsx  — price refresh interval + auto-lock timeout
    └── ui/                      — Button, Card, Alert, Spinner, etc. (Radix-based)
```

---

## Test Files

| File | Coverage | Status |
|---|---|---|
| `test-phase4.mjs` | XIRR, all asset prices, portfolio snapshot | 26/26 ✅ |
| `test-mf-etf-gold.mjs` | MF scheme codes, ETF, gold, SGB, crypto | 19/20 ✅ (1 pre-existing: Navi scheme drift) |
| `test-cas-parser.mjs` | CAS PDF parsing across all formats | 27/27 ✅ |
| `test-phase6-7.mjs` | calcSIP, calcGoalProgress, tax classification, allocation, performers | 48/48 ✅ |
| `test-phase8.mjs`   | backup validate, structure, refresh options, PIN rules, re-encryption flow | 56/56 ✅ |

Run all: `node test-phase4.mjs && node test-cas-parser.mjs && node test-phase6-7.mjs && node test-phase8.mjs`

---

## API Notes

- **Yahoo Finance**: v8/chart per-symbol (v7 batch = HTTP 401). NSE stocks: append `.NS` to ticker.
- **mfapi.in**: Name search only (no ISIN lookup). Scoring: Direct +4, Growth +3, IDCW -5, 'next' -3, query word missing -10.
- **CoinGecko**: `/simple/price?ids=bitcoin&vs_currencies=inr,usd&include_24hr_change=true`
- **Gold**: `GC=F` (USD/troy oz) → multiply by USD/INR rate → divide by 31.1035 g/troy oz
- **All calls**: via Vite proxy `/api/*` to avoid CORS

---

## Demo Data — Verified Scheme Codes

| Fund | Code | Status |
|---|---|---|
| Mirae Asset Large Cap | 118825 | ✅ |
| Parag Parikh Flexi Cap | 122639 | ✅ |
| Axis ELSS Tax Saver | 120503 | ✅ |
| HDFC Short Term Debt | 119016 | ✅ |
| Navi Nifty 50 Index | 149039 | ✅ (149447 on mfapi currently — search drift) |

---

## Dev Commands

```bash
npm run dev       # Start dev server (localhost:5173)
npm run build     # Production build — check for errors
node test-phase4.mjs       # Test XIRR + prices (26/26)
node test-cas-parser.mjs   # Test CAS PDF parser (27/27)
node test-phase6-7.mjs     # Test goals + reports logic (48/48)
node test-phase8.mjs       # Test backup/restore + settings (56/56)
node test-mf-etf-gold.mjs  # Test MF/ETF/gold prices (19/20, 1 pre-existing)
```
