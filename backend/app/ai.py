from sklearn.cluster import KMeans
import numpy as np
from sqlalchemy.orm import Session
from . import models

def analyze_and_suggest_router_placement(db: Session, building_id: int):
    routers = db.query(models.Router).filter(models.Router.building_id == building_id).all()
    esp32_nodes = db.query(models.ESP32Node).filter(models.ESP32Node.building_id == building_id).all()
    gaps = db.query(models.CoverageGap).filter(models.CoverageGap.building_id == building_id).all()
    logs = db.query(models.RSSILog).filter(models.RSSILog.data_source == models.DataSourceEnum.esp32_measured).all()
    
    alerts = []
    suggestions = []
    health = {}
    
    from .services.comparison_engine import detect_gaps_and_cluster
    cluster_res = detect_gaps_and_cluster(db, building_id)
    gap_zones = cluster_res.get("gap_zones", [])
    
    for zone in gap_zones:
        if zone["severity"] == models.GapSeverityEnum.critical.value and zone["affected_area_sqm"] > 10.0:
            cx, cy = zone["centroid"]["x"], zone["centroid"]["y"]
            alerts.append({
                "type": "dead_zone",
                "severity": "critical",
                "router_id": None,
                "location": {"x": cx, "y": cy},
                "message": f"Dead zone detected at ({cx:.1f}, {cy:.1f}). No usable bandwidth in {zone['affected_area_sqm']:.1f}m².",
                "suggestion": f"Place new router at gap centroid or increase TX power"
            })
            suggestions.append({"x": cx, "y": cy, "reason": "CRITICAL dead zone centroid"})

    for r in routers:
        r_gaps = [g for g in gaps if g.router_id == r.id and g.simulated_bandwidth and g.measured_bandwidth]
        
        avg_sim = sum([g.simulated_bandwidth for g in r_gaps]) / len(r_gaps) if r_gaps else 0
        avg_meas = sum([g.measured_bandwidth for g in r_gaps]) / len(r_gaps) if r_gaps else 0
        
        ratio = (avg_meas / avg_sim) if avg_sim > 0 else 1.0
        efficiency_pct = int(ratio * 100)
        
        if avg_sim > 0 and ratio < 0.3:
            alerts.append({
                "type": "underperformance",
                "severity": "warning",
                "router_id": f"AP-{r.id:03d}",
                "location": {"x": r.x, "y": r.y},
                "message": f"Router AP-{r.id:03d} delivering only {efficiency_pct}% of expected bandwidth.",
                "suggestion": "Check channel congestion, switch to 5GHz, inspect physical obstructions."
            })
            
        r_logs = [l for l in logs if l.router_id == r.id and l.packet_loss_percent is not None]
        loss_nodes = set([l.node_id for l in r_logs if l.packet_loss_percent > 5.0])
        if len(loss_nodes) >= 3:
            alerts.append({
                "type": "packet_loss",
                "severity": "warning",
                "router_id": f"AP-{r.id:03d}",
                "location": {"x": r.x, "y": r.y},
                "message": f"High packet loss cluster near AP-{r.id:03d} - {len(loss_nodes)} nodes affected.",
                "suggestion": "Change channel, scan for RF interference sources."
            })
            
        if len(r_logs) > 20:
            # Sort logs assuming auto-incrementing ID for chronological
            r_logs_sorted = sorted(r_logs, key=lambda l: l.id)
            first_half = sum([l.measured_bandwidth_mbps for l in r_logs_sorted[:10] if l.measured_bandwidth_mbps]) / 10
            second_half = sum([l.measured_bandwidth_mbps for l in r_logs_sorted[-10:] if l.measured_bandwidth_mbps]) / 10
            if second_half < first_half * 0.7:
                alerts.append({
                    "type": "degradation",
                    "severity": "info",
                    "router_id": f"AP-{r.id:03d}",
                    "location": {"x": r.x, "y": r.y},
                    "message": f"Bandwidth degradation trend detected on AP-{r.id:03d}.",
                    "suggestion": "Schedule maintenance or router reboot."
                })
        
        health[f"AP-{r.id:03d}"] = {
            "status": "critical" if efficiency_pct < 30 else ("degraded" if efficiency_pct < 70 else "healthy"),
            "efficiency_pct": efficiency_pct,
            "bandwidth_delivery_ratio": ratio,
            "suggestions": []
        }
        
    overall_score = sum([h["efficiency_pct"] for h in health.values()]) / len(health) if health else 100.0

    return {
        "alerts": alerts,
        "router_health": health,
        "gap_zones": gap_zones,
        "suggested_new_router_positions": suggestions,
        "overall_coverage_score": overall_score
    }
