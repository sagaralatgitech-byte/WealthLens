import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { Construction, Database, Trash2 } from 'lucide-react'
import { seedDummyData } from '@/lib/seedData'
import { useAssetStore } from '@/stores/assetStore'
import { usePriceStore } from '@/stores/priceStore'
import { CASImport } from '@/components/settings/CASImport'
import { BackupRestore } from '@/components/settings/BackupRestore'
import { PinChange } from '@/components/settings/PinChange'
import { RefreshSettings } from '@/components/settings/RefreshSettings'
import db from '@/lib/db'

export function PlaceholderPage({ title, phase }) {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold text-white mb-6">{title}</h1>
      <Card>
        <CardContent className="py-16 text-center">
          <Construction className="w-10 h-10 text-amber-400 mx-auto mb-4" />
          <h3 className="text-slate-200 font-semibold">Coming in {phase}</h3>
          <p className="text-slate-500 text-sm mt-2">This section is being built phase by phase.</p>
        </CardContent>
      </Card>
    </div>
  )
}

export function SettingsPage() {
  const [seeding, setSeeding] = useState(false)
  const [seedResult, setSeedResult] = useState(null)
  const [wiping, setWiping] = useState(false)
  const [confirmWipe, setConfirmWipe] = useState(false)
  const loadAll = useAssetStore(s => s.loadAll)
  const fetchAllPrices = usePriceStore(s => s.fetchAllPrices)

  const handleSeed = async () => {
    setSeeding(true)
    setSeedResult(null)
    try {
      const count = await seedDummyData()
      await loadAll()
      // Fetch prices for the full asset list now that all assets are loaded
      const freshAssets = useAssetStore.getState().assets
      fetchAllPrices(freshAssets)
      setSeedResult({ type: 'success', msg: `Loaded ${count} demo assets across all categories. Fetching live prices…` })
    } catch (err) {
      setSeedResult({ type: 'error', msg: err.message })
    } finally {
      setSeeding(false)
    }
  }

  const handleWipe = async () => {
    setWiping(true)
    try {
      await db.assets.clear()
      await db.holdings.clear()
      await db.transactions.clear()
      await db.goals.clear()
      await db.snapshots.clear()
      await db.prices_cache.clear()
      usePriceStore.setState({ prices: new Map(), usdInrRate: null, lastRefresh: null })
      await loadAll()
      setSeedResult({ type: 'success', msg: 'All data wiped.' })
    } catch (err) {
      setSeedResult({ type: 'error', msg: err.message })
    } finally {
      setWiping(false)
      setConfirmWipe(false)
    }
  }

  return (
    <div className="p-6 space-y-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-white">Settings</h1>

      {/* Demo data */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-400" />
            Demo Data
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-slate-400 text-sm">
            Load 25+ realistic dummy assets across all 8 asset categories to explore the portfolio view.
            Existing data will not be overwritten.
          </p>
          {seedResult && (
            <Alert variant={seedResult.type === 'success' ? 'success' : 'destructive'}>
              {seedResult.msg}
            </Alert>
          )}
          <Button onClick={handleSeed} disabled={seeding} className="gap-2">
            {seeding ? <Spinner size="sm" /> : <Database className="w-4 h-4" />}
            {seeding ? 'Loading demo data…' : 'Load Demo Data (25+ assets)'}
          </Button>
          {seeding && (
            <p className="text-slate-500 text-xs">Encrypting and saving 27 assets — takes a few seconds…</p>
          )}
        </CardContent>
      </Card>

      {/* Danger zone */}
      <Card className="border-red-800/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-400">
            <Trash2 className="w-4 h-4" />
            Danger Zone
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-slate-400 text-sm">
            Permanently wipe all assets, holdings, and transactions from the vault.
          </p>
          {!confirmWipe ? (
            <Button variant="destructive" onClick={() => setConfirmWipe(true)}>
              Wipe All Data
            </Button>
          ) : (
            <div className="flex gap-3 items-center">
              <p className="text-red-400 text-sm">Are you sure?</p>
              <Button variant="destructive" disabled={wiping} onClick={handleWipe} className="min-w-20">
                {wiping ? <Spinner size="sm" /> : 'Yes, Wipe'}
              </Button>
              <Button variant="outline" onClick={() => setConfirmWipe(false)}>Cancel</Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* CAS Import */}
      <CASImport />

      {/* Backup & Restore */}
      <BackupRestore />

      {/* PIN Change */}
      <PinChange />

      {/* Refresh & Lock Timers */}
      <RefreshSettings />
    </div>
  )
}
