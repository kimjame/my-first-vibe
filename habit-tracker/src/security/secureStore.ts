const ENC_KEY = 'vibe.habits.secure.v1'
const PLAINTEXT_KEY = 'vibe.habits.v1'

type EncryptedPayload = {
  v: 1
  saltB64: string
  ivB64: string
  ctB64: string
  iterations: number
}

const te = new TextEncoder()
const td = new TextDecoder()

function bytesToB64(bytes: Uint8Array) {
  let s = ''
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i])
  return btoa(s)
}

function b64ToBytes(b64: string) {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function deriveKey(passphrase: string, salt: Uint8Array, iterations: number) {
  const baseKey = await crypto.subtle.importKey('raw', te.encode(passphrase), 'PBKDF2', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export function hasEncryptedHabits() {
  return !!localStorage.getItem(ENC_KEY)
}

export function clearPlaintextHabits() {
  localStorage.removeItem(PLAINTEXT_KEY)
}

export function readPlaintextHabitsRaw() {
  return localStorage.getItem(PLAINTEXT_KEY)
}

export async function encryptAndStoreHabits(passphrase: string, plaintextJson: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const iterations = 150_000
  const key = await deriveKey(passphrase, salt, iterations)
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(plaintextJson))

  const payload: EncryptedPayload = {
    v: 1,
    saltB64: bytesToB64(salt),
    ivB64: bytesToB64(iv),
    ctB64: bytesToB64(new Uint8Array(ct)),
    iterations,
  }
  localStorage.setItem(ENC_KEY, JSON.stringify(payload))
  localStorage.removeItem(PLAINTEXT_KEY)
}

export async function decryptHabits(passphrase: string) {
  const raw = localStorage.getItem(ENC_KEY)
  if (!raw) return undefined
  const payload = JSON.parse(raw) as EncryptedPayload
  if (!payload || payload.v !== 1) return undefined
  const salt = b64ToBytes(payload.saltB64)
  const iv = b64ToBytes(payload.ivB64)
  const ct = b64ToBytes(payload.ctB64)
  const key = await deriveKey(passphrase, salt, payload.iterations ?? 150_000)
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct)
  return td.decode(pt)
}

