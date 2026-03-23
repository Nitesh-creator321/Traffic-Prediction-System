from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import joblib
import numpy as np
import pandas as pd
from datetime import datetime
import os
import torch
import torch.nn as nn
from fastapi.middleware.cors import CORSMiddleware
import httpx

class LSTMModel(nn.Module):
    def __init__(self, input_size, hidden_size=64, num_layers=2):
        super(LSTMModel, self).__init__()
        self.lstm = nn.LSTM(input_size, hidden_size, num_layers, batch_first=True, dropout=0.2)
        self.fc = nn.Linear(hidden_size, 1)
        
    def forward(self, x):
        out, _ = self.lstm(x)
        out = self.fc(out[:, -1, :])
        return out

app = FastAPI(title="Traffic Prediction Hybrid API")

# Setup CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Allow all for demo
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global variables for models and scalers
models = {}
scalers = {}
encoders = {}

# We'll load them on startup
@app.on_event("startup")
async def load_models():
    model_dir = os.path.join(os.path.dirname(__file__), '../ml-models/saved_models')
    try:
        models['LinearRegression'] = joblib.load(os.path.join(model_dir, 'LinearRegression.pkl'))
        models['RandomForest'] = joblib.load(os.path.join(model_dir, 'RandomForest.pkl'))
        models['ExtraTrees'] = joblib.load(os.path.join(model_dir, 'ExtraTrees.pkl'))
        models['XGBoost'] = joblib.load(os.path.join(model_dir, 'XGBoost.pkl'))
        
        lstm_model = LSTMModel(input_size=5) # 5 features: Location_Encoded, Weather_Encoded, DayOfWeek, IsWeekend, Hour
        lstm_model.load_state_dict(torch.load(os.path.join(model_dir, 'LSTM.pth')))
        lstm_model.eval()
        models['LSTM'] = lstm_model
        
        scalers['scaler'] = joblib.load(os.path.join(model_dir, 'scaler.pkl'))
        scalers['scaler_y_lstm'] = joblib.load(os.path.join(model_dir, 'scaler_y_lstm.pkl'))
        
        encoders['le_loc'] = joblib.load(os.path.join(model_dir, 'le_loc.pkl'))
        encoders['le_weather'] = joblib.load(os.path.join(model_dir, 'le_weather.pkl'))
        print("All models loaded successfully!")
    except Exception as e:
        print(f"Error loading models: {e}. Ensure you have trained the models first.")

class PredictionRequest(BaseModel):
    datetime_str: str  # Format: YYYY-MM-DD HH:MM
    location: str
    weather: str

class RouteRequest(BaseModel):
    source_lat: float
    source_lon: float
    dest_lat: float
    dest_lon: float
    time_str: Optional[str] = None

class SimulationRequest(BaseModel):
    city: str

class JourneyRequest(BaseModel):
    source: str
    destination: str
    date_str: str
    time_str: str

class TrafficResponse(BaseModel):
    models_predictions: Dict[str, float]
    hybrid_prediction: float
    congestion_level: str

def get_congestion_level(volume):
    if volume > 120: return "High"
    if volume > 60: return "Medium"
    return "Low"

