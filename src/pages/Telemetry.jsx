import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Database,
  Fuel,
  Gauge,
  Radio,
  Search,
  SlidersHorizontal,
  Thermometer,
} from "lucide-react";
import StatusBadge from "../components/StatusBadge";
import { useTelemetryStream } from "../hooks/useTelemetryStream";

const panel =
  "rounded-2xl border border-white/10 bg-white/5 shadow-[0_8px_30px_rgb(0,0,0,0.12)] backdrop-blur-xl";
const iconFrame =
  "flex items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-white/10 to-transparent shadow-lg";

function SortIcon({ active, direction }) {
  const Icon = !active ? ArrowUpDown : direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <span className={`${iconFrame} h-6 w-6 ${active ? "text-[#d4ff00]" : "text-zinc-600"}`}>
      <Icon className="h-3 w-3" />
    </span>
  );
}

function SensorValue({ value, type, simulated }) {
  const numeric = Number(value) || 0;
  const critical = type === "temperature" ? numeric >= 80 : numeric < 30;
  const warning = type === "temperature" ? numeric >= 65 : numeric < 50;
  const color = critical ? "text-rose-400" : warning ? "text-amber-400" : "text-zinc-300";
  const Icon = type === "temperature" ? Thermometer : Fuel;
  return (
    <span className={`flex items-center gap-2 font-mono text-xs ${color}`}>
      <span className={`${iconFrame} h-7 w-7 border-current/20`}><Icon className="h-3.5 w-3.5" /></span>
      {numeric}{type === "temperature" ? "°C" : "%"}
      {simulated && <span className="rounded-sm bg-amber-500/20 px-1 py-px text-[8px] font-bold text-amber-300">SIM</span>}
    </span>
  );
}

