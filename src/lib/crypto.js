/**
 * WealthLens Crypto Layer
 * PIN → PBKDF2 → AES-256-GCM for all DB record encryption
 * Uses native Web Crypto API — no external dependencies
 */

const PBKDF2_ITERATIONS = 310_000  // NIST recommended minimum for PBKDF2-HMAC-SHA256
const KEY_LENGTH = 256
const SALT_BYTES = 16
const IV_BYTES = 12

// Module-level in-memory key cache (cleared on lock)
let _cryptoKey = null

// ─── Key Derivation ───────────────────────────────────────────────────────────

/**
 * Derives a CryptoKey from a PIN + salt using PBKDF2
 * @param {string} pin
 * @param {Uint8Array} salt
 * @returns {Promise<CryptoKey>}
 */
async function deriveKey(pin, salt) {
  const enc = new TextEncoder()
  const pinKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(pin),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  )
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    pinKey,
    { name: 'AES-GCM', length: KEY_LENGTH },
    false,
    ['encrypt', 'decrypt']
  )
}

// ─── PIN Hashing (for verification) ──────────────────────────────────────────

/**
 * Hash PIN for storage/comparison (SHA-256 with salt)
 * We store the salt + hash so we can verify PIN without the encryption key
 */
export async function hashPin(pin) {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const key = await deriveKey(pin, salt)
  // Export a derivation check: encrypt a known constant with the key
  const enc = new TextEncoder()
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    enc.encode('WEALTHLENS_PIN_CHECK')
  )
  return {
    salt: bufToBase64(salt),
    iv: bufToBase64(iv),
    check: bufToBase64(new Uint8Array(ciphertext)),
  }
}

/**
 * Verify a PIN against stored hash data
 * @returns {Promise<boolean>}
 */
export async function verifyPin(pin, stored) {
  try {
    const salt = base64ToBuf(stored.salt)
    const iv = base64ToBuf(stored.iv)
    const check = base64ToBuf(stored.check)
    const key = await deriveKey(pin, salt)
    const dec = new TextDecoder()
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, check)
    return dec.decode(plain) === 'WEALTHLENS_PIN_CHECK'
  } catch {
    return false
  }
}

// ─── Session Key Management ───────────────────────────────────────────────────

/**
 * Initialize the session encryption key from PIN.
 * Called once on successful PIN entry.
 */
export async function initCryptoKey(pin, saltBase64) {
  const salt = base64ToBuf(saltBase64)
  _cryptoKey = await deriveKey(pin, salt)
}

/**
 * Clear the in-memory key (lock the vault)
 */
export function clearCryptoKey() {
  _cryptoKey = null
}

/**
 * Check if vault is unlocked
 */
export function isKeyLoaded() {
  return _cryptoKey !== null
}

// ─── Encrypt / Decrypt ────────────────────────────────────────────────────────

/**
 * Encrypt any serializable value.
 * Returns a base64-encoded string: `iv:ciphertext`
 */
export async function encrypt(value) {
  if (!_cryptoKey) throw new Error('Vault locked: no crypto key loaded')
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const enc = new TextEncoder()
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    _cryptoKey,
    enc.encode(JSON.stringify(value))
  )
  return `${bufToBase64(iv)}:${bufToBase64(new Uint8Array(ciphertext))}`
}

/**
 * Decrypt a value previously encrypted with encrypt()
 */
export async function decrypt(encrypted) {
  if (!_cryptoKey) throw new Error('Vault locked: no crypto key loaded')
  const [ivB64, ctB64] = encrypted.split(':')
  const iv = base64ToBuf(ivB64)
  const ciphertext = base64ToBuf(ctB64)
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    _cryptoKey,
    ciphertext
  )
  return JSON.parse(new TextDecoder().decode(plain))
}

// ─── Encrypted DB helpers ─────────────────────────────────────────────────────

/**
 * Writes an encrypted record to any Dexie table.
 * Stores: { id?, _enc: encryptedBlob }
 * Index fields (type, isin, etc.) are stored plain for querying.
 */
export async function encryptRecord(data, indexFields = []) {
  const plain = {}
  const forEncryption = {}
  for (const [k, v] of Object.entries(data)) {
    if (k === 'id' || indexFields.includes(k)) {
      plain[k] = v
    } else {
      forEncryption[k] = v
    }
  }
  plain._enc = await encrypt(forEncryption)
  return plain
}

/**
 * Decrypts a record previously stored with encryptRecord()
 */
export async function decryptRecord(stored) {
  if (!stored._enc) return stored
  const { _enc, ...indexData } = stored
  const decrypted = await decrypt(_enc)
  return { ...indexData, ...decrypted }
}

// ─── PIN Change Helpers ───────────────────────────────────────────────────────

/**
 * Derive a fresh key+salt for a new PIN.
 * Called during PIN change — does NOT replace _cryptoKey yet.
 * @returns {{ key: CryptoKey, saltBase64: string }}
 */
export async function generateNewKey(newPin) {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const key  = await deriveKey(newPin, salt)
  return { key, saltBase64: bufToBase64(salt) }
}

/**
 * Re-encrypt a single _enc blob (iv:ciphertext base64) from the current
 * session key to a new CryptoKey without JSON round-tripping the payload.
 * Used during PIN change to migrate all encrypted records.
 */
export async function reEncryptBlob(encBase64, newKey) {
  if (!_cryptoKey) throw new Error('Vault locked')
  const [ivB64, ctB64] = encBase64.split(':')
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBuf(ivB64) },
    _cryptoKey,
    base64ToBuf(ctB64),
  )
  const newIv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const newCt = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: newIv },
    newKey,
    plainBuf,  // raw bytes — no JSON parse/stringify
  )
  return `${bufToBase64(newIv)}:${bufToBase64(new Uint8Array(newCt))}`
}

/**
 * Replace the in-memory session key (called after PIN change re-encryption
 * is complete and new auth settings are persisted).
 */
export function activateKey(key) {
  _cryptoKey = key
}

// ─── Backup / Restore ─────────────────────────────────────────────────────────

/**
 * Generate a new random salt for PIN setup
 */
export function generateSalt() {
  return bufToBase64(crypto.getRandomValues(new Uint8Array(SALT_BYTES)))
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function bufToBase64(buf) {
  return btoa(String.fromCharCode(...buf))
}

function base64ToBuf(b64) {
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0))
}