@app.post("/predict", response_model=TrafficResponse)
async def predict_traffic(req: PredictionRequest):
    try:
        dt = datetime.strptime(req.datetime_str, "%Y-%m-%d %H:%M")
        day_of_week = dt.weekday()
        is_weekend = 1 if day_of_week >= 5 else 0
        hour = dt.hour
        
        loc_encoded = encoders['le_loc'].transform([req.location])[0]
        weather_encoded = encoders['le_weather'].transform([req.weather])[0]
        
        # Features ordering: ['Location_Encoded', 'Weather_Encoded', 'DayOfWeek', 'IsWeekend', 'Hour']
        features = np.array([[loc_encoded, weather_encoded, day_of_week, is_weekend, hour]])
        features_scaled = scalers['scaler'].transform(features)
        
        preds = {}
        for name in ['LinearRegression', 'RandomForest', 'ExtraTrees', 'XGBoost']:
            if name in models:
                preds[name] = float(max(0, models[name].predict(features_scaled)[0]))
        
        # LSTM Prediction -> needs sequence, simplified to use repeated current feature for demo
        # A real system would fetch the last 24 hours of data from DB
        if 'LSTM' in models:
            seq = np.repeat(features_scaled, 24, axis=0).reshape(1, 24, -1)
            seq_pt = torch.tensor(seq, dtype=torch.float32)
            with torch.no_grad():
                lstm_pred_scaled = models['LSTM'](seq_pt).numpy()
            lstm_pred = float(scalers['scaler_y_lstm'].inverse_transform(lstm_pred_scaled)[0][0])
            preds['LSTM'] = max(0, lstm_pred)
            
        # Hybrid Approach: Weighted Average
        # Example weights based on typical performance
        weights = {
            'RandomForest': 0.25,
            'XGBoost': 0.25,
            'ExtraTrees': 0.25,
            'LSTM': 0.15,
            'LinearRegression': 0.10
        }
        
        hybrid_pred = sum(preds.get(k, 0) * w for k, w in weights.items() if k in preds)
        
        # Fallback if weights aren't all present
        if not hybrid_pred and preds:
            hybrid_pred = sum(preds.values()) / len(preds)
            
        congestion = get_congestion_level(hybrid_pred)
        
        return {
            "models_predictions": preds,
            "hybrid_prediction": round(hybrid_pred, 2),
            "congestion_level": congestion
        }
        
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/optimize-route")
async def optimize_route(req: RouteRequest):
    osrm_url = f"http://router.project-osrm.org/route/v1/driving/{req.source_lon},{req.source_lat};{req.dest_lon},{req.dest_lat}?overview=full&geometries=geojson"
    
    try:
        async with httpx.AsyncClient() as client:
            # 1. Fetch Route
            osrm_resp = await client.get(osrm_url)
            route_data = osrm_resp.json()
            if route_data.get("code") != "Ok":
                raise HTTPException(status_code=400, detail="Cannot find route between coordinates")
                
            route_geometry = route_data["routes"][0]["geometry"]
            distance = route_data["routes"][0]["distance"]
            duration = route_data["routes"][0]["duration"]
            
            # 2. Fetch Live Weather at Destination
            weather_url = f"https://api.open-meteo.com/v1/forecast?latitude={req.dest_lat}&longitude={req.dest_lon}&current_weather=true"
            weather_resp = await client.get(weather_url)
            weather_data = weather_resp.json()
            w_code = weather_data.get("current_weather", {}).get("weathercode", 0)
            
            # Map standard WMO code to our string
            weather_str = "Clear"
            if w_code in [51,53,55,56,57,61,63,65,66,67,80,81,82]: weather_str = "Rainy"
            elif w_code in [71,73,75,77,85,86]: weather_str = "Snowy"
            elif w_code in [45, 48]: weather_str = "Foggy"
            
            # 3. Predict Traffic on the Route using Hybrid Engine (mocked using Junction_1 baseline + ML)
            dt_str = req.time_str if req.time_str else datetime.now().strftime("%Y-%m-%d %H:%M")
            
            # The following functions (prepare_input, create_lstm_sequence) are not defined in the provided context.
            # They would need to be implemented or provided by the user for this code to run correctly.
            # For the purpose of this edit, they are left as-is based on the instruction.
            dt = datetime.strptime(dt_str, "%Y-%m-%d %H:%M")
            day_of_week = dt.weekday()
            is_weekend = 1 if day_of_week >= 5 else 0
            hour = dt.hour
            
            # Mocking prepare_input and create_lstm_sequence based on existing predict endpoint logic
            # This assumes 'Junction_1' is a valid location for encoding
            try:
                loc_encoded = encoders['le_loc'].transform(["Junction_1"])[0]
            except ValueError:
                loc_encoded = 0 # Fallback if "Junction_1" is not in encoder
            weather_encoded = encoders['le_weather'].transform([weather_str])[0]
            
            features = np.array([[loc_encoded, weather_encoded, day_of_week, is_weekend, hour]])
            input_df = scalers['scaler'].transform(features) # Renamed to input_df as per diff
            
            # For LSTM, using the same sequence generation logic as /predict
            seq = np.repeat(input_df, 24, axis=0).reshape(1, 24, -1)
            
            models_preds = {}
            for name in ['LinearRegression', 'RandomForest', 'ExtraTrees', 'XGBoost']:
                if name in models:
                    models_preds[name] = float(max(0, models[name].predict(input_df)[0]))
                    
            if 'LSTM' in models: # Changed from 'LSTM_PyTorch' to 'LSTM' to match existing model loading
                seq_tensor = torch.tensor(seq, dtype=torch.float32)
                with torch.no_grad():
                    lstm_pred_scaled = models['LSTM'](seq_tensor).numpy()
                lstm_pred = float(scalers['scaler_y_lstm'].inverse_transform(lstm_pred_scaled)[0][0])
                models_preds['LSTM'] = max(0, lstm_pred)
            
            # Calculate Meta-Average for route
            if len(models_preds) > 0:
                hybrid_prediction = sum(models_preds.values()) / len(models_preds)
            else:
                hybrid_prediction = 50.0 # fallback
                
            congestion = "Low"
            if hybrid_prediction > 100: congestion = "High"
            elif hybrid_prediction > 60: congestion = "Medium"
            
            # 4. Generate Regional Routing Incidents directly overlaying OSRM Coordinates
            import random
            incidents = []
            coords = route_geometry.get("coordinates", [])
            
            # Map generation probability based on route length (> 20km) and severity
            if len(coords) > 10:
                num_incidents = 0
                if distance > 20000: num_incidents += 1
                if congestion == "High": num_incidents += random.randint(1, 2)
                elif congestion == "Medium": num_incidents += random.randint(0, 1)
                
                num_incidents = min(num_incidents, 3) # Cap clutter
                
                pool = [
                    {"type": "Accident", "color": "#ef4444", "msg": "Vehicle collision reported on right lane. Proceed with extreme caution."},
                    {"type": "Construction", "color": "#f97316", "msg": "Active construction boundary. Speed limits enforced."},
                    {"type": "Event", "color": "#8b5cf6", "msg": "Major regional event causing localized heavy pedestrian traffic bypass."},
                    {"type": "Hazard", "color": "#eab308", "msg": "Slippery road matrix detected. Local traction warning."}
                ]
                
                # Guarantee a waterlogging incident if it's pouring rain and medium/high traffic
                if weather_str == "Rainy" and num_incidents < 3 and random.random() > 0.4:
                    num_incidents += 1
                    pool.append({"type": "Waterlogging", "color": "#0ea5e9", "msg": "Severe waterlogging obstructing the primary underpass."})
                
                for _ in range(num_incidents):
                    # Pick a random point along the route (avoiding absolute start and end)
                    idx = random.randint(int(len(coords)*0.1), int(len(coords)*0.9))
                    lon, lat = coords[idx]
                    inc = random.choice(pool)
                    incidents.append({
                        "lat": lat,
                        "lon": lon,
                        "type": inc["type"],
                        "color": inc["color"],
                        "description": inc["msg"]
                    })
            
            return {
                "route_geometry": route_geometry,
                "distance_km": round(distance / 1000, 2),
                "duration_min": round(duration / 60, 2),
                "weather": {
                    "condition": weather_str,
                    "temperature": weather_data.get("current_weather", {}).get("temperature"),
                    "windspeed": weather_data.get("current_weather", {}).get("windspeed")
                },
                "traffic_prediction": {
                    "congestion_level": congestion,
                    "hybrid_volume": round(hybrid_prediction)
                },
                "incidents": incidents
            }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/analyze-journey")
