import { create } from 'zustand'
import type { CityTwin, SimulationResult, AgentReport, AgentId, CriticChallenge } from './types'
import { AUSTIN } from './data/austin'
import { runSimulation, type SimInput } from './engine/simulation'
import { runAgents, critique, synthesize, type ThreatLevel } from './engine/agents'

interface Synthesis {
  level: ThreatLevel
  score: number
  summary: string
}

interface NexusState {
  city: CityTwin
  input: SimInput
  result: SimulationResult | null
  reports: Record<AgentId, AgentReport> | null
  challenges: CriticChallenge[]
  synthesis: Synthesis | null

  hasRun: boolean
  analyzing: boolean
  currentHour: number
  playing: boolean
  mitigationApplied: boolean
  selectedZoneId: string | null
  focusBottleneck: boolean

  setInput: (p: Partial<SimInput>) => void
  runPreset: (preset: SimInput) => void
  selectEpicenter: (zoneId: string) => void
  selectZone: (zoneId: string | null) => void
  run: () => void
  setAnalyzing: (v: boolean) => void
  setHour: (h: number) => void
  togglePlay: () => void
  applyMitigation: () => void
}

const DEFAULT_INPUT: SimInput = {
  hazard: 'flood',
  epicenterZoneId: 'waterfront',
  intensity: 0.85,
  wind: 0.6,
  hours: 24,
}

function compute(city: CityTwin, input: SimInput) {
  const result = runSimulation(city, input)
  const reports = runAgents(city, result)
  const challenges = critique(city, result)
  const synthesis = synthesize(result)
  return { result, reports, challenges, synthesis }
}

/** Build a mitigated twin: expand the saturating corridors + add overflow shelter. */
function mitigate(city: CityTwin, result: SimulationResult): CityTwin {
  const bottleneckNames = new Set(result.bottlenecks.map((b) => b.edge.name))
  return {
    ...city,
    roads: city.roads.map((r) =>
      bottleneckNames.has(r.name) ? { ...r, capacity: Math.round(r.capacity * 2.1), name: r.name } : r,
    ),
    infrastructure: [
      ...city.infrastructure,
      { id: 'overflow', name: 'Convention Center (Overflow)', kind: 'shelter', pos: [30.2638, -97.7414] as [number, number], zoneId: 'downtown', capacity: 12000 },
    ],
  }
}

export const useNexus = create<NexusState>((set, get) => ({
  city: AUSTIN,
  input: DEFAULT_INPUT,
  result: null,
  reports: null,
  challenges: [],
  synthesis: null,
  hasRun: false,
  analyzing: false,
  currentHour: 0,
  playing: false,
  mitigationApplied: false,
  selectedZoneId: null,
  focusBottleneck: false,

  setInput: (p) => set((s) => ({ input: { ...s.input, ...p } })),
  selectEpicenter: (zoneId) => set((s) => ({ input: { ...s.input, epicenterZoneId: zoneId } })),
  selectZone: (zoneId) => set({ selectedZoneId: zoneId }),

  runPreset: (preset: SimInput) => {
    set({ input: preset })
    get().run()
  },

  run: () => {
    const { input } = get()
    const { result, reports, challenges, synthesis } = compute(AUSTIN, input)
    set({
      city: AUSTIN,
      result,
      reports,
      challenges,
      synthesis,
      hasRun: true,
      analyzing: true,
      currentHour: 0,
      playing: true,
      mitigationApplied: false,
      focusBottleneck: false,
    })
  },

  setAnalyzing: (v) => set({ analyzing: v }),
  setHour: (h) => set({ currentHour: h }),
  togglePlay: () => set((s) => ({ playing: !s.playing })),

  applyMitigation: () => {
    const { result, input } = get()
    if (!result) return
    const newCity = mitigate(AUSTIN, result)
    const { result: r2, reports, challenges, synthesis } = compute(newCity, input)
    set({
      city: newCity,
      result: r2,
      reports,
      challenges,
      synthesis,
      mitigationApplied: true,
      analyzing: true,
      focusBottleneck: false,
    })
  },
}))
