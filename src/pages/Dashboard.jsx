import MineCircuitMap, { buildFleet, normalizeStatus, ROUTES } from "../components/MineCircuitMap";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Clock3,
  Cpu,
  Gauge,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Zap,
} from "lucide-react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell,
  ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { getKpis, getUtilizationTrend, getTelemetryLatest } from "../services/api";
import { useTelemetryStream } from "../hooks/useTelemetryStream";

const panel =
  "rounded-2xl border border-white/10 bg-white/5 shadow-[0_8px_30px_rgb(0,0,0,0.12)] backdrop-blur-xl";
const iconFrame =
  "flex items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-white/10 to-transparent shadow-lg";

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/10 bg-zinc-950/95 px-3 py-2 shadow-2xl backdrop-blur-xl">
      <p className="mb-1 font-mono text-[10px] uppercase text-zinc-500">{label}</p>
      <p className="font-mono text-sm font-semibold text-white">{payload[0].value}%</p>
    </div>
  );
}

function utilizationColor(value) {
  if (value >= 75) return "#d4ff00";
  if (value >= 50) return "#fbbf24";
  return "#fb7185";
}

function MetricCard({ title, value, unit, trend, subtitle, icon: Icon, tone }) {
  const tones = {
    lime: "text-[#d4ff00] border-[#d4ff00]/20 bg-[#d4ff00]/10",
    amber: "text-amber-400 border-amber-500/20 bg-amber-500/10",
    cyan: "text-cyan-400 border-cyan-500/20 bg-cyan-500/10",
    rose: "text-rose-400 border-rose-500/20 bg-rose-500/10",
  };
  const positive = trend >= 0;
  return (
    <article className={`${panel} group p-5 transition-all duration-300 hover:border-white/20 hover:bg-white/10`}>
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">{title}</p>
        <div className={`${iconFrame} h-10 w-10 border ${tones[tone]}`}><Icon className="h-4 w-4" /></div>
      </div>
      <div className="mt-4 flex items-baseline gap-2">
        <span className="font-mono text-3xl font-semibold tracking-tight text-white">{value}</span>
        <span className="text-sm text-zinc-500">{unit}</span>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-xs text-zinc-500">{subtitle}</span>
        {trend !== undefined && trend !== null && (
          <span className={`flex items-center gap-1 font-mono text-xs ${positive ? "text-emerald-400" : "text-rose-400"}`}>
            {positive ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
            {Math.abs(trend)}%
          </span>
        )}
      </div>
    </article>
  );
}

const QUEUE_FILTERS = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "maint", label: "Maint" },
  { id: "critical", label: "Critical" },
];

