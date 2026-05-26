import { useState, useEffect, useCallback, useRef } from 'react'
import { signalSessionComplete } from './completionSignal'
import {
  useWallClockTimer,
  parseMinutesInput,
  minutesToSeconds,
  formatDurationLabel,
  MIN_MINUTES
} from './useWallClockTimer'

const HISTORY_KEY = 'protocol-history'
const DEFAULT_WALL_MINUTES = 10
const DEFAULT_WORK_MINUTES = 90
const DEFAULT_BREAK_MINUTES = 10

const VIEWS = [
  { id: 'wall', label: 'Wall Stare' },
  { id: 'deep', label: 'Deep Work' },
  { id: 'history', label: 'History' }
]

const SETTINGS_PANEL_CLASS = 'mx-auto w-full max-w-md shrink-0 min-h-[11.75rem] pt-4'
const TIMER_PANEL_CLASS = 'flex flex-1 flex-col items-center justify-start gap-8 pt-6'

function formatClock(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

function formatTimestamp(date = new Date()) {
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function TitleBar() {
  return (
    <header className="drag-region flex h-11 shrink-0 items-center justify-between border-b border-[#E5E7EB] px-4">
      <span className="text-xs font-medium tracking-wide text-neutral-500">Protocol</span>
      <div className="no-drag flex items-center gap-1">
        <button
          type="button"
          aria-label="Minimize"
          onClick={() => window.api?.minimizeWindow()}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900"
        >
          <span className="text-lg leading-none">−</span>
        </button>
        <button
          type="button"
          aria-label="Close"
          onClick={() => window.api?.closeWindow()}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-red-50 hover:text-red-600"
        >
          <span className="text-lg leading-none">×</span>
        </button>
      </div>
    </header>
  )
}

function NavTabs({ view, onChange }) {
  return (
    <nav className="flex justify-center px-6 pt-6">
      <div className="inline-flex rounded-2xl border border-[#E5E7EB] bg-white p-1">
        {VIEWS.map((item) => {
          const active = view === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                active
                  ? 'bg-neutral-900 text-white'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {item.label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}

function TimerDisplay({ seconds, label, completed = false }) {
  return (
    <div className="flex flex-col items-center">
      {label ? (
        <p className="mb-3 text-xs font-medium uppercase tracking-[0.2em] text-neutral-400">
          {completed ? 'Session ended' : label}
        </p>
      ) : null}
      <p
        className={`font-light tracking-tight leading-none text-[5.5rem] sm:text-[6.5rem] ${
          completed
            ? 'timer-complete text-3xl text-neutral-500 sm:text-4xl'
            : 'tabular-nums text-neutral-900'
        }`}
      >
        {completed ? 'Complete' : formatClock(seconds)}
      </p>
    </div>
  )
}

function DurationInput({ label, value, onChange, disabled = false }) {
  return (
    <label className="block w-full">
      <span className="mb-2 block text-xs font-medium uppercase tracking-wide text-neutral-400">
        {label}
      </span>
      <input
        type="number"
        min={MIN_MINUTES}
        max={999}
        step="0.1"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className="w-full rounded-2xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-sm text-neutral-900 outline-none transition focus:border-neutral-400 disabled:bg-neutral-50"
      />
    </label>
  )
}

function WallDurationControl({ value, onChange, disabled = false }) {
  return (
    <div className="flex items-center justify-center gap-3">
      <span className="text-xs font-medium uppercase tracking-wide text-neutral-400">Duration</span>
      <input
        type="number"
        min={MIN_MINUTES}
        max={999}
        step="0.1"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-label="Duration in minutes"
        className="w-[4.75rem] rounded-2xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-center text-sm tabular-nums text-neutral-900 outline-none transition focus:border-neutral-400 disabled:bg-neutral-50"
      />
      <span className="text-sm text-neutral-400">min</span>
    </div>
  )
}

function PrimaryButton({ children, onClick, disabled = false, variant = 'primary' }) {
  const styles =
    variant === 'primary'
      ? 'bg-neutral-900 text-white hover:bg-neutral-800 disabled:bg-neutral-300'
      : 'border border-[#E5E7EB] bg-white text-neutral-800 hover:bg-neutral-50 disabled:text-neutral-300'

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`rounded-2xl px-8 py-3 text-sm font-medium transition disabled:cursor-not-allowed ${styles}`}
    >
      {children}
    </button>
  )
}

function WallStareView({ onComplete }) {
  const [wallMinutes, setWallMinutes] = useState(String(DEFAULT_WALL_MINUTES))
  const [justCompleted, setJustCompleted] = useState(false)

  const wallMin = parseMinutesInput(wallMinutes, DEFAULT_WALL_MINUTES)
  const { secondsLeft, running, start, setIdleSeconds, setOnComplete } = useWallClockTimer(
    minutesToSeconds(wallMin)
  )
  const activeWallMinRef = useRef(wallMin)

  useEffect(() => {
    if (!running) {
      setIdleSeconds(minutesToSeconds(wallMin))
    }
  }, [wallMin, running, setIdleSeconds])

  useEffect(() => {
    setOnComplete(() => {
      setJustCompleted(true)
      signalSessionComplete({
        kind: 'wall',
        title: 'Wall Stare complete',
        body: 'Your dopamine reset has finished.'
      })
      onComplete({ duration: formatDurationLabel(activeWallMinRef.current) })

      window.setTimeout(() => {
        setJustCompleted(false)
        setIdleSeconds(minutesToSeconds(wallMin))
      }, 2800)
    })
  }, [onComplete, setOnComplete, setIdleSeconds, wallMin])

  const startReset = () => {
    setJustCompleted(false)
    activeWallMinRef.current = wallMin
    start(minutesToSeconds(wallMin))
  }

  return (
    <section className="flex flex-1 flex-col px-6 pb-10">
      <div className={SETTINGS_PANEL_CLASS}>
        <WallDurationControl
          value={wallMinutes}
          onChange={setWallMinutes}
          disabled={running}
        />
      </div>

      <div className={TIMER_PANEL_CLASS}>
        <TimerDisplay seconds={secondsLeft} label="Dopamine reset" completed={justCompleted} />
        <PrimaryButton onClick={startReset} disabled={running}>
          {running ? 'Reset in progress…' : 'Start Reset'}
        </PrimaryButton>
      </div>
    </section>
  )
}

function DeepWorkView({ onWorkComplete }) {
  const [taskName, setTaskName] = useState('')
  const [workMinutes, setWorkMinutes] = useState(String(DEFAULT_WORK_MINUTES))
  const [breakMinutes, setBreakMinutes] = useState(String(DEFAULT_BREAK_MINUTES))
  const [sessionType, setSessionType] = useState(null)
  const [justCompleted, setJustCompleted] = useState(false)

  const workMin = parseMinutesInput(workMinutes, DEFAULT_WORK_MINUTES)
  const breakMin = parseMinutesInput(breakMinutes, DEFAULT_BREAK_MINUTES)
  const { secondsLeft, running, start, stop, setIdleSeconds, setOnComplete } = useWallClockTimer(
    minutesToSeconds(workMin)
  )

  const sessionTypeRef = useRef(sessionType)
  const taskNameRef = useRef(taskName)
  const activeWorkMinRef = useRef(workMin)

  sessionTypeRef.current = sessionType
  taskNameRef.current = taskName

  useEffect(() => {
    if (!running) {
      setIdleSeconds(minutesToSeconds(workMin))
    }
  }, [workMin, running, setIdleSeconds])

  useEffect(() => {
    setOnComplete(() => {
      const endedSession = sessionTypeRef.current
      setJustCompleted(true)

      if (endedSession === 'work') {
        onWorkComplete({
          task: taskNameRef.current.trim() || 'Untitled session',
          duration: formatDurationLabel(activeWorkMinRef.current)
        })
        signalSessionComplete({
          kind: 'work',
          title: 'Work session complete',
          body: taskNameRef.current.trim()
            ? `${taskNameRef.current.trim()} — logged to history.`
            : 'Session logged to history.'
        })
      } else if (endedSession === 'break') {
        signalSessionComplete({
          kind: 'break',
          title: 'Break complete',
          body: 'Ready when you are.'
        })
      }

      window.setTimeout(() => {
        setJustCompleted(false)
        setSessionType(null)
        setIdleSeconds(minutesToSeconds(workMin))
      }, 2800)
    })
  }, [onWorkComplete, setOnComplete, setIdleSeconds, workMin])

  const startWork = () => {
    setJustCompleted(false)
    activeWorkMinRef.current = workMin
    setSessionType('work')
    start(minutesToSeconds(workMin))
  }

  const startBreak = () => {
    setJustCompleted(false)
    setSessionType('break')
    start(minutesToSeconds(breakMin))
  }

  const stopSession = () => {
    setJustCompleted(false)
    stop()
    setSessionType(null)
    setIdleSeconds(minutesToSeconds(workMin))
  }

  const sessionLabel =
    sessionType === 'work' ? 'Work session' : sessionType === 'break' ? 'Break session' : null

  return (
    <section className="flex flex-1 flex-col px-6 pb-10">
      <div className={`${SETTINGS_PANEL_CLASS} space-y-6`}>
        <label className="block">
          <span className="mb-2 block text-sm text-neutral-600">
            What are you executing right now?
          </span>
          <input
            type="text"
            value={taskName}
            onChange={(e) => setTaskName(e.target.value)}
            placeholder="Task name"
            disabled={running}
            className="w-full rounded-2xl border border-[#E5E7EB] bg-white px-4 py-3 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-neutral-400 disabled:bg-neutral-50"
          />
        </label>

        <div className="grid grid-cols-2 gap-4">
          <DurationInput
            label="Work (min)"
            value={workMinutes}
            onChange={setWorkMinutes}
            disabled={running}
          />
          <DurationInput
            label="Break (min)"
            value={breakMinutes}
            onChange={setBreakMinutes}
            disabled={running}
          />
        </div>
      </div>

      <div className={TIMER_PANEL_CLASS}>
        <TimerDisplay seconds={secondsLeft} label={sessionLabel} completed={justCompleted} />
        <div className="flex flex-wrap items-center justify-center gap-3">
          <PrimaryButton onClick={startWork} disabled={running}>
            Start Work
          </PrimaryButton>
          <PrimaryButton variant="secondary" onClick={startBreak} disabled={running}>
            Start Break
          </PrimaryButton>
          <PrimaryButton variant="secondary" onClick={stopSession} disabled={!running}>
            Stop
          </PrimaryButton>
        </div>
      </div>
    </section>
  )
}

function HistoryView({ entries, onExport, onClear, exportState }) {
  return (
    <section className="flex flex-1 flex-col px-6 pb-8">
      <div className="flex items-center justify-between gap-3 pt-4">
        <h2 className="text-sm font-medium text-neutral-900">Session history</h2>
        <div className="flex shrink-0 gap-2">
          <PrimaryButton
            variant="secondary"
            onClick={onClear}
            disabled={entries.length === 0}
          >
            Clear
          </PrimaryButton>
          <PrimaryButton
            variant="secondary"
            onClick={onExport}
            disabled={entries.length === 0 || exportState === 'exporting'}
          >
            {exportState === 'exporting' ? 'Exporting…' : 'Export to CSV'}
          </PrimaryButton>
        </div>
      </div>

      <div className="mt-5 flex-1 overflow-hidden rounded-2xl border border-[#E5E7EB]">
        {entries.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-neutral-400">
            No sessions logged yet.
          </p>
        ) : (
          <div className="max-h-[calc(100vh-220px)] overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 border-b border-[#E5E7EB] bg-neutral-50 text-xs font-medium uppercase tracking-wide text-neutral-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Task</th>
                  <th className="px-4 py-3 font-medium">Duration</th>
                  <th className="px-4 py-3 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id} className="border-b border-[#E5E7EB] last:border-0">
                    <td className="px-4 py-3 text-neutral-800">{entry.type}</td>
                    <td className="px-4 py-3 text-neutral-600">{entry.task || '—'}</td>
                    <td className="px-4 py-3 text-neutral-600">{entry.duration}</td>
                    <td className="px-4 py-3 text-neutral-500">{entry.timestamp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}

function App() {
  const [view, setView] = useState('wall')
  const [history, setHistory] = useState(loadHistory)
  const [exportState, setExportState] = useState('idle')

  useEffect(() => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
  }, [history])

  const addEntry = useCallback((entry) => {
    setHistory((prev) => [
      {
        id: crypto.randomUUID(),
        ...entry,
        timestamp: formatTimestamp()
      },
      ...prev
    ])
  }, [])

  const handleWallComplete = useCallback(
    ({ duration }) => {
      addEntry({
        type: 'Wall Stare Reset',
        task: '—',
        duration
      })
    },
    [addEntry]
  )

  const handleWorkComplete = useCallback(
    ({ task, duration }) => {
      addEntry({
        type: 'Deep Work',
        task,
        duration
      })
    },
    [addEntry]
  )

  const handleClearHistory = () => {
    if (history.length === 0) return
    if (window.confirm('Clear all session history? This cannot be undone.')) {
      setHistory([])
    }
  }

  const handleExport = async () => {
    if (!window.api?.exportHistoryCsv) return

    setExportState('exporting')
    try {
      const result = await window.api.exportHistoryCsv(history)
      if (result?.success) {
        setExportState('done')
        window.setTimeout(() => setExportState('idle'), 2000)
      } else {
        setExportState('idle')
      }
    } catch {
      setExportState('idle')
    }
  }

  return (
    <div className="flex h-screen w-screen flex-col bg-white">
      <TitleBar />
      <NavTabs view={view} onChange={setView} />

      {view === 'wall' && <WallStareView onComplete={handleWallComplete} />}
      {view === 'deep' && <DeepWorkView onWorkComplete={handleWorkComplete} />}
      {view === 'history' && (
        <HistoryView
          entries={history}
          onExport={handleExport}
          onClear={handleClearHistory}
          exportState={exportState}
        />
      )}
    </div>
  )
}

export default App
