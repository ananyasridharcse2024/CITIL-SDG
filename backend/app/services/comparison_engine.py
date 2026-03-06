import math
import numpy as np
from sqlalchemy.orm import Session
from .. import models, schemas
from sklearn.cluster import DBSCAN
from typing import List, Dict, Any

def get_bandwidth(rssi: float, noise_floor: float, channel_width_mhz: float = 40.0) -> float:
    if rssi is None or noise_floor is None:
        return 0.0
    snr_db = rssi - noise_floor
    if snr_db <= 0:
        return 0.0
    snr_linear = math.pow(10, snr_db / 10.0)
    b_hz = channel_width_mhz * 1e6
    capacity_bps = b_hz * math.log2(1 + snr_linear)
    return capacity_bps / 1e6

def detect_gaps_and_cluster(db: Session, building_id: int):
    grid = db.query(models.CoverageGrid).filter(
        models.CoverageGrid.building_id == building_id, 
        models.CoverageGrid.is_simulated == True
    ).all()
    
    logs = db.query(models.RSSILog).join(
        models.ESP32Node, models.RSSILog.node_id == models.ESP32Node.node_id
    ).filter(models.ESP32Node.building_id == building_id).all()
    
    measurements_by_cell = {}
    esp32_nodes = db.query(models.ESP32Node).filter(models.ESP32Node.building_id == building_id).all()
    node_locs = {n.node_id: (n.x, n.y) for n in esp32_nodes}
    
    for log in logs:
        if log.node_id not in node_locs:
            continue
        nx, ny = node_locs[log.node_id]
        cx, cy = round(nx), round(ny)
        cell = (cx, cy)
        if cell not in measurements_by_cell:
            measurements_by_cell[cell] = []
        measurements_by_cell[cell].append(log)

    db.query(models.CoverageGap).filter(models.CoverageGap.building_id == building_id).delete()
    
    noise_floor_default = -95.0
    gaps = []
    gap_map = []
    
    for g in grid:
        cell = (round(g.x), round(g.y))
        
        sim_bw = get_bandwidth(g.rssi, noise_floor_default)
        avg_measured_bw = 0.0
        avg_measured_rssi = -100.0
        
        severity = models.GapSeverityEnum.none
        
        if cell in measurements_by_cell:
            cell_logs = measurements_by_cell[cell]
            avg_measured_rssi = sum([l.rssi for l in cell_logs]) / len(cell_logs)
            
            mbw_list = [l.measured_bandwidth_mbps for l in cell_logs if l.measured_bandwidth_mbps is not None]
            if mbw_list:
                avg_measured_bw = sum(mbw_list) / len(mbw_list)
            else:
                avg_measured_bw = get_bandwidth(avg_measured_rssi, noise_floor_default)
            
            bw_gap = sim_bw - avg_measured_bw
            
            if bw_gap > 60 or avg_measured_bw < 10:
                severity = models.GapSeverityEnum.critical
            elif bw_gap >= 30:
                severity = models.GapSeverityEnum.moderate
            elif bw_gap >= 10:
                severity = models.GapSeverityEnum.minor
                
        # Only log actionable gaps to DB
        if severity != models.GapSeverityEnum.none:
            gap_record = models.CoverageGap(
                building_id=building_id,
                x=g.x, y=g.y,
                simulated_rssi=g.rssi,
                measured_rssi=avg_measured_rssi if avg_measured_rssi > -100 else None,
                simulated_bandwidth=sim_bw,
                measured_bandwidth=avg_measured_bw if avg_measured_bw > 0 else None,
                gap_severity=severity
            )
            gaps.append(gap_record)
            
            gap_map.append({
                "x": g.x, "y": g.y,
                "severity": severity.value,
                "gap": sim_bw - avg_measured_bw
            })
            
    if gaps:
        db.bulk_save_objects(gaps)
        db.commit()

    severe_gaps = [g for g in gaps if g.gap_severity in (models.GapSeverityEnum.critical, models.GapSeverityEnum.moderate)]
    gap_zones = []
    
    if severe_gaps:
        X = np.array([[g.x, g.y] for g in severe_gaps])
        dbscan = DBSCAN(eps=2.0, min_samples=1)
        labels = dbscan.fit_predict(X)
        
        clusters = {}
        for i, label in enumerate(labels):
            if label == -1: continue
            if label not in clusters:
                clusters[label] = []
            clusters[label].append(severe_gaps[i])
            
        for label, cluster_gaps in clusters.items():
            xs = [g.x for g in cluster_gaps]
            ys = [g.y for g in cluster_gaps]
            min_x, max_x = min(xs), max(xs)
            min_y, max_y = min(ys), max(ys)
            
            poly = [
                {"x": min_x, "y": min_y},
                {"x": max_x, "y": min_y},
                {"x": max_x, "y": max_y},
                {"x": min_x, "y": max_y}
            ]
            area = (max_x - min_x) * (max_y - min_y)
            if area == 0:
                area = 1.0
                
            avg_bw_gap = sum([(g.simulated_bandwidth - g.measured_bandwidth) for g in cluster_gaps]) / len(cluster_gaps)
            
            gap_zones.append({
                "centroid": {"x": sum(xs)/len(xs), "y": sum(ys)/len(ys)},
                "severity": cluster_gaps[0].gap_severity.value,
                "affected_area_sqm": area,
                "avg_bandwidth_gap_mbps": avg_bw_gap,
                "polygon": poly
            })
            
    # Compute simulated and real heatmap data for response
    simulated_heatmap = [{"x": g.x, "y": g.y, "bandwidth": get_bandwidth(g.rssi, noise_floor_default)} for g in grid]
    
    # Simple real heatmap for cells with data
    real_heatmap = []
    for (cx, cy), logs in measurements_by_cell.items():
        avg_rssi = sum(l.rssi for l in logs)/len(logs)
        mbw_list = [l.measured_bandwidth_mbps for l in logs if l.measured_bandwidth_mbps]
        bw = sum(mbw_list)/len(mbw_list) if mbw_list else get_bandwidth(avg_rssi, noise_floor_default)
        real_heatmap.append({"x": float(cx), "y": float(cy), "bandwidth": bw})
            
    summary = {
        "critical": len([g for g in gaps if g.gap_severity == models.GapSeverityEnum.critical]),
        "moderate": len([g for g in gaps if g.gap_severity == models.GapSeverityEnum.moderate]),
        "minor": len([g for g in gaps if g.gap_severity == models.GapSeverityEnum.minor])
    }
            
    return {
        "simulated_heatmap": simulated_heatmap,
        "real_heatmap": real_heatmap,
        "gap_map": gap_map,
        "gap_zones": gap_zones,
        "gap_summary": summary
    }
