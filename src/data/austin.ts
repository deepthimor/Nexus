import type { CityTwin, Zone, LatLng, HazardType } from '../types'

// Build a slightly irregular hexagonal footprint around a center so the map
// reads like real districts rather than uniform boxes.
function footprint(center: LatLng, rx: number, ry: number, seed: number): LatLng[] {
  const pts: LatLng[] = []
  const n = 6
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + seed
    const jitter = 0.78 + ((Math.sin(seed * 9 + i * 3.1) + 1) / 2) * 0.4
    pts.push([
      center[0] + Math.sin(a) * ry * jitter,
      center[1] + Math.cos(a) * rx * jitter,
    ])
  }
  return pts
}

type ZoneSeed = Omit<Zone, 'polygon' | 'susceptibility'> & {
  sus: Partial<Record<HazardType, number>>
  rx?: number
  ry?: number
}

const SEEDS: ZoneSeed[] = [
  {
    id: 'downtown', name: 'Downtown Core', kind: 'downtown', center: [30.2672, -97.7431],
    population: 38000, elevation: 9, neighbors: ['waterfront', 'capitol', 'eastaustin', 'soco'],
    sus: { flood: 0.55, crowd: 0.95, grid: 0.8, wildfire: 0.1 },
  },
  {
    id: 'capitol', name: 'Capitol Complex', kind: 'downtown', center: [30.2747, -97.7404],
    population: 14000, elevation: 14, neighbors: ['downtown', 'campus', 'westcampus'],
    sus: { flood: 0.2, crowd: 0.85, grid: 0.7, wildfire: 0.1 },
  },
  {
    id: 'campus', name: 'UT Austin Campus', kind: 'campus', center: [30.2849, -97.7341],
    population: 52000, elevation: 18, neighbors: ['capitol', 'westcampus', 'hydepark', 'mueller'],
    sus: { flood: 0.25, crowd: 0.92, grid: 0.55, wildfire: 0.15 },
  },
  {
    id: 'westcampus', name: 'West Campus', kind: 'residential', center: [30.2880, -97.7450],
    population: 31000, elevation: 20, neighbors: ['campus', 'capitol', 'hydepark'],
    sus: { flood: 0.15, crowd: 0.7, grid: 0.5, wildfire: 0.2 },
  },
  {
    id: 'hydepark', name: 'Hyde Park', kind: 'residential', center: [30.3050, -97.7280],
    population: 22000, elevation: 26, neighbors: ['campus', 'westcampus', 'mueller', 'domain'],
    sus: { flood: 0.08, crowd: 0.3, grid: 0.4, wildfire: 0.3 },
  },
  {
    id: 'waterfront', name: 'Rainey / Waterfront', kind: 'transit', center: [30.2580, -97.7390],
    population: 12000, elevation: 3, neighbors: ['downtown', 'soco', 'riverside'],
    sus: { flood: 0.98, crowd: 0.8, grid: 0.6, wildfire: 0.05 },
  },
  {
    id: 'zilker', name: 'Zilker / Greenbelt', kind: 'park', center: [30.2669, -97.7729],
    population: 6000, elevation: 6, neighbors: ['soco', 'downtown'],
    sus: { flood: 0.85, crowd: 0.6, grid: 0.2, wildfire: 0.9 },
  },
  {
    id: 'soco', name: 'South Congress', kind: 'downtown', center: [30.2480, -97.7510],
    population: 26000, elevation: 11, neighbors: ['downtown', 'waterfront', 'zilker', 'riverside'],
    sus: { flood: 0.5, crowd: 0.85, grid: 0.5, wildfire: 0.25 },
  },
  {
    id: 'riverside', name: 'East Riverside', kind: 'residential', center: [30.2330, -97.7200],
    population: 41000, elevation: 5, neighbors: ['waterfront', 'soco', 'eastaustin', 'airport'],
    sus: { flood: 0.9, crowd: 0.4, grid: 0.55, wildfire: 0.2 },
  },
  {
    id: 'eastaustin', name: 'East Austin', kind: 'residential', center: [30.2670, -97.7170],
    population: 35000, elevation: 12, neighbors: ['downtown', 'riverside', 'mueller', 'industrial'],
    sus: { flood: 0.45, crowd: 0.6, grid: 0.6, wildfire: 0.2 },
  },
  {
    id: 'mueller', name: 'Mueller District', kind: 'residential', center: [30.2980, -97.7050],
    population: 19000, elevation: 24, neighbors: ['campus', 'hydepark', 'eastaustin', 'industrial'],
    sus: { flood: 0.12, crowd: 0.5, grid: 0.45, wildfire: 0.25 },
  },
  {
    id: 'industrial', name: 'Industrial Belt', kind: 'industrial', center: [30.2400, -97.6900],
    population: 9000, elevation: 15, neighbors: ['eastaustin', 'mueller', 'riverside', 'airport'],
    sus: { flood: 0.4, crowd: 0.2, grid: 0.95, wildfire: 0.4 },
  },
  {
    id: 'domain', name: 'The Domain / North', kind: 'downtown', center: [30.4010, -97.7250],
    population: 28000, elevation: 30, neighbors: ['hydepark'],
    sus: { flood: 0.15, crowd: 0.75, grid: 0.6, wildfire: 0.2 },
  },
  {
    id: 'airport', name: 'ABIA Corridor', kind: 'transit', center: [30.1975, -97.6664],
    population: 7000, elevation: 19, neighbors: ['riverside', 'industrial'],
    sus: { flood: 0.3, crowd: 0.7, grid: 0.7, wildfire: 0.15 },
  },
]

