import { Wifi, Plus } from 'lucide-react';

export const ROUTER_MODELS = [
    {
        model_name: "TP-Link EAP225",
        tier: "Budget",
        bands: ["2.4GHz", "5GHz"],
        tx_power: 20,
        gain_dbi: 4.0,
        max_clients: 50,
        radius_m: 30,
        color: "#3b82f6" // blue
    },
    {
        model_name: "Aruba Instant On AP22",
        tier: "Mid-Range",
        bands: ["2.4GHz", "5GHz"],
        tx_power: 24,
        gain_dbi: 4.0,
        max_clients: 150,
        radius_m: 40,
        color: "#10b981" // emerald
    },
    {
        model_name: "Ubiquiti UniFi AP AC Pro",
        tier: "Mid-Range",
        bands: ["2.4GHz", "5GHz"],
        tx_power: 22,
        gain_dbi: 3.0,
        max_clients: 200,
        radius_m: 45,
        color: "#8b5cf6" // violet
    },
    {
        model_name: "TP-Link EAP670",
        tier: "Enterprise",
        bands: ["2.4GHz", "5GHz"],
        tx_power: 23,
        gain_dbi: 4.0,
        max_clients: 180,
        radius_m: 40,
        color: "#f59e0b" // amber
    },
    {
        model_name: "Netgear WAX630",
        tier: "Enterprise",
        bands: ["2.4GHz", "5GHz-1", "5GHz-2"],
        tx_power: 27,
        gain_dbi: 6.0,
        max_clients: 300,
        radius_m: 50,
        color: "#ef4444" // red
    },
    {
        model_name: "Cisco Meraki MR36",
        tier: "Enterprise",
        bands: ["2.4GHz", "5GHz"],
        tx_power: 26,
        gain_dbi: 5.0,
        max_clients: 256,
        radius_m: 60,
        color: "#06b6d4" // cyan
    }
];

export default function RouterLibrary() {
    return (
        <div className="flex flex-col gap-4 max-h-full overflow-y-auto pr-2 custom-scrollbar">
            {ROUTER_MODELS.map((model) => (
                <div
                    key={model.model_name}
                    className="glass-panel p-4 flex flex-col gap-3 relative overflow-hidden group hover:border-white/20 transition-all cursor-grab active:cursor-grabbing"
                    draggable
                    onDragStart={(e) => {
                        e.dataTransfer.setData("application/json", JSON.stringify(model));
                    }}
                >
                    <div className="absolute top-0 left-0 w-1 h-full" style={{ backgroundColor: model.color }} />

                    <div className="flex justify-between items-start">
                        <div>
                            <h4 className="text-white font-medium">{model.model_name}</h4>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-white/5 text-slate-300 border border-white/10 mt-1 inline-block">
                                {model.tier}
                            </span>
                        </div>
                        <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center">
                            <Wifi className="w-4 h-4" style={{ color: model.color }} />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-400 mt-2">
                        <div className="flex flex-col">
                            <span className="text-[10px] uppercase tracking-wider opacity-60">Radius</span>
                            <span className="text-slate-200">~{model.radius_m}m</span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[10px] uppercase tracking-wider opacity-60">Clients</span>
                            <span className="text-slate-200">Max {model.max_clients}</span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[10px] uppercase tracking-wider opacity-60">TX Power</span>
                            <span className="text-slate-200">{model.tx_power} dBm</span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[10px] uppercase tracking-wider opacity-60">Gain</span>
                            <span className="text-slate-200">{model.gain_dbi} dBi</span>
                        </div>
                    </div>

                    <div className="flex gap-1 mt-1">
                        {model.bands.map(b => (
                            <span key={b} className="text-[10px] px-1.5 py-[1px] bg-primary/20 text-primary rounded border border-primary/30">
                                {b}
                            </span>
                        ))}
                    </div>

                    <div className="absolute inset-0 bg-primary/90 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm pointer-events-none">
                        <span className="text-white font-medium flex items-center gap-2">
                            <Plus className="w-4 h-4" /> Drag to Map
                        </span>
                    </div>
                </div>
            ))}
        </div>
    );
}
