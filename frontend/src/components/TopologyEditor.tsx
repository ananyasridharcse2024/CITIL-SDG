import React, { useRef, useState, useEffect } from 'react';
import { useStore } from '../store';
import { Pencil, MousePointer2, Play, Ruler, Hexagon, Wifi, Router as RouterIcon, Square } from 'lucide-react';
import RouterLibrary, { ROUTER_MODELS } from './RouterLibrary';

type Tool = 'select' | 'wall' | 'router' | 'classroom';

export default function TopologyEditor() {
    const { currentBuilding, walls, routers, classrooms, heatmap, addWall, addRouter, addClassroom, simulateCoverage, isLoading, fetchHeatmap } = useStore();
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    const [activeTool, setActiveTool] = useState<Tool>('select');
    const [isDrawing, setIsDrawing] = useState(false);
    const [startPoint, setStartPoint] = useState<{ x: number, y: number } | null>(null);
    const [currentMouse, setCurrentMouse] = useState<{ x: number, y: number } | null>(null);

    // Pan & Zoom states
    const [camera, setCamera] = useState({ x: 0, y: 0, zoom: 1 });
    const [isPanning, setIsPanning] = useState(false);
    const [lastPanPos, setLastPanPos] = useState({ x: 0, y: 0 });

    // Constants
    const GRID_SIZE = 20;

    // Convert screen coordinates to canvas/map coordinates relative to camera
    const getMapPos = (e: React.MouseEvent | MouseEvent | React.DragEvent) => {
        if (!canvasRef.current) return { x: 0, y: 0 };
        const rect = canvasRef.current.getBoundingClientRect();
        return {
            x: (e.clientX - rect.left - camera.x) / camera.zoom,
            y: (e.clientY - rect.top - camera.y) / camera.zoom
        };
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        if (!currentBuilding) return;

        try {
            const modelData = JSON.parse(e.dataTransfer.getData("application/json"));
            const pos = getMapPos(e);

            addRouter({
                building_id: currentBuilding.id,
                x: pos.x,
                y: pos.y,
                tx_power: modelData.tx_power,
                frequency_band: modelData.bands.join(","),
                max_users: modelData.max_clients,
                channel: 1,
                // Add extended fields directly handled by backend but UI mock needs them
                model_name: modelData.model_name,
                router_tier: modelData.tier,
                antenna_gain_dbi: modelData.gain_dbi,
                frequency_bands: modelData.bands,
                coverage_radius_m: modelData.radius_m
            } as any);
        } catch (err) { }
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
    };

    const handleMouseDown = (e: React.MouseEvent) => {
        if (!currentBuilding) return;

        // Middle mouse button or Select tool dragging = Pan
        if (e.button === 1 || (e.button === 0 && activeTool === 'select')) {
            setIsPanning(true);
            setLastPanPos({ x: e.clientX, y: e.clientY });
            return;
        }

        const pos = getMapPos(e);

        if (activeTool === 'wall' || activeTool === 'classroom') {
            setIsDrawing(true);
            setStartPoint({ x: Math.round(pos.x / GRID_SIZE) * GRID_SIZE, y: Math.round(pos.y / GRID_SIZE) * GRID_SIZE });
        } else if (activeTool === 'router') {
            addRouter({
                building_id: currentBuilding.id,
                x: pos.x,
                y: pos.y,
                tx_power: 20,
                frequency_band: "2.4GHz",
                max_users: 50,
                channel: 1
            });
            setActiveTool('select');
        }
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (isPanning) {
            const dx = e.clientX - lastPanPos.x;
            const dy = e.clientY - lastPanPos.y;
            setCamera(c => ({ ...c, x: c.x + dx, y: c.y + dy }));
            setLastPanPos({ x: e.clientX, y: e.clientY });
            return;
        }

        const pos = getMapPos(e);
        setCurrentMouse(pos);

        if (activeTool === 'wall' && isDrawing && startPoint) {
            // Draw preview is handled in the render loop
        }
    };

    const handleMouseUp = (e: React.MouseEvent) => {
        if (isPanning) {
            setIsPanning(false);
            return;
        }

        if (activeTool === 'wall' && isDrawing && startPoint && currentBuilding) {
            const pos = getMapPos(e);
            const endPoint = { x: Math.round(pos.x / GRID_SIZE) * GRID_SIZE, y: Math.round(pos.y / GRID_SIZE) * GRID_SIZE };

            if (startPoint.x !== endPoint.x || startPoint.y !== endPoint.y) {
                addWall({
                    building_id: currentBuilding.id,
                    x1: startPoint.x,
                    y1: startPoint.y,
                    x2: endPoint.x,
                    y2: endPoint.y,
                    material_type: "Concrete" // default
                });
            }
            setIsDrawing(false);
            setStartPoint(null);
        } else if (activeTool === 'classroom' && isDrawing && startPoint && currentBuilding) {
            const pos = getMapPos(e);
            const endPoint = { x: Math.round(pos.x / GRID_SIZE) * GRID_SIZE, y: Math.round(pos.y / GRID_SIZE) * GRID_SIZE };

            if (startPoint.x !== endPoint.x || startPoint.y !== endPoint.y) {
                addClassroom({
                    building_id: currentBuilding.id,
                    name: `Classroom ${classrooms?.length ? classrooms.length + 1 : 1}`,
                    x: Math.min(startPoint.x, endPoint.x),
                    y: Math.min(startPoint.y, endPoint.y),
                    width: Math.abs(endPoint.x - startPoint.x),
                    height: Math.abs(endPoint.y - startPoint.y)
                });
            }
            setIsDrawing(false);
            setStartPoint(null);
        }
    };

    // Use native wheel event for zooming to be able to preventDefault efficiently
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const handleWheel = (e: WheelEvent) => {
            e.preventDefault();
            const zoomSensitivity = 0.001;
            const delta = -e.deltaY * zoomSensitivity;

            setCamera(c => {
                let newZoom = c.zoom * Math.exp(delta);
                newZoom = Math.min(Math.max(0.1, newZoom), 5); // Clamp zoom

                // Zoom towards mouse
                const rect = canvas.getBoundingClientRect();
                const mouseX = e.clientX - rect.left;
                const mouseY = e.clientY - rect.top;

                const mapX = (mouseX - c.x) / c.zoom;
                const mapY = (mouseY - c.y) / c.zoom;

                return {
                    x: mouseX - mapX * newZoom,
                    y: mouseY - mapY * newZoom,
                    zoom: newZoom
                };
            });
        };

        canvas.addEventListener('wheel', handleWheel, { passive: false });
        return () => canvas.removeEventListener('wheel', handleWheel);
    }, []);

    // Render loop
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Resize canvas
        if (containerRef.current) {
            canvas.width = containerRef.current.clientWidth;
            canvas.height = containerRef.current.clientHeight;
        }

        // Clear
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.save();
        ctx.translate(camera.x, camera.y);
        ctx.scale(camera.zoom, camera.zoom);

        // Calculate visible boundaries for grid rendering efficiently
        const minX = -camera.x / camera.zoom;
        const maxX = (canvas.width - camera.x) / camera.zoom;
        const minY = -camera.y / camera.zoom;
        const maxY = (canvas.height - camera.y) / camera.zoom;

        // Draw Heatmap
        if (heatmap && heatmap.length > 0) {
            heatmap.forEach(hp => {
                let r, g, b, a = 0.5;
                if (hp.rssi < -85) { r = 239; g = 68; b = 68; } // Red 500
                else if (hp.rssi < -70) { r = 245; g = 158; b = 11; } // Amber 500
                else { r = 16; g = 185; b = 129; } // Emerald 500

                ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a})`;
                ctx.fillRect(hp.x, hp.y, 20, 20); // Expand visual size for visibility
            });
        }

        // Draw Grid
        ctx.beginPath();
        ctx.strokeStyle = '#ffffff10';
        ctx.lineWidth = 1 / camera.zoom;
        const startX = Math.floor(minX / GRID_SIZE) * GRID_SIZE;
        const startY = Math.floor(minY / GRID_SIZE) * GRID_SIZE;
        for (let x = startX; x <= maxX; x += GRID_SIZE) {
            ctx.moveTo(x, minY); ctx.lineTo(x, maxY);
        }
        for (let y = startY; y <= maxY; y += GRID_SIZE) {
            ctx.moveTo(minX, y); ctx.lineTo(maxX, y);
        }
        ctx.stroke();

        // Draw Walls
        walls?.forEach(wall => {
            ctx.beginPath();
            ctx.moveTo(wall.x1, wall.y1);
            ctx.lineTo(wall.x2, wall.y2);
            ctx.strokeStyle = '#94a3b8'; // slate-400
            ctx.lineWidth = 4 / camera.zoom;
            ctx.lineCap = 'round';
            ctx.stroke();

            // Material label
            ctx.fillStyle = '#94a3b8';
            ctx.font = `${10 / camera.zoom}px sans-serif`;
            ctx.fillText(wall.material_type, (wall.x1 + wall.x2) / 2 + 5 / camera.zoom, (wall.y1 + wall.y2) / 2 + 5 / camera.zoom);
        });

        // Draw current drawing wall or classroom
        if (isDrawing && startPoint && currentMouse) {
            const endPoint = { x: Math.round(currentMouse.x / GRID_SIZE) * GRID_SIZE, y: Math.round(currentMouse.y / GRID_SIZE) * GRID_SIZE };

            if (activeTool === 'wall') {
                ctx.beginPath();
                ctx.moveTo(startPoint.x, startPoint.y);
                ctx.lineTo(endPoint.x, endPoint.y);
                ctx.strokeStyle = '#3b82f6'; // blue-500
                ctx.lineWidth = 4 / camera.zoom;
                ctx.lineCap = 'round';
                ctx.stroke();
            } else if (activeTool === 'classroom') {
                const x = Math.min(startPoint.x, endPoint.x);
                const y = Math.min(startPoint.y, endPoint.y);
                const w = Math.abs(endPoint.x - startPoint.x);
                const h = Math.abs(endPoint.y - startPoint.y);
                ctx.fillStyle = 'rgba(56, 189, 248, 0.2)'; // sky-400 with opacity
                ctx.fillRect(x, y, w, h);
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 2 / camera.zoom;
                ctx.strokeRect(x, y, w, h);
            }
        }

        // Draw Classrooms
        classrooms?.forEach(cr => {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.15)'; // sky-400
            ctx.fillRect(cr.x, cr.y, cr.width, cr.height);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2 / camera.zoom;
            ctx.strokeRect(cr.x, cr.y, cr.width, cr.height);

            // Classroom name
            ctx.fillStyle = '#38bdf8';
            ctx.font = `${12 / camera.zoom}px sans-serif`;
            ctx.fillText(cr.name, cr.x + 5 / camera.zoom, cr.y + 15 / camera.zoom);
        });

        // Draw Routers
        routers?.forEach(router => {
            const modelSpecs = ROUTER_MODELS.find(m => m.model_name === (router as any).model_name);
            const rColor = modelSpecs ? modelSpecs.color : '#3b82f6';
            const rRadius = modelSpecs ? modelSpecs.radius_m : router.tx_power * 1.5;

            ctx.beginPath();
            ctx.arc(router.x, router.y, 8 / camera.zoom, 0, Math.PI * 2);
            ctx.fillStyle = rColor;
            ctx.fill();
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2 / camera.zoom;
            ctx.stroke();

            // Range indicator
            ctx.beginPath();
            ctx.arc(router.x, router.y, rRadius * (GRID_SIZE / 10), 0, Math.PI * 2);

            // Convert hex to rgb for opacity
            const hex = rColor.replace('#', '');
            const r = parseInt(hex.substring(0, 2), 16);
            const g = parseInt(hex.substring(2, 4), 16);
            const b = parseInt(hex.substring(4, 6), 16);

            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.1)`;
            ctx.fill();
            ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.4)`;
            ctx.lineWidth = 1 / camera.zoom;
            ctx.stroke();

            // ID text
            ctx.fillStyle = 'white';
            ctx.font = `${10 / camera.zoom}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`AP-${router.id}`, router.x, router.y - 15 / camera.zoom);
        });

        // Draw Hover effect for placement
        if (activeTool === 'router' && currentMouse) {
            ctx.beginPath();
            ctx.arc(currentMouse.x, currentMouse.y, 10 / camera.zoom, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(59, 130, 246, 0.5)';
            ctx.fill();
        }

        ctx.restore();

    }, [walls, routers, activeTool, isDrawing, startPoint, currentMouse, heatmap, camera]);

    const handleSimulationClick = async () => {
        if (!currentBuilding) return;
        await simulateCoverage(currentBuilding.id);

        // Poll for heatmap every 1 second until results arrive since it's a background task
        const pollInterval = setInterval(async () => {
            await fetchHeatmap(currentBuilding.id);
            if (useStore.getState().heatmap.length > 0) {
                clearInterval(pollInterval);
            }
        }, 1000);

        // Stop polling after 10 seconds acting as timeout
        setTimeout(() => {
            clearInterval(pollInterval);
        }, 10000);
    };

    return (
        <div className="h-full flex flex-col p-6 gap-6">
            {/* Toolbar */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 glass-panel p-2">
                    <button
                        onClick={() => setActiveTool('select')}
                        className={`p-2 rounded-lg transition-colors ${activeTool === 'select' ? 'bg-primary text-white' : 'text-slate-400 hover:text-white'}`}
                        title="Select & Pan"
                    >
                        <MousePointer2 className="w-5 h-5" />
                    </button>
                    <button
                        onClick={() => setActiveTool('wall')}
                        className={`p-2 rounded-lg transition-colors ${activeTool === 'wall' ? 'bg-primary text-white' : 'text-slate-400 hover:text-white'}`}
                        title="Draw Wall"
                    >
                        <Pencil className="w-5 h-5" />
                    </button>
                    <button
                        onClick={() => setActiveTool('router')}
                        className={`p-2 rounded-lg transition-colors ${activeTool === 'router' ? 'bg-primary text-white' : 'text-slate-400 hover:text-white'}`}
                        title="Place Router"
                    >
                        <RouterIcon className="w-5 h-5" />
                    </button>
                    <button
                        onClick={() => setActiveTool('classroom')}
                        className={`p-2 rounded-lg transition-colors ${activeTool === 'classroom' ? 'bg-primary text-white' : 'text-slate-400 hover:text-white'}`}
                        title="Draw Classroom"
                    >
                        <Square className="w-5 h-5" />
                    </button>
                </div>

                <div className="flex items-center gap-3 glass-panel p-2">
                    <div className="flex items-center gap-2 px-3 border-r border-white/10">
                        <span className="text-sm text-slate-400">Scale:</span>
                        <span className="font-mono text-white text-sm">1px = 1m</span>
                        <Ruler className="w-4 h-4 text-slate-500" />
                    </div>
                    <button
                        onClick={handleSimulationClick}
                        disabled={isLoading || !currentBuilding}
                        className={`btn-primary bg-accent hover:bg-violet-600 ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                        <Play className={`w-4 h-4 ${isLoading ? 'animate-pulse' : ''}`} />
                        <span>{isLoading ? 'Simulating...' : 'Run Simulation'}</span>
                    </button>
                </div>
            </div>

            {/* Editor Area with Sidebar */}
            <div className="flex-1 flex gap-6 overflow-hidden">
                {/* Router Library Sidebar */}
                <div className="w-80 glass-panel flex flex-col pt-4 overflow-hidden relative z-10 bg-slate-900 border border-white/10 shadow-2xl">
                    <h3 className="text-white font-bold px-4 mb-3 flex items-center gap-2">
                        <Wifi className="w-5 h-5 text-primary" />
                        Hardware Library
                    </h3>
                    <div className="flex-1 overflow-auto">
                        <RouterLibrary />
                    </div>
                </div>

                {/* Canvas */}
                <div
                    ref={containerRef}
                    className="flex-1 rounded-xl overflow-hidden glass-panel relative shadow-2xl border-white/10 bg-[#0f172a]"
                    style={{ cursor: isPanning ? 'grabbing' : (activeTool === 'select' ? 'grab' : 'crosshair') }}
                >
                    <canvas
                        ref={canvasRef}
                        onMouseDown={handleMouseDown}
                        onMouseMove={handleMouseMove}
                        onMouseUp={handleMouseUp}
                        onMouseLeave={handleMouseUp}
                        onDrop={handleDrop}
                        onDragOver={handleDragOver}
                        className="w-full h-full"
                    />

                    {(!walls?.length && (!routers || routers.length === 0)) && activeTool === 'select' && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none opacity-50 z-0">
                            <Hexagon className="w-16 h-16 text-slate-500 mb-4 animate-pulse" />
                            <p className="text-slate-400 text-lg">Scroll to zoom, drag to pan. Drag a router to begin.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
