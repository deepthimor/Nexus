import type {
  CityTwin, HazardType, SimulationResult, ZoneState, Bottleneck,
  ResourceDispatch, RoadEdge, Zone, InfraKind,
} from '../types'

export interface SimInput {
  hazard: HazardType
  epicenterZoneId: string
  intensity: number // 0..1 driver strength
  wind: number // 0..1 (also used as flow strength for flood)
  hours: number
}

const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))

function zoneMap(city: CityTwin) {
  const m: Record<string, Zone> = {}
  city.zones.forEach((z) => (m[z.id] = z))
  return m
}

/** How strongly hazard flows from neighbor `n` into zone `z`. */
function coupling(z: Zone, n: Zone, hazard: HazardType, wind: number): number {
  switch (hazard) {
    case 'flood': {
      // water flows downhill — strong coupling when source is higher
      const drop = clamp((n.elevation - z.elevation) / 18 + 0.3, 0, 1)
      return 0.45 + drop * 0.6 * (0.6 + wind)
    }
    case 'wildfire':
      // wind drives the fire front outward
      return 0.35 + wind * 0.85
    case 'crowd':
      // crowds surge along connected corridors, fairly uniform
      return 0.7
    case 'grid':
      // outages cascade hardest into high-load (industrial / downtown) nodes
      return 0.5 + z.susceptibility.grid * 0.5
  }
}

// ── Hazard propagation (lightweight cellular model over the zone graph) ──────
function propagate(city: CityTwin, input: SimInput): ZoneState[] {
  const zm = zoneMap(city)
  const ids = city.zones.map((z) => z.id)
  const hours = input.hours
  const state: Record<string, number[]> = {}
  ids.forEach((id) => (state[id] = new Array(hours + 1).fill(0)))

  // seed epicenter
  state[input.epicenterZoneId][0] = clamp(input.intensity)

  const spreadRate =
    input.hazard === 'crowd' ? 0.85 : input.hazard === 'wildfire' ? 0.6 : input.hazard === 'grid' ? 0.7 : 0.45

  for (let h = 1; h <= hours; h++) {
    for (const id of ids) {
      const z = zm[id]
      const prev = state[id][h - 1]
      let inflow = 0
      for (const nid of z.neighbors) {
        const n = zm[nid]
        if (!n) continue
        inflow += state[nid][h - 1] * coupling(z, n, input.hazard, input.wind)
      }
      const ceiling = z.susceptibility[input.hazard] * (0.55 + input.intensity * 0.55)
      // persistence + diffusion toward ceiling, with mild decay for grid/crowd tails
      const driver = prev * 0.9 + (inflow / Math.max(1, z.neighbors.length)) * spreadRate
      let next = prev + (clamp(driver) - prev) * 0.6
      next = Math.min(next + driver * 0.18, ceiling)
      // late-stage recession for transient hazards
      if ((input.hazard === 'crowd' || input.hazard === 'grid') && h > hours * 0.7) {
        next *= 0.94
      }
      state[id][h] = clamp(next)
    }
    // keep the epicenter hot while the event is active
    if (h < hours * 0.6) state[input.epicenterZoneId][h] = Math.max(state[input.epicenterZoneId][h], input.intensity * 0.95)
  }

  return ids.map((id) => ({ zoneId: id, intensity: state[id] }))
}

// ── Dijkstra over the road graph (minutes-weighted) ──────────────────────────
function buildGraph(roads: RoadEdge[]) {
  const adj: Record<string, { to: string; edge: RoadEdge }[]> = {}
  for (const e of roads) {
    ;(adj[e.from] ??= []).push({ to: e.to, edge: e })
    ;(adj[e.to] ??= []).push({ to: e.from, edge: e })
  }
  return adj
}

