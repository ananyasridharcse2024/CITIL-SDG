import React, { useState } from 'react';
import { Search, CheckCircle2, ChevronRight } from 'lucide-react';
import { useStore } from '../store';
import { MapContainer, TileLayer, FeatureGroup, useMap } from 'react-leaflet';
import { EditControl } from 'react-leaflet-draw';
import L from 'leaflet';

import 'leaflet/dist/leaflet.css';
import 'leaflet-draw/dist/leaflet.draw.css';

// Fix Leaflet Marker icon issues in Webpack/Vite
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
    iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Utility component to dynamically update map center
function ChangeView({ center, zoom }: { center: [number, number]; zoom: number }) {
    const map = useMap();
    map.setView(center, zoom);
    return null;
}

export default function SiteSelection({ onComplete }: { onComplete: () => void }) {
    const { createBuildingFromMaps } = useStore();
    const [step, setStep] = useState(1);

    const [mapCenter, setMapCenter] = useState<[number, number]>([37.7749, -122.4194]);
    const [buildingName, setBuildingName] = useState('');
    const [placeId, setPlaceId] = useState('');
    const [polygonCoords, setPolygonCoords] = useState<{ lat: number, lng: number }[]>([]);

    const [searchQuery, setSearchQuery] = useState('');
    const [isSearching, setIsSearching] = useState(false);

    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!searchQuery) return;

        setIsSearching(true);
        try {
            // Free Nominatim Geocoding API from OpenStreetMap
            const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}`);
            const data = await res.json();
            if (data && data.length > 0) {
                const place = data[0];
                setMapCenter([parseFloat(place.lat), parseFloat(place.lon)]);
                // Grab the first part of the display name (usually the specific building/street)
                setBuildingName(place.display_name.split(',')[0]);
                setPlaceId(place.place_id.toString());
                setStep(2);
            } else {
                alert("Location not found. Please try a different search term.");
            }
        } catch (err) {
            console.error(err);
            alert("Error searching location. See console.");
        } finally {
            setIsSearching(false);
        }
    };

    const _onCreated = (e: any) => {
        const { layerType, layer } = e;
        if (layerType === 'polygon') {
            const latlngs = layer.getLatLngs()[0];
            const coords = latlngs.map((ll: any) => ({ lat: ll.lat, lng: ll.lng }));
            setPolygonCoords(coords);
        }
    };

    const handleConfirm = async () => {
        if (!buildingName || polygonCoords.length < 3) return;

        await createBuildingFromMaps({
            name: buildingName,
            place_id: placeId,
            scale_factor: 0.1,
            polygon_coords: polygonCoords
        });

        onComplete();
    };

    return (
        <div className="flex flex-col h-full bg-surface">
            <div className="p-6 border-b border-white/5 flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold text-white mb-2">Site Selection Wizard (OSM)</h2>
                    <p className="text-slate-400">Find your building and draw the outer footprint using free OpenStreetMap data</p>
                </div>
                <div className="flex items-center gap-4">
                    <div className={`flex items-center gap-2 ${step >= 1 ? 'text-primary' : 'text-slate-600'}`}>
                        <div className="w-8 h-8 rounded-full border-2 flex items-center justify-center font-bold">1</div>
                        <span className="hidden sm:inline">Search location</span>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-600" />
                    <div className={`flex items-center gap-2 ${step >= 2 ? 'text-primary' : 'text-slate-600'}`}>
                        <div className="w-8 h-8 rounded-full border-2 flex items-center justify-center font-bold">2</div>
                        <span className="hidden sm:inline">Draw footprint</span>
                    </div>
                </div>
            </div>

            {/* z-0 allows absolute positioned overlays to sit on top of the Leaflet canvas safely */}
            <div className="flex-1 relative z-0">
                <MapContainer center={mapCenter} zoom={18} style={{ height: '100%', width: '100%' }}>
                    <ChangeView center={mapCenter} zoom={18} />

                    {/* Using satellite-like view if available, otherwise standard OSM. Standard OSM is safest: */}
                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />

                    {step === 2 && (
                        <FeatureGroup>
                            <EditControl
                                position="topright"
                                onCreated={_onCreated}
                                draw={{
                                    rectangle: false,
                                    circle: false,
                                    circlemarker: false,
                                    marker: false,
                                    polyline: false,
                                    polygon: {
                                        allowIntersection: false,
                                        shapeOptions: {
                                            color: '#3b82f6',     // Tailwind primary blue
                                            fillOpacity: 0.3
                                        }
                                    }
                                }}
                            />
                        </FeatureGroup>
                    )}
                </MapContainer>

                {step === 1 && (
                    <div className="absolute top-6 left-1/2 -translate-x-1/2 w-full max-w-lg z-[1000] px-4">
                        <form onSubmit={handleSearch} className="relative">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search for a building or address..."
                                className="w-full bg-slate-900 border border-white/20 rounded-xl py-4 pl-12 pr-4 text-lg text-white font-medium shadow-2xl focus:outline-none focus:ring-2 focus:ring-primary"
                                disabled={isSearching}
                            />
                        </form>
                    </div>
                )}

                {step === 2 && (
                    <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-slate-900/95 backdrop-blur-md border border-white/10 rounded-2xl p-6 shadow-2xl w-full max-w-md z-[1000]">
                        <h3 className="text-white font-bold text-lg mb-1">{buildingName || 'Custom Building'}</h3>
                        <p className="text-slate-400 text-sm mb-6">Draw the outer walls of the structure using the polygon tool.</p>

                        <div className="flex gap-4">
                            <button
                                onClick={() => setStep(1)}
                                className="btn-secondary flex-1 py-3 border border-white/10"
                            >
                                Change Location
                            </button>
                            <button
                                onClick={handleConfirm}
                                disabled={polygonCoords.length < 3}
                                className="btn-primary flex-1 py-3 shadow-lg shadow-primary/20 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <CheckCircle2 className="w-5 h-5" />
                                Confirm
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