const zones: Zone[] = SEEDS.map((s, i) => ({
  id: s.id,
  name: s.name,
  kind: s.kind,
  center: s.center,
  population: s.population,
  elevation: s.elevation,
  neighbors: s.neighbors,
  polygon: footprint(s.center, s.rx ?? 0.016, s.ry ?? 0.012, i * 1.7),
  susceptibility: {
    flood: s.sus.flood ?? 0.2,
    wildfire: s.sus.wildfire ?? 0.2,
    crowd: s.sus.crowd ?? 0.3,
    grid: s.sus.grid ?? 0.3,
  },
}))

export const AUSTIN: CityTwin = {
  name: 'Austin, TX',
  center: [30.2772, -97.7331],
  zoom: 12,
  zones,
  infrastructure: [
    { id: 'h1', name: 'Dell Seton Medical Center', kind: 'hospital', pos: [30.2756, -97.7355], zoneId: 'capitol', critical: true, units: 14 },
    { id: 'h2', name: 'St. David’s Medical Center', kind: 'hospital', pos: [30.2920, -97.7250], zoneId: 'hydepark', critical: true, units: 10 },
    { id: 'h3', name: 'South Austin Medical', kind: 'hospital', pos: [30.2300, -97.7560], zoneId: 'soco', critical: true, units: 8 },
    { id: 'f1', name: 'AFD Station 1 — Downtown', kind: 'fire', pos: [30.2685, -97.7460], zoneId: 'downtown', units: 6 },
    { id: 'f2', name: 'AFD Station 9 — East', kind: 'fire', pos: [30.2660, -97.7150], zoneId: 'eastaustin', units: 5 },
    { id: 'f3', name: 'AFD Station 22 — South', kind: 'fire', pos: [30.2350, -97.7300], zoneId: 'riverside', units: 5 },
    { id: 'p1', name: 'APD Headquarters', kind: 'police', pos: [30.2720, -97.7405], zoneId: 'downtown', units: 12 },
    { id: 's1', name: 'Palmer Events Center (Shelter)', kind: 'shelter', pos: [30.2585, -97.7570], zoneId: 'soco', capacity: 8000 },
    { id: 's2', name: 'Gregory Gym Shelter — UT', kind: 'shelter', pos: [30.2835, -97.7360], zoneId: 'campus', capacity: 6000 },
    { id: 's3', name: 'Mueller Hangar Shelter', kind: 'shelter', pos: [30.2990, -97.7040], zoneId: 'mueller', capacity: 5000 },
    { id: 's4', name: 'Domain North Shelter', kind: 'shelter', pos: [30.4015, -97.7240], zoneId: 'domain', capacity: 4000 },
    { id: 'pw1', name: 'Holly St. Power Substation', kind: 'power', pos: [30.2520, -97.7240], zoneId: 'riverside', critical: true },
    { id: 'pw2', name: 'East Austin Grid Node', kind: 'power', pos: [30.2620, -97.7000], zoneId: 'industrial', critical: true },
    { id: 'w1', name: 'Ullrich Water Treatment', kind: 'water', pos: [30.2660, -97.7900], zoneId: 'zilker', critical: true },
    { id: 'sc1', name: 'UT Main Building', kind: 'school', pos: [30.2862, -97.7394], zoneId: 'campus' },
  ],
  roads: [
    { from: 'downtown', to: 'capitol', name: 'Congress Ave', capacity: 2200, minutes: 4 },
    { from: 'downtown', to: 'waterfront', name: 'Cesar Chavez', capacity: 1800, minutes: 5 },
    { from: 'downtown', to: 'eastaustin', name: 'E 7th St', capacity: 1600, minutes: 6 },
    { from: 'downtown', to: 'soco', name: 'S 1st St Bridge', capacity: 1500, minutes: 7 },
    { from: 'capitol', to: 'campus', name: 'Guadalupe (The Drag)', capacity: 1900, minutes: 6 },
    { from: 'capitol', to: 'westcampus', name: 'MLK Jr Blvd', capacity: 1700, minutes: 5 },
    { from: 'campus', to: 'westcampus', name: '24th St', capacity: 1400, minutes: 3 },
    { from: 'campus', to: 'hydepark', name: 'Speedway', capacity: 1500, minutes: 5 },
    { from: 'campus', to: 'mueller', name: 'Manor Rd', capacity: 1600, minutes: 7 },
    { from: 'hydepark', to: 'mueller', name: 'Airport Blvd', capacity: 2000, minutes: 6 },
    { from: 'hydepark', to: 'domain', name: 'N Lamar', capacity: 2400, minutes: 12 },
    { from: 'waterfront', to: 'soco', name: 'S Congress Bridge', capacity: 1300, minutes: 5 },
    { from: 'waterfront', to: 'riverside', name: 'I-35 Riverside Ramp', capacity: 2600, minutes: 6 },
    { from: 'soco', to: 'zilker', name: 'Barton Springs Rd', capacity: 1500, minutes: 6 },
    { from: 'soco', to: 'riverside', name: 'E Oltorf St', capacity: 1400, minutes: 8 },
    { from: 'riverside', to: 'eastaustin', name: 'Pleasant Valley', capacity: 1700, minutes: 7 },
    { from: 'riverside', to: 'airport', name: 'SH-71 to ABIA', capacity: 3000, minutes: 14 },
    { from: 'eastaustin', to: 'mueller', name: 'Airport Blvd S', capacity: 1800, minutes: 6 },
    { from: 'eastaustin', to: 'industrial', name: 'E MLK Ext', capacity: 1600, minutes: 9 },
    { from: 'mueller', to: 'industrial', name: 'Springdale Rd', capacity: 1500, minutes: 8 },
    { from: 'industrial', to: 'airport', name: 'US-183 S', capacity: 2800, minutes: 11 },
  ],
}

export const HAZARD_META: Record<HazardType, { label: string; icon: string; color: string; verb: string }> = {
  flood: { label: 'Flash Flood', icon: '🌊', color: '#38bdf8', verb: 'inundation' },
  wildfire: { label: 'Wildfire', icon: '🔥', color: '#f97316', verb: 'fire front' },
  crowd: { label: 'Crowd Surge', icon: '👥', color: '#d946ef', verb: 'crowd density' },
  grid: { label: 'Grid Failure', icon: '⚡', color: '#eab308', verb: 'outage cascade' },
}
