from sqlalchemy.orm import Session
from . import models, schemas

def get_building(db: Session, building_id: int):
    return db.query(models.Building).filter(models.Building.id == building_id).first()

def get_buildings(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.Building).offset(skip).limit(limit).all()

def create_building(db: Session, building: schemas.BuildingCreate):
    db_building = models.Building(**building.model_dump())
    db.add(db_building)
    db.commit()
    db.refresh(db_building)
    return db_building

def create_wall(db: Session, wall: schemas.WallCreate):
    db_wall = models.Wall(**wall.model_dump())
    db.add(db_wall)
    db.commit()
    db.refresh(db_wall)
    return db_wall

def get_routers(db: Session, building_id: int):
    return db.query(models.Router).filter(models.Router.building_id == building_id).all()

def create_router(db: Session, router: schemas.RouterCreate):
    db_router = models.Router(**router.model_dump())
    db.add(db_router)
    db.commit()
    db.refresh(db_router)
    return db_router

def create_esp32_node(db: Session, node: schemas.ESP32NodeCreate):
    db_node = models.ESP32Node(**node.model_dump())
    db.add(db_node)
    db.commit()
    db.refresh(db_node)
    return db_node

def create_rssi_log(db: Session, log: schemas.RSSILogCreate):
    db_log = models.RSSILog(**log.model_dump())
    db.add(db_log)
    db.commit()
    db.refresh(db_log)
    return db_log

def get_classrooms(db: Session, building_id: int):
    return db.query(models.Classroom).filter(models.Classroom.building_id == building_id).all()

def create_classroom(db: Session, classroom: schemas.ClassroomCreate):
    db_classroom = models.Classroom(**classroom.model_dump())
    db.add(db_classroom)
    db.commit()
    db.refresh(db_classroom)
    return db_classroom

def get_alerts(db: Session, building_id: int, limit: int = 50):
    return db.query(models.SystemAlert).filter(models.SystemAlert.building_id == building_id).order_by(models.SystemAlert.id.desc()).limit(limit).all()

def create_alert(db: Session, alert: schemas.SystemAlertCreate):
    db_alert = models.SystemAlert(**alert.model_dump())
    db.add(db_alert)
    db.commit()
    db.refresh(db_alert)
    return db_alert

def delete_building(db: Session, building_id: int):
    building = get_building(db, building_id)
    if not building:
        return False
    
    # Delete dependent raw tables
    db.query(models.CoverageGrid).filter(models.CoverageGrid.building_id == building_id).delete(synchronize_session=False)
    db.query(models.CoverageGap).filter(models.CoverageGap.building_id == building_id).delete(synchronize_session=False)
    db.query(models.SystemAlert).filter(models.SystemAlert.building_id == building_id).delete(synchronize_session=False)
    db.query(models.Wall).filter(models.Wall.building_id == building_id).delete(synchronize_session=False)
    
    nodes = db.query(models.ESP32Node).filter(models.ESP32Node.building_id == building_id).all()
    node_ids = [n.node_id for n in nodes]
    if node_ids:
        db.query(models.RSSILog).filter(models.RSSILog.node_id.in_(node_ids)).delete(synchronize_session=False)

    db.query(models.ESP32Node).filter(models.ESP32Node.building_id == building_id).delete(synchronize_session=False)
    db.query(models.Router).filter(models.Router.building_id == building_id).delete(synchronize_session=False)
    db.query(models.Classroom).filter(models.Classroom.building_id == building_id).delete(synchronize_session=False)
    
    db.delete(building)
    db.commit()
    return True