function shortestPath(adj: ReturnType<typeof buildGraph>, start: string, goals: Set<string>) {
  const dist: Record<string, number> = { [start]: 0 }
  const prevEdge: Record<string, RoadEdge | null> = { [start]: null }
  const prevNode: Record<string, string | null> = { [start]: null }
  const visited = new Set<string>()
  const pq: [string, number][] = [[start, 0]]

  while (pq.length) {
    pq.sort((a, b) => a[1] - b[1])
    const [node] = pq.shift()!
    if (visited.has(node)) continue
    visited.add(node)
    if (goals.has(node)) {
      // reconstruct
      const path: RoadEdge[] = []
      let cur: string | null = node
      while (cur && prevNode[cur] != null) {
        path.unshift(prevEdge[cur]!)
        cur = prevNode[cur]
      }
      return { goal: node, minutes: dist[node], path }
    }
    for (const { to, edge } of adj[node] ?? []) {
      const nd = dist[node] + edge.minutes
      if (dist[to] === undefined || nd < dist[to]) {
        dist[to] = nd
        prevEdge[to] = edge
        prevNode[to] = node
        pq.push([to, nd])
      }
    }
  }
  return null
}

function peak(intensity: number[]) {
  return Math.max(...intensity)
}
function peakHour(intensity: number[]) {
  let h = 0
  let v = -1
  intensity.forEach((x, i) => {
    if (x > v) {
      v = x
      h = i
    }
  })
  return h
}

const INFRA_VULN: Record<HazardType, InfraKind[]> = {
  flood: ['power', 'water', 'hospital'],
  wildfire: ['power', 'school', 'shelter'],
  crowd: ['hospital', 'police'],
  grid: ['power', 'hospital', 'water'],
}

export function runSimulation(city: CityTwin, input: SimInput): SimulationResult {
  const zoneStates = propagate(city, input)
  const zm = zoneMap(city)
  const stateById: Record<string, number[]> = {}
  zoneStates.forEach((s) => (stateById[s.zoneId] = s.intensity))

  const THRESH = 0.32
  const affected = zoneStates
    .map((s) => ({ zone: zm[s.zoneId], peak: peak(s.intensity), peakHour: peakHour(s.intensity) }))
    .filter((a) => a.peak >= THRESH)
    .sort((a, b) => b.peak - a.peak)

  // ── Evacuation routing → bottlenecks ──────────────────────────────────────
  const adj = buildGraph(city.roads)
  const shelters = new Set(city.infrastructure.filter((i) => i.kind === 'shelter').map((i) => i.zoneId))
  const edgeDemand: Record<string, { edge: RoadEdge; demand: number; firstHour: number }> = {}
  let maxEvac = 0

  for (const a of affected) {
    if (shelters.has(a.zone.id)) continue
    const route = shortestPath(adj, a.zone.id, shelters)
    if (!route) continue
    maxEvac = Math.max(maxEvac, route.minutes)
    const evacuees = a.zone.population * a.peak
    for (const e of route.path) {
      const key = e.name
      const slot = (edgeDemand[key] ??= { edge: e, demand: 0, firstHour: a.peakHour })
      slot.demand += evacuees * 0.45 // share of pop using vehicles on this corridor
      slot.firstHour = Math.min(slot.firstHour, a.peakHour)
    }
  }

  const windowHrs = Math.max(2, input.hours * 0.4)
  const bottlenecks: Bottleneck[] = Object.values(edgeDemand)
    .map((d) => {
      const throughput = d.edge.capacity * windowHrs
      const utilization = d.demand / throughput
      const failHour = Math.max(1, Math.round(d.firstHour + (utilization > 1 ? 0 : (1 - utilization) * 4)))
      return { edge: d.edge, demand: Math.round(d.demand), utilization, failHour }
    })
    .filter((b) => b.utilization >= 0.78)
    .sort((a, b) => b.utilization - a.utilization)

  // ── Resource dispatch (greedy: nearest available units to worst zones) ─────
  const dispatches: ResourceDispatch[] = []
  const pools = city.infrastructure
    .filter((i) => (i.units ?? 0) > 0)
    .map((i) => ({ ...i, remaining: i.units! }))
  for (const a of affected.slice(0, 6)) {
    const need = Math.ceil(a.peak * 5)
    let assigned = 0
    const sorted = pools
      .filter((p) => p.remaining > 0)
      .map((p) => {
        const r = shortestPath(adj, p.zoneId, new Set([a.zone.id]))
        return { p, minutes: r ? r.minutes : 999 }
      })
      .sort((x, y) => x.minutes - y.minutes)
    for (const { p, minutes } of sorted) {
      if (assigned >= need) break
      const give = Math.min(p.remaining, need - assigned)
      if (give <= 0) continue
      p.remaining -= give
      assigned += give
      dispatches.push({ fromInfraId: p.id, toZoneId: a.zone.id, kind: p.kind, units: give, etaMin: minutes })
    }
  }

  // ── Offline infrastructure ────────────────────────────────────────────────
  const vulnKinds = INFRA_VULN[input.hazard]
  const offlineInfra = city.infrastructure
    .filter((i) => vulnKinds.includes(i.kind) && peak(stateById[i.zoneId] ?? [0]) > 0.6)
    .map((i) => i.id)

  // ── Metrics ───────────────────────────────────────────────────────────────
  const populationAtRisk = Math.round(affected.reduce((s, a) => s + a.zone.population * a.peak, 0))
  const estDisplaced = Math.round(affected.reduce((s, a) => s + a.zone.population * a.peak * 0.6, 0))
  const peakIntensity = affected.length ? affected[0].peak : 0
  const dispatchedUnits = dispatches.reduce((s, d) => s + d.units, 0)
  const livesProtected = Math.round(populationAtRisk * (0.18 + Math.min(0.5, dispatchedUnits * 0.02)))

  // ── Event timeline ─────────────────────────────────────────────────────────
  const events: SimulationResult['events'] = []
  const epi = zm[input.epicenterZoneId]
  events.push({ hour: 0, text: `${labelHazard(input.hazard)} detected — epicenter ${epi.name}`, severity: 3 })
  for (const a of affected.slice(0, 5)) {
    if (a.zone.id === input.epicenterZoneId) continue
    const cross = stateById[a.zone.id].findIndex((v) => v >= THRESH)
    if (cross > 0) events.push({ hour: cross, text: `${a.zone.name} crosses risk threshold (${Math.round(a.peak * 100)}% peak)`, severity: a.peak > 0.7 ? 3 : 2 })
  }
  bottlenecks.slice(0, 2).forEach((b) =>
    events.push({ hour: b.failHour, text: `${b.edge.name} saturates — ${Math.round(b.utilization * 100)}% of evac capacity`, severity: 3 }),
  )
  if (offlineInfra.length) {
    const names = offlineInfra.map((id) => city.infrastructure.find((i) => i.id === id)!.name)
    events.push({ hour: Math.round(input.hours * 0.4), text: `Critical infrastructure offline: ${names.slice(0, 2).join(', ')}`, severity: 3 })
  }
  events.sort((a, b) => a.hour - b.hour)

  return {
    hazard: input.hazard,
    epicenterZoneId: input.epicenterZoneId,
    intensityInputs: { intensity: input.intensity, wind: input.wind, hours: input.hours },
    hours: input.hours,
    zoneStates,
    bottlenecks,
    dispatches,
    offlineInfra,
    metrics: {
      populationAtRisk,
      peakIntensity,
      infraOffline: offlineInfra.length,
      estDisplaced,
      evacTimeMin: Math.round(maxEvac),
      livesProtected,
    },
    events,
  }
}

