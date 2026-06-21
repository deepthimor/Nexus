import type {
  AgentId, AgentReport, CriticChallenge, CityTwin, SimulationResult, Zone, HazardType,
} from '../types'
import { HAZARD_META } from '../data/austin'

export interface AgentMeta {
  id: AgentId
  name: string
  role: string
  icon: string
  color: string
}

export const AGENTS: AgentMeta[] = [
  { id: 'risk', name: 'Sentinel', role: 'Risk Assessment', icon: '🛰️', color: '#38bdf8' },
  { id: 'infra', name: 'Atlas', role: 'Infrastructure Impact', icon: '🏗️', color: '#a78bfa' },
  { id: 'evac', name: 'Pathfinder', role: 'Evacuation Planning', icon: '🧭', color: '#34d399' },
  { id: 'resource', name: 'Quartermaster', role: 'Resource Allocation', icon: '🚑', color: '#f472b6' },
  { id: 'comms', name: 'Herald', role: 'Emergency Communications', icon: '📡', color: '#fbbf24' },
  { id: 'recovery', name: 'Phoenix', role: 'Recovery Planning', icon: '♻️', color: '#22d3ee' },
  { id: 'critic', name: 'Adversary', role: 'Critic / Stress-Test', icon: '⚔️', color: '#f87171' },
]

export const agentMeta = (id: AgentId) => AGENTS.find((a) => a.id === id)!

const pct = (x: number) => Math.round(x * 100)
const fmt = (n: number) => n.toLocaleString('en-US')

function zoneMap(city: CityTwin) {
  const m: Record<string, Zone> = {}
  city.zones.forEach((z) => (m[z.id] = z))
  return m
}

function topAffected(city: CityTwin, r: SimulationResult, n = 4) {
  const zm = zoneMap(city)
  return r.zoneStates
    .map((s) => ({ zone: zm[s.zoneId], peak: Math.max(...s.intensity) }))
    .filter((a) => a.peak >= 0.32)
    .sort((a, b) => b.peak - a.peak)
    .slice(0, n)
}

// ── Individual agent analyses ────────────────────────────────────────────────

function riskAgent(city: CityTwin, r: SimulationResult): AgentReport {
  const top = topAffected(city, r, 4)
  const hz = HAZARD_META[r.hazard]
  const worst = top[0]
  return {
    id: 'risk',
    headline: worst
      ? `${top.length} zones in danger — ${worst.zone.name} is the epicenter of risk`
      : 'Conditions nominal — no zone exceeds risk threshold',
    confidence: 0.91,
    reasoning:
      `Modeling ${hz.verb} propagation across the ${city.zones.length}-zone twin. ` +
      `Seeded epicenter intensity at ${pct(r.intensityInputs.intensity)}% with wind/flow factor ${pct(r.intensityInputs.wind)}%. ` +
      top
        .map((a) => `${a.zone.name} reaches ${pct(a.peak)}% (${fmt(Math.round(a.zone.population * a.peak))} exposed)`)
        .join('; ') +
      `. Aggregate population at risk: ${fmt(r.metrics.populationAtRisk)}.`,
    findings: top.map((a) => ({
      label: a.zone.name,
      detail: `${pct(a.peak)}% peak intensity · ${fmt(Math.round(a.zone.population * a.peak))} people exposed`,
      severity: a.peak > 0.7 ? 3 : a.peak > 0.5 ? 2 : 1,
    })),
    recommendation: worst
      ? `Declare a Level ${worst.peak > 0.7 ? '3' : '2'} alert for ${top.slice(0, 2).map((t) => t.zone.name).join(' & ')} and pre-position assets now.`
      : 'Maintain monitoring posture.',
  }
}

function infraAgent(city: CityTwin, r: SimulationResult): AgentReport {
  const offline = r.offlineInfra.map((id) => city.infrastructure.find((i) => i.id === id)!)
  const hospitals = offline.filter((i) => i.kind === 'hospital')
  const critical = offline.filter((i) => i.critical)
  return {
    id: 'infra',
    headline: offline.length
      ? `${offline.length} facilities offline — ${critical.length} critical cascade risk`
      : 'Infrastructure holding — no facility predicted offline',
    confidence: 0.84,
    reasoning:
      offline.length
        ? `Cross-referencing hazard footprint against ${city.infrastructure.length} facilities. ` +
          offline.map((i) => `${i.name} sits in a >60% intensity zone → predicted offline`).join('; ') +
          `. ${hospitals.length ? `Loss of ${hospitals[0].name} removes surge capacity for the southern corridor — cascading load onto remaining hospitals.` : ''} ` +
          `Power loss propagates to dependent water/medical loads within ~2h.`
        : 'No facility falls inside a high-intensity cell. Backup generation assumed sufficient at current intensity.',
    findings: offline.length
      ? offline.map((i) => ({ label: i.name, detail: `${i.kind.toUpperCase()} · ${i.critical ? 'CRITICAL — cascading' : 'service degraded'}`, severity: i.critical ? 3 : 2 }))
      : [{ label: 'All facilities online', detail: 'No predicted outages at this intensity', severity: 0 as const }],
    recommendation: offline.length
      ? `Dispatch mobile generators to ${critical[0]?.name ?? offline[0].name}; reroute medical surge to unaffected hospitals.`
      : 'No action required; keep generators on standby.',
  }
}

