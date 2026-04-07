/**
 * CAS Import Panel — CDSL / CAMS consolidated account statement PDF importer.
 * Extracts mutual fund holdings from a password-protected CAS PDF and
 * lets the user review + confirm before importing into the vault.
 */
import { useState, useRef } from 'react'
import { Upload, FileText, Eye, EyeOff, CheckCircle2, AlertCircle, X, Download, ChevronRight, Info } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { parseCASPDF } from '@/lib/casParser'
import { findMFSchemeCode } from '@/lib/priceEngine'
import { useAssetStore } from '@/stores/assetStore'
import { usePriceStore } from '@/stores/priceStore'

const SUBTYPE_LABELS = {
  mf_equity: 'Equity MF',
  mf_debt: 'Debt MF',
  mf_hybrid: 'Hybrid MF',
  mf_elss: 'ELSS',
  mf_index: 'Index Fund',
  liquid_fund: 'Liquid Fund',
}

function fmt(n, digits = 2) {
  if (n == null || isNaN(n)) return '—'
  return n.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

export function CASImport() {
  const fileRef = useRef(null)
  const [file, setFile]               = useState(null)
  const [password, setPassword]       = useState('')
  const [showPass, setShowPass]       = useState(false)
  const [parsing, setParsing]         = useState(false)
  const [parseResult, setParseResult] = useState(null)   // { holdings, investorName, period, pan, pageCount }
  const [parseError, setParseError]   = useState('')
  const [selected, setSelected]       = useState(new Set())  // indices of holdings to import
  const [importing, setImporting]     = useState(false)
  const [importResult, setImportResult] = useState(null)
  const [resolving, setResolving]     = useState(false)

  const _writeAsset  = useAssetStore(s => s._writeAsset)
  const loadAll      = useAssetStore(s => s.loadAll)
  const fetchAllPrices = usePriceStore(s => s.fetchAllPrices)
  const existingAssets = useAssetStore(s => s.assets)

  // ── File pick ──────────────────────────────────────────────────────────────
  function onFilePick(e) {
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f)
    setParseResult(null)
    setParseError('')
    setImportResult(null)
    setSelected(new Set())
  }

  // ── Parse PDF ─────────────────────────────────────────────────────────────
  async function handleParse() {
    if (!file) return
    setParsing(true)
    setParseError('')
    setParseResult(null)
    setSelected(new Set())
    setImportResult(null)
    try {
      const result = await parseCASPDF(file, password.trim())
      setParseResult(result)

      if (result.holdings.length === 0) {
        setParseError('No mutual fund holdings found in the statement. Make sure this is a CDSL/CAMS CAS PDF.')
      } else {
        // Pre-select all by default; skip ones already in vault (by ISIN or name)
        const existingISINs = new Set(existingAssets.map(a => a.isin).filter(Boolean))
        const existingNames = new Set(existingAssets.map(a => a.name?.toLowerCase()))
        const initial = new Set()
        result.holdings.forEach((h, idx) => {
          const alreadyIn = (h.asset.isin && existingISINs.has(h.asset.isin)) ||
            existingNames.has(h.asset.name?.toLowerCase())
          if (!alreadyIn) initial.add(idx)
        })
        setSelected(initial)

        // Resolve scheme codes in background
        resolveSchemeCodesAsync(result.holdings)
      }
    } catch (err) {
      setParseError(err.message)
    } finally {
      setParsing(false)
    }
  }

  // Resolve mfapi scheme codes for extracted holdings (so priceStore can fetch NAVs)
  async function resolveSchemeCodesAsync(holdings) {
    setResolving(true)
    try {
      const updated = await Promise.all(
        holdings.map(async (h) => {
          if (h.asset.isin || h.asset.schemeCode) return h
          try {
            const code = await findMFSchemeCode(h.asset.name)
            if (code) return { ...h, asset: { ...h.asset, schemeCode: code } }
          } catch { /* ignore */ }
          return h
        })
      )
      setParseResult(prev => prev ? { ...prev, holdings: updated } : prev)
    } finally {
      setResolving(false)
    }
  }

  // ── Toggle selection ───────────────────────────────────────────────────────
  function toggleAll() {
    if (selected.size === parseResult.holdings.length) {
      setSelected(new Set())
    } else {
      setSelected(new Set(parseResult.holdings.map((_, i) => i)))
    }
  }

  function toggleOne(idx) {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(idx)) next.delete(idx)
      else next.add(idx)
      return next
    })
  }

  // ── Import selected ────────────────────────────────────────────────────────
  async function handleImport() {
    if (!parseResult || selected.size === 0) return
    setImporting(true)
    setImportResult(null)
    const toImport = [...selected].map(i => parseResult.holdings[i])
    const results = await Promise.allSettled(
      toImport.map(({ asset, holding }) => _writeAsset(asset, holding))
    )
    await loadAll()
    const freshAssets = useAssetStore.getState().assets
    fetchAllPrices(freshAssets)
    const ok = results.filter(r => r.status === 'fulfilled').length
    const errs = results.filter(r => r.status === 'rejected').map(r => r.reason?.message)
    setImportResult({ ok, errs })
    setImporting(false)
  }

  // ── Check if holding already in vault ─────────────────────────────────────
  function alreadyInVault(h) {
    const existISINs = new Set(existingAssets.map(a => a.isin).filter(Boolean))
    const existNames = new Set(existingAssets.map(a => a.name?.toLowerCase()))
    return (h.asset.isin && existISINs.has(h.asset.isin)) ||
           existNames.has(h.asset.name?.toLowerCase())
  }

  const canParse = file && !parsing
  const canImport = parseResult && selected.size > 0 && !importing

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Download className="w-4 h-4 text-indigo-400" />
          Import CAS Statement
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Instructions */}
        <div className="bg-slate-800/50 rounded-lg p-3 flex gap-2 text-sm text-slate-400">
          <Info className="w-4 h-4 text-indigo-400 mt-0.5 shrink-0" />
          <div>
            Upload your <strong className="text-slate-300">CDSL or CAMS Consolidated Account Statement</strong> (PDF).
            Password is usually your <strong className="text-slate-300">PAN number</strong> (e.g. ASLPA3519M).
            Only mutual fund holdings are extracted; stocks/ETFs need to be added manually.
          </div>
        </div>

        {/* File + Password row */}
        <div className="flex flex-col sm:flex-row gap-3">
          {/* File input */}
          <div className="flex-1">
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={onFilePick}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-700 bg-slate-800 text-sm text-slate-300 hover:border-slate-500 transition-colors"
            >
              <FileText className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="truncate">{file ? file.name : 'Choose CAS PDF…'}</span>
            </button>
          </div>

          {/* Password */}
          <div className="relative sm:w-52">
            <input
              type={showPass ? 'text' : 'password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="PDF Password (PAN)"
              className="w-full px-3 py-2 pr-9 rounded-lg border border-slate-700 bg-slate-800 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              onKeyDown={e => { if (e.key === 'Enter' && canParse) handleParse() }}
            />
            <button
              type="button"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
              onClick={() => setShowPass(s => !s)}
            >
              {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <Button onClick={handleParse} disabled={!canParse} className="gap-2 whitespace-nowrap">
            {parsing ? <Spinner size="sm" /> : <Upload className="w-4 h-4" />}
            {parsing ? 'Scanning…' : 'Scan PDF'}
          </Button>
        </div>

        {/* Parse error */}
        {parseError && (
          <Alert variant="destructive" className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{parseError}</span>
          </Alert>
        )}

        {/* Import result */}
        {importResult && (
          <Alert variant={importResult.errs.length === 0 ? 'success' : 'default'}>
            <CheckCircle2 className="w-4 h-4 inline mr-2" />
            Imported {importResult.ok} fund{importResult.ok !== 1 ? 's' : ''} into your vault. Live prices are being fetched.
            {importResult.errs.length > 0 && (
              <div className="text-xs text-red-400 mt-1">{importResult.errs.join(', ')}</div>
            )}
          </Alert>
        )}

        {/* Holdings preview */}
        {parseResult && parseResult.holdings.length > 0 && (
          <div className="space-y-3">
            {/* Meta */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
              {parseResult.investorName && <span>Investor: <span className="text-slate-200">{parseResult.investorName}</span></span>}
              {parseResult.period && <span>Period: <span className="text-slate-200">{parseResult.period}</span></span>}
              {parseResult.pan && <span>PAN: <span className="text-slate-200">{parseResult.pan}</span></span>}
              <span>{parseResult.pageCount} page{parseResult.pageCount !== 1 ? 's' : ''} scanned</span>
              {resolving && <span className="text-indigo-400 flex items-center gap-1"><Spinner size="xs" /> Resolving scheme codes…</span>}
            </div>

            {/* Selection controls */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="select-all-cas"
                  checked={selected.size === parseResult.holdings.length}
                  ref={el => { if (el) el.indeterminate = selected.size > 0 && selected.size < parseResult.holdings.length }}
                  onChange={toggleAll}
                  className="accent-indigo-500"
                />
                <label htmlFor="select-all-cas" className="text-sm text-slate-300 cursor-pointer">
                  {selected.size} of {parseResult.holdings.length} funds selected
                </label>
              </div>
              <Button
                onClick={handleImport}
                disabled={!canImport}
                className="gap-2"
                size="sm"
              >
                {importing ? <Spinner size="sm" /> : <ChevronRight className="w-4 h-4" />}
                {importing ? 'Importing…' : `Import ${selected.size} fund${selected.size !== 1 ? 's' : ''}`}
              </Button>
            </div>

            {/* Holdings table */}
            <div className="rounded-lg border border-slate-700 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-800 border-b border-slate-700 text-slate-400 text-xs">
                    <th className="w-8 py-2 px-3"><span className="sr-only">Select</span></th>
                    <th className="py-2 px-3 text-left">Fund</th>
                    <th className="py-2 px-3 text-right">Units</th>
                    <th className="py-2 px-3 text-right hidden sm:table-cell">NAV</th>
                    <th className="py-2 px-3 text-right hidden sm:table-cell">Value</th>
                    <th className="py-2 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {parseResult.holdings.map((h, idx) => {
                    const inVault = alreadyInVault(h)
                    const isSelected = selected.has(idx)
                    return (
                      <tr
                        key={idx}
                        className={`transition-colors cursor-pointer ${
                          isSelected ? 'bg-indigo-900/20' : 'hover:bg-slate-800/50'
                        } ${inVault ? 'opacity-60' : ''}`}
                        onClick={() => toggleOne(idx)}
                      >
                        <td className="py-2.5 px-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleOne(idx)}
                            onClick={e => e.stopPropagation()}
                            className="accent-indigo-500"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-slate-200 leading-tight">{h.asset.name}</div>
                          <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap gap-x-2">
                            <span>{SUBTYPE_LABELS[h.asset.subtype] ?? h.asset.subtype}</span>
                            {h.asset.plan && <span>· {h.asset.plan}</span>}
                            {h.asset.folio_number && <span>· {h.asset.folio_number}</span>}
                            {h.asset.schemeCode && <span className="text-indigo-400">· Code {h.asset.schemeCode}</span>}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-300">
                          {fmt(h.holding.units, 3)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-400 hidden sm:table-cell">
                          {h._nav ? `₹${fmt(h._nav)}` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-300 hidden sm:table-cell">
                          {h._currentValue ? `₹${fmt(h._currentValue, 0)}` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {inVault ? (
                            <span className="text-xs bg-amber-900/30 text-amber-400 px-2 py-0.5 rounded-full whitespace-nowrap">In vault</span>
                          ) : (
                            <span className="text-xs bg-emerald-900/30 text-emerald-400 px-2 py-0.5 rounded-full">New</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Summary */}
            <p className="text-xs text-slate-500">
              After import, live NAVs will be fetched automatically. Scheme codes are resolved via mfapi.in for accurate pricing.
              Average cost is set to the NAV at statement date — update it in the asset detail if you know your actual avg cost.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
