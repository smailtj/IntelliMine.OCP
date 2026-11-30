import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import L from "leaflet";
import { Plus, Minus, Maximize, Layers } from "lucide-react";
import "leaflet/dist/leaflet.css";

const OCP_CENTER = [32.6561, -6.7158];
const OCP_BOUNDS = [[32.6400, -6.7460], [32.6790, -6.6880]];

const ZONES = [
  { id: "z4-nord", name: "TRANCHÉE Z4 NORD",    center: [32.6650, -6.7230], radius: 0.0042 },
  { id: "front-b", name: "FRONT DE TAILLE B",   center: [32.6575, -6.7310], radius: 0.0038 },
  { id: "crusher", name: "CRUSHER 01",          center: [32.6625, -6.7010], radius: 0.0040 },
  { id: "maint",   name: "MAINT BAY & STAGING", center: [32.6475, -6.7085], radius: 0.0045 },
];

const BAYS = (() => {
  const startLat = 32.6478;
  const startLng = -6.7125;
  const stepLat  = -0.0014;
  const stepLng  =  0.0018;
  const out = [];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 5; c++) {
      out.push({
        id: `BAY-${String(r * 5 + c + 1).padStart(2, "0")}`,
        lat: startLat + r * stepLat,
        lng: startLng + c * stepLng,
      });
    }
  }
  return out;
})();

// COMPLEX WINDING ROUTES (Simulating mining switchbacks)
export const ROUTES = {
  "route-nord-crusher": {
    id: "route-nord-crusher",
    name: "Z4 Nord → Crusher 01",
    waypoints: [
      [32.6650, -6.7230], // Start at Nord
      [32.6640, -6.7210], // Curve down
      [32.6635, -6.7180], // Switchback
      [32.6645, -6.7150], // Up
      [32.6632, -6.7120], // Down
      [32.6620, -6.7080], // Approach
      [32.6625, -6.7010]  // Crusher
    ],
  },
  "route-front-crusher": {
    id: "route-front-crusher",
    name: "Front B → Crusher 01",
    waypoints: [
      [32.6575, -6.7310], // Start at Front B
      [32.6585, -6.7280], // Exit pit
      [32.6570, -6.7240], // Curve
      [32.6590, -6.7190], // Midway
      [32.6605, -6.7150], // Merge road
      [32.6615, -6.7100], // Approach
      [32.6625, -6.7010]  // Crusher
    ],
  },
};

export const MOCK_MACHINES = [
  { id: "KOM-303", code: "KOM 303", assetClass: "Komatsu 730E · Haul Truck", status: "RUNNING",     routeId: "route-nord-crusher",  utilization: 87, downtime: 2.3,  speed: 12.4, temp: 82 },
  { id: "CAT-210", code: "CAT 210", assetClass: "CAT 777 · Haul Truck",      status: "RUNNING",     routeId: "route-front-crusher", utilization: 91, downtime: 1.1,  speed: 11.8, temp: 79 },
  { id: "MCH-003", code: "MCH-003", assetClass: "Komatsu 730E · Haul Truck", status: "CRITICAL",    routeId: "route-nord-crusher",  progress: 0.25, utilization: 68, downtime: 14.2, speed: 0, temp: 108 },
  { id: "D11-709", code: "D11-709", assetClass: "CAT D11 · Bulldozer",       status: "MAINTENANCE", utilization: 54, downtime: 8.4 },
  { id: "KOM-313", code: "KOM 313", assetClass: "Komatsu 730E · Haul Truck", status: "IDLE",        utilization: 0, downtime: 0 },
];

export function normalizeStatus(raw) {
  const s = String(raw || "").toUpperCase().trim();
  if (["RUNNING", "ACTIVE", "ONLINE", "OPERATING", "MOVING"].includes(s)) return "RUNNING";
  if (["CRITICAL", "FAULT", "ERROR", "ALARM", "HALTED"].includes(s)) return "CRITICAL";
  if (["MAINTENANCE", "MAINT", "REPAIR", "SERVICE", "SERVICING"].includes(s)) return "MAINTENANCE";
  return "IDLE";
}