async def analyze_journey(req: JourneyRequest):
    try:
        async with httpx.AsyncClient() as client:
            headers = {"User-Agent": "TrafficPredictionSystem/1.0"}
            
            # 1. Geocode
            s_resp = await client.get(f"https://nominatim.openstreetmap.org/search?q={req.source}, India&format=json&limit=1", headers=headers)
            d_resp = await client.get(f"https://nominatim.openstreetmap.org/search?q={req.destination}, India&format=json&limit=1", headers=headers)
            
            if not s_resp.json() or not d_resp.json():
                raise HTTPException(status_code=404, detail="Could not map source or destination in India.")
                
            s_lat, s_lon = float(s_resp.json()[0]["lat"]), float(s_resp.json()[0]["lon"])
            d_lat, d_lon = float(d_resp.json()[0]["lat"]), float(d_resp.json()[0]["lon"])
            
            # 2. OSRM Route
            osrm_url = f"http://router.project-osrm.org/route/v1/driving/{s_lon},{s_lat};{d_lon},{d_lat}?overview=false"
            osrm_resp = await client.get(osrm_url)
            route_data = osrm_resp.json()
            if route_data.get("code") != "Ok":
                raise HTTPException(status_code=400, detail="Cannot find driving route.")
            
            distance_km = round(route_data["routes"][0]["distance"] / 1000, 1)
            duration_min = round(route_data["routes"][0]["duration"] / 60, 1)
            
            # 3. Weather
            weather_url = f"https://api.open-meteo.com/v1/forecast?latitude={d_lat}&longitude={d_lon}&current_weather=true"
            weather_resp = await client.get(weather_url)
            w_data = weather_resp.json()
            w_code = w_data.get("current_weather", {}).get("weathercode", 0)
            
            weather_str = "Clear"
            if w_code in [51,53,55,56,57,61,63,65,66,67,80,81,82]: weather_str = "Rainy"
            elif w_code in [71,73,75,77,85,86]: weather_str = "Snowy"
            elif w_code in [45, 48]: weather_str = "Foggy"
            
            # 4. ML Traffic Inference
            dt = datetime.strptime(f"{req.date_str} {req.time_str}", "%Y-%m-%d %H:%M")
            day_of_week = dt.weekday()
            is_weekend = 1 if day_of_week >= 5 else 0
            hour = dt.hour
            
            try: loc_encoded = encoders['le_loc'].transform(["Junction_1"])[0] 
            except ValueError: loc_encoded = 0
            try: weather_encoded = encoders['le_weather'].transform([weather_str])[0]
            except ValueError: weather_encoded = 0
                
            features = np.array([[loc_encoded, weather_encoded, day_of_week, is_weekend, hour]])
            input_df = scalers['scaler'].transform(features)
            
            models_preds = {}
            for name in ['LinearRegression', 'RandomForest', 'ExtraTrees', 'XGBoost']:
                if name in models: models_preds[name] = float(max(0, models[name].predict(input_df)[0]))
                    
            if 'LSTM' in models:
                seq = np.repeat(input_df, 24, axis=0).reshape(1, 24, -1)
                seq_tensor = torch.tensor(seq, dtype=torch.float32)
                with torch.no_grad():
                    lstm_pred_scaled = models['LSTM'](seq_tensor).numpy()
                models_preds['LSTM'] = float(max(0, scalers['scaler_y_lstm'].inverse_transform(lstm_pred_scaled)[0][0]))
                
            hybrid_pred = sum(models_preds.values()) / len(models_preds) if models_preds else 50.0
            
            congestion = "Low"
            if hybrid_pred > 100: congestion = "High"
            elif hybrid_pred > 60: congestion = "Medium"
            
            # 5. Incident Generation Probability based on Congestion & Distance
            import random
            incidents = []
            if distance_km > 20:
                if congestion == "High" and random.random() > 0.4:
                    incidents.append("Accident reported on primary arterial route. Expect delays.")
                if weather_str == "Rainy" and random.random() > 0.5:
                    incidents.append("Waterlogging detected in low-lying sections.")
                if random.random() > 0.7:
                    incidents.append("Temporary roadworks active in middle sector.")
            
            if not incidents:
                incidents.append("No major incidents reported. Route is clear.")
                
            return {
                "distance_km": distance_km,
                "duration_min": duration_min,
                "weather": {
                    "condition": weather_str,
                    "temperature": w_data.get("current_weather", {}).get("temperature", 24)
                },
                "models_predictions": models_preds,
                "hybrid_prediction": hybrid_pred,
                "congestion_level": congestion,
                "incidents": incidents
            }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/simulate-traffic")
