import pandas as pd
import numpy as np
import os
import joblib
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.ensemble import RandomForestRegressor, ExtraTreesRegressor
from sklearn.linear_model import LinearRegression
from xgboost import XGBRegressor
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score
import torch
import torch.nn as nn
from torch.utils.data import TensorDataset, DataLoader
def load_and_preprocess_data(filepath):
    print(f"Loading data from {filepath}...")
    df = pd.read_csv(filepath)
    
    # Feature Engineering
    # Convert DateTime
    df['DateTime'] = pd.to_datetime(df['DateTime'])
    
    # Encode categorical variables
    le_loc = LabelEncoder()
    df['Location_Encoded'] = le_loc.fit_transform(df['Location'])
    
    le_weather = LabelEncoder()
    df['Weather_Encoded'] = le_weather.fit_transform(df['Weather'])
    
    # Save encoders
    os.makedirs('saved_models', exist_ok=True)
    joblib.dump(le_loc, 'saved_models/le_loc.pkl')
    joblib.dump(le_weather, 'saved_models/le_weather.pkl')
    
    features = ['Location_Encoded', 'Weather_Encoded', 'DayOfWeek', 'IsWeekend', 'Hour']
    target = 'TrafficVolume'
    
    X = df[features]
    y = df[target]
    
    # Scale features
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)
    joblib.dump(scaler, 'saved_models/scaler.pkl')
    
    X_train, X_test, y_train, y_test = train_test_split(X_scaled, y, test_size=0.2, random_state=42)
    
    return X_train, X_test, y_train, y_test, df

def train_ml_models(X_train, X_test, y_train, y_test):
    print("Training Traditional ML Models...")
    
    models = {
        'LinearRegression': LinearRegression(),
        'RandomForest': RandomForestRegressor(n_estimators=100, random_state=42),
        'ExtraTrees': ExtraTreesRegressor(n_estimators=100, random_state=42),
        'XGBoost': XGBRegressor(n_estimators=100, learning_rate=0.1, random_state=42)
    }
    
    results = {}
    
    for name, model in models.items():
        print(f"Training {name}...")
        model.fit(X_train, y_train)
        preds = model.predict(X_test)
        
        rmse = np.sqrt(mean_squared_error(y_test, preds))
        mae = mean_absolute_error(y_test, preds)
        r2 = r2_score(y_test, preds)
        
        results[name] = {'RMSE': rmse, 'MAE': mae, 'R2': r2}
        
        # Save model
        joblib.dump(model, f'saved_models/{name}.pkl')
        print(f"{name} metrics - RMSE: {rmse:.2f}, MAE: {mae:.2f}, R2: {r2:.2f}")

    return results

def train_lstm_model(df):
    print("Training PyTorch LSTM Model for Time-Series...")
    
    features = ['Location_Encoded', 'Weather_Encoded', 'DayOfWeek', 'IsWeekend', 'Hour']
    target = 'TrafficVolume'
    
    scaler_X = joblib.load('saved_models/scaler.pkl')
    scaler_y = StandardScaler()
    
    df_sorted = df.sort_values(by=['Location', 'DateTime'])
    
    sequence_length = 24 
    
    X_seq, y_seq = [], []
    locations = df_sorted['Location'].unique()
    for loc in locations:
        loc_data = df_sorted[df_sorted['Location'] == loc]
        X_loc = scaler_X.transform(loc_data[features])
        y_loc = loc_data[target].values.reshape(-1, 1)
        y_loc_scaled = scaler_y.fit_transform(y_loc)
        
        for i in range(len(loc_data) - sequence_length):
            X_seq.append(X_loc[i:i+sequence_length])
            y_seq.append(y_loc_scaled[i+sequence_length])
            
    joblib.dump(scaler_y, 'saved_models/scaler_y_lstm.pkl')
            
    X_seq = np.array(X_seq)
    y_seq = np.array(y_seq)
    
    split = int(0.8 * len(X_seq))
    X_train_seq, X_test_seq = X_seq[:split], X_seq[split:]
    y_train_seq, y_test_seq = y_seq[:split], y_seq[split:]
    
    X_train_pt = torch.tensor(X_train_seq, dtype=torch.float32)
    y_train_pt = torch.tensor(y_train_seq, dtype=torch.float32)
    X_test_pt = torch.tensor(X_test_seq, dtype=torch.float32)
    
    dataset = TensorDataset(X_train_pt, y_train_pt)
    dataloader = DataLoader(dataset, batch_size=64, shuffle=True)
    
    class LSTMModel(nn.Module):
        def __init__(self, input_size, hidden_size=64, num_layers=2):
            super(LSTMModel, self).__init__()
            self.lstm = nn.LSTM(input_size, hidden_size, num_layers, batch_first=True, dropout=0.2)
            self.fc = nn.Linear(hidden_size, 1)
            
        def forward(self, x):
            out, _ = self.lstm(x)
            out = self.fc(out[:, -1, :])
            return out
            
    model = LSTMModel(input_size=len(features))
    criterion = nn.MSELoss()
    optimizer = torch.optim.Adam(model.parameters(), lr=0.001)
    
    print("Fitting PyTorch LSTM... (this may take a moment)")
    model.train()
    for epoch in range(10):
        total_loss = 0
        for inputs, targets in dataloader:
            optimizer.zero_grad()
            outputs = model(inputs)
            loss = criterion(outputs, targets)
            loss.backward()
            optimizer.step()
            total_loss += loss.item()
        print(f"Epoch {epoch+1}/10, Loss: {total_loss/len(dataloader):.4f}")
            
    model.eval()
    with torch.no_grad():
        preds_scaled = model(X_test_pt).numpy()
        
    preds = scaler_y.inverse_transform(preds_scaled)
    y_test_unscaled = scaler_y.inverse_transform(y_test_seq)
    
    rmse = np.sqrt(mean_squared_error(y_test_unscaled, preds))
    mae = mean_absolute_error(y_test_unscaled, preds)
    r2 = r2_score(y_test_unscaled, preds)
    
    print(f"LSTM metrics - RMSE: {rmse:.2f}, MAE: {mae:.2f}, R2: {r2:.2f}")
    
    torch.save(model.state_dict(), 'saved_models/LSTM.pth')
    
    return {'LSTM': {'RMSE': rmse, 'MAE': mae, 'R2': r2}}

if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    filepath = '../dataset/traffic_data.csv'
    
    if not os.path.exists(filepath):
        print("Dataset not found. Please run the generation script first.")
        exit(1)
        
    X_train, X_test, y_train, y_test, df = load_and_preprocess_data(filepath)
    ml_results = train_ml_models(X_train, X_test, y_train, y_test)
    lstm_results = train_lstm_model(df)
    
    print("All models trained and saved successfully.")