export default function Dashboard() {
  const [kpis, setKpis] = useState(null);
  const [fallbackTelemetry, setFallbackTelemetry] = useState([]);
  const [trend, setTrend] = useState([]);
  const [selectedMachine, setSelectedMachine] = useState("");
  const [queueFilter, setQueueFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const { machines: streamedTelemetry } = useTelemetryStream();
  const telemetry = streamedTelemetry?.length > 0 ? streamedTelemetry : fallbackTelemetry;

  useEffect(() => {
    let cancelled = false;
    Promise.all([getKpis(), getUtilizationTrend(), getTelemetryLatest()])
      .then(([k, tr, t]) => {
        if (cancelled) return;
        setKpis(k);
        setTrend(Array.isArray(tr) ? tr : []);
        setFallbackTelemetry(Array.isArray(t) ? t : []);
      })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const fleet = useMemo(() => {
    const mapped = telemetry.map((m) => ({
      id: m.machine_code,
      code: m.machine_code,
      assetClass: m.machine_name || m.asset_class || "Heavy Equipment",
      status: normalizeStatus(m.status),
      utilization: Number(m.utilization) || 0,
      downtime: m.downtime_hours,
      speed: m.speed,
      temp: m.temperature,
    }));
    return buildFleet(mapped);
  }, [telemetry]);

  const counts = useMemo(() => {
    const c = { all: fleet.length, active: 0, maint: 0, critical: 0 };
    fleet.forEach((m) => {
      if (m.status === "RUNNING") c.active++;
      if (m.status === "MAINTENANCE" || m.status === "IDLE") c.maint++;
      if (m.status === "CRITICAL") c.critical++;
    });
    return c;
  }, [fleet]);

  const filteredFleet = useMemo(() => {
    if (queueFilter === "all") return fleet;
    if (queueFilter === "active") return fleet.filter((m) => m.status === "RUNNING");
    if (queueFilter === "maint")
      return fleet.filter((m) => m.status === "MAINTENANCE" || m.status === "IDLE");
    if (queueFilter === "critical") return fleet.filter((m) => m.status === "CRITICAL");
    return fleet;
  }, [fleet, queueFilter]);

  const utilizationData = useMemo(
    () => telemetry.slice(0, 10).map((m) => ({
      name: m.machine_code,
      utilization: Number(m.utilization) || 0,
    })),
    [telemetry],
  );

  const activeMachine =
    telemetry.find((m) => m.machine_code === selectedMachine) || telemetry[0];

  if (error) {
    return (
      <div className="flex min-h-full items-center justify-center p-6">
        <div className={`${panel} border-rose-500/30 bg-rose-500/10 px-6 py-5 text-center`}>
          <p className="font-mono text-xs uppercase tracking-widest text-rose-300">Backend unreachable</p>
          <p className="mt-2 text-sm text-zinc-300">{error}</p>
        </div>
      </div>
    );
  }

  if (loading || !kpis) {
    return (
      <div className="flex min-h-full items-center justify-center p-6">
        <div className={`${panel} flex items-center gap-3 px-5 py-4`}>
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-700 border-t-[#d4ff00]" />
          <span className="font-mono text-xs uppercase tracking-widest text-zinc-500">Syncing fleet data</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 p-1 sm:p-2">
      {/* MAP HERO */}
      <section
        className={`${panel} relative isolate overflow-hidden p-4`}
        style={{ height: "min(640px, calc(100vh - 160px))" }}
      >
        <div className="pointer-events-none absolute right-[-8%] top-[-35%] -z-10 h-96 w-96 rounded-full bg-[#d4ff00]/10 blur-[120px]" />

        <div className="flex h-full flex-col gap-4 lg:flex-row">
          {/* DISPATCH QUEUE */}
          <aside className="flex w-full flex-shrink-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-black/20 lg:w-80">
            <div className="border-b border-white/5 px-4 pb-3 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-mono text-[11px] font-bold tracking-[0.2em] text-white/80">
                  DISPATCH QUEUE
                </h2>
                <span className="font-mono text-[9px] text-white/40">
                  {fleet.length} ASSETS
                </span>
              </div>

              <div className="flex gap-1">
                {QUEUE_FILTERS.map((f) => {
                  const isActive = queueFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      onClick={() => setQueueFilter(f.id)}
                      className={`flex-1 rounded-md px-2 py-1 font-mono text-[9px] font-bold tracking-wider transition ${
                        isActive
                          ? "border border-lime-400/40 bg-lime-400/15 text-lime-300"
                          : "border border-transparent text-white/40 hover:bg-white/5 hover:text-white/70"
                      }`}
                    >
                      {f.label.toUpperCase()}
                      <span className="ml-1 opacity-60">{counts[f.id]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto p-2">
              {filteredFleet.map((m) => {
                const isSelected = m.id === selectedMachine;
                const dot =
                  m.status === "CRITICAL"
                    ? "animate-pulse bg-rose-500"
                    : m.status === "RUNNING"
                    ? "bg-lime-400"
                    : m.status === "MAINTENANCE"
                    ? "bg-amber-400"
                    : "bg-slate-500";
                const bar =
                  m.status === "CRITICAL"
                    ? "bg-rose-500"
                    : m.status === "MAINTENANCE"
                    ? "bg-amber-400"
                    : m.status === "IDLE"
                    ? "bg-slate-500"
                    : "bg-lime-400";
                const routeLabel = m.routeId
                  ? ROUTES[m.routeId]?.name || "—"
                  : m.bayId
                  ? `Maint ${m.bayId}`
                  : "—";

                return (
                  <button
                    key={m.id}
                    onClick={() => setSelectedMachine(m.id)}
                    className={`w-full rounded-lg border px-3 py-2.5 text-left transition-all ${
                      isSelected
                        ? "border-lime-400/40 bg-lime-400/[0.08] shadow-[0_0_0_1px_rgba(212,255,0,0.15)]"
                        : "border-white/5 bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.05]"
                    }`}
                  >
                    <div className="mb-1 flex items-center gap-2">
                      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
                      <span className="font-mono text-[11px] font-bold tracking-wider text-white">
                        {m.code}
                      </span>
                      <span className="ml-auto font-mono text-[8px] uppercase tracking-widest text-white/35">
                        {m.status}
                      </span>
                    </div>
                    <div className="mb-1.5 flex items-center gap-2">
                      <span className="flex-1 truncate font-mono text-[9px] text-white/45">
                        {routeLabel}
                      </span>
                      <span className="font-mono text-[9px] text-white/45">
                        {m.utilization}%
                      </span>
                    </div>
                    <div className="h-1 overflow-hidden rounded-full bg-white/5">
                      <div
                        className={`h-full rounded-full ${bar}`}
                        style={{ width: `${Math.max(2, m.utilization)}%` }}
                      />
                    </div>
                  </button>
                );
              })}

              {filteredFleet.length === 0 && (
                <div className="py-8 text-center font-mono text-[10px] text-white/30">
                  NO ASSETS IN THIS FILTER
                </div>
              )}
            </div>
          </aside>

          {/* MAP STAGE */}
          <div className="relative min-h-[520px] flex-1 overflow-hidden rounded-2xl border border-white/10 bg-black/40 shadow-[0_0_40px_rgba(0,0,0,0.5)]">
            <MineCircuitMap
              machines={fleet}
              selectedId={selectedMachine}
              onSelectMachine={setSelectedMachine}
              onCloseSelection={() => setSelectedMachine("")}
              className="h-full w-full"
            />
          </div>
        </div>
      </section>

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Machine utilization" value={kpis.utilization.value} unit={kpis.utilization.unit} trend={kpis.utilization.trend} subtitle={`${kpis.utilization.active} active machines`} icon={Gauge} tone="lime" />
        <MetricCard title="Fleet downtime" value={kpis.downtime.value} unit={kpis.downtime.unit} trend={kpis.downtime.trend} subtitle={`${kpis.downtime.incidents} machines affected`} icon={Clock3} tone="amber" />
        <MetricCard title="Active machines" value={kpis.active_machines.value} unit={kpis.active_machines.unit} subtitle={kpis.active_machines.detail} icon={Activity} tone="cyan" />
        <MetricCard title="Critical machines" value={kpis.critical_machines.value} unit={kpis.critical_machines.unit} subtitle={kpis.critical_machines.detail} icon={ShieldAlert} tone="rose" />
      </div>

      {/* TREND + PULSE */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <section className={`${panel} p-5 sm:p-6 xl:col-span-2`}>
          <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Consumption signal</p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-white">Utilization trend</h2>
            </div>
            <span className="flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 font-mono text-[10px] text-emerald-400">
              <Activity className="h-3.5 w-3.5" /> {trend.length} days tracked
            </span>
          </div>
          <div className="min-h-0 w-full">
            <ResponsiveContainer width="100%" aspect={2.2}>
              <AreaChart data={trend} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="limeUtil" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#d4ff00" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#d4ff00" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#ffffff0c" vertical={false} />
                <XAxis dataKey="label" stroke="#52525b" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(d) => d.slice(5)} />
                <YAxis stroke="#52525b" fontSize={10} tickLine={false} axisLine={false} unit="%" />
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="utilization" stroke="#d4ff00" strokeWidth={2} fill="url(#limeUtil)" activeDot={{ r: 5, fill: "#d4ff00", stroke: "#07090e", strokeWidth: 3 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className={`${panel} p-5 sm:p-6`}>
          <div className="mb-5 flex items-start justify-between">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Live fleet state</p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-white">System pulse</h2>
            </div>
            <div className={`${iconFrame} h-9 w-9 text-emerald-400`}><Cpu className="h-4 w-4" /></div>
          </div>
          <div className="space-y-2">
            {[
              ["Active machines", kpis.active_machines.value, "Running now", "text-emerald-400", Activity],
              ["In maintenance", telemetry.filter((m) => m.status === "MAINTENANCE").length, "Under repair", "text-amber-400", Clock3],
              ["Critical alerts", kpis.critical_machines.value, "Need attention", "text-rose-400", ShieldAlert],
            ].map(([label, value, detail, color, Icon]) => (
              <div key={label} className="flex items-center justify-between rounded-xl border border-white/5 bg-black/20 p-3">
                <div className="flex items-center gap-3">
                  <div className={`${iconFrame} h-9 w-9 ${color}`}><Icon className="h-4 w-4" /></div>
                  <div><p className="text-sm font-medium text-zinc-200">{label}</p><p className="text-xs text-zinc-500">{detail}</p></div>
                </div>
                <span className={`font-mono text-2xl font-semibold ${color}`}>{value}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* UTILIZATION BY MACHINE */}
      <section className={`${panel} p-5 sm:p-6`}>
        <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Machine intelligence</p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-white">Utilization by machine</h2>
            <p className="mt-1 text-xs text-zinc-500">Select a machine to inspect its latest signal.</p>
          </div>
          {activeMachine && <div className="font-mono text-xs text-zinc-500">Selected: <span className="text-[#d4ff00]">{activeMachine.machine_code}</span></div>}
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_16rem]">
          <ResponsiveContainer width="100%" aspect={2.6}>
            <BarChart data={utilizationData} margin={{ top: 10, right: 8, left: -20, bottom: 0 }} onClick={(e) => e?.activeLabel && setSelectedMachine(e.activeLabel)}>
              <CartesianGrid stroke="#ffffff0c" vertical={false} />
              <XAxis dataKey="name" stroke="#52525b" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis stroke="#52525b" fontSize={10} tickLine={false} axisLine={false} unit="%" />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: "#ffffff08" }} />
              <ReferenceLine y={75} stroke="#d4ff00" strokeDasharray="4 4" strokeOpacity={0.3} />
              <Bar dataKey="utilization" radius={[6, 6, 2, 2]}>
                {utilizationData.map((entry) => <Cell key={entry.name} fill={utilizationColor(entry.utilization)} fillOpacity={entry.name === selectedMachine ? 1 : 0.65} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <div className="flex flex-col justify-center rounded-2xl border border-white/5 bg-black/20 p-4">
            <div className="mb-4 flex items-center gap-3">
              <div className={`${iconFrame} h-10 w-10 text-[#d4ff00]`}><Gauge className="h-4 w-4" /></div>
              <div><p className="font-mono text-[10px] uppercase text-zinc-500">Current focus</p><p className="font-mono text-sm text-white">{activeMachine?.machine_code || "—"}</p></div>
            </div>
            <p className="font-mono text-4xl font-semibold tracking-tight text-white">{activeMachine?.utilization || 0}<span className="text-lg text-zinc-500">%</span></p>
            <p className="mt-2 text-xs leading-5 text-zinc-500">{activeMachine?.machine_name || "No machine data"} · {activeMachine?.status || "Awaiting signal"}</p>
            <button type="button" onClick={() => setSelectedMachine("")} className="mt-5 flex items-center gap-2 text-left text-xs text-[#d4ff00] transition-colors hover:text-white">
              Clear focus <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}