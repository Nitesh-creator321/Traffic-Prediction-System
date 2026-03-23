import React, { useState } from 'react';
import axios from 'axios';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { MapPin, Navigation, Calendar, Clock, Activity, Cloud, AlertTriangle, ShieldCheck, Route, Info } from 'lucide-react';

const Dashboard = () => {
  const [formData, setFormData] = useState({
    source: '',
    destination: '',
    date: new Date().toISOString().split('T')[0],
    time: '08:00'
  });

  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handlePredict = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await axios.post('http://localhost:8000/analyze-journey', {
        source: formData.source,
        destination: formData.destination,
        date_str: formData.date,
        time_str: formData.time
      });
      setPrediction(response.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to analyze journey parameters.');
    } finally {
      setLoading(false);
    }
  };

  const chartData = prediction ? Object.keys(prediction.models_predictions).map(key => ({
    name: key.replace('LinearRegression', 'LR').replace('RandomForest', 'RF').replace('ExtraTrees', 'ET'),
    volume: Math.round(prediction.models_predictions[key]),
  })) : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">

      {/* LEFT COLUMN: Input Form */}
      <div className="lg:col-span-4 space-y-6 flex flex-col h-full">
        
        <div className="glass-card p-6 flex-1 flex flex-col relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2"></div>
          
          <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-slate-900 relative z-10">
            <Route className="w-5 h-5 text-blue-400" />
            Journey Parameters
          </h2>
          
          <form onSubmit={handlePredict} className="space-y-5 flex-1 relative z-10">
            
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> Source Origin</label>
                <input 
                  type="text" 
                  name="source" 
                  value={formData.source} 
                  onChange={handleInputChange} 
                  placeholder="e.g. MG Road, Bangalore"
                  className="premium-input text-sm py-2.5" 
                  required 
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2 flex items-center gap-1.5"><Navigation className="w-3.5 h-3.5" /> Destination</label>
                <input 
                  type="text" 
                  name="destination" 
                  value={formData.destination} 
                  onChange={handleInputChange} 
                  placeholder="e.g. Electronic City"
                  className="premium-input text-sm py-2.5" 
                  required 
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Date</label>
                <input 
                  type="date" 
                  name="date" 
                  value={formData.date} 
                  onChange={handleInputChange} 
                  className="premium-input text-sm py-2.5" 
                  required 
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Time</label>
                <input 
                  type="time" 
                  name="time" 
                  value={formData.time} 
                  onChange={handleInputChange} 
                  className="premium-input text-sm py-2.5" 
                  required 
                />
              </div>
            </div>

            <button 
              type="submit" 
              disabled={loading || !formData.source || !formData.destination}
              className="w-full mt-6 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-xl px-6 py-3.5 shadow-lg shadow-blue-700/40 transform hover:-translate-y-1 transition-all duration-300 flex justify-center items-center gap-2 group disabled:opacity-50"
            >
              {loading ? (
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
              ) : (
                <><Activity className="w-5 h-5 group-hover:scale-110 transition-transform" /> Execute Analysis</>
              )}
            </button>
          </form>

          {error && <div className="mt-4 text-red-400 text-sm font-semibold bg-red-400/10 p-3 rounded-xl border border-red-400/20">{error}</div>}
        </div>
      </div>

      {/* RIGHT COLUMN: Results & Visualizations */}
      <div className="lg:col-span-8 glass-card border flex items-center justify-center p-8 relative overflow-hidden shadow-2xl min-h-[500px]">
        {prediction ? (
          <div className="w-full h-full flex flex-col animate-in fade-in zoom-in-95 duration-500">
            <div className="flex justify-between items-start mb-8">
              <div>
                <h3 className="text-3xl font-black text-slate-900 mb-2 flex items-end gap-3 tracking-tight">
                  {Math.round(prediction.hybrid_prediction)}
                  <span className="text-lg text-slate-600 font-medium mb-1">veh/hr projected</span>
                </h3>
                <div className="flex items-center gap-4">
                  <span className={`px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider ${
                    prediction.congestion_level === 'High' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 
                    prediction.congestion_level === 'Medium' ? 'bg-yellow-500/20 text-yellow-500 border border-yellow-500/30' : 
                    'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  }`}>
                    {prediction.congestion_level} Congestion
                  </span>
                  <span className="text-sm font-medium text-slate-700 bg-slate-50 px-3 py-1 rounded-md border border-slate-200">
                    {prediction.distance_km} km • ~{prediction.duration_min} mins
                  </span>
                </div>
              </div>
              
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col items-center shadow-lg w-32 border-b-4 border-b-blue-500">
                <Cloud className={`w-8 h-8 mb-2 ${prediction.weather.condition === 'Rainy' ? 'text-blue-400' : 'text-amber-400'}`} />
                <span className="text-xs font-bold text-slate-700 uppercase">{prediction.weather.condition}</span>
                <span className="text-xl font-black text-slate-900">{prediction.weather.temperature}°C</span>
              </div>
            </div>

            {/* Incidents Box */}
            <div className="mb-8">
              <h4 className="text-sm font-semibold text-slate-600 uppercase tracking-widest mb-3 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" /> Live Incidents On Path
              </h4>
              <div className="bg-white/50 rounded-xl border border-slate-200 p-4 space-y-3">
                {prediction.incidents.map((inc, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <Info className={`w-5 h-5 mt-0.5 shrink-0 ${inc.includes('Clear') ? 'text-emerald-400' : 'text-amber-400'}`} />
                    <p className="text-slate-700 text-sm leading-relaxed">{inc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex-1 bg-white/30 rounded-2xl border border-slate-200/50 p-6">
              <h4 className="text-sm font-semibold text-slate-600 uppercase tracking-widest mb-6 text-center">Ensemble ML Model Voting Dist.</h4>
              <ResponsiveContainer width="100%" height="100%" minHeight={200}>
                <BarChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" />
                  <XAxis dataKey="name" tick={{fontSize: 12, fill: '#94a3b8'}} axisLine={false} tickLine={false} dy={10} />
                  <YAxis tick={{fontSize: 12, fill: '#94a3b8'}} axisLine={false} tickLine={false} />
                  <Tooltip 
                    cursor={{fill: '#1e293b', opacity: 0.5}}
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#e2e8f0', borderRadius: '8px', color: '#0f172a' }}
                  />
                  <Bar dataKey="volume" radius={[6, 6, 0, 0]} animationDuration={1500}>
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={index === chartData.length - 1 ? '#3b82f6' : '#94a3b8'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            
          </div>
        ) : (
          <div className="flex flex-col items-center text-center max-w-sm relative z-10 animate-pulse">
            <div className="w-24 h-24 mb-6 rounded-3xl bg-slate-50 border border-slate-200 flex items-center justify-center relative shadow-2xl">
              <Route className="w-10 h-10 text-blue-400 relative z-10" />
            </div>
            <h3 className="text-2xl font-bold text-slate-900 mb-2">Awaiting Journey Coordinates</h3>
            <p className="text-slate-600 text-sm leading-relaxed">Input your full origin, destination, date, and temporal details. The Hybrid AI will calculate real-world parameters.</p>
          </div>
        )}
      </div>

    </div>
  );
};

export default Dashboard;
