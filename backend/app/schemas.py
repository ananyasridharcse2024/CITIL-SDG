from pydantic import BaseModel, ConfigDict
from typing import List, Optional, Any

class WallBase(BaseModel):
    x1: float
    y1: float
    x2: float
    y2: float
    material_type: str

class WallCreate(WallBase):
    building_id: int

class Wall(WallBase):
    id: int
    building_id: int
    model_config = ConfigDict(from_attributes=True)

class RouterBase(BaseModel):
    x: float
    y: float
    tx_power: float = 20.0
    frequency_band: str = "2.4GHz"
    max_users: int = 50
    channel: int = 1
    
    model_name: Optional[str] = None
    router_tier: Optional[str] = None
    antenna_gain_dbi: Optional[float] = None
    frequency_bands: Optional[Any] = None
    coverage_radius_m: Optional[float] = None

class RouterCreate(RouterBase):
    building_id: int

class Router(RouterBase):
    id: int
    building_id: int
    model_config = ConfigDict(from_attributes=True)

class BuildingBase(BaseModel):
    name: str
    scale_factor: float = 1.0
    google_place_id: Optional[str] = None
    lat_lng_bounds: Optional[Any] = None
    footprint_polygon: Optional[Any] = None

class BuildingCreate(BuildingBase):
    blueprint_image_path: Optional[str] = None

class Building(BuildingBase):
    id: int
    blueprint_image_path: Optional[str] = None
    walls: List[Wall] = []
    routers: List[Router] = []
    model_config = ConfigDict(from_attributes=True)

class ClassroomBase(BaseModel):
    name: str
    x: float
    y: float
    width: float
    height: float

class ClassroomCreate(ClassroomBase):
    building_id: int

class Classroom(ClassroomBase):
    id: int
    building_id: int
    model_config = ConfigDict(from_attributes=True)

class SystemAlertBase(BaseModel):
    building_id: int
    classroom_id: Optional[int] = None
    message: str
    severity: str
    timestamp: str

class SystemAlertCreate(SystemAlertBase):
    pass

class SystemAlert(SystemAlertBase):
    id: int
    model_config = ConfigDict(from_attributes=True)

class ESP32NodeBase(BaseModel):
    node_id: str
    x: float
    y: float

class ESP32NodeCreate(ESP32NodeBase):
    building_id: int

class ESP32Node(ESP32NodeBase):
    id: int
    building_id: int
    model_config = ConfigDict(from_attributes=True)

class RSSILogBase(BaseModel):
    node_id: str
    rssi: float
    timestamp: str
    
    router_id: Optional[int] = None
    measured_bandwidth_mbps: Optional[float] = None
    noise_floor_dbm: Optional[float] = None
    snr_db: Optional[float] = None
    link_speed_mbps: Optional[float] = None
    packet_loss_percent: Optional[float] = None
    data_source: Optional[str] = None
    connected_users: Optional[int] = None

class RSSILogCreate(RSSILogBase):
    pass

class RSSILog(RSSILogBase):
    id: int
    model_config = ConfigDict(from_attributes=True)

class CoverageGridBase(BaseModel):
    x: float
    y: float
    rssi: float
    is_simulated: bool = True
    router_id: Optional[int] = None

class CoverageGrid(CoverageGridBase):
    id: int
    building_id: int
    model_config = ConfigDict(from_attributes=True)

class TelemetryReading(BaseModel):
    router_id: Optional[str] = None
    ssid: Optional[str] = None
    bssid: Optional[str] = None
    rssi: float
    frequency_band: Optional[str] = None
    channel: Optional[int] = None
    measured_bandwidth_mbps: Optional[float] = None
    noise_floor_dbm: Optional[float] = None
    snr_db: Optional[float] = None
    link_speed_mbps: Optional[float] = None
    packet_loss_percent: Optional[float] = None
    connected_users: Optional[int] = None

class TelemetryPayload(BaseModel):
    node_id: str
    building_id: Optional[int] = None
    x: float
    y: float
    timestamp: str
    readings: List[TelemetryReading]

import datetime
class CoverageGapBase(BaseModel):
    building_id: int
    x: float
    y: float
    simulated_rssi: Optional[float] = None
    measured_rssi: Optional[float] = None
    simulated_bandwidth: Optional[float] = None
    measured_bandwidth: Optional[float] = None
    gap_severity: Optional[str] = None
    router_id: Optional[int] = None

class CoverageGap(CoverageGapBase):
    id: int
    timestamp: Optional[datetime.datetime] = None
    model_config = ConfigDict(from_attributes=True)
