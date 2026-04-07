import { useEffect } from 'react'
import { Sidebar } from './Sidebar'
import { useAuthStore } from '@/stores/authStore'
import { useAssetStore } from '@/stores/assetStore'
import { usePriceStore } from '@/stores/priceStore'
import { useGoalStore } from '@/stores/goalStore'
import { getSetting } from '@/lib/db'
import { DEFAULT_REFRESH_MS } from '@/components/settings/RefreshSettings'

export function AppLayout({ children }) {
  const heartbeat        = useAuthStore(s => s.heartbeat)
  const loadAll          = useAssetStore(s => s.loadAll)
  const loadCache        = usePriceStore(s => s.loadCache)
  const fetchAllPrices   = usePriceStore(s => s.fetchAllPrices)
  const loadGoals        = useGoalStore(s => s.loadGoals)

  // Load all data + price cache + goals on mount, then start auto-refresh loop
  useEffect(() => {
    let intervalId = null

    async function init() {
      await Promise.all([loadAll(), loadCache(), loadGoals()])
      const freshAssets = useAssetStore.getState().assets
      if (freshAssets.length > 0) {
        fetchAllPrices(freshAssets)
      }

      // Set up auto-refresh at user-configured interval (0 = manual only)
      const rawMs      = await getSetting('refresh_interval_ms')
      const intervalMs = rawMs != null ? Number(rawMs) : DEFAULT_REFRESH_MS

      if (intervalMs > 0) {
        intervalId = setInterval(() => {
          const assets = useAssetStore.getState().assets
          if (assets.length > 0) fetchAllPrices(assets)
        }, intervalMs)
      }
    }

    init()

    return () => {
      if (intervalId) clearInterval(intervalId)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      className="flex min-h-screen bg-slate-950"
      onMouseMove={heartbeat}
      onKeyDown={heartbeat}
    >
      <Sidebar />
      <main className="flex-1 ml-56 min-h-screen overflow-x-hidden">
        {children}
      </main>
    </div>
  )
}
