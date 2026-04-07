import { useState } from 'react'
import { PinPad } from './PinPad'
import { useAuthStore } from '@/stores/authStore'
import { Shield, Lock } from 'lucide-react'

const STEPS = {
  ENTER: 'enter',
  CONFIRM: 'confirm',
}

export function SetupPin() {
  const [step, setStep] = useState(STEPS.ENTER)
  const [firstPin, setFirstPin] = useState('')
  const [error, setError] = useState(null)
  const setupPin = useAuthStore(s => s.setupPin)
  const authError = useAuthStore(s => s.error)
  const clearError = useAuthStore(s => s.clearError)

  const handleFirstPin = (pin) => {
    setError(null)
    setFirstPin(pin)
    setStep(STEPS.CONFIRM)
  }

  const handleConfirmPin = async (pin) => {
    if (pin !== firstPin) {
      setError("PINs don't match. Please try again.")
      setStep(STEPS.ENTER)
      setFirstPin('')
      return
    }
    setError(null)
    await setupPin(pin)
  }

  const goBack = () => {
    setStep(STEPS.ENTER)
    setFirstPin('')
    setError(null)
    clearError()
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo / Brand */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 mb-4">
            <Shield className="w-8 h-8 text-emerald-400" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">WealthLens</h1>
          <p className="text-slate-400 text-sm mt-1">Your private finance vault</p>
        </div>

        {/* Card */}
        <div className="bg-slate-900/60 backdrop-blur-md border border-slate-700/50 rounded-2xl p-8 shadow-2xl">
          <div className="flex items-center gap-2 mb-6">
            <Lock className="w-4 h-4 text-emerald-400" />
            <h2 className="text-slate-200 font-semibold text-sm uppercase tracking-wider">
              {step === STEPS.ENTER ? 'Create your PIN' : 'Confirm your PIN'}
            </h2>
          </div>

          {step === STEPS.ENTER ? (
            <PinPad
              key="enter"
              label="Choose a 6-digit PIN"
              sublabel="This PIN encrypts all your financial data"
              onComplete={handleFirstPin}
              error={error || authError}
            />
          ) : (
            <PinPad
              key="confirm"
              label="Confirm your PIN"
              sublabel="Enter the same PIN again to verify"
              onComplete={handleConfirmPin}
              error={error || authError}
            />
          )}

          {step === STEPS.CONFIRM && (
            <button
              onClick={goBack}
              className="mt-4 w-full text-center text-slate-500 hover:text-slate-300 text-xs transition-colors"
            >
              ← Go back and re-enter PIN
            </button>
          )}
        </div>

        {/* Security note */}
        <p className="text-center text-slate-600 text-xs mt-6 leading-relaxed">
          Your PIN is never stored — only a cryptographic hash.
          <br />
          All data is encrypted locally in your browser.
        </p>
      </div>
    </div>
  )
}
