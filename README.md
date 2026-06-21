# 🛰️ Nexus — AI Crisis Intelligence Digital Twin

> **A living digital twin of a city where a swarm of specialized AI agents simulate, debate, and stress-test disaster response plans *before* the disaster happens.**

Nexus ingests (or simulates) real-world signals — population density, infrastructure, road networks, elevation, emergency resources — into a **digital twin of Austin, TX**. You spin up a crisis scenario (flood, wildfire, crowd surge, grid cascade), and Nexus:

1. **Simulates** how the hazard propagates across the city hour-by-hour (cellular spread over a zone graph, modulated by elevation, wind, and per-zone susceptibility).
2. **Routes** every displaced resident to shelters via Dijkstra over the road network and detects **evacuation bottlenecks** before they form.
3. **Deploys** a swarm of **7 specialized AI agents** that analyze the scenario in parallel and stream their reasoning live.
4. **Stress-tests** the resulting plan with an adversarial **Critic agent** that finds second-order failures — then re-optimizes the plan on one click.

> ⚠️ **Safety positioning:** Nexus does **not** replace emergency services, first responders, or official safety procedures. It is an AI-assisted *preparedness, simulation, planning, and communication* tool.

---

## 🧠 The Agent Swarm

| Agent | Role | What it does |
|-------|------|--------------|
| 🛰️ **Sentinel** | Risk Assessment | Ranks vulnerable zones, models exposure, sets alert level |
| 🏗️ **Atlas** | Infrastructure Impact | Predicts facility outages + cascading failures |
| 🧭 **Pathfinder** | Evacuation Planning | Routes evacuees, finds saturating corridors |
| 🚑 **Quartermaster** | Resource Allocation | Greedy nearest-unit dispatch, flags coverage gaps |
| 📡 **Herald** | Emergency Comms | Drafts audience-targeted alerts (residents/staff/medical/security) |
| ♻️ **Phoenix** | Recovery Planning | Sequences 72h restoration to minimize time-to-normal |
| ⚔️ **Adversary** | Critic / Stress-Test | **Attacks** the other agents' plans, exposes flaws, proposes fixes |

The **Critic loop** is the differentiator: most projects stop at "the AI made a plan." Nexus makes a plan, then an adversarial agent tears it apart ("Route 35 saturates at h+6 but it's the only link to a hospital zone") and the user applies the fix to watch the plan re-optimize.

---

## ✨ Why it stands out (judging criteria)

- **Innovation (30%)** — Multi-agent *adversarial* crisis war-gaming on a live digital twin. The Critic that refutes its own teammates is rare.
- **Technical Complexity (25%)** — Real cellular hazard-propagation model, Dijkstra evacuation routing, bottleneck/capacity analysis, greedy resource allocation, agent orchestration with a mitigation re-optimization loop.
- **Real-World Impact (20%)** — Directly maps to FEMA/city EOC preparedness workflows; campus & venue safety planning.
- **UI/UX (15%)** — Cinematic dark command-center: animated hazard spread, streaming agent reasoning, 24h timeline scrubber, live KPI counters.
- **Presentation (10%)** — One-click demo presets; the "Critic finds the fatal flaw → fix → re-optimize" beat is a guaranteed wow moment.

---

## 🚀 Run it

```bash
npm install
npm run dev        # → http://localhost:5173
```

**Demo flow (90s):** Click **Memorial Day Flood** preset → watch the flood spread from the waterfront across the map → 7 agents stream their analysis → KPIs count up → evacuation routes draw (red = bottleneck) → scrub the 24h timeline → read the **Critic's** challenges → click **Apply Critic Fixes → Re-optimize** → bottlenecks clear.

---

## 🏗️ Architecture

```
React + Vite + TS  ─┬─ Leaflet (CARTO dark)  → digital-twin map
                    ├─ Framer Motion          → cinematic UI
                    └─ Zustand                → state

src/engine/simulation.ts  → hazard propagation · Dijkstra routing · bottlenecks · dispatch
src/engine/agents.ts      → 7 agent analyses · adversarial Critic · synthesis/threat scoring
src/data/austin.ts        → 14-zone Austin digital twin (pop, elevation, infra, road graph)
```

**Pluggable LLM:** the agent layer is a clean `runAgents(city, result)` interface. The deterministic reasoning engine is the demo-reliable default (no API key, works offline); swapping in Claude (`claude-opus-4-8`) per-agent is a drop-in upgrade — each agent's structured `result` + role prompt → live LLM reasoning.

## 🛠️ Tech
React 18 · TypeScript · Vite · TailwindCSS · Leaflet · Framer Motion · Zustand · Recharts