function evacAgent(city: CityTwin, r: SimulationResult): AgentReport {
  const b = r.bottlenecks
  const shelters = city.infrastructure.filter((i) => i.kind === 'shelter')
  const capacity = shelters.reduce((s, x) => s + (x.capacity ?? 0), 0)
  const overflow = r.metrics.estDisplaced - capacity
  return {
    id: 'evac',
    headline: b.length
      ? `${b.length} evacuation corridors will saturate — ${b[0].edge.name} fails first (h+${b[0].failHour})`
      : 'Evacuation network has headroom — no corridor saturates',
    confidence: 0.88,
    reasoning:
      `Routing ${fmt(r.metrics.estDisplaced)} displaced residents to ${shelters.length} shelters via Dijkstra over the road graph. ` +
      (b.length
        ? b.map((x) => `${x.edge.name}: ${fmt(x.demand)} demand vs capacity → ${pct(x.utilization)}% utilization, fails ~h+${x.failHour}`).join('; ') + '. '
        : 'All corridors stay below 78% utilization. ') +
      `Shelter capacity ${fmt(capacity)} vs ${fmt(r.metrics.estDisplaced)} displaced → ${overflow > 0 ? `${fmt(overflow)} OVER capacity` : `${fmt(-overflow)} headroom`}. Max evac time ${r.metrics.evacTimeMin} min.`,
    findings: [
      ...b.map((x) => ({ label: x.edge.name, detail: `${pct(x.utilization)}% load · saturates h+${x.failHour}`, severity: x.utilization > 1 ? 3 : (2 as const) })),
      { label: 'Shelter balance', detail: overflow > 0 ? `${fmt(overflow)} over capacity` : `${fmt(-overflow)} spare beds`, severity: overflow > 0 ? 3 : (1 as const) },
    ],
    recommendation: b.length
      ? `Open contraflow on ${b[0].edge.name}; stagger evacuation by zone to flatten the h+${b[0].failHour} peak.`
      : 'Proceed with standard phased evacuation.',
  }
}

function resourceAgent(city: CityTwin, r: SimulationResult): AgentReport {
  const zm = zoneMap(city)
  const byZone: Record<string, number> = {}
  r.dispatches.forEach((d) => (byZone[d.toZoneId] = (byZone[d.toZoneId] ?? 0) + d.units))
  const top = topAffected(city, r, 6)
  const uncovered = top.filter((a) => !(byZone[a.zone.id] > 0))
  const units = r.dispatches.reduce((s, d) => s + d.units, 0)
  return {
    id: 'resource',
    headline: `${units} response units dispatched across ${Object.keys(byZone).length} zones`,
    confidence: 0.82,
    reasoning:
      `Greedy nearest-available assignment of ambulances, engines and police units to the worst-hit zones. ` +
      r.dispatches
        .slice(0, 5)
        .map((d) => `${d.units}× ${d.kind} → ${zm[d.toZoneId].name} (ETA ${d.etaMin}m)`)
        .join('; ') +
      `. ${uncovered.length ? `Coverage gap: ${uncovered.map((u) => u.zone.name).join(', ')} received no units (pool exhausted).` : 'All high-risk zones have coverage.'}`,
    findings: [
      ...r.dispatches.slice(0, 5).map((d) => ({ label: `${zm[d.toZoneId].name}`, detail: `${d.units}× ${d.kind} · ETA ${d.etaMin}m`, severity: 1 as const })),
      ...(uncovered.length ? [{ label: 'Coverage gap', detail: uncovered.map((u) => u.zone.name).join(', '), severity: 3 as const }] : []),
    ],
    recommendation: uncovered.length
      ? `Request mutual aid for ${uncovered[0].zone.name}; current pool cannot cover all high-risk zones.`
      : `Hold reserve units at staging; coverage is adequate.`,
  }
}

