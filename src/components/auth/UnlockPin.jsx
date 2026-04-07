import { useState } from 'react'
import { PinPad } from './PinPad'
import { useAuthStore } from '@/stores/authStore'
import { TrendingUp, RotateCcw } from 'lucide-react'

export function UnlockPin() {
  const [showReset, setShowReset] = useState(false)
  const unlock = useAuthStore(s => s.unlock)
  const resetPin = useAuthStore(s => s.resetPin)
  const error = useAuthStore(s => s.error)
  const clearError = useAuthStore(s => s.clearError)

  const handlePin = async (pin) => {
    clearError()
    await unlock(pin)
  }

  const handleReset = async () => {
    if (window.confirm(
      'Reset PIN will WIPE ALL your data permanently.\n\nAre you sure you want to continue?'
    )) {
      await resetPin()
    }
    setShowReset(false)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo / Brand */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 mb-4">
            <TrendingUp className="w-8 h-8 text-emerald-400" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">WealthLens</h1>
          <p className="text-slate-400 text-sm mt-1">Your private finance vault</p>
        </div>

        {/* Card */}
        <div className="bg-slate-900/60 backdrop-blur-md border border-slate-700/50 rounded-2xl p-8 shadow-2xl">
          <PinPad
            label="Enter your PIN to unlock"
            sublabel="Vault is locked — enter your 6-digit PIN"
            onComplete={handlePin}
            error={error}
          />

          <button
            onClick={() => setShowReset(s => !s)}
            className="mt-6 w-full text-center text-slate-600 hover:text-slate-400 text-xs transition-colors"
          >
            Forgot PIN?
          </button>

          {showReset && (
            <div className="mt-3 p-3 bg-red-950/30 border border-red-800/30 rounded-lg">
              <p className="text-red-400 text-xs text-center mb-3">
                Resetting your PIN will permanently delete all data.
              </p>
              <button
                onClick={handleReset}
                className="w-full flex items-center justify-center gap-2 text-red-400 hover:text-red-300 text-xs border border-red-800/50 rounded-lg py-2 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                Reset & Wipe All Data
              </button>
            </div>
          )}
        </div>

        <p className="text-center text-slate-600 text-xs mt-6">
          All data is stored locally and encrypted.
        </p>
      </div>
    </div>
  )
}
