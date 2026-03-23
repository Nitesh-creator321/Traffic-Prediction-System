import pandas as pd
import numpy as np
import random
from datetime import datetime, timedelta
import os

def generate_traffic_data(num_days=365):
    print(f"Generating synthetic traffic data for {num_days} days...")
    
    start_date = datetime.now() - timedelta(days=num_days)
    
    # Define parameters
    locations = ['Junction_1', 'Junction_2', 'Junction_3', 'Junction_4']
    weather_conditions = ['Clear', 'Rainy', 'Foggy', 'Snowy']
    
    data = []
    
    for day in range(num_days):
        current_date = start_date + timedelta(days=day)
        day_of_week = current_date.weekday() # 0 = Monday, 6 = Sunday
        is_weekend = 1 if day_of_week >= 5 else 0
        
        for loc in locations:
            # Weather for the day at this location
            # Clear is most common, Snow is least
            weather = np.random.choice(weather_conditions, p=[0.7, 0.2, 0.08, 0.02])
            
            for hour in range(24):
                # Base volume based on hour
                # Peak hours: 8-10 AM, 5-7 PM
                if (hour >= 7 and hour <= 10):
                    base_volume = random.randint(80, 150)
                elif (hour >= 16 and hour <= 19):
                    base_volume = random.randint(90, 160)
                elif (hour >= 0 and hour <= 5): # Night time
                    base_volume = random.randint(10, 40)
                else:
                    base_volume = random.randint(40, 80)
                
                # Adjust for weekend
                if is_weekend:
                    # Less morning peak, more afternoon smooth
                    if (hour >= 7 and hour <= 10):
                        base_volume = int(base_volume * 0.6)
                    elif (hour >= 11 and hour <= 15):
                        base_volume = int(base_volume * 1.3)
                
                # Adjust for location
                if loc == 'Junction_1':
                    base_volume = int(base_volume * 1.5) # Main highway
                elif loc == 'Junction_4':
                    base_volume = int(base_volume * 0.7) # Outskirts
                
                # Adjust for weather
                weather_impact = 1.0
                if weather == 'Rainy':
                    weather_impact = 0.8 # Slower, less volume maybe or more congestion
                elif weather == 'Foggy':
                    weather_impact = 0.7
                elif weather == 'Snowy':
                    weather_impact = 0.5
                
                final_volume = max(0, int(base_volume * weather_impact + random.randint(-10, 10)))
                
                # Congestion Level
                if final_volume > 120:
                    congestion = 'High'
                elif final_volume > 60:
                    congestion = 'Medium'
                else:
                    congestion = 'Low'
                
                data.append({
                    'DateTime': current_date.replace(hour=hour, minute=0, second=0, microsecond=0),
                    'Location': loc,
                    'Weather': weather,
                    'DayOfWeek': day_of_week,
                    'IsWeekend': is_weekend,
                    'Hour': hour,
                    'TrafficVolume': final_volume,
                    'CongestionLevel': congestion
                })
                
    df = pd.DataFrame(data)
    
    # Save to CSV
    os.makedirs('dataset', exist_ok=True)
    df.to_csv('dataset/traffic_data.csv', index=False)
    print(f"Data saved to dataset/traffic_data.csv. Shape: {df.shape}")

if __name__ == "__main__":
    generate_traffic_data(365) # 1 year of data
