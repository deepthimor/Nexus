export function intensityColor(v: number): string {
  // green → yellow → orange → red → magenta
  const stops: [number, [number, number, number]][] = [
    [0.0, [34, 197, 94]],
    [0.3, [234, 179, 8]],
    [0.5, [249, 115, 22]],
    [0.75, [239, 68, 68]],
    [1.0, [217, 70, 239]],
  ]
  v = Math.max(0, Math.min(1, v))
  for (let i = 0; i < stops.length - 1; i++) {
    const [a, ca] = stops[i]
    const [b, cb] = stops[i + 1]
    if (v >= a && v <= b) {
      const t = (v - a) / (b - a || 1)
      const c = ca.map((x, k) => Math.round(x + (cb[k] - x) * t))
      return `rgb(${c[0]},${c[1]},${c[2]})`
    }
  }
  return 'rgb(217,70,239)'
}

export const severityColor = ['#64748b', '#eab308', '#f97316', '#ef4444']
export const severityLabel = ['INFO', 'WATCH', 'WARN', 'CRITICAL']
