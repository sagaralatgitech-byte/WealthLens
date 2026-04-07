import { useState, useEffect, useCallback, useRef } from 'react'
import { cn } from '@/lib/utils'
import { Delete } from 'lucide-react'

const PIN_LENGTH = 6

/**
 * Reusable numeric PIN pad with dot indicators.
 * Calls onComplete(pin) when all digits entered.
 */
export function PinPad({ onComplete, disabled, label, sublabel, error, onClear }) {
  const [pin, setPin] = useState('')
  const completionTimer = useRef(null)

  useEffect(() => () => clearTimeout(completionTimer.current), [])

  const handleDigit = useCallback((digit) => {
    if (disabled) return
    setPin(prev => {
      const next = prev + digit
      if (next.length === PIN_LENGTH) {
        // Brief delay so user sees the last dot fill before the callback fires
        completionTimer.current = setTimeout(() => {
          onComplete(next)
          setPin('')
        }, 150)
        return next
      }
      return next
    })
  }, [disabled, onComplete])

  const handleDelete = useCallback(() => {
    if (disabled) return
    setPin(prev => prev.slice(0, -1))
  }, [disabled])

  // Keyboard support
  useEffect(() => {
    const handler = (e) => {
      if (e.key >= '0' && e.key <= '9') handleDigit(e.key)
      else if (e.key === 'Backspace') handleDelete()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [handleDigit, handleDelete])

  // Reset on external error signal
  useEffect(() => {
    if (error) setPin('')
  }, [error])

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']

  return (
    <div className="flex flex-col items-center gap-6">
      {/* Label */}
      <div className="text-center">
        <p className="text-slate-200 font-medium text-sm">{label}</p>
        {sublabel && <p className="text-slate-500 text-xs mt-1">{sublabel}</p>}
      </div>

      {/* PIN dots */}
      <div className="flex gap-3">
        {Array.from({ length: PIN_LENGTH }).map((_, i) => (
          <div
            key={i}
            className={cn(
              'w-3 h-3 rounded-full border-2 pin-dot transition-all duration-150',
              i < pin.length
                ? 'border-emerald-500 bg-emerald-500 scale-110'
                : 'border-slate-600 bg-transparent'
            )}
          />
        ))}
      </div>

      {/* Error */}
      {error && (
        <p className="text-red-400 text-xs text-center animate-pulse">{error}</p>
      )}

      {/* Numpad */}
      <div className="grid grid-cols-3 gap-3">
        {digits.map((d, i) => {
          if (d === '') return <div key={i} />
          if (d === 'del') {
            return (
              <button
                key={i}
                onClick={handleDelete}
                disabled={disabled || pin.length === 0}
                className={cn(
                  'w-16 h-16 rounded-2xl flex items-center justify-center',
                  'bg-slate-800 text-slate-300 hover:bg-slate-700 active:bg-slate-600',
                  'disabled:opacity-30 disabled:cursor-not-allowed transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-emerald-500/50'
                )}
              >
                <Delete className="w-5 h-5" />
              </button>
            )
          }
          return (
            <button
              key={i}
              onClick={() => handleDigit(d)}
              disabled={disabled}
              className={cn(
                'w-16 h-16 rounded-2xl flex items-center justify-center',
                'bg-slate-800 text-slate-200 text-xl font-semibold',
                'hover:bg-slate-700 active:bg-slate-600 active:scale-95',
                'disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-100',
                'focus:outline-none focus:ring-2 focus:ring-emerald-500/50'
              )}
            >
              {d}
            </button>
          )
        })}
      </div>
    </div>
  )
}
