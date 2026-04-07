import { useAuthStore } from '@/stores/authStore'
import { useNavStore, PAGES } from '@/stores/navStore'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard, Wallet, ArrowLeftRight, Target,
  FileText, Settings, Lock, TrendingUp, ChevronRight,
} from 'lucide-react'

const NAV_ITEMS = [
  { page: PAGES.DASHBOARD, label: 'Dashboard', icon: LayoutDashboard },
  { page: PAGES.ASSETS, label: 'Assets', icon: Wallet },
  { page: PAGES.TRANSACTIONS, label: 'Transactions', icon: ArrowLeftRight },
  { page: PAGES.GOALS, label: 'Goals', icon: Target },
  { page: PAGES.REPORTS, label: 'Reports', icon: FileText },
]

export function Sidebar() {
  const currentPage = useNavStore(s => s.currentPage)
  const navigate = useNavStore(s => s.navigate)
  const lock = useAuthStore(s => s.lock)
  const heartbeat = useAuthStore(s => s.heartbeat)

  return (
    <aside className="fixed left-0 top-0 h-screen w-56 bg-slate-900 border-r border-slate-800 flex flex-col z-40">
      {/* Brand */}
      <div className="px-5 py-5 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/15 flex items-center justify-center">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <span className="font-bold text-white text-sm tracking-tight">WealthLens</span>
            <div className="flex items-center gap-1 mt-0.5">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[10px] text-emerald-400/70">Vault Active</span>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {NAV_ITEMS.map(({ page, label, icon: Icon }) => {
          const active = currentPage === page
          return (
            <button
              key={page}
              onClick={() => { navigate(page); heartbeat() }}
              className={cn(
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium',
                'transition-all duration-150 group',
                active
                  ? 'bg-emerald-500/10 text-emerald-400'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              )}
            >
              <Icon className={cn('w-4 h-4', active ? 'text-emerald-400' : 'text-slate-500 group-hover:text-slate-300')} />
              {label}
              {active && <ChevronRight className="w-3 h-3 ml-auto text-emerald-400/60" />}
            </button>
          )
        })}
      </nav>

      {/* Bottom actions */}
      <div className="px-3 py-4 border-t border-slate-800 space-y-0.5">
        <button
          onClick={() => { navigate(PAGES.SETTINGS); heartbeat() }}
          className={cn(
            'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium',
            'text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors',
            currentPage === PAGES.SETTINGS && 'bg-emerald-500/10 text-emerald-400'
          )}
        >
          <Settings className="w-4 h-4" />
          Settings
        </button>
        <button
          onClick={lock}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-500 hover:bg-slate-800 hover:text-red-400 transition-colors"
        >
          <Lock className="w-4 h-4" />
          Lock Vault
        </button>
      </div>
    </aside>
  )
}
