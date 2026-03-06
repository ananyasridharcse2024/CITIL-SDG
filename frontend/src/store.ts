import { create } from 'zustand';
import axios from 'axios';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || `http://${window.location.hostname}:8000/api`,
});

// Types
export interface Building {
    id: number;
    name: string;
    blueprint_image_path?: string;
    scale_factor: number;
}

export interface Wall {
    id: number;
    building_id: number;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    material_type: string;
}

export interface Router {
    id: number;
    building_id: number;
    x: number;
    y: number;
    tx_power: number;
    frequency_band: string;
    max_users: number;
    channel: number;
}

export interface CoveragePoint {
    x: number;
    y: number;
    rssi: number;
    is_simulated: boolean;
}

export interface Classroom {
    id: number;
    building_id: number;
    name: string;
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface SystemAlert {
    id: number;
    building_id: number;
    classroom_id?: number;
    message: string;
    severity: string;
    timestamp: string;
}

interface AppState {
    buildings: Building[];
    currentBuilding: Building | null;
    walls: Wall[];
    routers: Router[];
    classrooms: Classroom[];
    alerts: SystemAlert[];
    heatmap: CoveragePoint[];
    aiAnalysis: any;
    comparisonData: any;
    isLoading: boolean;

    // Actions
    fetchBuildings: () => Promise<void>;
    selectBuilding: (id: number) => Promise<void>;
    createBuilding: (name: string, scale: number) => Promise<void>;
    createBuildingFromMaps: (payload: any) => Promise<any>;
    deleteBuilding: (id: number) => Promise<void>;
    addRouter: (router: Omit<Router, "id">) => Promise<void>;
    addWall: (wall: Omit<Wall, "id">) => Promise<void>;
    addClassroom: (classroom: Omit<Classroom, "id">) => Promise<void>;
    simulateCoverage: (buildingId: number) => Promise<void>;
    fetchHeatmap: (buildingId: number) => Promise<void>;
    fetchClassrooms: (buildingId: number) => Promise<void>;
    fetchAlerts: (buildingId: number) => Promise<void>;
    fetchAiAnalysis: (buildingId: number) => Promise<void>;
    fetchComparison: (buildingId: number) => Promise<void>;
    fetchLiveTelemetry: (buildingId: number) => Promise<any>;
}

export const useStore = create<AppState>((set, get) => ({
    buildings: [],
    currentBuilding: null,
    walls: [],
    routers: [],
    classrooms: [],
    alerts: [],
    heatmap: [],
    aiAnalysis: null,
    comparisonData: null,
    isLoading: false,

    fetchBuildings: async () => {
        set({ isLoading: true });
        try {
            const res = await api.get('/buildings');
            set({ buildings: res.data });
        } finally {
            set({ isLoading: false });
        }
    },

    selectBuilding: async (id: number) => {
        set({ isLoading: true });
        try {
            const res = await api.get(`/buildings/${id}`);
            const building = res.data;
            set({
                currentBuilding: building,
                walls: building.walls || [],
                routers: building.routers || [],
                classrooms: building.classrooms || []
            });
            await get().fetchHeatmap(id);
            await get().fetchClassrooms(id);
            await get().fetchAlerts(id);
        } finally {
            set({ isLoading: false });
        }
    },

    createBuilding: async (name: string, scale: number) => {
        const res = await api.post('/buildings', { name, scale_factor: scale });
        await get().fetchBuildings();
        await get().selectBuilding(res.data.id);
    },

    createBuildingFromMaps: async (payload: any) => {
        set({ isLoading: true });
        try {
            const res = await api.post('/buildings/from-maps', payload);
            await get().fetchBuildings();
            await get().selectBuilding(res.data.building_id);
            return res.data;
        } finally {
            set({ isLoading: false });
        }
    },

    deleteBuilding: async (id: number) => {
        set({ isLoading: true });
        try {
            await api.delete(`/buildings/${id}`);
            await get().fetchBuildings();
            // Reset current if deleted
            if (get().currentBuilding?.id === id) {
                set({
                    currentBuilding: null,
                    walls: [],
                    routers: [],
                    classrooms: [],
                    alerts: [],
                    heatmap: [],
                    aiAnalysis: null,
                    comparisonData: null
                });
            }
        } finally {
            set({ isLoading: false });
        }
    },

    addRouter: async (router) => {
        await api.post('/routers', router);
        if (get().currentBuilding) {
            await get().selectBuilding(get().currentBuilding!.id);
        }
    },

    addWall: async (wall) => {
        await api.post('/walls', wall);
        if (get().currentBuilding) {
            await get().selectBuilding(get().currentBuilding!.id);
        }
    },

    simulateCoverage: async (buildingId: number) => {
        set({ isLoading: true });
        try {
            await api.post(`/simulate/${buildingId}`);
        } finally {
            set({ isLoading: false });
        }
    },

    fetchHeatmap: async (buildingId: number) => {
        const res = await api.get(`/heatmap/${buildingId}`);
        set({ heatmap: res.data });
    },

    fetchClassrooms: async (buildingId: number) => {
        const res = await api.get(`/classrooms/${buildingId}`);
        set({ classrooms: res.data });
    },

    addClassroom: async (classroom) => {
        await api.post('/classrooms', classroom);
        if (get().currentBuilding) {
            await get().fetchClassrooms(get().currentBuilding!.id);
        }
    },

    fetchAlerts: async (buildingId: number) => {
        const res = await api.get(`/alerts/${buildingId}`);
        set({ alerts: res.data });
    },

    fetchAiAnalysis: async (buildingId: number) => {
        set({ isLoading: true });
        try {
            const res = await api.get(`/analysis/${buildingId}`);
            set({ aiAnalysis: res.data });
        } finally {
            set({ isLoading: false });
        }
    },

    fetchComparison: async (buildingId: number) => {
        set({ isLoading: true });
        try {
            const res = await api.get(`/comparison/${buildingId}`);
            set({ comparisonData: res.data });
        } finally {
            set({ isLoading: false });
        }
    },

    fetchLiveTelemetry: async (buildingId: number) => {
        try {
            const res = await api.get(`/telemetry/live/${buildingId}`);
            return res.data;
        } catch (e) {
            console.error("Failed to fetch live telemetry");
            return {};
        }
    },
}));
