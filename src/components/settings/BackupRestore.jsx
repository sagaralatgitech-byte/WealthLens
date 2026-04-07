/**
 * BackupRestore — export an encrypted JSON backup and restore from one.
 *
 * Backup: exports raw encrypted IndexedDB records (no decryption needed)
 *         + auth settings → downloadable .json file.
 *
 * Restore: uploads backup JSON, validates it, shows summary, asks user to
 *          confirm, replaces all local data, then forces re-lock so the user
 *          re-authenticates with the backup's PIN.
 */
import { useRef, useState } from 'react'
import { Download, Upload, ShieldCheck, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { exportBackup, downloadBackup, validateBackup, importBackup } from '@/lib/backup'
import { useAuthStore } from '@/stores/authStore'
import { useAssetStore } from '@/stores/assetStore'
import { usePriceStore } from '@/stores/priceStore'
import { useGoalStore } from '@/stores/goalStore'

// ─── Export ───────────────────────────────────────────────────────────────────

function ExportCard() {
  const [exporting, setExporting] = useState(false)
  const [result,    setResult]    = useState(null)

  const handleExport = async () => {
    setExporting(true)
    setResult(null)
    try {
      const data = await exportBackup()
      downloadBackup(data)
      const total = (data.tables.assets?.length ?? 0)
                  + (data.tables.holdings?.length ?? 0)
                  + (data.tables.transactions?.length ?? 0)
      setResult({ type: 'success', msg: `Backup downloaded — ${total} records exported.` })
    } catch (err) {
      setResult({ type: 'error', msg: `Export failed: ${err.message}` })
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-slate-400 text-sm">
        Download a complete encrypted backup of your vault. Records stay encrypted —
        the file is safe to store anywhere. You will need your current PIN to restore.
      </p>
      {result && (
        <Alert variant={result.type === 'success' ? 'success' : 'destructive'}>
          {result.msg}
        </Alert>
      )}
      <Button onClick={handleExport} disabled={exporting} className="gap-2">
        {exporting ? <Spinner size="sm" /> : <Download className="w-4 h-4" />}
        {exporting ? 'Exporting…' : 'Download Backup (.json)'}
      </Button>
    </div>
  )
}

// ─── Restore ─────────────────────────────────────────────────────────────────

function RestoreCard() {
  const fileRef             = useRef(null)
  const [pending,  setPending]  = useState(null)   // { data, summary } waiting for confirm
  const [loading,  setLoading]  = useState(false)
  const [result,   setResult]   = useState(null)
  const lock     = useAuthStore(s => s.lock)

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setResult(null)
    setPending(null)
    try {
      const text = await file.text()
      const data = JSON.parse(text)
      const { valid, error, summary } = validateBackup(data)
      if (!valid) {
        setResult({ type: 'error', msg: error })
        return
      }
      setPending({ data, summary })
    } catch {
      setResult({ type: 'error', msg: 'Could not read file. Make sure it is a valid WealthLens backup.' })
    }
    // Reset input so the same file can be re-selected
    e.target.value = ''
  }

  const handleRestore = async () => {
    if (!pending) return
    setLoading(true)
    setResult(null)
    try {
      await importBackup(pending.data)
      // Reset all in-memory store state
      useAssetStore.setState({ assets: [], holdings: [], transactions: [] })
      usePriceStore.setState({ prices: new Map(), usdInrRate: null, lastRefresh: null })
      useGoalStore.setState({ goals: [] })
      setPending(null)
      setResult({ type: 'success', msg: 'Restore complete. Please unlock with your backup PIN.' })
      // Lock after a short delay so the user sees the message
      setTimeout(() => lock(), 1500)
    } catch (err) {
      setResult({ type: 'error', msg: `Restore failed: ${err.message}` })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-slate-400 text-sm">
        Restore from a previously exported backup. <span className="text-amber-400 font-medium">All current data will be replaced.</span>
        {' '}After restore you will be asked to unlock with the backup&rsquo;s PIN.
      </p>

      {result && (
        <Alert variant={result.type === 'success' ? 'success' : 'destructive'}>
          {result.msg}
        </Alert>
      )}

      {pending && !result && (
        <div className="rounded-lg border border-violet-500/30 bg-violet-500/5 p-4 space-y-3">
          <div className="flex items-center gap-2 text-violet-300 font-medium text-sm">
            <ShieldCheck className="w-4 h-4" />
            Backup validated — ready to restore
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
            <dt className="text-slate-500">Exported</dt>
            <dd className="text-slate-300">{new Date(pending.summary.exportedAt).toLocaleString()}</dd>
            <dt className="text-slate-500">Assets</dt>
            <dd className="text-slate-300">{pending.summary.assets}</dd>
            <dt className="text-slate-500">Transactions</dt>
            <dd className="text-slate-300">{pending.summary.transactions}</dd>
            <dt className="text-slate-500">Goals</dt>
            <dd className="text-slate-300">{pending.summary.goals}</dd>
            <dt className="text-slate-500">Snapshots</dt>
            <dd className="text-slate-300">{pending.summary.snapshots}</dd>
          </dl>
          <div className="flex gap-3 items-center pt-1">
            <Button variant="destructive" onClick={handleRestore} disabled={loading} className="gap-2 min-w-32">
              {loading ? <Spinner size="sm" /> : <AlertTriangle className="w-4 h-4" />}
              {loading ? 'Restoring…' : 'Confirm Restore'}
            </Button>
            <Button variant="outline" onClick={() => setPending(null)} disabled={loading}>Cancel</Button>
          </div>
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleFileChange}
      />
      <Button
        variant="outline"
        onClick={() => fileRef.current?.click()}
        disabled={loading}
        className="gap-2"
      >
        <Upload className="w-4 h-4" />
        Choose Backup File…
      </Button>
    </div>
  )
}

// ─── Combined card ────────────────────────────────────────────────────────────

export function BackupRestore() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-indigo-400" />
          Backup &amp; Restore
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div>
          <h3 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5 text-emerald-400" /> Export
          </h3>
          <ExportCard />
        </div>
        <div className="border-t border-slate-800 pt-6">
          <h3 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5 text-amber-400" /> Restore
          </h3>
          <RestoreCard />
        </div>
      </CardContent>
    </Card>
  )
}
