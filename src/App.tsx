import TopBar from './components/TopBar'
import ControlPanel from './components/ControlPanel'
import MapView from './components/MapView'
import AgentConsole from './components/AgentConsole'
import Timeline from './components/Timeline'

export default function App() {
  return (
    <div className="h-screen w-screen flex flex-col bg-nexus-bg grid-bg overflow-hidden">
      <TopBar />
      <div className="flex-1 flex min-h-0">
        <ControlPanel />
        <div className="flex-1 flex flex-col min-w-0 relative">
          <div className="flex-1 relative min-h-0">
            <MapView />
          </div>
          <Timeline />
        </div>
        <AgentConsole />
      </div>
    </div>
  )
}