function commsAgent(city: CityTwin, r: SimulationResult): AgentReport {
  const top = topAffected(city, r, 3)
  const hz = HAZARD_META[r.hazard]
  return {
    id: 'comms',
    headline: `Drafted ${top.length ? 4 : 1} audience-targeted alerts ready to broadcast`,
    confidence: 0.87,
    reasoning:
      `Generating role-specific messaging for residents, on-site staff, medical teams and security. ` +
      `Channels: Wireless Emergency Alerts, city SMS, campus PA, social. ` +
      (top.length ? `Priority push to ${top.map((t) => t.zone.name).join(', ')}.` : 'Routine advisory only.'),
    findings: top.length
      ? [
          { label: 'Residents (WEA/SMS)', detail: `“${hz.icon} ${hz.label.toUpperCase()} in ${top[0].zone.name}. Move to higher ground / follow marked routes. Do not drive through water.”`, severity: 3 },
          { label: 'On-site staff', detail: 'Activate ICS, account for personnel, switch to channel 2.', severity: 2 },
          { label: 'Medical teams', detail: `Stand up triage at nearest shelter; expect surge from ${top[0].zone.name}.`, severity: 2 },
          { label: 'Security', detail: 'Close saturated corridors; enforce contraflow; protect critical infra.', severity: 2 },
        ]
      : [{ label: 'Public advisory', detail: 'Monitor conditions; no action required.', severity: 0 }],
    recommendation: top.length ? 'Approve & broadcast Tier-1 alert now; re-issue every 30 min with route updates.' : 'Issue routine advisory.',
  }
}

function recoveryAgent(city: CityTwin, r: SimulationResult): AgentReport {
  const offline = r.offlineInfra.map((id) => city.infrastructure.find((i) => i.id === id)!)
  return {
    id: 'recovery',
    headline: `${r.metrics.estDisplaced ? `${fmt(r.metrics.estDisplaced)} displaced` : 'Minimal displacement'} — 72h restoration sequence drafted`,
    confidence: 0.79,
    reasoning:
      `Sequencing recovery to minimize time-to-normal. Priority order: (1) restore ${offline.find((o) => o.kind === 'power')?.name ?? 'power nodes'}, ` +
      `(2) reopen primary corridors, (3) re-staff hospitals, (4) phased return by descending elevation/intensity. ` +
      `Estimated time to 80% services: ${12 + offline.length * 6}h.`,
    findings: [
      { label: 'Phase 1 (0–12h)', detail: 'Restore power & water; damage assessment drones', severity: 1 },
      { label: 'Phase 2 (12–36h)', detail: 'Reopen corridors, structural safety checks', severity: 1 },
      { label: 'Phase 3 (36–72h)', detail: 'Phased re-entry, financial aid intake, debris ops', severity: 1 },
    ],
    recommendation: `Pre-stage recovery contractors during response phase to compress restoration to ${12 + offline.length * 6}h.`,
  }
}

export function runAgents(city: CityTwin, r: SimulationResult): Record<AgentId, AgentReport> {
  return {
    risk: riskAgent(city, r),
    infra: infraAgent(city, r),
    evac: evacAgent(city, r),
    resource: resourceAgent(city, r),
    comms: commsAgent(city, r),
    recovery: recoveryAgent(city, r),
    critic: criticAgent(city, r) as unknown as AgentReport, // placeholder, real challenges below
  }
}

