import { useEffect, useMemo, useState } from 'react'
import {
  clearPlaintextHabits,
  decryptHabits,
  encryptAndStoreHabits,
  hasEncryptedHabits,
  readPlaintextHabitsRaw,
} from './security/secureStore'

type AccentColor = 'violet' | 'cyan' | 'emerald' | 'amber' | 'rose'

type Habit = {
  id: string
  name: string
  color: AccentColor
  createdAt: number
  checks: Record<string, boolean>
}

const STORAGE_KEY = 'vibe.habits.v1'

function pad2(n: number) {
  return String(n).padStart(2, '0')
}

function toDateKey(d: Date) {
  const y = d.getFullYear()
  const m = pad2(d.getMonth() + 1)
  const day = pad2(d.getDate())
  return `${y}-${m}-${day}`
}

function startOfDay(d: Date) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

function makeLastNDays(n: number) {
  const today = startOfDay(new Date())
  const days: Date[] = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    days.push(d)
  }
  return days
}

function calcStreak(checksByDateKey: Record<string, boolean>) {
  const today = startOfDay(new Date())
  let streak = 0
  for (let i = 0; ; i++) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    const k = toDateKey(d)
    if (checksByDateKey[k]) streak++
    else break
  }
  return streak
}

function Icon({
  name,
  className,
}: {
  name: 'plus' | 'x' | 'trash'
  className?: string
}) {
  const common = `inline-block ${className ?? ''}`
  switch (name) {
    case 'plus':
      return (
        <svg className={common} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12 5v14M5 12h14"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      )
    case 'x':
      return (
        <svg className={common} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M6 6l12 12M18 6L6 18"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      )
    case 'trash':
      return (
        <svg className={common} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M9 3h6m-8 4h10m-9 0l1 14h6l1-14M10 11v7m4-7v7"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
    default:
      return null
  }
}

function Button({
  className = '',
  variant = 'primary',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'ghost' | 'danger'
}) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 disabled:pointer-events-none disabled:opacity-50'
  const styles =
    variant === 'ghost'
      ? 'bg-transparent text-zinc-200 hover:bg-white/5 border border-white/10'
      : variant === 'danger'
        ? 'bg-rose-500/15 text-rose-100 hover:bg-rose-500/25 border border-rose-500/30'
        : 'bg-violet-500/20 text-violet-50 hover:bg-violet-500/30 border border-violet-400/30'
  return <button className={`${base} ${styles} ${className}`} {...props} />
}

function TextInput({
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`h-11 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none transition focus:border-violet-400/40 focus:ring-2 focus:ring-violet-400/20 ${className}`}
      {...props}
    />
  )
}

function Modal({
  open,
  title,
  children,
  onClose,
}: {
  open: boolean
  title: string
  children: React.ReactNode
  onClose: () => void
}) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onMouseDown={onClose}
        aria-hidden="true"
      />
      <div className="absolute inset-0 grid place-items-center p-4">
        <div
          className="w-full max-w-lg rounded-2xl border border-white/10 bg-zinc-950 shadow-[0_0_0_1px_rgba(255,255,255,0.04),0_30px_80px_rgba(0,0,0,0.55)]"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <div className="text-sm font-semibold text-zinc-100">{title}</div>
            <button
              className="rounded-lg p-2 text-zinc-300 hover:bg-white/5"
              onClick={onClose}
              aria-label="Close"
              type="button"
            >
              <Icon name="x" className="h-5 w-5" />
            </button>
          </div>
          <div className="p-5">{children}</div>
        </div>
      </div>
    </div>
  )
}

function safeJsonParse<T>(raw: string): T | undefined {
  try {
    return JSON.parse(raw) as T
  } catch {
    return undefined
  }
}

function isAccentColor(x: unknown): x is AccentColor {
  return x === 'violet' || x === 'cyan' || x === 'emerald' || x === 'amber' || x === 'rose'
}