function positionOnPath(waypoints, t) {
  if (!waypoints?.length) return OCP_CENTER;
  if (waypoints.length === 1) return waypoints[0];
  const tt = Math.max(0, Math.min(1, t));
  const segLens = [];
  let total = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    segLens.push(Math.hypot(waypoints[i + 1][0] - waypoints[i][0], waypoints[i + 1][1] - waypoints[i][1]));
    total += segLens[i];
  }
  let target = tt * total;
  for (let i = 0; i < segLens.length; i++) {
    if (target <= segLens[i] || i === segLens.length - 1) {
      const r = segLens[i] === 0 ? 0 : target / segLens[i];
      return [
        waypoints[i][0] + (waypoints[i + 1][0] - waypoints[i][0]) * r,
        waypoints[i][1] + (waypoints[i + 1][1] - waypoints[i][1]) * r,
      ];
    }
    target -= segLens[i];
  }
  return waypoints[waypoints.length - 1];
}

function positionOnRoundTrip(waypoints, progress) {
  const t = ((progress % 1) + 1) % 1;
  if (t < 0.5) return positionOnPath(waypoints, t * 2);
  const reversed = [...waypoints].reverse();
  return positionOnPath(reversed, (t - 0.5) * 2);
}

export function buildFleet(raw) {
  const fleet = raw.map((m) => ({ ...m, status: normalizeStatus(m.status) }));
  const routeIds = Object.keys(ROUTES);

  fleet.forEach((m, i) => {
    if (m.status === "RUNNING" && !m.routeId) m.routeId = routeIds[i % routeIds.length];
  });

  fleet.filter(m => m.status === "CRITICAL").forEach((m, i) => {
    if (!m.routeId) m.routeId = routeIds[i % routeIds.length];
    if (typeof m.progress !== "number") m.progress = 0.2 + (i % 3) * 0.3;
  });

  fleet.filter(m => m.status === "RUNNING" && m.routeId).forEach((m, i) => {
    if (typeof m.progress !== "number") m.progress = (i + 0.5) / 4;
  });

  fleet.filter(m => (m.status === "MAINTENANCE" || m.status === "IDLE") && !m.bayId).forEach((m, i) => {
    const bay = BAYS[i % BAYS.length];
    m.bayId = bay.id;
    m._bayLat = bay.lat;
    m._bayLng = bay.lng;
  });

  return fleet;
}

const STATUS_COLOR = { RUNNING: "#d4ff00", CRITICAL: "#f43f5e", MAINTENANCE: "#f59e0b", IDLE: "#94a3b8" };