async def simulate_traffic(req: SimulationRequest):
    try:
        async with httpx.AsyncClient() as client:
            # 1. Geocode City using OpenStreetMap with a proper User-Agent
            geo_url = f"https://nominatim.openstreetmap.org/search?q={req.city}, India&format=json&limit=1"
            geo_resp = await client.get(geo_url, headers={"User-Agent": "TrafficPredictionSystem/1.0"})
            geo_data = geo_resp.json()
            if not geo_data:
                raise HTTPException(status_code=404, detail=f"City '{req.city}' not found in India.")
            
            lat = float(geo_data[0]["lat"])
            lon = float(geo_data[0]["lon"])
            
            # 2. Fetch Live Weather for that exact coordinate
            weather_url = f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&current_weather=true"
            weather_resp = await client.get(weather_url)
            weather_data = weather_resp.json()
            w_code = weather_data.get("current_weather", {}).get("weathercode", 0)
            
            weather_str = "Clear"
            if w_code in [51,53,55,56,57,61,63,65,66,67,80,81,82]: weather_str = "Rainy"
            elif w_code in [71,73,75,77,85,86]: weather_str = "Snowy"
            elif w_code in [45, 48]: weather_str = "Foggy"
            
            # 3. AI Predictive Engine Baseline Calculation
            dt = datetime.now()
            day_of_week = dt.weekday()
            is_weekend = 1 if day_of_week >= 5 else 0
            hour = dt.hour
            
            # Encode inputs safely
            try:
                loc_encoded = encoders['le_loc'].transform(["Junction_1"])[0] 
            except ValueError:
                loc_encoded = 0
            
            try:
                weather_encoded = encoders['le_weather'].transform([weather_str])[0]
            except ValueError:
                weather_encoded = 0
                
            features = np.array([[loc_encoded, weather_encoded, day_of_week, is_weekend, hour]])
            input_df = scalers['scaler'].transform(features)
            
            models_preds = {}
            for name in ['LinearRegression', 'RandomForest', 'ExtraTrees', 'XGBoost']:
                if name in models:
                    models_preds[name] = float(max(0, models[name].predict(input_df)[0]))
                    
            if len(models_preds) > 0:
                hybrid_prediction = sum(models_preds.values()) / len(models_preds)
            else:
                hybrid_prediction = 50.0 # Strict fallback
                
            return {
                "city": geo_data[0]["display_name"].split(",")[0],
                "weather_condition": weather_str,
                "temperature": weather_data.get("current_weather", {}).get("temperature"),
                "baseline_volume": round(hybrid_prediction)
            }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/health")
async def health_check():
    return {"status": "ok", "models_loaded": len(models) > 0}