export default function Telemetry() {
  const { machines: data, status: streamStatus } = useTelemetryStream();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sort, setSort] = useState({ key: "machine_code", direction: "asc" });
  const [selectedMachine, setSelectedMachine] = useState(null);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return [...(data || [])]
      .filter((machine) => {
        const matchesQuery =
          !query ||
          machine.machine_code?.toLowerCase().includes(query) ||
          machine.machine_name?.toLowerCase().includes(query);
        return matchesQuery && (statusFilter === "ALL" || machine.status === statusFilter);
      })
      .sort((a, b) => {
        const aValue = a[sort.key];
        const bValue = b[sort.key];
        const multiplier = sort.direction === "asc" ? 1 : -1;
        if (typeof aValue === "number") return (aValue - bValue) * multiplier;
        return String(aValue).localeCompare(String(bValue)) * multiplier;
      });
  }, [data, search, statusFilter, sort]);

  const toggleSort = (key) => {
    setSort((previous) => previous.key === key
      ? { key, direction: previous.direction === "asc" ? "desc" : "asc" }
      : { key, direction: "asc" });
  };

  const columns = [
    ["machine_code", "Machine ID"],
    ["machine_name", "Asset type"],
    ["temperature", "Temperature"],
    ["fuel_level", "Fuel level"],
    ["utilization", "Utilization"],
    ["status", "Status"],
  ];

  return (
    <div className="relative space-y-5 p-1 sm:p-2">
      <div className="pointer-events-none absolute right-0 top-[-10rem] h-96 w-96 rounded-full bg-cyan-500/10 blur-[130px]" />
      <section className={`${panel} relative overflow-hidden p-5 sm:p-6`}>
        <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-end">
          <div>
            <div className="mb-3 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-400"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400 shadow-[0_0_10px_#22d3ee]" /> Telemetry stream / 01</div>
            <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Fleet telemetry</h1>
            <p className="mt-2 text-sm text-zinc-500">Inspect every asset signal as it arrives from the field.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className={`${iconFrame} h-10 w-10 text-emerald-400`}><Radio className="h-4 w-4" /></div>
            <div>
              <p className="font-mono text-xs text-white">{filtered.length} visible assets</p>
              <p className="text-xs text-zinc-500">
                {streamStatus === "LIVE" ? "Stream synchronized live" : "Connecting to stream..."}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className={`${panel} relative overflow-hidden p-4 sm:p-6`}>
        <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-3">
            <div className={`${iconFrame} h-10 w-10 text-[#d4ff00]`}><Database className="h-4 w-4" /></div>
            <div><h2 className="text-lg font-semibold tracking-tight text-white">Live readings</h2><p className="text-xs text-zinc-500">{filtered.length} machines match the current view</p></div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 focus-within:border-[#d4ff00]/50">
              <span className={`${iconFrame} h-7 w-7 text-zinc-500`}><Search className="h-3.5 w-3.5" /></span>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search machines..." className="w-full bg-transparent text-sm text-zinc-200 outline-none placeholder:text-zinc-600 sm:w-44" />
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5">
              <span className={`${iconFrame} h-7 w-7 text-zinc-500`}><SlidersHorizontal className="h-3.5 w-3.5" /></span>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="cursor-pointer bg-transparent text-sm text-zinc-300 outline-none">
                <option className="bg-zinc-900" value="ALL">All status</option>
                <option className="bg-zinc-900" value="RUNNING">Running</option>
                <option className="bg-zinc-900" value="IDLE">Idle</option>
                <option className="bg-zinc-900" value="CRITICAL">Critical</option>
                <option className="bg-zinc-900" value="MAINTENANCE">Maintenance</option>
              </select>
            </label>
          </div>
        </div>
        {filtered.length === 0 ? (
          <div className="flex min-h-40 flex-col items-center justify-center gap-2 text-center"><div className={`${iconFrame} h-10 w-10 text-zinc-500`}><Search className="h-4 w-4" /></div><p className="text-sm text-zinc-400">No machines match your filters.</p><button type="button" onClick={() => { setSearch(""); setStatusFilter("ALL"); }} className="text-xs text-[#d4ff00] hover:text-white">Reset filters</button></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead><tr className="border-b border-white/10">{columns.map(([key, label]) => <th key={key} onClick={() => key !== "status" && toggleSort(key)} className={`px-4 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-zinc-500 ${key !== "status" ? "cursor-pointer select-none hover:text-zinc-200" : ""}`}><span className="inline-flex items-center gap-2">{label}{key !== "status" && <SortIcon active={sort.key === key} direction={sort.direction} />}</span></th>)}</tr></thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.machine_code} onClick={() => setSelectedMachine(row)} className={`cursor-pointer border-b border-white/5 transition-all duration-300 hover:bg-white/10 ${selectedMachine?.machine_code === row.machine_code ? "bg-[#d4ff00]/5" : ""}`}>
                    <td className="px-4 py-4 font-mono text-sm font-semibold text-white">{row.machine_code}</td>
                    <td className="px-4 py-4 text-sm text-zinc-400">{row.machine_name}</td>
                    <td className="px-4 py-4"><SensorValue value={row.temperature} type="temperature" simulated={row.temperature_source === "SIMULATED"} /></td>
                    <td className="px-4 py-4"><SensorValue value={row.fuel_level} type="fuel" simulated={row.fuel_level_source === "SIMULATED"} /></td>
                    <td className="px-4 py-4"><span className="flex items-center gap-2 font-mono text-xs text-zinc-300"><span className={`${iconFrame} h-7 w-7 text-[#d4ff00]`}><Gauge className="h-3.5 w-3.5" /></span>{row.utilization}%</span></td>
                    <td className="px-4 py-4"><StatusBadge status={row.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {selectedMachine && <section className={`${panel} flex flex-wrap items-center justify-between gap-4 border-[#d4ff00]/20 bg-[#d4ff00]/5 p-4`}><div><p className="font-mono text-[10px] uppercase tracking-widest text-[#d4ff00]">Focused asset</p><p className="mt-1 text-sm text-white">{selectedMachine.machine_code} <span className="text-zinc-500">· {selectedMachine.machine_name}</span></p></div><div className="flex items-center gap-4 font-mono text-xs text-zinc-400"><span>{selectedMachine.temperature}°C</span><span>{selectedMachine.fuel_level}% fuel</span><span>{selectedMachine.utilization}% utilization</span><button type="button" onClick={() => setSelectedMachine(null)} className="text-[#d4ff00] hover:text-white">Clear</button></div></section>}
    </div>
  );
}