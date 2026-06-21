// ── Core domain types for the Nexus digital twin ──────────────────────────

export type LatLng = [number, number]

export type HazardType = 'flood' | 'wildfire' | 'crowd' | 'grid'

export type ZoneKind = 'downtown' | 'residential' | 'campus' | 'industrial' | 'park' | 'transit'

export interface Zone {
  id: string
  name: string
  kind: ZoneKind
  center: LatLng
  polygon: LatLng[]
  population: number
  /** 0..1 — how susceptible this zone is to each hazard */
  susceptibility: Record<HazardType, number>
  /** meters above the river datum — drives flood spread */
  elevation: number
  neighbors: string[]
}

export type InfraKind = 'hospital' | 'fire' | 'police' | 'shelter' | 'power' | 'water' | 'school'

export interface Infrastructure {
  id: string
  name: string
  kind: InfraKind
  pos: LatLng
  zoneId: string
  /** critical facilities cause cascading failures when knocked offline */
  critical?: boolean
  /** units available for response (ambulances, engines, etc.) */
  units?: number
  /** shelter capacity */
  capacity?: number
}

export interface RoadEdge {
  from: string // zone id
  to: string // zone id
  /** vehicles per hour the corridor can carry */
  capacity: number
  /** travel minutes under normal conditions */
  minutes: number
  name: string
}

export interface CityTwin {
  name: string
  center: LatLng
  zoom: number
  zones: Zone[]
  infrastructure: Infrastructure[]
  roads: RoadEdge[]
}

// ── Simulation output ──────────────────────────────────────────────────────

export interface ZoneState {
  zoneId: string
  /** hazard intensity 0..1 at each hour index */
  intensity: number[]
}

export interface Bottleneck {
  edge: RoadEdge
  demand: number
  utilization: number // demand / capacity
  failHour: number
}

export interface ResourceDispatch {
  fromInfraId: string
  toZoneId: string
  kind: InfraKind
  units: number
  etaMin: number
}

export interface SimMetrics {
  populationAtRisk: number
  peakIntensity: number
  infraOffline: number
  estDisplaced: number
  evacTimeMin: number
  livesProtected: number
}

export interface SimulationResult {
  hazard: HazardType
  epicenterZoneId: string
  intensityInputs: { intensity: number; wind: number; hours: number }
  hours: number
  zoneStates: ZoneState[]
  bottlenecks: Bottleneck[]
  dispatches: ResourceDispatch[]
  offlineInfra: string[]
  metrics: SimMetrics
  /** timeline of headline events */
  events: { hour: number; text: string; severity: number }[]
}

// ── Agents ──────────────────────────────────────────────────────────────────

export type AgentId =
  | 'risk'
  | 'infra'
  | 'evac'
  | 'resource'
  | 'comms'
  | 'recovery'
  | 'critic'

export interface AgentFinding {
  label: string
  detail: string
  severity: number // 0 info · 1 watch · 2 warn · 3 critical
}

export interface AgentReport {
  id: AgentId
  headline: string
  findings: AgentFinding[]
  /** plain-language reasoning, streamed as if "thinking" */
  reasoning: string
  confidence: number // 0..1
  /** a concrete recommended action */
  recommendation: string
}

export interface CriticChallenge {
  target: AgentId
  flaw: string
  consequence: string
  fix: string
  severity: 2 | 3
}
