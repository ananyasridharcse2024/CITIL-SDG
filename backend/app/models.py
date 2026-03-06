from sqlalchemy import Column, Integer, String, Float, ForeignKey, Boolean, JSON, Enum, DateTime
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
import enum
from .database import Base

class Building(Base):
    __tablename__ = "buildings"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    blueprint_image_path = Column(String, nullable=True)
    scale_factor = Column(Float, default=1.0) # 1 pixel = x meters
    
    google_place_id = Column(String, nullable=True)
    lat_lng_bounds = Column(JSON, nullable=True)
    footprint_polygon = Column(JSON, nullable=True)

    walls = relationship("Wall", back_populates="building")
    routers = relationship("Router", back_populates="building")
    esp32_nodes = relationship("ESP32Node", back_populates="building")
    classrooms = relationship("Classroom", back_populates="building")

class Classroom(Base):
    __tablename__ = "classrooms"

    id = Column(Integer, primary_key=True, index=True)
    building_id = Column(Integer, ForeignKey("buildings.id"))
    name = Column(String, index=True)
    x = Column(Float)
    y = Column(Float)
    width = Column(Float)
    height = Column(Float)

    building = relationship("Building", back_populates="classrooms")

class Wall(Base):
    __tablename__ = "walls"

    id = Column(Integer, primary_key=True, index=True)
    building_id = Column(Integer, ForeignKey("buildings.id"))
    x1 = Column(Float)
    y1 = Column(Float)
    x2 = Column(Float)
    y2 = Column(Float)
    material_type = Column(String) # Concrete, Glass, Wood, Drywall

    building = relationship("Building", back_populates="walls")

class Router(Base):
    __tablename__ = "routers"

    id = Column(Integer, primary_key=True, index=True)
    building_id = Column(Integer, ForeignKey("buildings.id"))
    x = Column(Float)
    y = Column(Float)
    tx_power = Column(Float, default=20.0) # dBm
    frequency_band = Column(String, default="2.4GHz") # 2.4GHz / 5GHz
    max_users = Column(Integer, default=50)
    channel = Column(Integer, default=1)
    
    model_name = Column(String, nullable=True)
    router_tier = Column(String, nullable=True)
    antenna_gain_dbi = Column(Float, nullable=True)
    frequency_bands = Column(JSON, nullable=True)
    coverage_radius_m = Column(Float, nullable=True)

    building = relationship("Building", back_populates="routers")

class ESP32Node(Base):
    __tablename__ = "esp32_nodes"

    id = Column(Integer, primary_key=True, index=True)
    node_id = Column(String, unique=True, index=True)
    building_id = Column(Integer, ForeignKey("buildings.id"))
    x = Column(Float)
    y = Column(Float)

    building = relationship("Building", back_populates="esp32_nodes")

class DataSourceEnum(str, enum.Enum):
    simulated = "simulated"
    esp32_measured = "esp32_measured"

class GapSeverityEnum(str, enum.Enum):
    none = "none"
    minor = "minor"
    moderate = "moderate"
    critical = "critical"

class RSSILog(Base):
    __tablename__ = "rssi_logs"

    id = Column(Integer, primary_key=True, index=True)
    node_id = Column(String, index=True) # reference to ESP32Node
    
    router_id = Column(Integer, ForeignKey("routers.id"), nullable=True)
    measured_bandwidth_mbps = Column(Float, nullable=True)
    noise_floor_dbm = Column(Float, nullable=True)
    snr_db = Column(Float, nullable=True)
    link_speed_mbps = Column(Float, nullable=True)
    packet_loss_percent = Column(Float, nullable=True)
    data_source = Column(Enum(DataSourceEnum), nullable=True)
    connected_users = Column(Integer, nullable=True)

    rssi = Column(Float)
    timestamp = Column(String) # ISO8601 string for simplicity, or DateTime

class CoverageGrid(Base):
    __tablename__ = "coverage_grid"

    id = Column(Integer, primary_key=True, index=True)
    building_id = Column(Integer, ForeignKey("buildings.id"))
    x = Column(Float)
    y = Column(Float)
    rssi = Column(Float)
    is_simulated = Column(Boolean, default=True)

class CoverageGap(Base):
    __tablename__ = "coverage_gaps"

    id = Column(Integer, primary_key=True, index=True)
    building_id = Column(Integer, ForeignKey("buildings.id"))
    x = Column(Float)
    y = Column(Float)
    simulated_rssi = Column(Float, nullable=True)
    measured_rssi = Column(Float, nullable=True)
    simulated_bandwidth = Column(Float, nullable=True)
    measured_bandwidth = Column(Float, nullable=True)
    gap_severity = Column(Enum(GapSeverityEnum), nullable=True)
    router_id = Column(Integer, ForeignKey("routers.id"), nullable=True)
    timestamp = Column(DateTime(timezone=True), server_default=func.now())

class SystemAlert(Base):
    __tablename__ = "system_alerts"

    id = Column(Integer, primary_key=True, index=True)
    building_id = Column(Integer, ForeignKey("buildings.id"))
    classroom_id = Column(Integer, ForeignKey("classrooms.id"), nullable=True)
    message = Column(String)
    severity = Column(String) # info, warning, critical
    timestamp = Column(String) # ISO8601 string for simplicity