function sanitizeHabitList(input: unknown): Habit[] | undefined {
  if (!Array.isArray(input)) return undefined
  const out: Habit[] = []
  for (const item of input) {
    if (!item || typeof item !== 'object') continue
    const h = item as Partial<Habit> & { checks?: unknown; color?: unknown }
    if (typeof h.id !== 'string') continue
    if (typeof h.name !== 'string') continue
    if (typeof h.createdAt !== 'number') continue
    if (!isAccentColor(h.color)) continue
    const checks: Record<string, boolean> = {}
    if (h.checks && typeof h.checks === 'object') {
      for (const [k, v] of Object.entries(h.checks as Record<string, unknown>)) {
        if (typeof k === 'string' && typeof v === 'boolean') checks[k] = v
      }
    }
    out.push({ id: h.id, name: h.name, createdAt: h.createdAt, color: h.color, checks })
  }
  return out
}

function loadInitialHabits(): Habit[] {
  const raw = readPlaintextHabitsRaw()
  if (!raw) {
    return [
      {
        id: crypto.randomUUID(),
        name: 'Drink water',
        color: 'cyan',
        createdAt: Date.now(),
        checks: {},
      },
      {
        id: crypto.randomUUID(),
        name: '10-minute walk',
        color: 'emerald',
        createdAt: Date.now(),
        checks: {},
      },
    ]
  }

  const parsed = safeJsonParse<unknown>(raw)
  const sanitized = sanitizeHabitList(parsed)
  return sanitized ?? []
}

