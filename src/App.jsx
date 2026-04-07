import { useEffect } from 'react'
import { useAuthStore } from '@/stores/authStore'
import { useNavStore, PAGES } from '@/stores/navStore'
import { SetupPin } from '@/components/auth/SetupPin'
import { UnlockPin } from '@/components/auth/UnlockPin'
import { AppLayout } from '@/components/layout/AppLayout'
import { Dashboard } from '@/pages/Dashboard'
import { Assets } from '@/pages/Assets'
import { Transactions } from '@/pages/Transactions'
import { PlaceholderPage, SettingsPage } from '@/pages/Placeholder'
import { Goals } from '@/pages/Goals'
import { Reports } from '@/pages/Reports'
import { Spinner } from '@/components/ui/spinner'

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-4">
      <Spinner size="xl" />
      <p className="text-slate-500 text-sm">Loading WealthLens…</p>
    </div>
  )
}

function AppPages() {
  const currentPage = useNavStore(s => s.currentPage)
  return (
    <AppLayout>
      {currentPage === PAGES.DASHBOARD && <Dashboard />}
      {currentPage === PAGES.ASSETS && <Assets />}
      {currentPage === PAGES.TRANSACTIONS && <Transactions />}
      {currentPage === PAGES.GOALS && <Goals />}
      {currentPage === PAGES.REPORTS && <Reports />}
      {currentPage === PAGES.SETTINGS && <SettingsPage />}
    </AppLayout>
  )
}

export default function App() {
  const status = useAuthStore(s => s.status)
  const initialize = useAuthStore(s => s.initialize)

  useEffect(() => {
    initialize()
  }, [initialize])

  if (status === 'loading') return <LoadingScreen />
  if (status === 'setup') return <SetupPin />
  if (status === 'locked') return <UnlockPin />
  return <AppPages />
}
