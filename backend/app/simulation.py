import math
from typing import List
from sqlalchemy.orm import Session
from . import models, schemas
import numpy as np

# Material attenuation in dB
MATERIAL_ATTENUATION = {
    "Concrete": 12.0,
    "Brick": 6.0,
    "Drywall": 3.0,
    "Wood": 3.0,
    "Glass": 2.0,
    "Default": 4.0
}

def distance(x1, y1, x2, y2):
    return math.sqrt((x2 - x1)**2 + (y2 - y1)**2)

def ccw(A, B, C):
    return (C[1]-A[1]) * (B[0]-A[0]) > (B[1]-A[1]) * (C[0]-A[0])

# Returns true if line segment 'p1q1' and 'p2q2' intersect.
def intersect(p1, q1, p2, q2):
    return ccw(p1, p2, q2) != ccw(q1, p2, q2) and ccw(p1, q1, p2) != ccw(p1, q1, q2)

def simulate_coverage(db: Session, building_id: int):
    # Fetch building, routers, and walls
    building = db.query(models.Building).filter(models.Building.id == building_id).first()
    if not building:
        return []

    routers = db.query(models.Router).filter(models.Router.building_id == building_id).all()
    walls = db.query(models.Wall).filter(models.Wall.building_id == building_id).all()

    if not routers:
        return []

    # Define a grid based on walls and routers to set boundaries
    all_x = [w.x1 for w in walls] + [w.x2 for w in walls] + [r.x for r in routers]
    all_y = [w.y1 for w in walls] + [w.y2 for w in walls] + [r.y for r in routers]
    
    if not all_x:
        # Defaults if completely empty
        all_x = [0, 50]
        all_y = [0, 50]

    min_x, max_x = min(all_x) - 5, max(all_x) + 5
    min_y, max_y = min(all_y) - 5, max(all_y) + 5

    resolution = 20.0 # Match frontend grid size for performance
    
    # Calculate coverage
    grid_points = []
    
    # Clear existing simulated data
    db.query(models.CoverageGrid).filter(
        models.CoverageGrid.building_id == building_id, 
        models.CoverageGrid.is_simulated == True
    ).delete()

    for x in np.arange(min_x, max_x, resolution):
        for y in np.arange(min_y, max_y, resolution):
            for r in routers:
                d = distance(r.x, r.y, x, y)
                if d < 0.1:
                    d = 0.1
                
                bands_str = str(r.frequency_bands) if r.frequency_bands else r.frequency_band
                freq_mhz = 2400
                if bands_str:
                    if "6GHz" in bands_str: freq_mhz = 6000
                    elif "5GHz" in bands_str: freq_mhz = 5000
                
                gain = r.antenna_gain_dbi if r.antenna_gain_dbi is not None else 3.0
                tx_power = r.tx_power if r.tx_power is not None else 20.0
                
                path_loss = 20 * math.log10(d) + 20 * math.log10(freq_mhz) - 27.55
                
                wall_attenuation = 0.0
                p1 = (r.x, r.y)
                q1 = (x, y)
                
                for w in walls:
                    p2 = (w.x1, w.y1)
                    q2 = (w.x2, w.y2)
                    if intersect(p1, q1, p2, q2):
                        wall_attenuation += MATERIAL_ATTENUATION.get(w.material_type, MATERIAL_ATTENUATION["Default"])
                
                rssi = tx_power + gain - path_loss - wall_attenuation
                if rssi < -100: rssi = -100

                grid_points.append(
                    models.CoverageGrid(
                        building_id=building_id,
                        x=float(x),
                        y=float(y),
                        rssi=rssi,
                        is_simulated=True,
                        router_id=r.id
                    )
                )

    # Bulk insert
    db.bulk_save_objects(grid_points)
    db.commit()

    return {"status": "success", "points_calculated": len(grid_points)}
