import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ShieldAlert, CheckCircle2, Sparkles, Swords, ChevronRight } from 'lucide-react'
import { useNexus } from '../store'
import { AGENTS, agentMeta } from '../engine/agents'
import type { AgentId, AgentReport } from '../types'
import { severityColor } from '../utils/colors'
import Typewriter from './Typewriter'

const ORDER: AgentId[] = ['risk', 'infra', 'evac', 'resource', 'comms', 'recovery', 'critic']

function FindingRow({ label, detail, severity }: { label: string; detail: string; severity: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }}
      className="flex gap-2 py-1.5 border-b border-white/5 last:border-0"
    >
      <span className="mt-1 w-1.5 h-1.5 rounded-full shrink-0" style={{ background: severityColor[severity], boxShadow: `0 0 6px ${severityColor[severity]}` }} />
      <div className="min-w-0">
        <div className="text-[11px] font-semibold text-slate-200">{label}</div>
        <div className="text-[11px] text-slate-400 leading-snug">{detail}</div>
      </div>
    </motion.div>
  )
}

function AgentCard({ report, started, onDone }: { report: AgentReport; started: boolean; onDone: () => void }) {
  const meta = agentMeta(report.id)
  const [reasoningDone, setReasoningDone] = useState(false)
  const isCritic = report.id === 'critic'
  const { applyMitigation, mitigationApplied, challenges } = useNexus()

  useEffect(() => { if (!started) setReasoningDone(false) }, [started, report])

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }} animate={{ opacity: started ? 1 : 0.35, y: 0 }}
      className={`rounded-xl border p-3 mb-2.5 ${
        isCritic ? 'border-red-500/40 bg-red-500/[0.06]' : 'border-nexus-border bg-nexus-panel2/60'
      }`}
    >
      <div className="flex items-center gap-2.5 mb-2">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center text-base shrink-0"
          style={{ background: `${meta.color}22`, border: `1px solid ${meta.color}55` }}>
          {meta.icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-bold text-white">{meta.name}</span>
            <span className="text-[10px] text-slate-500 truncate">{meta.role}</span>
          </div>
          {started && (
            <div className="flex items-center gap-1.5 mt-0.5">
              <div className="h-1 w-16 rounded-full bg-nexus-border overflow-hidden">
                <motion.div initial={{ width: 0 }} animate={{ width: `${report.confidence * 100}%` }}
                  className="h-full rounded-full" style={{ background: meta.color }} />
              </div>
              <span className="text-[9px] font-mono text-slate-500">{Math.round(report.confidence * 100)}% conf</span>
            </div>
          )}
        </div>
        {started && reasoningDone && (
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}>
            <CheckCircle2 size={15} className="text-emerald-400" />
          </motion.div>
        )}
      </div>

      {started && (
        <>
          <div className="text-[12px] font-semibold mb-1.5" style={{ color: meta.color }}>{report.headline}</div>
          <div className="text-[11px] text-slate-400 leading-relaxed mb-2 font-mono">
            <Typewriter text={report.reasoning} start={started} onDone={() => { setReasoningDone(true); onDone() }} />
          </div>

          <AnimatePresence>
            {reasoningDone && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
                {isCritic ? (
                  <div className="space-y-2">
                    {challenges.map((c, i) => (
                      <motion.div key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.15 }}
                        className="rounded-lg bg-red-500/[0.08] border border-red-500/20 p-2">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-red-300 mb-1">
                          <Swords size={11} /> CHALLENGES {agentMeta(c.target).name.toUpperCase()}
                        </div>
                        <div className="text-[11px] text-slate-300 leading-snug mb-1">{c.flaw}</div>
                        <div className="text-[10px] text-red-300/80 mb-1">→ {c.consequence}</div>
                        <div className="text-[10px] text-emerald-300 flex items-start gap-1">
                          <span className="font-bold">FIX:</span> {c.fix}
                        </div>
                      </motion.div>
                    ))}
                    {!mitigationApplied ? (
                      <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={applyMitigation}
                        className="w-full mt-1 flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold
                          bg-gradient-to-r from-emerald-500 to-teal-400 text-nexus-bg shadow-[0_0_16px_rgba(52,211,153,0.4)]">
                        <Sparkles size={14} /> Apply Critic Fixes → Re-optimize Plan
                      </motion.button>
                    ) : (
                      <div className="mt-1 flex items-center justify-center gap-1.5 text-xs text-emerald-400 font-semibold py-1.5">
                        <CheckCircle2 size={14} /> Plan re-optimized — corridors expanded, overflow shelter opened
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="space-y-0">{report.findings.map((f, i) => <FindingRow key={i} {...f} />)}</div>
                    <div className="mt-2 flex items-start gap-1.5 text-[11px] text-slate-300 bg-white/[0.03] rounded-lg p-2">
                      <ChevronRight size={13} className="mt-0.5 shrink-0" style={{ color: meta.color }} />
                      <span><span className="font-semibold" style={{ color: meta.color }}>Action:</span> {report.recommendation}</span>
                    </div>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </motion.div>
  )
}

export default function AgentConsole() {
  const { reports, hasRun, analyzing, setAnalyzing, mitigationApplied } = useNexus()
  const [active, setActive] = useState(0)

  // reset streaming sequence whenever a new analysis starts
  useEffect(() => {
    if (analyzing) setActive(0)
  }, [analyzing, reports, mitigationApplied])

  if (!hasRun || !reports) {
    return (
      <div className="w-[380px] shrink-0 glass border-l border-nexus-border h-full flex flex-col items-center justify-center text-center p-8">
        <div className="text-5xl mb-4 opacity-60">🛰️</div>
        <div className="text-lg font-bold text-slate-200 mb-1">Agent Swarm Standby</div>
        <div className="text-xs text-slate-500 leading-relaxed max-w-[240px]">
          7 specialized agents are ready. Configure a scenario and run the simulation to watch them analyze, collaborate, and stress-test the response plan in real time.
        </div>
        <div className="mt-5 grid grid-cols-2 gap-1.5">
          {AGENTS.map((a) => (
            <div key={a.id} className="flex items-center gap-1.5 text-[10px] text-slate-500 bg-nexus-panel2/50 rounded-lg px-2 py-1.5">
              <span>{a.icon}</span> {a.name}
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="w-[380px] shrink-0 glass border-l border-nexus-border h-full flex flex-col">
      <div className="px-4 py-3 border-b border-nexus-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldAlert size={16} className="text-nexus-accent" />
          <span className="text-sm font-bold text-white">Agent Reasoning Console</span>
        </div>
        <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${analyzing ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
          {analyzing ? 'LIVE' : 'CONSENSUS'}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {ORDER.map((id, i) => (
          <AgentCard
            key={id}
            report={reports[id]}
            started={i <= active}
            onDone={() => {
              setActive((cur) => {
                const next = Math.max(cur, i + 1)
                if (next > ORDER.length - 1) setAnalyzing(false)
                return next
              })
            }}
          />
        ))}
      </div>
    </div>
  )
}