export default function App() {
  const days = useMemo(() => makeLastNDays(7), [])
  const dayKeys = useMemo(() => days.map(toDateKey), [days])

  const [habits, setHabits] = useState<Habit[]>(() => (hasEncryptedHabits() ? [] : loadInitialHabits()))
  const [addOpen, setAddOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newColor, setNewColor] = useState<AccentColor>('violet')
  const [lockOpen, setLockOpen] = useState(false)
  const [locked, setLocked] = useState(() => hasEncryptedHabits())
  const [passphrase, setPassphrase] = useState('')
  const [unlockPassphrase, setUnlockPassphrase] = useState('')
  const [unlockError, setUnlockError] = useState<string | null>(null)

  useEffect(() => {
    if (locked) return
    if (hasEncryptedHabits()) {
      if (!passphrase) return
      void encryptAndStoreHabits(passphrase, JSON.stringify(habits))
      return
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(habits))
  }, [habits, locked, passphrase])

  async function unlock() {
    setUnlockError(null)
    try {
      const json = await decryptHabits(unlockPassphrase)
      if (!json) {
        setUnlockError('No encrypted data found.')
        return
      }
      const parsed = safeJsonParse<unknown>(json)
      const sanitized = sanitizeHabitList(parsed) ?? []
      setHabits(sanitized)
      setPassphrase(unlockPassphrase)
      setUnlockPassphrase('')
      setLocked(false)
    } catch {
      setUnlockError('Incorrect passphrase.')
    }
  }

  async function enableLock() {
    const p = passphrase.trim()
    if (!p) return
    await encryptAndStoreHabits(p, JSON.stringify(habits))
    clearPlaintextHabits()
  }

  function toggleCheck(habitId: string, dateKey: string) {
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h
        const checks = { ...(h.checks ?? {}) }
        checks[dateKey] = !checks[dateKey]
        return { ...h, checks }
      }),
    )
  }

  function removeHabit(habitId: string) {
    setHabits((prev) => prev.filter((h) => h.id !== habitId))
  }

  function addHabit() {
    const name = newName.trim()
    if (!name) return
    setHabits((prev) => [
      {
        id: crypto.randomUUID(),
        name,
        color: newColor,
        createdAt: Date.now(),
        checks: {},
      },
      ...prev,
    ])
    setNewName('')
    setNewColor('violet')
    setAddOpen(false)
  }

  const completedToday = useMemo(() => {
    const todayKey = toDateKey(new Date())
    if (habits.length === 0) return 0
    return habits.filter((h) => h.checks[todayKey]).length
  }, [habits])

  return (
    <div className="min-h-full bg-[radial-gradient(1100px_600px_at_25%_-10%,rgba(167,139,250,0.18),transparent),radial-gradient(900px_520px_at_80%_10%,rgba(34,211,238,0.12),transparent)]">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-400/80" />
              Your habits, one day at a time
            </div>
            <h1 className="text-balance text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">
              Habit Tracker
            </h1>
            <p className="max-w-2xl text-sm text-zinc-400">
              Check off each habit daily. Streaks are counted from today backward.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden rounded-2xl border border-white/10 bg-white/5 px-4 py-3 sm:block">
              <div className="text-xs text-zinc-400">Completed today</div>
              <div className="mt-0.5 text-lg font-semibold text-zinc-100">
                {completedToday}
                <span className="text-zinc-500"> / </span>
                {habits.length}
              </div>
            </div>
            <Button variant="ghost" onClick={() => setLockOpen(true)}>
              {hasEncryptedHabits() ? 'Security' : 'Security'}
            </Button>
            <Button onClick={() => setAddOpen(true)}>
              <Icon name="plus" className="h-4 w-4" />
              Add habit
            </Button>
          </div>
        </header>

        <main className="mt-8">
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/5">
            <div className="grid grid-cols-[1fr,repeat(7,2.6rem)] items-center gap-2 border-b border-white/10 px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
                Habit
              </div>
              {days.map((d) => {
                const weekday = d.toLocaleDateString(undefined, { weekday: 'narrow' })
                const day = d.getDate()
                const isToday = toDateKey(d) === toDateKey(new Date())
                return (
                  <div key={toDateKey(d)} className="text-center">
                    <div
                      className={`text-[11px] font-semibold ${
                        isToday ? 'text-violet-200' : 'text-zinc-500'
                      }`}
                    >
                      {weekday}
                    </div>
                    <div
                      className={`mt-0.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-semibold ${
                        isToday
                          ? 'bg-violet-500/20 text-violet-100 ring-1 ring-violet-400/25'
                          : 'bg-white/0 text-zinc-300'
                      }`}
                    >
                      {day}
                    </div>
                  </div>
                )
              })}
            </div>

            {habits.length === 0 ? (
              <div className="px-4 py-14 text-center">
                <div className="mx-auto max-w-md">
                  <div className="text-sm font-semibold text-zinc-100">No habits yet</div>
                  <div className="mt-2 text-sm text-zinc-400">
                    Add your first habit and start checking it off each day.
                  </div>
                  <div className="mt-5 flex justify-center">
                    <Button onClick={() => setAddOpen(true)}>
                      <Icon name="plus" className="h-4 w-4" />
                      Add habit
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-white/10">
                {habits.map((habit) => {
                  const streak = calcStreak(habit.checks)
                  return (
                    <div
                      key={habit.id}
                      className="grid grid-cols-[1fr,repeat(7,2.6rem)] items-center gap-2 px-4 py-4 hover:bg-white/[0.03]"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className={`h-2.5 w-2.5 rounded-full ${
                                  habit.color === 'emerald'
                                    ? 'bg-emerald-400/90'
                                    : habit.color === 'cyan'
                                      ? 'bg-cyan-400/90'
                                      : habit.color === 'amber'
                                        ? 'bg-amber-400/90'
                                        : habit.color === 'rose'
                                          ? 'bg-rose-400/90'
                                          : 'bg-violet-400/90'
                                }`}
                              />
                              <div className="truncate text-sm font-semibold text-zinc-100">
                                {habit.name}
                              </div>
                            </div>
                            <div className="mt-1 text-xs text-zinc-500">
                              Streak:{' '}
                              <span className="font-semibold text-zinc-300">{streak}</span>
                              <span className="text-zinc-600"> day{streak === 1 ? '' : 's'}</span>
                            </div>
                          </div>
                          <button
                            className="rounded-lg p-2 text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
                            onClick={() => removeHabit(habit.id)}
                            aria-label={`Delete habit: ${habit.name}`}
                            title="Delete habit"
                            type="button"
                          >
                            <Icon name="trash" className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {dayKeys.map((k) => {
                        const checked = !!habit.checks[k]
                        return (
                          <button
                            key={k}
                            onClick={() => toggleCheck(habit.id, k)}
                            className={`group mx-auto grid h-9 w-9 place-items-center rounded-xl border transition ${
                              checked
                                ? 'border-white/10 bg-white/10'
                                : 'border-white/10 bg-white/0 hover:bg-white/5'
                            }`}
                            aria-pressed={checked}
                            aria-label={`${habit.name}: ${k}`}
                            type="button"
                          >
                            <span
                              className={`h-4 w-4 rounded-md transition ${
                                checked
                                  ? habit.color === 'emerald'
                                    ? 'bg-emerald-400'
                                    : habit.color === 'cyan'
                                      ? 'bg-cyan-400'
                                      : habit.color === 'amber'
                                        ? 'bg-amber-400'
                                        : habit.color === 'rose'
                                          ? 'bg-rose-400'
                                          : 'bg-violet-400'
                                  : 'bg-white/0 ring-1 ring-inset ring-white/15 group-hover:ring-white/25'
                              }`}
                            />
                          </button>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="mt-6 text-xs text-zinc-500">
            Tip: data is stored locally on this device. Enable “App Lock” to encrypt it at rest.
          </div>
        </main>
      </div>

      {locked ? (
        <div className="fixed inset-0 z-40 grid place-items-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-950 p-5 shadow-[0_0_0_1px_rgba(255,255,255,0.04),0_30px_80px_rgba(0,0,0,0.55)]">
            <div className="text-sm font-semibold text-zinc-100">App locked</div>
            <div className="mt-1 text-sm text-zinc-400">
              Enter your passphrase to decrypt and load your habits.
            </div>
            <div className="mt-4 space-y-2">
              <div className="text-xs font-semibold text-zinc-300">Passphrase</div>
              <TextInput
                value={unlockPassphrase}
                onChange={(e) => setUnlockPassphrase(e.target.value)}
                placeholder="Enter passphrase"
                type="password"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void unlock()
                }}
              />
              {unlockError ? (
                <div className="text-xs font-semibold text-rose-200">{unlockError}</div>
              ) : null}
            </div>
            <div className="mt-4 flex items-center justify-end gap-2">
              <Button onClick={() => void unlock()} disabled={!unlockPassphrase.trim()}>
                Unlock
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <Modal open={addOpen} title="Add a new habit" onClose={() => setAddOpen(false)}>
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-zinc-300">Name</div>
            <TextInput
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Read 20 pages"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') addHabit()
              }}
            />
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-zinc-300">Accent</div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'violet', cls: 'bg-violet-400' },
                  { id: 'cyan', cls: 'bg-cyan-400' },
                  { id: 'emerald', cls: 'bg-emerald-400' },
                  { id: 'amber', cls: 'bg-amber-400' },
                  { id: 'rose', cls: 'bg-rose-400' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`h-10 w-10 rounded-xl border transition ${
                    newColor === c.id
                      ? 'border-white/30 bg-white/10'
                      : 'border-white/10 hover:bg-white/5'
                  }`}
                  onClick={() => setNewColor(c.id)}
                  aria-pressed={newColor === c.id}
                  aria-label={`Color: ${c.id}`}
                >
                  <span className={`mx-auto block h-4 w-4 rounded-md ${c.cls}`} />
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button onClick={addHabit} disabled={!newName.trim()}>
              <Icon name="plus" className="h-4 w-4" />
              Add habit
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={lockOpen} title="Security" onClose={() => setLockOpen(false)}>
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="text-sm font-semibold text-zinc-100">App Lock (encryption at rest)</div>
            <div className="mt-1 text-sm text-zinc-400">
              When enabled, habits are stored encrypted on this device. You’ll need the passphrase to
              open the app.
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-zinc-300">Passphrase</div>
            <TextInput
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Create / enter passphrase"
              type="password"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            {hasEncryptedHabits() ? (
              <Button
                variant="ghost"
                onClick={() => {
                  setLocked(true)
                  setHabits([])
                  setLockOpen(false)
                }}
              >
                Lock now
              </Button>
            ) : null}
            <Button onClick={() => void enableLock()} disabled={!passphrase.trim()}>
              Enable App Lock
            </Button>
          </div>

          <div className="text-xs text-zinc-500">
            Important: if you forget your passphrase, encrypted habits can’t be recovered.
          </div>
        </div>
      </Modal>
    </div>
  )
}

