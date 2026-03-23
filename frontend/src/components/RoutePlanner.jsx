import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { MapContainer, TileLayer, GeoJSON, Marker, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Navigation2, Cloud, Crosshair, Zap, AlertTriangle, Wind, Thermometer, ShieldCheck } from 'lucide-react';
import L from 'leaflet';

// Remove the default hacky marker logic
// We will use native pure CSS HTML DivIcons for a premium look

const createPulseIcon = (color) => {
  return L.divIcon({
    className: 'custom-pulse-icon',
    html: `
      <div class="relative flex items-center justify-center w-8 h-8">
        <span class="animate-ping absolute inline-flex h-full w-full rounded-full opacity-60" style="background-color: ${color};"></span>
        <span class="relative inline-flex rounded-full h-4 w-4 border-2 border-white shadow-lg" style="background-color: ${color}; box-shadow: 0 0 10px ${color};"></span>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16]
  });
};

const sourceIcon = createPulseIcon('#3b82f6'); // Blue for Source
const destIcon = createPulseIcon('#a855f7');  // Purple for Target

// Create distinct icons for active incidents on the map
const createIncidentIcon = (color, type) => {
  return L.divIcon({
    className: 'custom-incident-icon',
    html: `
      <div class="relative flex items-center justify-center w-8 h-8 rounded-xl border border-white/20 shadow-2xl backdrop-blur-md transition-transform hover:scale-110" style="background-color: ${color}ee; box-shadow: 0 0 15px ${color};">
        <span class="text-slate-900 text-sm font-black animate-pulse">!</span>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16]
  });
};

// Helper component to recenter map smoothly
const RecenterMap = ({ bounds }) => {
  const map = useMap();
  useEffect(() => {
    if (bounds) {
      map.fitBounds(bounds, { padding: [50, 50], animate: true, duration: 1.5 });
    }
  }, [bounds, map]);
  return null;
};

