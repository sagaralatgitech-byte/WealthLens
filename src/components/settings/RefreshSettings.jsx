/**
 * RefreshSettings — configure price auto-refresh interval and lock timeout.
 *
 * Persists to db.settings:
 *   refresh_interval_ms  — price poll interval (default 15 min; 0 = manual only)
 *   inactivity_timeout   — vault auto-lock (default 5 min)
 *
 * AppLayout reads refresh_interval_ms on mount and sets up a setInterval.
 */
import { useEffect, useState } from 'react'
import { Timer, Lock } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'
import { getSetting, setSetting } from '@/lib/db'
import { useAuthStore } from '@/stores/authStore'

const REFRESH_OPTIONS = [
  { label: 'Manual only',  ms: 0 },
  { label: '5 minutes',    ms: 5  * 60_000 },
  { label: '15 minutes',   ms: 15 * 60_000 },
  { label: '30 minutes',   ms: 30 * 60_000 },
  { label: '1 hour',       ms: 60 * 60_000 },
]

const LOCK_OPTIONS = [
  { label: '2 minutes',  ms: 2  * 60_000 },
  { label: '5 minutes',  ms: 5  * 60_000 },
  { label: '15 minutes', ms: 15 * 60_000 },
  { label: '30 minutes', ms: 30 * 60_000 },
  { label: '1 hour',     ms: 60 * 60_000 },
]

export const DEFAULT_REFRESH_MS = 15 * 60_000

export function RefreshSettings() {
  const [refreshMs,  setRefreshMs]  = useState(DEFAULT_REFRESH_MS)
  const [lockMs,     setLockMs]     = useState(5 * 60_000)
  const [saved,      setSaved]      = useState(false)
  const [loading,    setLoading]    = useState(true)
  const setInactivityTimeout = useAuthStore(s => s.setInactivityTimeout)

  useEffect(() => {
    async function load() {
      const [r, l] = await Promise.all([
        getSetting('refresh_interval_ms'),
        getSetting('inactivity_timeout'),
      ])
      if (r != null) setRefreshMs(Number(r))
      if (l != null) setLockMs(Number(l))
      setLoading(false)
    }
    load()
  }, [])

  const handleSave = async () => {
    await setSetting('refresh_interval_ms', refreshMs)
    await setInactivityTimeout(lockMs)
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  if (loading) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Timer className="w-4 h-4 text-cyan-400" />
          Refresh &amp; Security Timers
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">

        {/* Price refresh */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-300 block">
            Price auto-refresh interval
          </label>
          <p className="text-slate-500 text-xs">
            How often to fetch live prices in the background. Set to "Manual only"
            to disable automatic polling and refresh manually from the Dashboard.
          </p>
          <div className="flex flex-wrap gap-2">
            {REFRESH_OPTIONS.map(({ label, ms }) => (
              <button
                key={ms}
                onClick={() => setRefreshMs(ms)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors
                  ${refreshMs === ms
                    ? 'bg-cyan-500/20 border border-cyan-500/50 text-cyan-300'
                    : 'bg-slate-800 border border-slate-700 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                  }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Auto-lock */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-300 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-amber-400" />
            Auto-lock after inactivity
          </label>
          <p className="text-slate-500 text-xs">
            Vault locks automatically when there is no mouse or keyboard activity.
          </p>
          <div className="flex flex-wrap gap-2">
            {LOCK_OPTIONS.map(({ label, ms }) => (
              <button
                key={ms}
                onClick={() => setLockMs(ms)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors
                  ${lockMs === ms
                    ? 'bg-amber-500/20 border border-amber-500/50 text-amber-300'
                    : 'bg-slate-800 border border-slate-700 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                  }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {saved && <Alert variant="success">Settings saved.</Alert>}

        <Button onClick={handleSave} size="sm" className="gap-2">
          <Timer className="w-4 h-4" />
          Save Timer Settings
        </Button>
      </CardContent>
    </Card>
  )
}
