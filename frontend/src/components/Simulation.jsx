import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Activity, Play, Square, RadioTower, Cloud, MapPin } from 'lucide-react';

const Simulation = () => {
  const [data, setData] = useState([]);
  const [isSimulating, setIsSimulating] = useState(false);
  const [stats, setStats] = useState({ current: 0, high: 0, avg: 0 });
  
  const [cityName, setCityName] = useState('Mumbai');
  const [simulationProps, setSimulationProps] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let interval;
    if (isSimulating && simulationProps) {
      interval = setInterval(() => {
        const now = new Date();
        const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        
        const baseline = simulationProps.baseline_volume;
        // Traffic oscillation formula applying noise logic reflecting ~20% volatility around AI baseline 
        const timeVal = now.getTime() / 1000;
        const wave = (Math.sin(timeVal * 0.1) * (baseline * 0.15)) + (Math.cos(timeVal * 0.5) * (baseline * 0.05));
        const randomNoise = Math.random() * (baseline * 0.1) - (baseline * 0.05);
        const volume = Math.max(0, Math.round(baseline + wave + randomNoise));
        
        setData(prevData => {
          const newData = [...prevData, { time: timeString, volume: volume }];
          if (newData.length > 25) newData.shift(); // Keep last 25 points
          
          // Calculate running stats
          const vols = newData.map(d => d.volume);
          setStats({
            current: volume,
            high: Math.max(...vols),
            avg: Math.round(vols.reduce((a, b) => a + b, 0) / vols.length)
          });
          
          return newData;
        });
      }, 1500);
    }
    
    return () => clearInterval(interval);
  }, [isSimulating, simulationProps]);

  const toggleSimulation = async () => {
    if (isSimulating) {
      setIsSimulating(false);
      return;
    }

    setLoading(true);
    setError('');
    
    try {
      // Fetch Live City AI Baseline Data
      const response = await axios.post('http://localhost:8000/simulate-traffic', { city: cityName });
      const configData = response.data;
      
      setSimulationProps(configData);
      
      const now = new Date();
      setData([{
        time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        volume: configData.baseline_volume
      }]);
      
      setStats({ current: configData.baseline_volume, high: configData.baseline_volume, avg: configData.baseline_volume });
      setIsSimulating(true);
      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to ping live city metrics from AI Engine.');
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Controller Banner */}
      <div className="glass-card p-6 border-l-4 border-l-purple-500 overflow-hidden relative">
        <div className="absolute right-0 top-0 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none"></div>
        
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative z-10 w-full">
          <div className="flex-1">
            <h2 className="text-2xl font-bold flex items-center gap-3 text-slate-900 mb-2">
              <RadioTower className={`w-6 h-6 ${isSimulating ? 'text-purple-400 animate-pulse' : 'text-slate-500'}`} />
              Active Telemetry Stream
            </h2>
            <p className="text-slate-600 text-sm">Enter an Indian city to establish a live traffic link driven by real-world weather and AI forecasting models.</p>
            
            <div className="mt-4 flex items-center gap-3 w-full max-w-sm">
                <MapPin className="w-5 h-5 text-slate-600 shrink-0" />
                <input 
                  type="text" 
                  value={cityName}
                  disabled={isSimulating || loading}
                  onChange={(e) => setCityName(e.target.value)}
                  placeholder="e.g. Hyderabad"
                  className="premium-input text-sm py-2 disabled:opacity-50"
                  required
                />
            </div>
            {error && <p className="text-red-400 text-xs mt-2 font-bold">{error}</p>}
          </div>
          
          <button
            onClick={toggleSimulation}
            disabled={loading || !cityName.trim()}
            className={`px-8 py-3.5 rounded-xl font-bold flex items-center gap-3 transition-all duration-300 shadow-xl relative overflow-hidden group disabled:opacity-50 ${
              isSimulating 
                ? 'bg-rose-500/10 text-rose-400 border border-rose-500/50 hover:bg-rose-500/20 hover:shadow-rose-500/20' 
                : 'bg-slate-50 text-slate-900 hover:bg-slate-100 hover:shadow-slate-800/20 hover:-translate-y-0.5'
            }`}
          >
            {loading ? (
                 <svg className="animate-spin h-5 w-5 text-slate-900" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
            ) : isSimulating ? (
              <><Square className="w-5 h-5 fill-current" /> Terminate Stream</>
            ) : (
              <><Play className="w-5 h-5 fill-current" /> Establish Uplink</>
            )}
            
            {/* Button gloss effect */}
            {!isSimulating && <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:-translate-y-full transition-transform duration-500"></div>}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Left Side: Stats column */}
        <div className="lg:col-span-1 space-y-6">
          <div className="glass-card p-5">
            <h3 className="text-xs font-semibold text-slate-600 uppercase tracking-widest mb-1">Live Readout</h3>
            <div className="text-4xl font-black text-slate-900 flex items-center gap-2">
              {stats.current} <span className="text-lg text-slate-500 font-medium">v/hr</span>
            </div>
            {isSimulating && (
                <div className="mt-4 text-xs font-semibold text-emerald-400 flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-lg max-w-fit">
                    <Activity className="w-3 h-3 animate-pulse" /> NETWORK SECURED
                </div>
            )}
          </div>
          
          <div className="glass-card p-5">
            <h3 className="text-xs font-semibold text-slate-600 uppercase tracking-widest mb-1">AI Calculated Core Baseline</h3>
            <div className="text-3xl font-bold text-blue-400">
              {simulationProps ? simulationProps.baseline_volume : 0} <span className="text-sm text-slate-500 font-medium">v/hr</span>
            </div>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">Model average projected dynamically based on extracted local conditions.</p>
          </div>
          
          {simulationProps && (
            <div className="glass-card p-5 border-t-2 border-t-blue-500 animate-in fade-in zoom-in duration-500">
                <h3 className="text-xs font-semibold text-slate-600 uppercase tracking-widest mb-3 flex items-center gap-1.5"><Cloud className="w-3.5 h-3.5"/> Local Atmosphere</h3>
                <div className="flex justify-between items-center mb-1">
                    <span className="text-slate-700 text-sm font-medium">City Node</span>
                    <span className="text-slate-900 font-bold">{simulationProps.city}</span>
                </div>
                <div className="flex justify-between items-center mb-1">
                    <span className="text-slate-700 text-sm font-medium">Condition</span>
                    <span className="text-purple-400 font-semibold text-sm">{simulationProps.weather_condition}</span>
                </div>
                <div className="flex justify-between items-center">
                    <span className="text-slate-700 text-sm font-medium">Temperature</span>
                    <span className="text-rose-400 font-bold">{simulationProps.temperature}°C</span>
                </div>
            </div>
          )}
        </div>
        
        {/* Right Side: Graph */}
        <div className="lg:col-span-3 glass-card p-6 h-[500px] flex flex-col relative">
          
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-slate-900 font-bold tracking-wide">
                Flow Oscillations
                {isSimulating && <span className="ml-3 font-normal text-slate-600">({simulationProps?.city} Jurisdiction)</span>}
            </h3>
            <div className="flex items-center gap-2">
              <span className="relative flex h-3 w-3">
                {isSimulating && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-400 opacity-75"></span>}
                <span className={`relative inline-flex rounded-full h-3 w-3 ${isSimulating ? 'bg-purple-500' : 'bg-slate-600'}`}></span>
              </span>
              <span className="text-xs font-medium text-slate-600 uppercase tracking-wider">
                {isSimulating ? 'Receiving Packets' : 'Offline'}
              </span>
            </div>
          </div>
          
          <div className="flex-1 w-full bg-white/30 rounded-xl border border-slate-200/50 p-4">
            {data.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorVolume" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#a855f7" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#a855f7" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.5} />
                  <XAxis 
                    dataKey="time" 
                    tick={{fontSize: 11, fill: '#94a3b8'}} 
                    axisLine={false}
                    tickLine={false}
                    dy={10}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{fill: '#94a3b8'}}
                    domain={['auto', 'auto']} // Dynamically scale Y-Axis strictly to limits
                  />
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: '#0f172a', 
                      borderColor: '#e2e8f0',
                      borderRadius: '10px',
                      color: '#0f172a',
                      backdropFilter: 'blur(10px)'
                    }}
                    itemStyle={{ color: '#c084fc', fontWeight: 'bold' }}
                    labelStyle={{ color: '#94a3b8', marginBottom: '4px' }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="volume" 
                    stroke="#a855f7" 
                    strokeWidth={3} 
                    fillOpacity={1} 
                    fill="url(#colorVolume)" 
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center">
                <div className="text-center">
                  <Activity className="w-12 h-12 text-slate-700 mx-auto mb-4" />
                  <p className="text-slate-500 font-medium">Graph offline. Hit Establish Uplink.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Simulation;
