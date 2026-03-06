import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { Activity, AlertTriangle, CheckCircle2, Layout, Map, ActivitySquare, Scale, BrainCircuit, FileBarChart } from 'lucide-react';

import TopologyEditor from './TopologyEditor';
import LiveMonitor from './LiveMonitor';

export default function Dashboard() {
    const { currentBuilding, isLoading, aiAnalysis, fetchAiAnalysis, comparisonData, fetchComparison } = useStore();
    const [activeTab, setActiveTab] = useState('comparison');

    useEffect(() => {
        if (currentBuilding) {
            if (activeTab === 'ai' && !aiAnalysis) fetchAiAnalysis(currentBuilding.id);
            if (activeTab === 'comparison' && !comparisonData) fetchComparison(currentBuilding.id);
        }
    }, [activeTab, currentBuilding]);



    const TABS = [
        { id: 'blueprint', label: 'Blueprint', icon: Layout },
        { id: 'simulation', label: 'Simulation', icon: Map },
        { id: 'live', label: 'Live Monitor', icon: ActivitySquare },
        { id: 'comparison', label: 'Comparison', icon: Scale },
        { id: 'ai', label: 'AI Analysis', icon: BrainCircuit },
        { id: 'reports', label: 'Reports', icon: FileBarChart },
    ];

    if (!currentBuilding) return null;

    return (
        <div className="h-full flex flex-col p-6 overflow-hidden">
            {/* Header & Tabs */}
            <div className="flex flex-col gap-6 mb-6 shrink-0">
                <div className="flex justify-between items-end">
                    <div>
                        <h2 className="text-2xl font-bold text-white">{currentBuilding.name} Dashboard</h2>
                        <p className="text-slate-400">Comprehensive view of simulated and real network data</p>
                    </div>
                    <div className="flex gap-2">
                        <span className="flex items-center gap-2 bg-emerald-500/10 text-emerald-400 px-3 py-1 rounded-full text-sm font-medium border border-emerald-500/20">
                            <Activity className="w-4 h-4" /> System Healthy
                        </span>
                    </div>
                </div>

                <div className="flex gap-2 overflow-x-auto pb-2 custom-scrollbar">
                    {TABS.map((t) => (
                        <button
                            key={t.id}
                            onClick={() => setActiveTab(t.id)}
                            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all shrink-0 ${activeTab === t.id
                                ? 'bg-primary text-white shadow-lg shadow-primary/20'
                                : 'bg-surfaceHighlight text-slate-400 hover:text-white hover:bg-white/10 border border-white/5'
                                }`}
                        >
                            <t.icon className="w-4 h-4" />
                            {t.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Tab Contents */}
            <div className="flex-1 overflow-auto custom-scrollbar">

                {/* ---------- COMPARISON TAB ---------- */}
                {activeTab === 'comparison' && (
                    <div className="flex flex-col gap-6 h-full">
                        <div className="flex gap-4 items-center mb-2">
                            <h3 className="text-xl font-bold flex items-center gap-2">
                                <Scale className="text-primary w-6 h-6" /> Comparison Engine
                            </h3>
                            <button className="btn-secondary ml-auto text-sm py-1.5 px-3">Run Gap Analysis</button>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-[400px]">
                            {/* Simulated Heatmap View */}
                            <div className="glass-panel flex flex-col overflow-hidden relative group">
                                <div className="absolute top-4 left-4 z-10 bg-slate-900/80 backdrop-blur-sm border border-white/10 px-3 py-1 rounded-lg">
                                    <span className="text-white font-medium text-sm flex items-center gap-2">
                                        <div className="w-2 h-2 rounded-full bg-blue-400"></div> Simulated Theory
                                    </span>
                                </div>
                                <div className="flex-1 bg-slate-900 flex items-center justify-center relative bg-grid-pattern overflow-hidden">
                                    <Map className="w-16 h-16 text-slate-800 absolute" />
                                    {/* Mock Heatmap Render */}
                                    <div className="absolute inset-[20%] bg-emerald-500/30 blur-3xl rounded-full"></div>
                                    <div className="absolute inset-[40%] bg-blue-500/40 blur-2xl rounded-full"></div>
                                    <div className="absolute right-[20%] bottom-[30%] w-32 h-32 bg-amber-500/30 blur-2xl rounded-full"></div>
                                </div>
                            </div>

                            {/* Measured Heatmap View */}
                            <div className="glass-panel flex flex-col overflow-hidden relative group">
                                <div className="absolute top-4 left-4 z-10 bg-slate-900/80 backdrop-blur-sm border border-white/10 px-3 py-1 rounded-lg">
                                    <span className="text-white font-medium text-sm flex items-center gap-2">
                                        <div className="w-2 h-2 rounded-full bg-emerald-400"></div> Reality (ESP32)
                                    </span>
                                </div>
                                <div className="flex-1 bg-slate-900 flex items-center justify-center relative bg-grid-pattern overflow-hidden">
                                    <Map className="w-16 h-16 text-slate-800 absolute" />
                                    {/* Mock Measured Render with Gap */}
                                    <div className="absolute inset-[25%] bg-emerald-500/30 blur-3xl rounded-full"></div>
                                    <div className="absolute left-[30%] top-[40%] w-48 h-48 bg-blue-500/40 blur-2xl rounded-full"></div>
                                    {/* Dead Zone Highlight */}
                                    <div className="absolute right-[15%] bottom-[20%] w-40 h-40 border-2 border-red-500/50 bg-red-500/10 flex items-center justify-center">
                                        <span className="text-red-500 font-bold text-xs bg-slate-900/80 px-2 py-1 rounded">DEAD ZONE</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Gap Analysis Stats */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="glass-panel p-5">
                                <h4 className="text-slate-400 font-medium text-sm mb-1">Average Bandwidth Deviation</h4>
                                <p className="text-3xl font-bold text-red-400">
                                    {comparisonData && comparisonData.gap_zones.length > 0 ?
                                        "-" + (comparisonData.gap_zones.reduce((acc: number, g: any) => acc + g.avg_bandwidth_gap_mbps, 0) / comparisonData.gap_zones.length).toFixed(1) + " Mbps"
                                        : "0.0 Mbps"}
                                </p>
                                <p className="text-xs text-slate-500 mt-2">Reality is underperforming simulation.</p>
                            </div>
                            <div className="glass-panel p-5">
                                <h4 className="text-slate-400 font-medium text-sm mb-1">Detected Target Gaps</h4>
                                <p className="text-3xl font-bold text-amber-400">
                                    {comparisonData ? comparisonData.gap_zones.length : 0}
                                </p>
                                <p className="text-xs text-slate-500 mt-2">DBSCAN identified clustered poor-coverage zones.</p>
                            </div>
                            <div className="glass-panel p-5">
                                <h4 className="text-slate-400 font-medium text-sm mb-1">Critical Dead Zone Area</h4>
                                <p className="text-3xl font-bold text-white">
                                    {comparisonData ? comparisonData.gap_zones.reduce((acc: number, g: any) => acc + g.affected_area_sqm, 0).toFixed(0) : 0} m²
                                </p>
                                <p className="text-xs text-slate-500 mt-2">Requires immediate attention.</p>
                            </div>
                        </div>
                    </div>
                )}

                {/* ---------- AI TAB ---------- */}
                {activeTab === 'ai' && (
                    <div className="flex gap-6 h-full">
                        {/* AI Recommendations Panel */}
                        <div className="glass-panel p-6 flex flex-col gap-4 flex-1">
                            <h3 className="font-semibold text-lg flex items-center gap-2 text-white">
                                <BrainCircuit className="w-5 h-5 text-primary" />
                                AI Recommendations
                            </h3>
                            <p className="text-sm text-slate-400">Analyzing coverage gaps via 4-constraint engine.</p>

                            <div className="flex flex-col gap-3 mt-2 flex-1 overflow-y-auto pr-2 custom-scrollbar">
                                {isLoading ? (
                                    <div className="flex items-center gap-3 text-slate-400 h-full justify-center opacity-50">
                                        <Activity className="w-5 h-5 animate-spin" /> Analyzing network layout...
                                    </div>
                                ) : (!aiAnalysis || aiAnalysis.alerts.length === 0 ? (
                                    <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-lg flex items-start gap-3">
                                        <CheckCircle2 className="w-5 h-5 text-emerald-400 mt-0.5 shrink-0" />
                                        <div>
                                            <h4 className="font-medium text-emerald-100 mb-1">Optimal Load Distribution</h4>
                                            <p className="text-sm text-emerald-200/70">Current load and coverage is fully optimal according to DBSCAN constraints.</p>
                                        </div>
                                    </div>
                                ) : (
                                    aiAnalysis.alerts.map((alert: any, i: number) => (
                                        <div key={i} className={`bg-${alert.severity === 'critical' ? 'red' : 'amber'}-500/10 border border-${alert.severity === 'critical' ? 'red' : 'amber'}-500/20 p-4 rounded-lg flex items-start gap-3`}>
                                            {alert.severity === 'critical' ? <AlertTriangle className="w-5 h-5 text-red-500 mt-0.5 shrink-0" /> : <ActivitySquare className="w-5 h-5 text-amber-400 mt-0.5 shrink-0" />}
                                            <div>
                                                <h4 className={`font-medium text-${alert.severity === 'critical' ? 'red' : 'amber'}-200 mb-1`}>{alert.type.toUpperCase()}</h4>
                                                <p className={`text-sm text-${alert.severity === 'critical' ? 'red' : 'amber'}-300/70`}>{alert.message} {alert.suggestion}</p>
                                            </div>
                                        </div>
                                    ))
                                ))}
                            </div>
                            <button onClick={() => currentBuilding && fetchAiAnalysis(currentBuilding.id)} className="btn-primary py-3 w-full mt-auto shadow-lg shadow-primary/20">
                                Re-run AI Analysis
                            </button>
                        </div>
                    </div>
                )}

                {/* ---------- TOPOLOGY EDITOR INTEGRATED TABS ---------- */}
                {['blueprint', 'simulation'].includes(activeTab) && (
                    <div className="h-full border border-white/5 rounded-2xl overflow-hidden bg-[#0f172a]">
                        <TopologyEditor />
                    </div>
                )}

                {/* ---------- LIVE MONITOR TAB ---------- */}
                {activeTab === 'live' && (
                    <div className="h-full border border-white/5 rounded-2xl overflow-hidden">
                        <LiveMonitor />
                    </div>
                )}

                {/* ---------- FALLBACK REPORT TAB ---------- */}
                {['reports'].includes(activeTab) && (
                    <div className="flex flex-col gap-6 h-full opacity-50 justify-center items-center text-center">
                        <FileBarChart className="w-16 h-16 text-slate-600 mb-4" />
                        <h3 className="text-xl font-medium text-slate-400">Reports Module</h3>
                        <p className="text-slate-500 max-w-md">PDF Export and historical metric generation will be available in the next release.</p>
                    </div>
                )}

            </div>
        </div>
    );
}
