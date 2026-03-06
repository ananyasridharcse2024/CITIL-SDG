import { useEffect, useState } from 'react';
import { useStore } from './store';
import { Network, Plus, LayoutDashboard, Map, Settings2, Trash2 } from 'lucide-react';
import Dashboard from './components/Dashboard.tsx';
import TopologyEditor from './components/TopologyEditor.tsx';
import SiteSelection from './components/SiteSelection.tsx';

function App() {
  const { fetchBuildings, buildings, currentBuilding, selectBuilding, deleteBuilding } = useStore();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'editor'>('editor');
  const [showSiteWizard, setShowSiteWizard] = useState(false);

  useEffect(() => {
    fetchBuildings();
  }, []);

  useEffect(() => {
    fetchBuildings();
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navigation */}
      <nav className="glass-panel rounded-none border-t-0 border-l-0 border-r-0 border-b-white/10 px-6 py-4 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="bg-primary/20 p-2 rounded-lg text-primary">
            <Network className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-emerald-400">
              WiFi Planner AI
            </h1>
            <p className="text-xs text-slate-400">Infrastructure Monitoring System</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={() => setShowSiteWizard(true)}
            className="btn-primary px-4 shadow-lg shadow-primary/20 flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>New Project</span>
          </button>

          {buildings.length > 0 && (
            <div className="flex items-center gap-2">
              <select
                className="input-field max-w-[200px] cursor-pointer"
                value={currentBuilding?.id || ''}
                onChange={(e) => selectBuilding(Number(e.target.value))}
              >
                <option value="" disabled>Select Building</option>
                {buildings.map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
              {currentBuilding && (
                <button
                  onClick={() => {
                    if (window.confirm("Are you sure you want to delete this building? This action cannot be undone.")) {
                      deleteBuilding(currentBuilding.id);
                    }
                  }}
                  className="p-2 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors border border-transparent hover:border-red-500/30"
                  title="Delete Building"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              )}
            </div>
          )}
        </div>
      </nav>

      {/* Main Content Areas */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="w-20 glass-panel rounded-none border-y-0 border-l-0 flex flex-col items-center py-6 gap-6">
          <button
            onClick={() => setActiveTab('editor')}
            className={`p-3 rounded-xl transition-all ${activeTab === 'editor' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
            title="Topology Editor"
          >
            <Map className="w-6 h-6" />
          </button>
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`p-3 rounded-xl transition-all ${activeTab === 'dashboard' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
            title="Monitoring Dashboard"
          >
            <LayoutDashboard className="w-6 h-6" />
          </button>
          <button
            className="p-3 rounded-xl transition-all text-slate-400 hover:text-white hover:bg-white/5 mt-auto"
            title="Settings"
          >
            <Settings2 className="w-6 h-6" />
          </button>
        </aside>

        {/* Dynamic View */}
        <main className="flex-1 overflow-auto bg-background/50 relative">
          {showSiteWizard ? (
            <SiteSelection onComplete={() => setShowSiteWizard(false)} />
          ) : !currentBuilding ? (
            <div className="absolute inset-0 flex items-center justify-center flex-col gap-4">
              <div className="w-24 h-24 rounded-full bg-surfaceHighlight flex items-center justify-center">
                <Map className="w-12 h-12 text-slate-500" />
              </div>
              <h2 className="text-2xl font-semibold text-slate-300">No Building Selected</h2>
              <p className="text-slate-500">Create a new building or select an existing one to begin planning.</p>
            </div>
          ) : (
            activeTab === 'editor' ? <TopologyEditor /> : <Dashboard />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