function buildMarkerIcon(machine, isSelected) {
  const color = STATUS_COLOR[machine.status] || "#94a3b8";
  const isCritical = machine.status === "CRITICAL";
  
  // FIX: Added a dark drop-shadow to ground the marker so it doesn't look like it's flying
  const html = `
    <div style="position:relative; display:flex; flex-direction:column; align-items:center; filter: drop-shadow(0 8px 6px rgba(0,0,0,0.8));">
      
      <!-- Pulsing Ring -->
      ${isSelected ? `<div style="position:absolute; top:-10px; width:32px; height:32px; border:1px solid ${color}; border-radius:50%; opacity:0.5; animation:ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>` : ''}
      
      <!-- The Dot -->
      <div style="
        width: 14px; height: 14px; 
        background: ${color}; 
        border: 2px solid #06080d; 
        border-radius: 50%; 
        box-shadow: 0 0 12px ${color}CC;
        z-index: 10;
      "></div>
      
      <!-- The Label -->
      <div style="
        margin-top: 3px;
        background: rgba(6,8,13,0.9);
        backdrop-filter: blur(4px);
        border: 1px solid ${isSelected ? color : 'rgba(255,255,255,0.15)'};
        color: ${isSelected ? color : '#fff'};
        font-family: monospace;
        font-size: 9px;
        font-weight: bold;
        letter-spacing: 0.1em;
        padding: 2px 6px;
        border-radius: 4px;
        white-space: nowrap;
      ">
        ${machine.code}
      </div>
    </div>
  `;

  return L.divIcon({
    className: "custom-tactical-marker",
    html,
    iconSize: [0, 0],
    iconAnchor: [0, 7], // Anchor exactly at the center of the 14px dot
  });
}

export default function MineCircuitMap({ machines, selectedId, onSelectMachine, onCloseSelection, className = "" }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layersRef = useRef({});
  const markersRef = useRef({});
  const progressRef = useRef({});
  const rafRef = useRef(null);
  const prevSelectedRef = useRef(null);

  const [mapReady, setMapReady] = useState(false);
  const [basemap, setBasemap] = useState("satellite");
  const [tracking, setTracking] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(14);
  const [isTracing, setIsTracing] = useState(false);
  const [tracePoints, setTracePoints] = useState([]);
  const [copied, setCopied] = useState(false);

  const fleet = useMemo(() => buildFleet(machines ?? MOCK_MACHINES), [machines]);
  const selectedMachine = useMemo(() => fleet.find((m) => m.id === selectedId) || null, [fleet, selectedId]);

  useEffect(() => {
    if (!selectedId && fleet.length > 0) {
      const first = fleet.find(m => m.status === "RUNNING") || fleet[0];
      if (first) onSelectMachine?.(first.id);
    }
  }, [fleet, selectedId, onSelectMachine]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (container._leaflet_id) { container._leaflet_id = undefined; container.innerHTML = ""; }

    const map = L.map(container, {
      center: OCP_CENTER, zoom: 14, minZoom: 13, maxZoom: 17,
      zoomControl: false, attributionControl: false,
      maxBounds: OCP_BOUNDS, maxBoundsViscosity: 0.85, preferCanvas: true,
    });
    mapRef.current = map;

    const satellite = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, maxNativeZoom: 18, crossOrigin: true });
    const darkmap = L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", { maxZoom: 19, subdomains: "abcd", crossOrigin: true });
    
    layersRef.current.satellite = satellite;
    layersRef.current.darkmap = darkmap;
    satellite.addTo(map);
    container.classList.add("mine-map-satellite");

    layersRef.current.zones = L.layerGroup().addTo(map);
    layersRef.current.routes = L.layerGroup().addTo(map);
    layersRef.current.highlight = L.layerGroup().addTo(map);
    layersRef.current.markers = L.layerGroup().addTo(map);
    layersRef.current.trace = L.layerGroup().addTo(map);

    ZONES.forEach((zone) => {
      const bounds = [[zone.center[0] - zone.radius * 0.55, zone.center[1] - zone.radius * 0.85], [zone.center[0] + zone.radius * 0.55, zone.center[1] + zone.radius * 0.85]];
      L.rectangle(bounds, { color: "#64748b", weight: 1, opacity: 0.2, dashArray: "4 4", fillOpacity: 0.0, interactive: false }).addTo(layersRef.current.zones);
    });

    Object.values(ROUTES).forEach((route) => {
      // Add smoothFactor to make the lines curve nicely instead of jagged angles
      L.polyline(route.waypoints, { color: "#06080d", weight: 6, opacity: 0.8, smoothFactor: 1.5, interactive: false }).addTo(layersRef.current.routes);
      L.polyline(route.waypoints, { color: "#64748b", weight: 2, opacity: 1, smoothFactor: 1.5, interactive: false }).addTo(layersRef.current.routes);
    });

    const handleZoom = () => setZoomLevel(map.getZoom());
    map.on("zoomend", handleZoom);
    
    map.on("click", (e) => {
      if (!isTracing) return;
      setTracePoints(prev => [...prev, [e.latlng.lat, e.latlng.lng]]);
    });

    let ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(container);
    setTimeout(() => map.invalidateSize(), 0);
    setMapReady(true);

    return () => {
      if (ro) ro.disconnect();
      map.off("zoomend", handleZoom);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; }
      setMapReady(false);
    };
  }, [isTracing]);

  // Trace Logic
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    layersRef.current.trace.clearLayers();
    if (tracePoints.length > 0) {
      L.polyline(tracePoints, { color: "#38bdf8", weight: 3, opacity: 1, lineCap: "round" }).addTo(layersRef.current.trace);
      tracePoints.forEach((pt, i) => {
        L.circleMarker(pt, { radius: 5, color: "#38bdf8", fillColor: "#06080d", fillOpacity: 1, weight: 2 }).addTo(layersRef.current.trace);
        L.marker(pt, {
          interactive: false,
          icon: L.divIcon({ className: "trace-label", html: `<div style="color:#38bdf8; font-size:10px; font-family:monospace; font-weight:bold; transform:translate(8px, -8px);">${i+1}</div>`, iconSize: [0, 0] })
        }).addTo(layersRef.current.trace);
      });
    }
  }, [tracePoints, mapReady]);

  // Basemap logic
  useEffect(() => {
    const map = mapRef.current;
    const container = containerRef.current;
    if (!map || !mapReady || !container) return;
    if (basemap === "satellite") {
      map.removeLayer(layersRef.current.darkmap);
      layersRef.current.satellite.addTo(map);
      container.classList.add("mine-map-satellite");
      container.classList.remove("mine-map-dark");
    } else {
      map.removeLayer(layersRef.current.satellite);
      layersRef.current.darkmap.addTo(map);
      container.classList.add("mine-map-dark");
      container.classList.remove("mine-map-satellite");
    }
  }, [basemap, mapReady]);

  // Markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const layer = layersRef.current.markers;
    layer.clearLayers();
    markersRef.current = {};
    progressRef.current = {};

    const maintMachines = fleet.filter(m => m.bayId && m.status !== "RUNNING" && m.status !== "CRITICAL");
    const expandMaint = zoomLevel >= 16 || (selectedMachine && selectedMachine.bayId);

    if (!expandMaint && maintMachines.length > 0) {
      L.marker([32.6478 - 0.0007, -6.7125 + 0.0036], {
        icon: L.divIcon({
          className: "maint-badge",
          html: `<div style="background:rgba(6,8,13,0.9); border:1px solid #f59e0b; color:#f59e0b; padding:4px 8px; border-radius:6px; font-family:monospace; font-size:10px; font-weight:bold; letter-spacing:0.1em; box-shadow:0 0 15px rgba(245,158,11,0.3); white-space:nowrap; transform:translate(-50%, -50%);">MAINT BAY · ${maintMachines.length} UNITS</div>`,
          iconSize: [0, 0], iconAnchor: [0, 0]
        })
      }).addTo(layer);
    } else {
      maintMachines.forEach(m => {
        const marker = L.marker([m._bayLat, m._bayLng], { icon: buildMarkerIcon(m, m.id === selectedId), riseOnHover: true });
        marker.on("click", () => onSelectMachine?.(m.id));
        marker.addTo(layer);
        markersRef.current[m.id] = { marker, machine: m };
      });
    }

    fleet.filter(m => m.status === "RUNNING" || m.status === "CRITICAL").forEach(machine => {
      let latlng = OCP_CENTER;
      if (machine.routeId) {
        const route = ROUTES[machine.routeId];
        if (route) {
          const p = typeof machine.progress === "number" ? machine.progress : 0.5;
          progressRef.current[machine.id] = p;
          latlng = positionOnRoundTrip(route.waypoints, p);
        }
      }
      const marker = L.marker(latlng, { icon: buildMarkerIcon(machine, machine.id === selectedId), riseOnHover: true, zIndexOffset: machine.status === "CRITICAL" ? 1000 : 0 });
      marker.on("click", () => onSelectMachine?.(machine.id));
      marker.addTo(layer);
      markersRef.current[machine.id] = { marker, machine };
    });
  }, [fleet, mapReady, selectedId, onSelectMachine, zoomLevel]);

  // Animation
  useEffect(() => {
    if (!mapReady || !tracking) return;
    const SPEED = 1 / 180;
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      Object.entries(markersRef.current).forEach(([id, entry]) => {
        const { marker, machine } = entry;
        if (machine.status !== "RUNNING" || !machine.routeId) return;
        const route = ROUTES[machine.routeId];
        if (!route) return;
        const p = ((progressRef.current[id] ?? 0) + SPEED * dt) % 1;
        progressRef.current[id] = p;
        marker.setLatLng(positionOnRoundTrip(route.waypoints, p));
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [mapReady, tracking]);

  // Highlight
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const hl = layersRef.current.highlight;
    hl.clearLayers();

    if (!selectedMachine?.routeId) return;
    const route = ROUTES[selectedMachine.routeId];
    if (!route) return;

    const color = selectedMachine.status === "CRITICAL" ? "#f43f5e" : "#d4ff00";

    L.polyline(route.waypoints, { color, weight: 10, opacity: 0.2, lineCap: "round", smoothFactor: 1.5, interactive: false }).addTo(hl);
    L.polyline(route.waypoints, { color, weight: 3, opacity: 1, lineCap: "round", smoothFactor: 1.5, interactive: false }).addTo(hl);

    [route.waypoints[0], route.waypoints[route.waypoints.length - 1]].forEach((pt, i) => {
      L.circleMarker(pt, { radius: 6, color, weight: 2, fillColor: "#06080d", fillOpacity: 1, interactive: false }).addTo(hl);
      L.marker(pt, {
        interactive: false,
        icon: L.divIcon({ className: "route-endpoint-wrap", html: `<div style="font-family:monospace; font-size:8px; color:${color}; background:#06080d; border:1px solid ${color}40; padding:1px 4px; border-radius:4px; transform:translate(-50%, 12px); white-space:nowrap;">${i === 0 ? "START" : "DEST"}</div>`, iconSize: [0, 0] })
      }).addTo(hl);
    });
  }, [selectedMachine, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !selectedMachine) return;
    if (prevSelectedRef.current === selectedMachine.id) return;
    prevSelectedRef.current = selectedMachine.id;
    const entry = markersRef.current[selectedMachine.id];
    if (entry) map.flyTo(entry.marker.getLatLng(), Math.max(map.getZoom(), 15), { duration: 0.85 });
  }, [selectedMachine, mapReady]);

  const handleZoomIn = useCallback(() => mapRef.current?.zoomIn(), []);
  const handleZoomOut = useCallback(() => mapRef.current?.zoomOut(), []);
  const handleFit = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyToBounds(OCP_BOUNDS, { padding: [50, 50], duration: 0.8 });
  }, []);
  const toggleBasemap = useCallback(() => setBasemap(b => b === "satellite" ? "darkmap" : "satellite"), []);
  const toggleTracking = useCallback(() => setTracking(t => !t), []);
  
  const toggleTrace = () => { setIsTracing(!isTracing); setTracePoints([]); };
  const copyCoords = () => {
    navigator.clipboard.writeText(JSON.stringify(tracePoints));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`relative w-full h-full ${className}`}>
      <style>{`
        .mine-map-satellite .leaflet-tile-pane {
          filter: grayscale(80%) brightness(0.45) contrast(1.2) !important;
        }
        @keyframes ping {
          75%, 100% { transform: scale(2); opacity: 0; }
        }
      `}</style>

      <div className="absolute inset-0 z-0 rounded-[24px] overflow-hidden">
        <div ref={containerRef} className="absolute inset-0" style={{ background: "#06080d", cursor: isTracing ? "crosshair" : "grab" }} />
      </div>
      
      <div className="pointer-events-none absolute inset-0 z-[1] rounded-[24px]" style={{ boxShadow: "inset 0 0 120px rgba(0,0,0,0.9)" }} />

      <div className="absolute top-4 left-4 z-10 flex items-center gap-2 pointer-events-auto">
        <div className="bg-[#07090e]/80 backdrop-blur-md border border-white/10 rounded px-3 py-1.5 flex items-center gap-2 shadow-lg">
          <span className="w-1.5 h-1.5 rounded-full bg-lime-400 animate-pulse" />
          <span className="text-[10px] font-mono font-bold tracking-widest text-lime-300">ZONE 4 · SIDI CHENNANE</span>
        </div>
        <button onClick={toggleTracking} className={`bg-[#07090e]/80 backdrop-blur-md border rounded px-3 py-1.5 text-[10px] font-mono font-bold tracking-widest transition shadow-lg ${tracking ? "border-lime-400/40 text-lime-300 hover:bg-lime-400/10" : "border-white/10 text-white/60 hover:text-white"}`}>
          {tracking ? "PAUSE" : "LIVE"}
        </button>
      </div>

      <div className="absolute top-4 right-4 z-10 flex items-center gap-1.5 pointer-events-auto">
        {[
          { icon: Plus, onClick: handleZoomIn, title: "Zoom In" },
          { icon: Minus, onClick: handleZoomOut, title: "Zoom Out" },
          { icon: Maximize, onClick: handleFit, title: "Fit View" },
          { icon: Layers, onClick: toggleBasemap, title: "Toggle Basemap" },
        ].map((b, i) => (
          <button key={i} onClick={b.onClick} title={b.title} className="bg-[#07090e]/80 backdrop-blur-md border border-white/10 rounded w-8 h-8 flex items-center justify-center text-white/70 hover:text-lime-300 hover:border-lime-400/40 transition shadow-lg">
            <b.icon className="h-3.5 w-3.5" />
          </button>
        ))}
        <div className="w-px h-6 bg-white/10 mx-1" />
        <button onClick={toggleTrace} className={`bg-[#07090e]/80 backdrop-blur-md border rounded px-3 h-8 flex items-center justify-center text-[10px] font-mono font-bold tracking-wider transition shadow-lg ${isTracing ? "border-cyan-400 text-cyan-300 bg-cyan-400/10" : "border-white/10 text-white/70 hover:text-white"}`}>
          TRACE
        </button>
      </div>

      {isTracing && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-10 bg-[#07090e]/90 backdrop-blur-md border border-cyan-400/30 rounded px-4 py-2 flex items-center gap-4 shadow-2xl pointer-events-auto">
          <span className="font-mono text-[10px] text-cyan-300 font-bold">{tracePoints.length} PTS</span>
          <div className="w-px h-4 bg-white/20" />
          <button onClick={() => setTracePoints(p => p.slice(0, -1))} className="font-mono text-[10px] text-zinc-400 hover:text-white transition">UNDO</button>
          <button onClick={() => setTracePoints([])} className="font-mono text-[10px] text-zinc-400 hover:text-white transition">CLEAR</button>
          <button onClick={copyCoords} className={`font-mono text-[10px] font-bold transition ${copied ? "text-lime-400" : "text-cyan-400 hover:text-white"}`}>
            {copied ? "COPIED!" : "COPY COORDS"}
          </button>
        </div>
      )}

      {selectedMachine && (
        <div className="absolute bottom-4 left-4 z-10 w-72 bg-[#07090e]/90 backdrop-blur-xl border border-white/10 rounded-xl p-4 shadow-2xl pointer-events-auto">
          <div className="flex items-start justify-between mb-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className={`w-2 h-2 rounded-full ${selectedMachine.status === "CRITICAL" ? "bg-rose-500 animate-pulse" : selectedMachine.status === "RUNNING" ? "bg-lime-400" : "bg-amber-400"}`} />
                <span className="font-mono font-bold text-sm text-white tracking-widest">{selectedMachine.code}</span>
              </div>
              <div className="text-[10px] font-mono text-zinc-400 truncate max-w-[200px]">{selectedMachine.assetClass}</div>
            </div>
            <button onClick={onCloseSelection} className="text-white/40 hover:text-white transition">✕</button>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between items-center text-[10px] font-mono">
              <span className="text-zinc-500">Route</span>
              <span className="text-zinc-200">{selectedMachine.routeId ? ROUTES[selectedMachine.routeId].name : "MAINT BAY"}</span>
            </div>
            <div className="flex justify-between items-center text-[10px] font-mono">
              <span className="text-zinc-500">Utilization</span>
              <span className="text-lime-400 font-bold">{selectedMachine.utilization}%</span>
            </div>
            <div className="flex justify-between items-center text-[10px] font-mono">
              <span className="text-zinc-500">Downtime</span>
              <span className="text-rose-400">{selectedMachine.downtime}h</span>
            </div>
          </div>
        </div>
      )}

      <div className="absolute bottom-4 right-4 z-10 bg-[#07090e]/80 backdrop-blur-md border border-white/10 rounded px-3 py-1.5 pointer-events-auto">
        <div className="flex items-center gap-3 text-[9px] font-mono">
          <span className="text-zinc-400">32.6561° N, 6.7158° W</span>
          <span className="text-lime-400 flex items-center gap-1"><span className="w-1 h-1 rounded-full bg-lime-400"/> SIGNAL 99.98%</span>
        </div>
      </div>
    </div>
  );
}

export { BAYS, ZONES };