function labelHazard(h: HazardType) {
  return { flood: 'Flash flooding', wildfire: 'Wildfire', crowd: 'Crowd surge', grid: 'Grid failure' }[h]
}

// shortest path exported for route visualization
export function evacuationRoutes(city: CityTwin, result: SimulationResult) {
  const zm = zoneMap(city)
  const adj = buildGraph(city.roads)
  const shelters = new Set(city.infrastructure.filter((i) => i.kind === 'shelter').map((i) => i.zoneId))
  const stateById: Record<string, number[]> = {}
  result.zoneStates.forEach((s) => (stateById[s.zoneId] = s.intensity))
  const routes: { from: string; points: [number, number][]; saturated: boolean }[] = []

  const bottleneckNames = new Set(result.bottlenecks.map((b) => b.edge.name))
  for (const s of result.zoneStates) {
    const pk = peak(s.intensity)
    if (pk < 0.32 || shelters.has(s.zoneId)) continue
    const route = shortestPath(adj, s.zoneId, shelters)
    if (!route || !route.path.length) continue
    const points: [number, number][] = [zm[s.zoneId].center]
    let cur = s.zoneId
    let saturated = false
    for (const e of route.path) {
      const next = e.from === cur ? e.to : e.from
      points.push(zm[next].center)
      cur = next
      if (bottleneckNames.has(e.name)) saturated = true
    }
    routes.push({ from: s.zoneId, points, saturated })
  }
  return routes
}
