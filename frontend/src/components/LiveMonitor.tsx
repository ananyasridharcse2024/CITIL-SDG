import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Activity, WifiHigh, AlertTriangle, CheckCircle2, Square, Bell } from 'lucide-react';

export default function LiveMonitor() {
    const { routers, classrooms, alerts, currentBuilding, fetchLiveTelemetry, fetchAlerts } = useStore();
    const [liveData, setLiveData] = useState<Record<number, any[]>>({});
    const [classroomData, setClassroomData] = useState<Record<number, any>>({});

    useEffect(() => {
        if (!routers || routers.length === 0 || !currentBuilding) return;

        // Initialize historical data for each router
        const initialData: Record<number, any[]> = {};
        routers.forEach(r => {
            initialData[r.id] = Array.from({ length: 20 }).map((_, i) => ({
                time: new Date(Date.now() - (20 - i) * 1000).toLocaleTimeString([], { hour12: false, second: '2-digit', minute: '2-digit' }),
                bandwidth: Math.max(10, Math.min(r.max_users * 2, r.max_users + (Math.random() * 40 - 20))),
                clients: Math.floor(Math.random() * r.max_users * 0.8),
                rssi: -50 - Math.random() * 40,
            }));
        });
        setLiveData(initialData);

        // Simulate or fetch live incoming ESP32 telemetry every 2 seconds
        const interval = setInterval(async () => {
            const telemetryPayload = await fetchLiveTelemetry(currentBuilding.id);
            await fetchAlerts(currentBuilding.id);

            setLiveData(prev => {
                const next = { ...prev };
                const now = new Date().toLocaleTimeString([], { hour12: false, second: '2-digit', minute: '2-digit' });

                // Telemetry payload is now {routers: {}, classrooms: {}}
                const rTelemetry = telemetryPayload.routers || telemetryPayload;

                routers.forEach(r => {
                    const rData = [...(next[r.id] || [])];
                    if (rData.length > 20) rData.shift();

                    const live = rTelemetry[r.id];
                    let currentBw = 0;
                    let currentClients = 0;
                    let currentRssi = 0;

                    if (live && live.bandwidth !== undefined && live.bandwidth !== null) {
                        currentBw = live.bandwidth;
                        currentClients = live.connected_users || 0;
                        currentRssi = live.rssi || -70;
                    } else {
                        // fallback to simulation if no real ESP32 data
                        const lastBw = rData[rData.length - 1]?.bandwidth || r.max_users;
                        currentBw = Math.max(5, Math.min(r.max_users * 3, lastBw + (Math.random() * 20 - 10)));
                        currentClients = Math.floor(Math.random() * r.max_users);
                        const lastRssi = rData[rData.length - 1]?.rssi || -60;
                        currentRssi = Math.max(-90, Math.min(-30, lastRssi + (Math.random() * 4 - 2)));
                    }

                    rData.push({
                        time: now,
                        bandwidth: currentBw,
                        clients: currentClients,
                        rssi: currentRssi,
                    });
                    next[r.id] = rData;
                });
                return next;
            });

            if (telemetryPayload.classrooms) {
                setClassroomData(telemetryPayload.classrooms);
            }
        }, 2000);

        return () => clearInterval(interval);
    }, [routers, currentBuilding, fetchLiveTelemetry, fetchAlerts]);

    if (!routers || routers.length === 0) {
        return (
            <div className="flex flex-col gap-6 h-full opacity-50 justify-center items-center text-center">
                <WifiHigh className="w-16 h-16 text-slate-600 mb-4" />
                <h3 className="text-xl font-medium text-slate-400">No Routers Deployed</h3>
                <p className="text-slate-500 max-w-md">Place routers on the blueprint to begin monitoring live telemetry.</p>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col gap-4 overflow-y-auto px-2 custom-scrollbar">

            {/* Alerts Section */}
            {alerts && alerts.length > 0 && (
                <div className="mb-4">
                    <h3 className="text-lg font-bold flex items-center gap-2 mb-2 text-red-400">
                        <Bell className="w-5 h-5 flex-shrink-0" /> System Alerts
                    </h3>
                    <div className="flex flex-col gap-2">
                        {alerts.slice(0, 3).map(alert => (
                            <div key={alert.id} className={`p-3 rounded-lg border ${alert.severity === 'critical' ? 'bg-red-500/10 border-red-500/30 text-red-200' : 'bg-amber-500/10 border-amber-500/30 text-amber-200'} text-sm flex justify-between items-start`}>
                                <span>{alert.message}</span>
                                <span className="text-xs opacity-50 ml-4 flex-shrink-0">{new Date(alert.timestamp).toLocaleTimeString()}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <h3 className="text-xl font-bold flex items-center gap-2 mb-2">
                <Activity className="text-emerald-500 w-6 h-6" /> Live Router Telemetry
            </h3>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 pb-6">
                {routers.map(router => {
                    const data = liveData[router.id] || [];
                    const currentBw = data[data.length - 1]?.bandwidth || 0;
                    const currentClients = data[data.length - 1]?.clients || 0;
                    const currentRssi = data[data.length - 1]?.rssi || -100;
                    const estimatedDistance = Math.pow(10.0, ((-40 - currentRssi) / (10 * 3.0)));
                    const loadPct = (currentClients / router.max_users) * 100;

                    let statusColor = "text-emerald-400";
                    let StatusIcon = CheckCircle2;
                    let bgColor = "from-emerald-500/10 to-transparent";
                    let borderColor = "border-emerald-500/20";

                    if (loadPct > 85) {
                        statusColor = "text-red-400";
                        StatusIcon = AlertTriangle;
                        bgColor = "from-red-500/10 to-transparent";
                        borderColor = "border-red-500/20";
                    } else if (loadPct > 60) {
                        statusColor = "text-amber-400";
                        StatusIcon = Activity;
                        bgColor = "from-amber-500/10 to-transparent";
                        borderColor = "border-amber-500/20";
                    }

                    return (
                        <div key={router.id} className={`glass-panel border-t-2 ${borderColor} overflow-hidden flex flex-col`}>
                            <div className={`bg-gradient-to-b ${bgColor} p-4 flex justify-between items-start`}>
                                <div>
                                    <h4 className="font-bold text-lg text-white flex items-center gap-2">
                                        AP-{router.id.toString().padStart(3, '0')}
                                        <span className={`text-xs px-2 py-0.5 rounded-full bg-slate-800 ${statusColor} border ${borderColor} flex items-center gap-1`}>
                                            <StatusIcon className="w-3 h-3" />
                                            {loadPct > 85 ? 'Overloaded' : (loadPct > 60 ? 'Heavy Load' : 'Healthy')}
                                        </span>
                                    </h4>
                                    <p className="text-xs text-slate-400">{router.frequency_band} • Channel {router.channel} • Max {router.max_users} clients</p>
                                </div>
                                <div className="text-right flex flex-col items-end gap-1">
                                    <div className="flex items-center gap-4">
                                        <div className="flex flex-col items-end">
                                            <div className="text-2xl font-mono font-bold text-white leading-none">{currentBw.toFixed(1)} <span className="text-sm font-sans text-slate-400">Mbps</span></div>
                                            <div className="text-xs text-slate-400 mt-1">{currentClients} connected</div>
                                        </div>

                                        <div className="h-full w-px bg-white/10 hidden sm:block"></div>

                                        <div className="flex flex-col items-end">
                                            <div className="text-lg font-mono font-bold text-emerald-400 leading-none">{currentRssi.toFixed(0)} <span className="text-xs font-sans text-slate-400">dBm</span></div>
                                            <div className="text-xs text-slate-400 mt-1">{estimatedDistance.toFixed(1)}m range</div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="h-40 w-full mt-2 pr-4">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={data}>
                                        <defs>
                                            <linearGradient id={`colorRssi-${router.id}`} x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                                                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                                        <XAxis dataKey="time" stroke="#64748b" fontSize={10} tickMargin={5} minTickGap={20} />
                                        <YAxis stroke="#64748b" fontSize={10} tickFormatter={(val) => `${val}`} width={30} domain={[-100, -30]} />
                                        <Tooltip
                                            contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
                                            itemStyle={{ color: '#e2e8f0' }}
                                        />
                                        <Area
                                            type="monotone"
                                            dataKey="rssi"
                                            name="Signal (dBm)"
                                            stroke="#10b981"
                                            strokeWidth={2}
                                            fillOpacity={1}
                                            fill={`url(#colorRssi-${router.id})`}
                                            isAnimationActive={false}
                                        />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Classrooms Section */}
            {classrooms && classrooms.length > 0 && (
                <>
                    <h3 className="text-xl font-bold flex items-center gap-2 mb-2 mt-4">
                        <Square className="text-sky-500 w-6 h-6" /> Classroom Telemetry Zones
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-6">
                        {classrooms.map(cr => {
                            // Find recent alerts for this classroom
                            const crAlerts = alerts?.filter(a => a.classroom_id === cr.id) || [];
                            const hasCritical = crAlerts.some(a => a.severity === 'critical');
                            const hasWarning = crAlerts.some(a => a.severity === 'warning');

                            let statusColor = "text-emerald-400";
                            let borderColor = "border-sky-500/20";
                            let bgGrad = "from-sky-500/10";
                            let statusText = "Good";

                            if (hasCritical) {
                                statusColor = "text-red-400";
                                borderColor = "border-red-500/30";
                                bgGrad = "from-red-500/10";
                                statusText = "Degraded";
                            } else if (hasWarning) {
                                statusColor = "text-amber-400";
                                borderColor = "border-amber-500/30";
                                bgGrad = "from-amber-500/10";
                                statusText = "Warning";
                            }

                            return (
                                <div key={cr.id} className={`glass-panel border-t-2 ${borderColor} p-4 bg-gradient-to-b ${bgGrad} to-transparent flex flex-col`}>
                                    <h4 className="font-bold text-lg text-white mb-1">{cr.name}</h4>
                                    <div className="flex justify-between items-center text-sm mb-3">
                                        <span className="text-slate-400">Network Status:</span>
                                        <span className={`font-semibold ${statusColor}`}>{statusText}</span>
                                    </div>

                                    {classroomData[cr.id] ? (
                                        <div className="grid grid-cols-3 gap-2 mt-auto pb-1">
                                            <div className="flex flex-col">
                                                <span className="text-[10px] text-slate-500 uppercase font-bold">RSSI</span>
                                                <span className="text-sm font-mono text-emerald-400">{classroomData[cr.id].rssi.toFixed(0)} dBm</span>
                                            </div>
                                            <div className="flex flex-col border-l border-white/5 pl-2">
                                                <span className="text-[10px] text-slate-500 uppercase font-bold">Speed</span>
                                                <span className="text-sm font-mono text-white">{classroomData[cr.id].bandwidth.toFixed(1)} <span className="text-[10px] text-slate-500">Mbps</span></span>
                                            </div>
                                            <div className="flex flex-col border-l border-white/5 pl-2">
                                                <span className="text-[10px] text-slate-500 uppercase font-bold">Users</span>
                                                <span className="text-sm font-mono text-white">{classroomData[cr.id].connected_users}</span>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="text-xs text-slate-500 mt-auto border-t border-white/5 pt-2 text-center">
                                            Awaiting Sensor Data...
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </>
            )}
        </div>
    );
}
