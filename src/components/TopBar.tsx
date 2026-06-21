import { motion } from 'framer-motion'
import { Users, Building2, Clock, ShieldCheck } from 'lucide-react'
import { useNexus } from '../store'
import { THREAT_COLOR } from '../engine/agents'
import AnimatedNumber from './AnimatedNumber'

function Kpi({ icon, label, value, suffix, color }: { icon: React.ReactNode; label: string; value: number; suffix?: string; color?: string }) {
  return (
    <div className="flex items-center gap-2.5 px-3.5 border-l border-nexus-border first:border-0">
      <div className="text-slate-500">{icon}</div>
      <div>
        <div className="text-[9px] text-slate-500 tracking-wider uppercase">{label}</div>
        <div className="text-base font-bold font-mono leading-none" style={{ color: color ?? '#e2e8f0' }}>
          <AnimatedNumber value={value} />{suffix}
        </div>
      </div>
    </div>
  )
}

export default function TopBar() {
  const { synthesis, result, hasRun } = useNexus()

  return (
    <div className="glass border-b border-nexus-border h-16 flex items-center px-4 z-[600] relative">
      {/* Brand */}
      <div className="flex items-center gap-2.5 w-[290px] shrink-0">
        <img src="/nexus.svg" className="w-8 h-8" alt="" />
        <div>
          <div className="text-lg font-extrabold tracking-tight text-white text-glow leading-none">NEXUS</div>
          <div className="text-[9px] text-slate-500 tracking-[0.18em] uppercase">Crisis Intelligence Twin</div>
        </div>
      </div>

      {/* Threat level */}
      {hasRun && synthesis ? (
        <div className="flex items-center gap-3 flex-1">
          <motion.div
            key={synthesis.level}
            initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl border"
            style={{ borderColor: `${THREAT_COLOR[synthesis.level]}66`, background: `${THREAT_COLOR[synthesis.level]}12` }}
          >
            <div className="relative">
              <span className="absolute inset-0 rounded-full animate-pulseRing" style={{ background: THREAT_COLOR[synthesis.level] }} />
              <span className="relative block w-2.5 h-2.5 rounded-full" style={{ background: THREAT_COLOR[synthesis.level], boxShadow: `0 0 10px ${THREAT_COLOR[synthesis.level]}` }} />
            </div>
            <div>
              <div className="text-[9px] text-slate-400 tracking-wider uppercase leading-none">Threat Level</div>
              <div className="text-base font-extrabold leading-tight" style={{ color: THREAT_COLOR[synthesis.level] }}>
                {synthesis.level} · {synthesis.score}
              </div>
            </div>
          </motion.div>
          <div className="text-[11px] text-slate-400 leading-snug max-w-[440px] hidden xl:block">{synthesis.summary}</div>
        </div>
      ) : (
        <div className="flex-1 text-sm text-slate-500">Configure a scenario and run the simulation →</div>
      )}

      {/* KPIs */}
      {hasRun && result && (
        <div className="flex items-center">
          <Kpi icon={<Users size={16} />} label="At Risk" value={result.metrics.populationAtRisk} color="#f97316" />
          <Kpi icon={<Building2 size={16} />} label="Infra Down" value={result.metrics.infraOffline} color="#ef4444" />
          <Kpi icon={<Clock size={16} />} label="Evac ETA" value={result.metrics.evacTimeMin} suffix="m" color="#38bdf8" />
          <Kpi icon={<ShieldCheck size={16} />} label="Protected" value={result.metrics.livesProtected} color="#34d399" />
        </div>
      )}
    </div>
  )
}
