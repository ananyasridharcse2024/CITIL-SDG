from fastapi import FastAPI, Depends, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List
from fastapi.responses import Response

from . import models, schemas, crud, simulation, ai
from .database import engine, get_db

models.Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="WiFi Infrastructure Planning API",
    description="API for designing and monitoring WiFi access points",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, restrict this
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"status": "ok", "message": "WiFi Infrastructure API is running"}

@app.post("/api/buildings", response_model=schemas.Building)
def create_building(building: schemas.BuildingCreate, db: Session = Depends(get_db)):
    return crud.create_building(db=db, building=building)

@app.get("/api/buildings", response_model=List[schemas.Building])
def read_buildings(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return crud.get_buildings(db=db, skip=skip, limit=limit)

@app.get("/api/buildings/{id}", response_model=schemas.Building)
def read_building(id: int, db: Session = Depends(get_db)):
    db_building = crud.get_building(db, building_id=id)
    if db_building is None:
        raise HTTPException(status_code=404, detail="Building not found")
    return db_building

@app.delete("/api/buildings/{id}")
def delete_building(id: int, db: Session = Depends(get_db)):
    success = crud.delete_building(db=db, building_id=id)
    if not success:
        raise HTTPException(status_code=404, detail="Building not found")
    return {"status": "success", "message": "Building deleted successfully"}

@app.post("/api/buildings/from-maps")
def create_building_from_maps(payload: dict, db: Session = Depends(get_db)):
    new_building = models.Building(
        name=payload.get("name", "Maps Building"),
        scale_factor=payload.get("scale_factor", 0.05),
        google_place_id=payload.get("place_id"),
        footprint_polygon=payload.get("polygon_coords")
    )
    db.add(new_building)
    db.commit()
    db.refresh(new_building)
    
    coords = payload.get("polygon_coords", [])
    walls = []
    width, height = 800, 600
    if coords and len(coords) > 1:
        base_lat, base_lng = coords[0]["lat"], coords[0]["lng"]
        pixel_coords = []
        import math
        for p in coords:
            lat, lng = p["lat"], p["lng"]
            dy = (lat - base_lat) * 111000
            dx = (lng - base_lng) * 111000 * math.cos(math.radians(base_lat))
            px = dx / new_building.scale_factor
            py = dy / new_building.scale_factor
            pixel_coords.append((px, py))
            
        for i in range(len(pixel_coords)):
            p1 = pixel_coords[i]
            p2 = pixel_coords[(i+1) % len(pixel_coords)]
            walls.append(models.Wall(
                building_id=new_building.id,
                x1=p1[0], y1=p1[1], x2=p2[0], y2=p2[1],
                material_type="Concrete"
            ))
        db.bulk_save_objects(walls)
        db.commit()

        # Fetch internal building structures via Overpass API
        try:
            import urllib.request
            import urllib.parse
            import json

            # Create bounding polygon string for Overpass (space-separated lat lon)
            poly_str = " ".join([f"{p['lat']} {p['lng']}" for p in coords])
            
            # Query for buildings within the drawn polygon
            # overpass uses [out:json]; way["building"](poly:"..."); out geom;
            query = f'[out:json]; way["building"](poly:"{poly_str}"); out geom;'
            data = urllib.parse.urlencode({'data': query}).encode('utf-8')
            
            req = urllib.request.Request("https://overpass-api.de/api/interpreter", data=data)
            with urllib.request.urlopen(req, timeout=10) as response:
                result = json.loads(response.read().decode('utf-8'))
                
                internal_walls = []
                for element in result.get('elements', []):
                    if element['type'] == 'way' and 'geometry' in element:
                        geom = element['geometry']
                        if len(geom) > 1:
                            for idx in range(len(geom) - 1):
                                p1 = geom[idx]
                                p2 = geom[idx+1]
                                
                                # Convert lat/lon to local pixel coordinates using same logic as outer walls
                                dy1 = (p1['lat'] - base_lat) * 111000
                                dx1 = (p1['lon'] - base_lng) * 111000 * math.cos(math.radians(base_lat))
                                px1 = dx1 / new_building.scale_factor
                                py1 = dy1 / new_building.scale_factor
                                
                                dy2 = (p2['lat'] - base_lat) * 111000
                                dx2 = (p2['lon'] - base_lng) * 111000 * math.cos(math.radians(base_lat))
                                px2 = dx2 / new_building.scale_factor
                                py2 = dy2 / new_building.scale_factor
                                
                                internal_walls.append(models.Wall(
                                    building_id=new_building.id,
                                    x1=px1, y1=py1, x2=px2, y2=py2,
                                    material_type="Internal Brick"
                                ))
                
                if internal_walls:
                    db.bulk_save_objects(internal_walls)
                    db.commit()
        except Exception as e:
            print(f"Error fetching internal buildings from Overpass: {e}")

        if pixel_coords:
            width = max([p[0] for p in pixel_coords]) + 100
            height = max([p[1] for p in pixel_coords]) + 100
    
    return {"building_id": new_building.id, "message": "Building and inner walls auto-generated", "dimensions": {"width": width, "height": height}}

@app.post("/api/routers", response_model=schemas.Router)
def create_router(router: schemas.RouterCreate, db: Session = Depends(get_db)):
    return crud.create_router(db=db, router=router)

@app.get("/api/routers/{building_id}", response_model=List[schemas.Router])
def read_routers(building_id: int, db: Session = Depends(get_db)):
    return crud.get_routers(db=db, building_id=building_id)

@app.post("/api/classrooms", response_model=schemas.Classroom)
def create_classroom(classroom: schemas.ClassroomCreate, db: Session = Depends(get_db)):
    return crud.create_classroom(db=db, classroom=classroom)

@app.get("/api/classrooms/{building_id}", response_model=List[schemas.Classroom])
def read_classrooms(building_id: int, db: Session = Depends(get_db)):
    return crud.get_classrooms(db=db, building_id=building_id)

@app.get("/api/alerts/{building_id}", response_model=List[schemas.SystemAlert])
def read_alerts(building_id: int, db: Session = Depends(get_db)):
    return crud.get_alerts(db=db, building_id=building_id)

@app.post("/api/walls", response_model=schemas.Wall)
def create_wall(wall: schemas.WallCreate, db: Session = Depends(get_db)):
    return crud.create_wall(db=db, wall=wall)

@app.get("/api/speedtest-payload")
def speedtest_payload():
    return Response(content=b"0" * 1024 * 1024, media_type="application/octet-stream")

@app.post("/api/telemetry")
def telemetry(payload: schemas.TelemetryPayload, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    node = db.query(models.ESP32Node).filter(models.ESP32Node.node_id == payload.node_id).first()
    if not node:
        building_id_to_use = payload.building_id if payload.building_id else 1
        
        # Verify the building actually exists to avoid FK error
        building_exists = db.query(models.Building).filter(models.Building.id == building_id_to_use).first()
        if not building_exists:
            # If the provided or default building doesn't exist, try to grab any valid building, or fail gracefully
            first_building = db.query(models.Building).first()
            if not first_building:
                return {"status": "error", "message": "No buildings exist in the database to associate this telemetry with."}
            building_id_to_use = first_building.id
            
        node = models.ESP32Node(node_id=payload.node_id, building_id=building_id_to_use, x=payload.x, y=payload.y)
        db.add(node)
        db.commit()
    
    for r in payload.readings:
        r_id = None
        if r.router_id and str(r.router_id).startswith("AP-"):
            try: r_id = int(str(r.router_id).split("-")[1])
            except: pass
            
        # Verify router exists
        if r_id is not None:
            router_exists = db.query(models.Router).filter(models.Router.id == r_id).first()
            if not router_exists:
                r_id = None
        
        log = models.RSSILog(
            node_id=payload.node_id,
            router_id=r_id,
            rssi=r.rssi,
            timestamp=payload.timestamp,
            measured_bandwidth_mbps=r.measured_bandwidth_mbps,
            noise_floor_dbm=r.noise_floor_dbm,
            snr_db=r.snr_db,
            link_speed_mbps=r.link_speed_mbps,
            packet_loss_percent=r.packet_loss_percent,
            connected_users=r.connected_users,
            data_source=models.DataSourceEnum.esp32_measured
        )
        db.add(log)
        
        # Predictive/Threshold Alerting logic
        if r.rssi < -80 or (r.connected_users and r.connected_users > 40):
            # Find if there is a classroom matching this node's location roughly, or just report at building level
            # In a full implementation, you'd map the ESP32 node exactly to a classroom based on coordinates
            # For simplicity, we just trigger a building-wide alert indicating the node that triggered it.
            classroom = db.query(models.Classroom).filter(
                models.Classroom.building_id == node.building_id,
                models.Classroom.x <= node.x,
                models.Classroom.x + models.Classroom.width >= node.x,
                models.Classroom.y <= node.y,
                models.Classroom.y + models.Classroom.height >= node.y
            ).first()
            
            message = f"Degraded network detected at node {node.node_id} (RSSI: {r.rssi}dBm, Users: {r.connected_users})"
            if classroom:
                message = f"Alert in Classroom {classroom.name}: " + message
                
            alert = models.SystemAlert(
                building_id=node.building_id,
                classroom_id=classroom.id if classroom else None,
                message=message,
                severity="critical" if r.rssi < -85 or (r.connected_users and r.connected_users > 50) else "warning",
                timestamp=payload.timestamp
            )
            db.add(alert)   
            
    db.commit()
    
    from .services.comparison_engine import detect_gaps_and_cluster
    background_tasks.add_task(detect_gaps_and_cluster, db, node.building_id)
    return {"status": "success"}

@app.get("/api/telemetry/live/{building_id}")
def get_live_telemetry(building_id: int, db: Session = Depends(get_db)):
    routers = db.query(models.Router).filter(models.Router.building_id == building_id).all()
    classrooms = db.query(models.Classroom).filter(models.Classroom.building_id == building_id).all()
    res = {"routers": {}, "classrooms": {}}
    
    for r in routers:
        latest_log = db.query(models.RSSILog).filter(models.RSSILog.router_id == r.id).order_by(models.RSSILog.id.desc()).first()
        if latest_log:
            res["routers"][r.id] = {
                "rssi": latest_log.rssi,
                "bandwidth": latest_log.measured_bandwidth_mbps,
                "connected_users": latest_log.connected_users
            }
            
    # Naively assign node data to classrooms based on coordinate bounds
    nodes = db.query(models.ESP32Node).filter(models.ESP32Node.building_id == building_id).all()
    for c in classrooms:
        for n in nodes:
            if c.x <= n.x <= c.x + c.width and c.y <= n.y <= c.y + c.height:
                latest_classroom_log = db.query(models.RSSILog).filter(models.RSSILog.node_id == n.node_id).order_by(models.RSSILog.id.desc()).first()
                if latest_classroom_log:
                    res["classrooms"][c.id] = {
                        "rssi": latest_classroom_log.rssi,
                        "bandwidth": latest_classroom_log.measured_bandwidth_mbps,
                        "connected_users": latest_classroom_log.connected_users
                    }
                break # Just take the first node found in the room for simplicity
                
    return res

@app.post("/api/simulate/{building_id}")
def simulate_building_coverage(building_id: int, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    # Run in background to avoid blocking
    background_tasks.add_task(simulation.simulate_coverage, db, building_id)
    return {"status": "accepted", "message": "Simulation started in background"}

@app.get("/api/heatmap/{building_id}", response_model=List[schemas.CoverageGrid])
def get_heatmap(building_id: int, db: Session = Depends(get_db)):
    return db.query(models.CoverageGrid).filter(models.CoverageGrid.building_id == building_id).all()

@app.get("/api/analysis/{building_id}")
def get_analysis(building_id: int, db: Session = Depends(get_db)):
    return ai.analyze_and_suggest_router_placement(db, building_id)

@app.get("/api/comparison/{building_id}")
def get_comparison(building_id: int, db: Session = Depends(get_db)):
    from .services.comparison_engine import detect_gaps_and_cluster
    return detect_gaps_and_cluster(db, building_id)

@app.get("/api/gaps/{building_id}")
def get_gaps(building_id: int, db: Session = Depends(get_db)):
    from .services.comparison_engine import detect_gaps_and_cluster
    res = detect_gaps_and_cluster(db, building_id)
    return res.get("gap_zones", [])
