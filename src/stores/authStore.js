import { create } from 'zustand'
import {
  hashPin,
  verifyPin,
  initCryptoKey,
  clearCryptoKey,
  generateSalt,
} from '@/lib/crypto'
import { getSetting, setSetting, deleteSetting } from '@/lib/db'

const INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000 // 5 minutes default

/**
 * Auth states:
 *   'loading'   — checking IndexedDB for existing PIN setup
 *   'setup'     — first launch, no PIN set yet
 *   'locked'    — PIN exists but vault is locked
 *   'unlocked'  — vault is open, crypto key in memory
 */

let _lockTimer = null

function resetLockTimer(lock) {
  if (_lockTimer) clearTimeout(_lockTimer)
  _lockTimer = setTimeout(lock, INACTIVITY_TIMEOUT_MS)
}

function clearLockTimer() {
  if (_lockTimer) clearTimeout(_lockTimer)
  _lockTimer = null
}

export const useAuthStore = create((set, get) => ({
  status: 'loading', // 'loading' | 'setup' | 'locked' | 'unlocked'
  error: null,
  inactivityTimeout: INACTIVITY_TIMEOUT_MS,

  /**
   * Called once on app mount — checks if a PIN has been set up
   */
  initialize: async () => {
    try {
      const pinHash = await getSetting('auth_pin_hash')
      if (pinHash) {
        set({ status: 'locked', error: null })
      } else {
        set({ status: 'setup', error: null })
      }
    } catch (err) {
      set({ status: 'setup', error: null })
    }
  },

  /**
   * First-time PIN setup
   */
  setupPin: async (pin) => {
    try {
      set({ error: null })
      const salt = generateSalt()
      const pinHashData = await hashPin(pin)
      // Store hash data + salt for key derivation
      await setSetting('auth_pin_hash', JSON.stringify(pinHashData))
      await setSetting('auth_salt', salt)
      // Derive and cache encryption key for this session
      await initCryptoKey(pin, salt)
      // Start inactivity timer
      resetLockTimer(get().lock)
      set({ status: 'unlocked', error: null })
    } catch (err) {
      set({ error: 'Failed to set up PIN. Please try again.' })
    }
  },

  /**
   * Unlock with existing PIN
   */
  unlock: async (pin) => {
    try {
      set({ error: null })
      const raw = await getSetting('auth_pin_hash')
      const salt = await getSetting('auth_salt')
      if (!raw || !salt) {
        set({ status: 'setup', error: null })
        return
      }
      const pinHashData = JSON.parse(raw)
      const valid = await verifyPin(pin, pinHashData)
      if (!valid) {
        set({ error: 'Incorrect PIN. Please try again.' })
        return
      }
      await initCryptoKey(pin, salt)
      resetLockTimer(get().lock)
      set({ status: 'unlocked', error: null })
    } catch (err) {
      set({ error: 'Failed to unlock. Please try again.' })
    }
  },

  /**
   * Lock the vault (clears in-memory key)
   */
  lock: () => {
    clearLockTimer()
    clearCryptoKey()
    set({ status: 'locked', error: null })
  },

  /**
   * Reset PIN (wipes all data first)
   */
  resetPin: async () => {
    clearLockTimer()
    clearCryptoKey()
    await deleteSetting('auth_pin_hash')
    await deleteSetting('auth_salt')
    set({ status: 'setup', error: null })
  },

  /**
   * Heartbeat — call on any user interaction to reset inactivity timer
   */
  heartbeat: () => {
    if (get().status === 'unlocked') {
      resetLockTimer(get().lock)
    }
  },

  clearError: () => set({ error: null }),

  setInactivityTimeout: async (ms) => {
    await setSetting('inactivity_timeout', ms)
    set({ inactivityTimeout: ms })
    if (get().status === 'unlocked') {
      resetLockTimer(get().lock)
    }
  },
}))
