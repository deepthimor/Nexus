import { MapContainer, TileLayer, Polygon, Polyline, Marker, Tooltip, useMap } from 'react-leaflet'
import L from 'leaflet'
import { useEffect, useMemo } from 'react'
import { useNexus } from '../store'
import { intensityColor } from '../utils/colors'
import { evacuationRoutes } from '../engine/simulation'
import type { Infrastructure } from '../types'

const INFRA_ICON: Record<string, string> = {
  hospital: '🏥', fire: '🚒', police: '🚓', shelter: '🛟', power: '⚡', water: '💧', school: '🏫',
}

function infraDivIcon(i: Infrastructure, offline: boolean) {
  return L.divIcon({
    className: '',
    html: `<div style="
      display:flex;align-items:center;justify-content:center;
      width:26px;height:26px;border-radius:8px;font-size:14px;
      background:${offline ? 'rgba(239,68,68,0.22)' : 'rgba(13,20,36,0.85)'};
      border:1px solid ${offline ? '#ef4444' : 'rgba(56,189,248,0.4)'};
      box-shadow:0 0 ${offline ? '14px #ef4444' : '8px rgba(34,211,238,0.4)'};
      ${offline ? 'filter:grayscale(0.3);' : ''}
      ">${INFRA_ICON[i.kind] ?? '•'}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  })
}

function epicenterIcon(color: string) {
  return L.divIcon({
    className: '',
    html: `<div style="position:relative;width:0;height:0;">
      <span style="position:absolute;left:-9px;top:-9px;width:18px;height:18px;border-radius:50%;background:${color};box-shadow:0 0 18px ${color};"></span>
      <span style="position:absolute;left:-9px;top:-9px;width:18px;height:18px;border-radius:50%;border:2px solid ${color};animation:pulseRing 2s ease-out infinite;"></span>
      <span style="position:absolute;left:-9px;top:-9px;width:18px;height:18px;border-radius:50%;border:2px solid ${color};animation:pulseRing 2s ease-out infinite;animation-delay:1s;"></span>
    </div>`,
    iconSize: [0, 0],
  })
}

function CityRecenter() {
  const map = useMap()
  const city = useNexus((s) => s.city)
  useEffect(() => {
    map.setView(city.center, city.zoom)
  }, [city.center[0], city.center[1]]) // eslint-disable-line
  return null
}

export default function MapView() {
  const { city, result, currentHour, hasRun, input, selectEpicenter, selectedZoneId, selectZone, mitigationApplied } =
    useNexus()

  const intensityAt = useMemo(() => {
    const m: Record<string, number> = {}
    if (result) {
      result.zoneStates.forEach((s) => {
        m[s.zoneId] = s.intensity[Math.min(currentHour, s.intensity.length - 1)] ?? 0
      })
    }
    return m
  }, [result, currentHour])

  const routes = useMemo(() => (result ? evacuationRoutes(city, result) : []), [city, result])
  const offlineSet = useMemo(() => new Set(result?.offlineInfra ?? []), [result])
  const hazardColor = { flood: '#38bdf8', wildfire: '#f97316', crowd: '#d946ef', grid: '#eab308' }[input.hazard]

  return (
    <div className="absolute inset-0">
      <MapContainer center={city.center} zoom={city.zoom} zoomControl={false} className="w-full h-full" preferCanvas>
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; OpenStreetMap &copy; CARTO'
          subdomains="abcd"
        />
        <CityRecenter />

        {/* Zones */}
        {city.zones.map((z) => {
          const v = intensityAt[z.id] ?? 0
          const active = v > 0.05
          const isEpi = input.epicenterZoneId === z.id
          const isSel = selectedZoneId === z.id
          return (
            <Polygon
              key={z.id}
              positions={z.polygon}
              pathOptions={{
                color: active ? intensityColor(v) : isEpi ? hazardColor : 'rgba(56,189,248,0.35)',
                weight: isSel ? 3 : isEpi ? 2.5 : 1,
                fillColor: active ? intensityColor(v) : 'rgba(56,189,248,1)',
                fillOpacity: active ? 0.18 + v * 0.5 : 0.04,
                dashArray: isEpi && !active ? '6 4' : undefined,
              }}
              eventHandlers={{
                click: () => (hasRun ? selectZone(z.id) : selectEpicenter(z.id)),
                mouseover: () => selectZone(z.id),
              }}
            >
              <Tooltip sticky direction="top" opacity={1} className="nexus-tip">
                <div style={{ minWidth: 150 }}>
                  <div style={{ fontWeight: 700, color: '#e2e8f0' }}>{z.name}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>
                    {z.kind.toUpperCase()} · {z.population.toLocaleString()} residents · {z.elevation}m
                  </div>
                  {active && (
                    <div style={{ fontSize: 12, marginTop: 3, color: intensityColor(v), fontWeight: 700 }}>
                      ⚠ {Math.round(v * 100)}% intensity
                    </div>
                  )}
                  {!hasRun && <div style={{ fontSize: 10, color: '#38bdf8', marginTop: 3 }}>click to set epicenter</div>}
                </div>
              </Tooltip>
            </Polygon>
          )
        })}

        {/* Evacuation routes */}
        {routes.map((r, i) => (
          <Polyline
            key={i}
            positions={r.points}
            pathOptions={{
              color: r.saturated ? '#ef4444' : '#34d399',
              weight: r.saturated ? 4 : 2.5,
              opacity: r.saturated ? 0.95 : 0.7,
              dashArray: r.saturated ? '2 8' : '1 6',
            }}
          />
        ))}

        {/* Infrastructure */}
        {city.infrastructure.map((i) => (
          <Marker key={i.id} position={i.pos} icon={infraDivIcon(i, offlineSet.has(i.id))}>
            <Tooltip direction="top" offset={[0, -10]} opacity={1}>
              <div>
                <div style={{ fontWeight: 700 }}>{i.name}</div>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>
                  {i.kind.toUpperCase()}
                  {i.units ? ` · ${i.units} units` : ''}
                  {i.capacity ? ` · cap ${i.capacity.toLocaleString()}` : ''}
                  {offlineSet.has(i.id) ? ' · ⚠ OFFLINE' : ''}
                </div>
              </div>
            </Tooltip>
          </Marker>
        ))}

        {/* Epicenter pulse */}
        {hasRun && (
          <Marker
            position={city.zones.find((z) => z.id === input.epicenterZoneId)!.center}
            icon={epicenterIcon(hazardColor)}
            interactive={false}
          />
        )}
      </MapContainer>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 z-[500] glass rounded-xl px-3 py-2.5 text-[10px] pointer-events-none">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-slate-400 font-semibold tracking-wider">INTENSITY</span>
          <div className="h-1.5 w-28 rounded-full" style={{ background: 'linear-gradient(90deg,#22c55e,#eab308,#f97316,#ef4444,#d946ef)' }} />
        </div>
        <div className="flex gap-3 text-slate-400">
          <span>🟢 evac route</span>
          <span className="text-red-400">🔴 bottleneck</span>
          {mitigationApplied && <span className="text-emerald-400 font-semibold">✓ mitigated</span>}
        </div>
      </div>
    </div>
  )
}
