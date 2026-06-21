import { useEffect } from 'react'
import { Play, Pause, RotateCcw } from 'lucide-react'
import { useNexus } from '../store'

export default function Timeline() {
  const { result, currentHour, setHour, playing, togglePlay, hasRun } = useNexus()

  useEffect(() => {
    if (!playing || !result) return
    const id = setInterval(() => {
      const s = useNexus.getState()
      if (s.currentHour >= s.result!.hours) {
        useNexus.setState({ playing: false })
      } else {
        useNexus.setState({ currentHour: s.currentHour + 1 })
      }
    }, 320)
    return () => clearInterval(id)
  }, [playing, result])

  if (!hasRun || !result) return null
  const hours = result.hours
  const eventAt = (h: number) => result.events.find((e) => e.hour === h)

  return (
    <div className="glass border-t border-nexus-border px-4 py-2.5 flex items-center gap-4">
      <div className="flex items-center gap-1.5">
        <button onClick={() => { setHour(0) }} className="w-8 h-8 rounded-lg bg-nexus-panel2 border border-nexus-border flex items-center justify-center text-slate-300 hover:border-nexus-accent">
          <RotateCcw size={14} />
        </button>
        <button onClick={togglePlay} className="w-9 h-9 rounded-lg bg-nexus-accent text-nexus-bg flex items-center justify-center shadow-glow">
          {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
        </button>
      </div>

      <div className="flex-1 relative">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] text-slate-500 font-mono">T+00:00</span>
          <span className="text-xs font-mono font-bold text-nexus-accent">
            HOUR {String(currentHour).padStart(2, '0')}:00
          </span>
          <span className="text-[10px] text-slate-500 font-mono">T+{String(hours).padStart(2, '0')}:00</span>
        </div>
        <div className="relative">
          {/* event ticks */}
          <div className="absolute -top-0.5 left-0 right-0 h-2 pointer-events-none">
            {result.events.map((e, i) => (
              <div key={i} className="absolute w-0.5 h-2 rounded-full"
                style={{ left: `${(e.hour / hours) * 100}%`, background: e.severity >= 3 ? '#ef4444' : '#eab308', boxShadow: `0 0 6px ${e.severity >= 3 ? '#ef4444' : '#eab308'}` }} />
            ))}
          </div>
          <input
            type="range" min={0} max={hours} step={1} value={currentHour}
            onChange={(e) => setHour(parseInt(e.target.value))}
            className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-nexus-border
              [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4
              [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white
              [&::-webkit-slider-thumb]:shadow-[0_0_10px_#38bdf8] [&::-webkit-slider-thumb]:cursor-pointer"
          />
        </div>
      </div>

      <div className="w-[280px] text-[11px] text-slate-300 truncate">
        {eventAt(currentHour) ? (
          <span className={eventAt(currentHour)!.severity >= 3 ? 'text-red-300' : 'text-amber-300'}>
            ⚠ {eventAt(currentHour)!.text}
          </span>
        ) : (
          <span className="text-slate-500">propagating {result.hazard} model…</span>
        )}
      </div>
    </div>
  )
}