// ── Critic / Stress-Test agent — finds flaws in the other agents' plans ──────
export function critique(city: CityTwin, r: SimulationResult): CriticChallenge[] {
  const zm = zoneMap(city)
  const challenges: CriticChallenge[] = []
  const offline = r.offlineInfra.map((id) => city.infrastructure.find((i) => i.id === id)!)

  // 1) A bottleneck that isolates a hospital is the classic catastrophic miss.
  const hospitalZones = new Set(city.infrastructure.filter((i) => i.kind === 'hospital').map((i) => i.zoneId))
  const isolating = r.bottlenecks.find((b) => hospitalZones.has(b.edge.from) || hospitalZones.has(b.edge.to))
  if (isolating) {
    const z = hospitalZones.has(isolating.edge.from) ? isolating.edge.from : isolating.edge.to
    challenges.push({
      target: 'evac',
      flaw: `${isolating.edge.name} saturates at h+${isolating.failHour}, but it is the only high-capacity link to ${zm[z].name} — a hospital zone.`,
      consequence: `Ambulances can't reach the hospital during peak surge; medical evacuation stalls.`,
      fix: `Reserve one lane of ${isolating.edge.name} for emergency vehicles only and activate contraflow on the parallel corridor.`,
      severity: 3,
    })
  } else if (r.bottlenecks[0]) {
    const b = r.bottlenecks[0]
    challenges.push({
      target: 'evac',
      flaw: `${b.edge.name} hits ${pct(b.utilization)}% utilization — the plan routes too much volume through a single corridor.`,
      consequence: `Gridlock at h+${b.failHour} traps evacuees inside the hazard zone.`,
      fix: `Split demand across a secondary route and stagger departures by zone.`,
      severity: 3,
    })
  }

  // 2) Shelter overflow
  const capacity = city.infrastructure.filter((i) => i.kind === 'shelter').reduce((s, x) => s + (x.capacity ?? 0), 0)
  if (r.metrics.estDisplaced > capacity) {
    challenges.push({
      target: 'evac',
      flaw: `Plan assumes shelters absorb ${fmt(r.metrics.estDisplaced)} displaced, but total capacity is only ${fmt(capacity)}.`,
      consequence: `${fmt(r.metrics.estDisplaced - capacity)} people have nowhere to go — secondary crisis.`,
      fix: `Open overflow sites (convention center, schools) and arrange regional bus transfer.`,
      severity: 3,
    })
  }

  // 3) Resource coverage gap
  const covered = new Set(r.dispatches.map((d) => d.toZoneId))
  const gap = topAffected(city, r, 6).find((a) => !covered.has(a.zone.id))
  if (gap) {
    challenges.push({
      target: 'resource',
      flaw: `${gap.zone.name} is at ${pct(gap.peak)}% intensity but received zero response units.`,
      consequence: `Untreated casualties accumulate in an unsupported zone.`,
      fix: `Pull mutual-aid units and redirect 2 engines from over-provisioned zones.`,
      severity: 3,
    })
  }

  // 4) Critical infra single-point-of-failure
  const critPower = offline.find((o) => o.kind === 'power' && o.critical)
  if (critPower) {
    challenges.push({
      target: 'infra',
      flaw: `${critPower.name} failure is treated as isolated, but downstream water + medical loads depend on it.`,
      consequence: `Cascading outage doubles the effective impact radius within 2h.`,
      fix: `Stage mobile generators at dependent facilities before the predicted failure window.`,
      severity: 2,
    })
  }

  if (!challenges.length) {
    challenges.push({
      target: 'risk',
      flaw: 'Plan is robust at the current intensity, but margins are thin.',
      consequence: 'A 20% intensity increase would push two corridors past capacity.',
      fix: 'Pre-authorize contraflow now so it can trigger automatically if intensity rises.',
      severity: 2,
    })
  }

  return challenges.slice(0, 4)
}

function criticAgent(city: CityTwin, r: SimulationResult) {
  const ch = critique(city, r)
  return {
    id: 'critic',
    headline: `${ch.length} flaws found in the proposed response plan`,
    confidence: 0.86,
    reasoning: `Adversarially stress-testing every agent's plan against second-order failures. ` + ch.map((c) => c.flaw).join(' '),
    findings: ch.map((c) => ({ label: `vs ${agentMeta(c.target).name}`, detail: c.flaw, severity: c.severity })),
    recommendation: ch[0]?.fix ?? 'No critical flaws; plan approved.',
  }
}

// ── Synthesis ────────────────────────────────────────────────────────────────
export type ThreatLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'SEVERE' | 'CRITICAL'

export function synthesize(r: SimulationResult): { level: ThreatLevel; score: number; summary: string } {
  const score = Math.min(
    100,
    Math.round(
      r.metrics.peakIntensity * 45 +
        Math.min(1, r.metrics.populationAtRisk / 250000) * 30 +
        Math.min(1, r.bottlenecks.length / 3) * 15 +
        Math.min(1, r.metrics.infraOffline / 4) * 10,
    ),
  )
  const level: ThreatLevel = score > 80 ? 'CRITICAL' : score > 62 ? 'SEVERE' : score > 42 ? 'HIGH' : score > 22 ? 'MODERATE' : 'LOW'
  const summary =
    `Nexus consensus: ${level} threat (${score}/100). ${r.metrics.populationAtRisk.toLocaleString()} at risk across ${r.zoneStates.filter((s) => Math.max(...s.intensity) >= 0.32).length} zones, ` +
    `${r.bottlenecks.length} evac bottleneck(s), ${r.metrics.infraOffline} facility outage(s). ` +
    `Recommended posture: ${level === 'LOW' ? 'monitor' : level === 'MODERATE' ? 'pre-position assets' : 'full activation of incident command'}.`
  return { level, score, summary }
}

export const THREAT_COLOR: Record<ThreatLevel, string> = {
  LOW: '#22c55e',
  MODERATE: '#eab308',
  HIGH: '#f97316',
  SEVERE: '#ef4444',
  CRITICAL: '#d946ef',
}