const RoutePlanner = () => {
  const [formData, setFormData] = useState({
    source: '',
    destination: ''
  });
  
  const [routeData, setRouteData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Default map position (Center of India)
  const [mapCenter, setMapCenter] = useState([20.5937, 78.9629]); 
  const [mapZoom, setMapZoom] = useState(5);
  const [bounds, setBounds] = useState(null);

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const geocode = async (query) => {
    // We specifically append "India" to constraint queries to the subcontinent as requested
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query + ', India')}&format=json&limit=1`;
    const response = await axios.get(url);
    if (response.data && response.data.length > 0) {
      return { lat: parseFloat(response.data[0].lat), lon: parseFloat(response.data[0].lon) };
    }
    throw new Error(`Location not found: ${query}`);
  };

  const handleOptimize = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setRouteData(null);
    
    try {
      // 1. Geocode text inputs using OpenStreetMap Nominatim
      const sourceCoords = await geocode(formData.source);
      const destCoords = await geocode(formData.destination);

      // 2. Fetch routing, weather, and traffic models from FastAPI backend
      const response = await axios.post('http://localhost:8000/optimize-route', {
        source_lat: sourceCoords.lat,
        source_lon: sourceCoords.lon,
        dest_lat: destCoords.lat,
        dest_lon: destCoords.lon
      });
      
      const resData = response.data;
      
      // Calculate geometric bounds for the Map Recenter
      const boundObj = L.latLngBounds([sourceCoords.lat, sourceCoords.lon], [destCoords.lat, destCoords.lon]);
      
      setTimeout(() => {
        setRouteData({
          ...resData,
          sourceCoords,
          destCoords
        });
        setBounds(boundObj);
        setLoading(false);
      }, 500); // UI Polish Delay
      
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Error formulating optimized route.');
      setLoading(false);
    }
  };

  const getPathColor = (congestion) => {
    if (congestion === 'High') return '#ef4444'; // Red
    if (congestion === 'Medium') return '#eab308'; // Yellow
    return '#10b981'; // Green
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
      
      {/* Left Interface */}
      <div className="lg:col-span-4 space-y-6">
        
        {/* Planner Card */}
        <div className="glass-card p-6">
          <div className="glow-orb"></div>
          
          <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-slate-900 relative z-10">
            <Navigation2 className="w-5 h-5 text-purple-400" />
            AI Route Optimizer
          </h2>
          
          <form onSubmit={handleOptimize} className="space-y-5 relative z-10">
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" /> Source Origin (India)
              </label>
              <input 
                type="text" 
                name="source"
                placeholder="e.g. Connaught Place, New Delhi"
                value={formData.source}
                onChange={handleInputChange}
                className="premium-input text-sm"
                required
              />
            </div>
            
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5" /> Target Destination
              </label>
              <input 
                type="text" 
                name="destination"
                placeholder="e.g. Cyber Hub, Gurugram"
                value={formData.destination}
                onChange={handleInputChange}
                className="premium-input text-sm"
                required
              />
            </div>
            
            <button 
              type="submit" 
              disabled={loading || !formData.source || !formData.destination}
              className="w-full bg-blue-900 hover:bg-blue-800 text-white font-semibold rounded-xl px-6 py-3 shadow-lg shadow-blue-900/40 transform hover:-translate-y-1 transition-all duration-300 flex justify-center items-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Calculating AI Path...
                </>
              ) : (
                <>
                  <Zap className="w-5 h-5" /> Generate Route
                </>
              )}
            </button>
          </form>

          {error && (
            <div className="mt-5 bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-xl text-sm flex items-start gap-3 animate-in slide-in-from-top-2">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <p>{error}</p>
            </div>
          )}
        </div>

        {/* Results Metrics Card */}
        {routeData && (
          <div className="glass-card p-6 border-t-4 border-t-purple-500 animate-in slide-in-from-bottom-4 duration-500">
            <h3 className="text-sm font-semibold text-slate-600 uppercase tracking-widest mb-4">Itinerary Intelligence</h3>
            
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-4 border-b border-slate-200/50">
                <div className="text-slate-700">Distance Trajectory</div>
                <div className="text-slate-900 font-bold text-lg">{routeData.distance_km} <span className="text-sm font-normal text-slate-600">km</span></div>
              </div>
              
              <div className="flex items-center justify-between pb-4 border-b border-slate-200/50">
                <div className="text-slate-700">Minimum ETA</div>
                <div className="text-slate-900 font-bold text-lg">{routeData.duration_min} <span className="text-sm font-normal text-slate-600">mins</span></div>
              </div>

              <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200">
                <div className="flex justify-between items-center mb-2">
                  <div className="text-xs font-semibold text-slate-600 uppercase tracking-widest flex items-center gap-1.5"><Cloud className="w-3.5 h-3.5"/> Destination Weather</div>
                  <div className="text-blue-400 font-bold bg-blue-500/10 px-2 py-0.5 rounded text-xs">{routeData.weather.condition}</div>
                </div>
                <div className="flex justify-between pt-2">
                  <div className="flex items-center gap-2"><Thermometer className="w-4 h-4 text-rose-400"/> <span className="text-slate-900 font-semibold">{routeData.weather.temperature}°C</span></div>
                  <div className="flex items-center gap-2"><Wind className="w-4 h-4 text-cyan-400"/> <span className="text-slate-900 font-semibold">{routeData.weather.windspeed} km/h</span></div>
                </div>
              </div>

              {/* Incidents Sidebar Box */}
              {routeData.incidents && routeData.incidents.length > 0 && (
                <div className="bg-slate-50/80 p-4 rounded-xl border border-rose-500/30 shadow-[0_0_15px_rgba(244,63,94,0.1)]">
                  <div className="text-xs font-semibold text-rose-400 uppercase tracking-widest flex items-center gap-1.5 mb-3">
                    <AlertTriangle className="w-3.5 h-3.5 animate-pulse" /> Live Route Hazards
                  </div>
                  <div className="space-y-3">
                    {routeData.incidents.map((inc, i) => (
                      <div key={i} className="flex items-start gap-2 border-l-2 pl-3" style={{ borderLeftColor: inc.color }}>
                        <div>
                          <p className="text-slate-700 text-xs font-bold uppercase tracking-wider mb-1" style={{ color: inc.color }}>{inc.type}</p>
                          <p className="text-slate-600 text-xs leading-relaxed">{inc.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200">
                <div className="text-xs font-semibold text-slate-600 uppercase tracking-widest flex items-center gap-1.5 mb-2"><ShieldCheck className="w-3.5 h-3.5"/> ML Congestion Index</div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-900 font-bold text-xl">{routeData.traffic_prediction.hybrid_volume} <span className="text-xs font-normal text-slate-600">vehs/hr</span></span>
                  <span className={`px-2 py-1 rounded text-xs font-bold ${
                    routeData.traffic_prediction.congestion_level === 'High' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 
                    routeData.traffic_prediction.congestion_level === 'Medium' ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' : 
                    'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  }`}>
                    {routeData.traffic_prediction.congestion_level} Traffic
                  </span>
                </div>
              </div>
              
            </div>
          </div>
        )}
      </div>

      {/* Right Interface: Map */}
      <div className="lg:col-span-8 glass-card overflow-hidden h-[600px] border-2 border-slate-200/80 shadow-[0_0_40px_rgba(0,0,0,0.5)] rounded-2xl relative z-0 group">
        
        {/* Decorative inner glow for the map frame */}
        <div className="absolute inset-0 border-[4px] border-transparent group-hover:border-slate-200/30 transition-all duration-500 rounded-xl z-50 pointer-events-none"></div>

        <MapContainer 
          center={mapCenter} 
          zoom={mapZoom} 
          style={{ height: '100%', width: '100%', background: '#0f172a' }} 
          zoomControl={false}
        >
          {/* HIGH DEFINITION GOOGLE SATELLITE HYBRID TILES */}
          <TileLayer
            url="https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
            attribution="&copy; Google Maps Satellite Imagery"
            maxZoom={20}
          />
          
          {routeData && (
            <>
              <RecenterMap bounds={bounds} />
              
              <Marker position={[routeData.sourceCoords.lat, routeData.sourceCoords.lon]} icon={sourceIcon}>
                <Popup className="premium-popup">
                  <div className="font-bold text-blue-500 bg-white px-3 py-1 rounded">Origin: {formData.source}</div>
                </Popup>
              </Marker>
              
              <Marker position={[routeData.destCoords.lat, routeData.destCoords.lon]} icon={destIcon}>
                <Popup className="premium-popup">
                  <div className="font-bold text-purple-500 bg-white px-3 py-1 rounded">Destination: {formData.destination}</div>
                </Popup>
              </Marker>
              
              {/* Routing Path with Glowing Filter Effect */}
              <GeoJSON 
                key={routeData.distance_km} 
                data={routeData.route_geometry} 
                style={() => ({
                  color: getPathColor(routeData.traffic_prediction.congestion_level),
                  weight: 8,
                  opacity: 0.9,
                  lineCap: 'round',
                  lineJoin: 'round',
                  className: 'path-glow',
                  dashArray: routeData.traffic_prediction.congestion_level === 'High' ? '12 12' : null
                })}
              />
              {/* Incident Plotting across GeoJSON overlay */}
              {routeData.incidents && routeData.incidents.map((incident, idx) => (
                <Marker 
                  key={`incident-${idx}`} 
                  position={[incident.lat, incident.lon]} 
                  icon={createIncidentIcon(incident.color, incident.type)}
                  zIndexOffset={100}
                >
                  <Popup className="premium-popup">
                    <div className="bg-white px-4 py-3 rounded-lg border border-slate-200 shadow-2xl min-w-[200px]">
                      <div className="font-black tracking-widest text-[10px] mb-2 uppercase" style={{ color: incident.color }}>{incident.type} Detected</div>
                      <div className="text-slate-700 text-xs leading-relaxed font-medium">{incident.description}</div>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </>
          )}
        </MapContainer>
        
        {/* Professional Overlay Badges */}
        <div className="absolute top-4 right-4 z-[400] bg-[#0B1120]/90 backdrop-blur-md border border-slate-300/50 px-5 py-3 rounded-2xl flex items-center gap-4 shadow-2xl">
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded-full bg-emerald-500 border-2 border-slate-200 shadow-[0_0_12px_rgba(16,185,129,0.9)]"></span>
            <span className="text-xs font-bold text-slate-900 tracking-wide uppercase">Clear</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded-full bg-yellow-500 border-2 border-slate-200 shadow-[0_0_12px_rgba(234,179,8,0.9)]"></span>
            <span className="text-xs font-bold text-slate-900 tracking-wide uppercase">Moderate</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded-full bg-red-500 border-2 border-slate-200 shadow-[0_0_12px_rgba(239,68,68,0.9)] animate-pulse"></span>
            <span className="text-xs font-bold text-slate-900 tracking-wide uppercase">Severe</span>
          </div>
        </div>
      </div>
    
    </div>
  );
};

export default RoutePlanner;
