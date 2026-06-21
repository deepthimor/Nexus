/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        nexus: {
          bg: '#070b14',
          panel: '#0d1424',
          panel2: '#111a2e',
          border: '#1d2942',
          accent: '#38bdf8',
          accent2: '#818cf8',
          glow: '#22d3ee',
        },
        threat: {
          low: '#22c55e',
          mod: '#eab308',
          high: '#f97316',
          severe: '#ef4444',
          critical: '#d946ef',
        },
      },
      boxShadow: {
        glow: '0 0 24px -2px rgba(34,211,238,0.35)',
        panel: '0 8px 40px -12px rgba(0,0,0,0.6)',
      },
      keyframes: {
        pulseRing: {
          '0%': { transform: 'scale(0.6)', opacity: '0.8' },
          '100%': { transform: 'scale(2.4)', opacity: '0' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        pulseRing: 'pulseRing 2s ease-out infinite',
      },
    },
  },
  plugins: [],
}
