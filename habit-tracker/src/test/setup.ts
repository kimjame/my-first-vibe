import '@testing-library/jest-dom/vitest'

class MemoryStorage {
  #m = new Map<string, string>()
  clear() {
    this.#m.clear()
  }
  getItem(key: string) {
    return this.#m.has(key) ? this.#m.get(key)! : null
  }
  setItem(key: string, value: string) {
    this.#m.set(key, String(value))
  }
  removeItem(key: string) {
    this.#m.delete(key)
  }
  key(index: number) {
    return Array.from(this.#m.keys())[index] ?? null
  }
  get length() {
    return this.#m.size
  }
}

Object.defineProperty(globalThis, 'localStorage', {
  value: new MemoryStorage(),
  configurable: true,
})

