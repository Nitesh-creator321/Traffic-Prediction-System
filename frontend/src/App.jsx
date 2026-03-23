import React, { useState } from 'react';
import Dashboard from './components/Dashboard';
import Simulation from './components/Simulation';
import RoutePlanner from './components/RoutePlanner';
import { Activity, Radio, Map as MapIcon, Menu } from 'lucide-react';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden text-slate-800">
      
      {/* Decorative top gradient line */}
      <div className="h-1 w-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 absolute top-0 z-50"></div>

      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3 group cursor-pointer">
            <div className="bg-gradient-to-br from-blue-500 to-indigo-600 p-2.5 rounded-xl shadow-lg shadow-blue-500/20 group-hover:shadow-blue-500/40 transition-shadow">
              <Activity className="w-6 h-6 text-slate-900" />
            </div>
            <div>
              <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-slate-900 to-slate-600">
                Nexus Traffic AI
              </h1>
              <div className="text-xs font-medium text-blue-400 tracking-wider uppercase">
                Hybrid Predictive Engine
              </div>
            </div>
          </div>

          <div className="hidden md:flex items-center bg-slate-50/80 p-1.5 rounded-2xl border border-slate-200/50 shadow-inner">
            <button 
              onClick={() => setActiveTab('dashboard')}
              className={`px-6 py-2 rounded-xl text-sm font-semibold transition-all duration-300 ${
                activeTab === 'dashboard' 
                  ? 'bg-slate-50 text-slate-900 shadow-md shadow-slate-800/20' 
                  : 'text-slate-600 hover:text-slate-800 hover:bg-slate-100/50'
              }`}
            >
              Intelligence Hub
            </button>
            <button 
              onClick={() => setActiveTab('simulation')}
              className={`px-6 py-2 rounded-xl text-sm font-semibold transition-all duration-300 flex items-center gap-2 ${
                activeTab === 'simulation' 
                  ? 'bg-slate-50 text-slate-900 shadow-md shadow-slate-800/20' 
                  : 'text-slate-600 hover:text-slate-800 hover:bg-slate-100/50'
              }`}
            >
              <Radio className={`w-4 h-4 ${activeTab === 'simulation' ? 'text-red-400 animate-pulse' : ''}`} />
              Live Simulation
            </button>
            <button 
              onClick={() => setActiveTab('route_planner')}
              className={`px-6 py-2 rounded-xl text-sm font-semibold transition-all duration-300 flex items-center gap-2 ${
                activeTab === 'route_planner' 
                  ? 'bg-slate-50 text-slate-900 shadow-md shadow-slate-800/20' 
                  : 'text-slate-600 hover:text-slate-800 hover:bg-slate-100/50'
              }`}
            >
              <MapIcon className="w-4 h-4" />
              Route Optimizer
            </button>
          </div>
          
          <div className="md:hidden">
            <Menu className="w-6 h-6 text-slate-600" />
          </div>
        </div>
      </header>
      
      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Subtle professional glow effect behind main content */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-slate-300/20 blur-[120px] rounded-[100%] pointer-events-none -z-10"></div>
        
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-700 h-full">
          {activeTab === 'dashboard' ? <Dashboard /> : activeTab === 'simulation' ? <Simulation /> : <RoutePlanner />}
        </div>
      </main>
    </div>
  );
}

export default App;
