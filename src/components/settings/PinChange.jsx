/**
 * PinChange — change the vault PIN without losing any data.
 *
 * Steps:
 *  1. Verify current PIN via verifyPin()
 *  2. Derive new key+salt from the new PIN (generateNewKey)
 *  3. Re-encrypt every _enc field in assets / holdings / transactions / goals
 *     using reEncryptBlob (old key → new key, no plaintext ever leaves memory)
 *  4. Persist new PIN hash + salt
 *  5. Activate the new key as the session key (activateKey)
 */
import { useState } from 'react'
import { KeyRound, Eye, EyeOff, CheckCircle2, RefreshCw } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { verifyPin, hashPin, generateNewKey, reEncryptBlob, activateKey } from '@/lib/crypto'
import { getSetting, setSetting } from '@/lib/db'
import db from '@/lib/db'

const ENCRYPTED_TABLES = [
  { table: db.assets,       name: 'assets'       },
  { table: db.holdings,     name: 'holdings'     },
  { table: db.transactions, name: 'transactions' },
  { table: db.goals,        name: 'goals'        },
]

async function reEncryptTable(table, newKey, onProgress) {
  const rows = await table.toArray()
  let done = 0
  await Promise.all(
    rows.map(async (row) => {
      if (!row._enc) return
      const newEnc = await reEncryptBlob(row._enc, newKey)
      await table.update(row.id, { _enc: newEnc })
      onProgress(++done, rows.length)
    })
  )
  return rows.length
}

function PinInput({ label, value, onChange, placeholder }) {
  const [show, setShow] = useState(false)
  return (
    <div>
      <label className="block text-xs font-medium text-slate-400 mb-1">{label}</label>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder ?? '••••••'}
          className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100
                     focus:outline-none focus:border-violet-500 placeholder:text-slate-600 pr-10"
        />
        <button
          type="button"
          onClick={() => setShow(s => !s)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
          tabIndex={-1}
        >
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  )
}

export function PinChange() {
  const [currentPin, setCurrentPin]   = useState('')
  const [newPin,     setNewPin]       = useState('')
  const [confirmPin, setConfirmPin]   = useState('')
  const [step,       setStep]         = useState('form') // 'form' | 'progress' | 'done'
  const [progress,   setProgress]     = useState({ label: '', pct: 0 })
  const [error,      setError]        = useState(null)

  const valid = currentPin.length >= 4 && newPin.length >= 4 && newPin === confirmPin

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)

    if (newPin !== confirmPin) {
      setError('New PINs do not match.')
      return
    }
    if (newPin.length < 4) {
      setError('PIN must be at least 4 digits.')
      return
    }

    setStep('progress')
    setProgress({ label: 'Verifying current PIN…', pct: 5 })

    try {
      // 1. Verify current PIN
      const raw  = await getSetting('auth_pin_hash')
      const stored = JSON.parse(raw)
      const valid = await verifyPin(currentPin, stored)
      if (!valid) {
        setError('Current PIN is incorrect.')
        setStep('form')
        return
      }

      // 2. Derive new key + salt
      setProgress({ label: 'Deriving new encryption key…', pct: 10 })
      const { key: newKey, saltBase64: newSalt } = await generateNewKey(newPin)

      // 3. Re-encrypt all tables
      const tableNames = ENCRYPTED_TABLES.map(t => t.name)
      let totalDone = 0
      let totalRecords = 0

      // First pass: count records
      for (const { table } of ENCRYPTED_TABLES) {
        totalRecords += await table.count()
      }

      for (let i = 0; i < ENCRYPTED_TABLES.length; i++) {
        const { table, name } = ENCRYPTED_TABLES[i]
        setProgress({ label: `Re-encrypting ${name}…`, pct: 10 + Math.round((i / ENCRYPTED_TABLES.length) * 75) })
        await reEncryptTable(table, newKey, (done) => {
          totalDone++
          const pct = totalRecords > 0
            ? 10 + Math.round((totalDone / totalRecords) * 75)
            : 85
          setProgress({ label: `Re-encrypting ${name}… (${done})`, pct })
        })
      }

      // 4. Persist new PIN hash + salt
      setProgress({ label: 'Saving new PIN…', pct: 90 })
      const newHashData = await hashPin(newPin)
      await setSetting('auth_pin_hash', JSON.stringify(newHashData))
      await setSetting('auth_salt', newSalt)

      // 5. Activate new key in session
      activateKey(newKey)

      setProgress({ label: 'Done!', pct: 100 })
      setStep('done')
      setCurrentPin('')
      setNewPin('')
      setConfirmPin('')
    } catch (err) {
      setError(`PIN change failed: ${err.message}`)
      setStep('form')
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-violet-400" />
          Change PIN
        </CardTitle>
      </CardHeader>
      <CardContent>
        {step === 'done' && (
          <div className="flex items-center gap-3 text-emerald-400 py-4">
            <CheckCircle2 className="w-5 h-5" />
            <span className="text-sm font-medium">PIN changed successfully. All records re-encrypted.</span>
          </div>
        )}

        {step === 'progress' && (
          <div className="space-y-4 py-2">
            <div className="flex items-center gap-3 text-slate-300 text-sm">
              <Spinner size="sm" />
              <span>{progress.label}</span>
            </div>
            <div className="w-full bg-slate-800 rounded-full h-2">
              <div
                className="bg-violet-500 h-2 rounded-full transition-all duration-300"
                style={{ width: `${progress.pct}%` }}
              />
            </div>
            <p className="text-xs text-slate-500">Do not close the app while re-encryption is in progress.</p>
          </div>
        )}

        {step === 'form' && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-slate-400 text-sm">
              All encrypted records will be migrated to the new PIN.
              Your data is never transmitted anywhere.
            </p>

            {error && <Alert variant="destructive">{error}</Alert>}

            <PinInput label="Current PIN" value={currentPin} onChange={setCurrentPin} />
            <PinInput label="New PIN (min 4 digits)" value={newPin} onChange={setNewPin} />
            <PinInput label="Confirm New PIN" value={confirmPin} onChange={setConfirmPin} />

            {newPin && confirmPin && newPin !== confirmPin && (
              <p className="text-xs text-red-400">PINs do not match.</p>
            )}

            <Button type="submit" disabled={!valid} className="gap-2 w-full">
              <RefreshCw className="w-4 h-4" />
              Change PIN &amp; Re-encrypt Vault
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
