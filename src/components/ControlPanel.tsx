import { motion } from 'framer-motion'
import { Play, Zap, Wind, Gauge, Clock, MapPin } from 'lucide-react'
import { useNexus } from '../store'
import { HAZARD_META } from '../data/austin'
import type { HazardType } from '../types'
import type { SimInput } from '../engine/simulation'

const HAZARDS: HazardType[] = ['flood', 'wildfire', 'crowd', 'grid']

const PRESETS: { name: string; emoji: string; input: SimInput }[] = [
  { name: 'Memorial Day Flood', emoji: '🌊', input: { hazard: 'flood', epicenterZoneId: 'waterfront', intensity: 0.9, wind: 0.7, hours: 24 } },
  { name: 'Greenbelt Wildfire', emoji: '🔥', input: { hazard: 'wildfire', epicenterZoneId: 'zilker', intensity: 0.8, wind: 0.85, hours: 18 } },
  { name: 'Festival Crowd Surge', emoji: '👥', input: { hazard: 'crowd', epicenterZoneId: 'downtown', intensity: 0.85, wind: 0.5, hours: 8 } },
  { name: 'Grid Cascade', emoji: '⚡', input: { hazard: 'grid', epicenterZoneId: 'industrial', intensity: 0.8, wind: 0.4, hours: 12 } },
]

function Slider({
  icon, label, value, min, max, step, onChange, suffix,
}: {
  icon: React.ReactNode; label: string; value: number; min: number; max: number; step: number
  onChange: (v: number) => void; suffix?: string
}) {
  return (
    <div className="mb-4">
      <div className="flex items-center justify-between mb-1.5">
        <span className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">{icon}{label}</span>
        <span className="text-xs font-mono text-nexus-accent font-semibold">{value}{suffix}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-nexus-border
          [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5
          [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-nexus-accent
          [&::-webkit-slider-thumb]:shadow-[0_0_10px_#38bdf8] [&::-webkit-slider-thumb]:cursor-pointer"
      />
    </div>
  )
}

export default function ControlPanel() {
  const { city, input, setInput, run, runPreset, hasRun, analyzing } = useNexus()
  const epi = city.zones.find((z) => z.id === input.epicenterZoneId)

  return (
    <div className="w-[300px] shrink-0 glass border-r border-nexus-border flex flex-col h-full overflow-y-auto">
      <div className="p-4">
        <div className="text-[10px] tracking-[0.2em] text-slate-500 font-semibold mb-2">QUICK SCENARIOS</div>
        <div className="grid grid-cols-2 gap-1.5 mb-5">
          {PRESETS.map((p) => (
            <button
              key={p.name}
              onClick={() => runPreset(p.input)}
              disabled={analyzing}
              className="text-left rounded-lg px-2 py-1.5 text-[10px] font-medium text-slate-300 bg-nexus-panel2/70
                border border-nexus-border hover:border-nexus-accent hover:text-white transition-all disabled:opacity-40"
            >
              <span className="mr-1">{p.emoji}</span>{p.name}
            </button>
          ))}
        </div>

        <div className="text-[10px] tracking-[0.2em] text-slate-500 font-semibold mb-3">SCENARIO BUILDER</div>

        {/* Hazard picker */}
        <div className="grid grid-cols-2 gap-2 mb-5">
          {HAZARDS.map((h) => {
            const m = HAZARD_META[h]
            const active = input.hazard === h
            return (
              <button
                key={h}
                onClick={() => setInput({ hazard: h })}
                className={`relative rounded-xl p-3 text-left transition-all border ${
                  active ? 'border-nexus-accent bg-nexus-accent/10 shadow-glow' : 'border-nexus-border bg-nexus-panel2 hover:border-slate-600'
                }`}
              >
                <div className="text-2xl mb-1">{m.icon}</div>
                <div className={`text-xs font-semibold ${active ? 'text-white' : 'text-slate-300'}`}>{m.label}</div>
                {active && (
                  <motion.div layoutId="hazard-dot" className="absolute top-2 right-2 w-2 h-2 rounded-full bg-nexus-glow shadow-glow" />
                )}
              </button>
            )
          })}
        </div>

        {/* Epicenter */}
        <div className="mb-5">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium mb-1.5">
            <MapPin size={13} /> Epicenter
          </div>
          <select
            value={input.epicenterZoneId}
            onChange={(e) => setInput({ epicenterZoneId: e.target.value })}
            className="w-full bg-nexus-panel2 border border-nexus-border rounded-lg px-3 py-2 text-sm text-slate-200 focus:border-nexus-accent outline-none"
          >
            {city.zones.map((z) => (
              <option key={z.id} value={z.id}>{z.name}</option>
            ))}
          </select>
          {epi && (
            <div className="text-[10px] text-slate-500 mt-1">
              {epi.population.toLocaleString()} residents · {epi.elevation}m elev · {Math.round(epi.susceptibility[input.hazard] * 100)}% susceptible
            </div>
          )}
          <div className="text-[10px] text-nexus-accent/70 mt-1">tip: click any zone on the map to set epicenter</div>
        </div>

        <Slider icon={<Gauge size={13} />} label="Severity" value={Math.round(input.intensity * 100)} min={20} max={100} step={5}
          onChange={(v) => setInput({ intensity: v / 100 })} suffix="%" />
        <Slider icon={input.hazard === 'flood' ? <Wind size={13} /> : <Wind size={13} />} label={input.hazard === 'flood' ? 'Rainfall / Flow' : 'Wind / Spread'}
          value={Math.round(input.wind * 100)} min={0} max={100} step={5} onChange={(v) => setInput({ wind: v / 100 })} suffix="%" />
        <Slider icon={<Clock size={13} />} label="Horizon" value={input.hours} min={6} max={48} step={2}
          onChange={(v) => setInput({ hours: v })} suffix="h" />
      </div>

      <div className="mt-auto p-4 border-t border-nexus-border">
        <motion.button
          whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
          onClick={run}
          disabled={analyzing}
          className="w-full flex items-center justify-center gap-2 rounded-xl py-3 font-semibold text-sm
            bg-gradient-to-r from-nexus-accent to-nexus-accent2 text-nexus-bg shadow-glow
            disabled:opacity-50 transition-all"
        >
          {analyzing ? (
            <><Zap size={16} className="animate-pulse" /> Agents analyzing…</>
          ) : (
            <><Play size={16} fill="currentColor" /> {hasRun ? 'Re-run Simulation' : 'Run Simulation'}</>
          )}
        </motion.button>
        <div className="text-[10px] text-slate-500 text-center mt-2">7 AI agents · digital twin of {city.name}</div>
      </div>
    </div>
  )
}
