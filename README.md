# Traffic Prediction System Using Hybrid AI Models

## 🚦 Problem Statement
Traffic congestion is a rapidly growing problem in urban areas, leading to increased travel times, fuel consumption, and environmental pollution. Accurately predicting traffic conditions can help city planners manage traffic flow, drivers take optimal routes, and emergency services ensure rapid response times.

This project aims to predict traffic congestion levels (Low, Medium, High) based on various factors such as location, time of day, day of the week, and weather conditions. 

## 🛠️ Tech Stack
- **Frontend**: React.js, Vite, Tailwind CSS, Recharts, Lucide React
- **Backend**: FastAPI, Pydantic, Uvicorn (Python)
- **Machine Learning**: Scikit-Learn, PyTorch, XGBoost
- **Data Engineering**: Pandas, NumPy
- **Database Architecture**: Prepared for MongoDB integration (logging & history)

## 🧠 Model Explanation
To provide the most robust predictions, the system uses a **Hybrid Ensemble Approach**. It trains multiple individual machine learning models and combines them, utilizing their distinct strengths:

1. **Random Forest**: Excellent for non-linear relationships and interactions among features.
2. **XGBoost**: Highly optimized gradient boosting that handles complex patterns with high accuracy.
3. **Extra Trees**: Reduces model variance by randomizing splits.
4. **Linear Regression**: Acts as a baseline model for linear feature dependencies.
5. **LSTM (PyTorch)**: A Recurrent Neural Network designed to learn from sequential time-series data, capturing temporal dependencies like rush hours and daily seasonality.

**Ensemble Logic:** The final prediction is a weighted average of these models, offering higher stability and performance than any single model alone.

## 🏗️ Architecture Diagram
```mermaid
graph TD;
    A[User / Frontend React] -->|Input: Time, Location, Weather| B(FastAPI Backend)
    B --> C{Hybrid Ensemble Logic}
    C -->|Feature Scaling & Encoding| D[ML Models]
    D --> E[Random Forest]
    D --> F[XGBoost]
    D --> G[Extra Trees]
    D --> H[LSTM - PyTorch]
    E --> I[Aggregation]
    F --> I
    G --> I
    H --> I
    I --> J[Final Congestion Score]
    J -->|Prediction Response| A
```

## 📊 Results & Accuracy
The system evaluates models using RMSE, MAE, and R² scores. Through synthetic generation modeling 365 days of realistic traffic data across 4 distinct junctions, the ML models successfully approximate rush-hour congestion, weather impact disruptions, and weekend flow reductions. 
 *(Actual metrics will print in the training console upon running `train_models.py`)*

## 🚀 Setup & Execution 

### 1. Data Collection & Preprocessing
Generate the dataset (ensure Pandas and Numpy and Scikit-learn are installed):
```bash
cd dataset
python generate_dataset.py
```

### 2. Model Training
Train the individual ML models and the PyTorch LSTM model:
```bash
cd ml-models
# Install PyTorch
pip install torch --index-url https://download.pytorch.org/whl/cpu
# Train
python train_models.py
```

### 3. Start the Backend API
```bash
cd backend
pip install fastapi uvicorn
uvicorn main:app --reload
```

### 4. Start the Frontend Dashboard
```bash
cd frontend
npm install
npm run dev
```

## 🔮 Future Improvements
- Implement live map integration with the Google Maps API.
- Add real-time traffic data fetching streams using IoT/Simulated streaming.
- Attach MongoDB for long-term historical prediction storage and adaptive continuous learning.
