import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  HeartPulse,
  ShieldAlert,
  X,
} from "lucide-react";
import {
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
} from "recharts";
import StatusBadge from "../components/StatusBadge";
import { getHealthCritical, getHealthScores } from "../services/api";

const panel =
  "rounded-2xl border border-white/10 bg-white/5 shadow-[0_8px_30px_rgb(0,0,0,0.12)] backdrop-blur-xl";
const iconFrame =
  "flex items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-white/10 to-transparent shadow-lg";

function scoreTone(score) {
  if (score >= 70) return { text: "text-emerald-400", bar: "bg-emerald-400", glow: "shadow-[0_0_16px_rgba(52,211,153,0.3)]" };
  if (score >= 40) return { text: "text-amber-400", bar: "bg-amber-400", glow: "shadow-[0_0_16px_rgba(251,191,36,0.3)]" };
  return { text: "text-rose-400", bar: "bg-rose-400", glow: "shadow-[0_0_18px_rgba(251,113,133,0.45)]" };
}

function CriticalCard({ machine, selected, onSelect }) {
  return (
    <button type="button" onClick={() => onSelect(machine)} className={`${panel} group w-full text-left transition-all duration-300 hover:border-rose-500/40 hover:bg-rose-500/10 ${selected ? "border-rose-400/50 bg-rose-500/10" : "border-rose-500/20 bg-rose-500/5"}`}>
      <div className="relative overflow-hidden p-5">
        <div className="pointer-events-none absolute right-[-4rem] top-[-5rem] h-40 w-40 rounded-full bg-rose-500/20 blur-[60px]" />
        <div className="relative flex items-start justify-between gap-3">
          <div className="flex items-center gap-3"><div className={`${iconFrame} h-11 w-11 border-rose-500/30 text-rose-400`}><ShieldAlert className="h-5 w-5" /></div><div><p className="font-mono text-sm font-semibold text-white">{machine.machine_code}</p><p className="text-xs text-zinc-500">{machine.machine_name}</p></div></div>
          <StatusBadge status={machine.status} />
        </div>
        <div className="relative mt-5 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-white/5 bg-black/20 p-3"><p className="font-mono text-[9px] uppercase tracking-wider text-zinc-600">Downtime</p><p className="mt-1 font-mono text-sm text-rose-400">{machine.downtime_hours}h</p></div>
          <div className="rounded-xl border border-white/5 bg-black/20 p-3"><p className="font-mono text-[9px] uppercase tracking-wider text-zinc-600">Health</p><p className="mt-1 font-mono text-sm text-rose-400">{machine.health_score}/100</p></div>
          <div className="rounded-xl border border-white/5 bg-black/20 p-3"><p className="font-mono text-[9px] uppercase tracking-wider text-zinc-600">Signal</p><p className="mt-1 text-xs text-zinc-300">Critical</p></div>
        </div>
        <div className="relative mt-4 flex items-center gap-2 text-xs text-zinc-400"><AlertTriangle className="h-3.5 w-3.5 text-amber-400" /> {machine.anomaly || "Abnormal readings detected"}</div>
      </div>
    </button>
  );
}

export default function Anomalies() {
  const [critical, setCritical] = useState([]);
  const [scores, setScores] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([getHealthCritical(), getHealthScores()])
      .then(([criticalRows, scoreRows]) => {
        if (cancelled) return;
        setCritical(Array.isArray(criticalRows) ? criticalRows : []);
        setScores(Array.isArray(scoreRows) ? scoreRows : []);
      })
      .catch((err) => { if (!cancelled) setError(err.message || "Unable to load anomaly data."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const distribution = useMemo(
    () => scores.slice(0, 8).map((machine) => ({
      name: machine.machine_code,
      score: machine.health_score,
      fill: machine.health_score >= 70 ? "#34d399" : machine.health_score >= 40 ? "#fbbf24" : "#fb7185",
    })),
    [scores],
  );
  const atRisk = scores.filter((machine) => machine.health_score >= 40 && machine.health_score < 70).length;
  const healthy = scores.filter((machine) => machine.health_score >= 70).length;

  if (loading) {
    return <div className="flex min-h-full items-center justify-center p-6"><div className={`${panel} flex items-center gap-3 border-rose-500/20 bg-rose-500/5 px-5 py-4`}><div className="h-5 w-5 animate-spin rounded-full border-2 border-rose-950 border-t-rose-400" /><span className="font-mono text-xs uppercase tracking-widest text-rose-300">Scanning fleet health</span></div></div>;
  }

  return (
    <div className="relative space-y-5 overflow-hidden p-1 sm:p-2">
      <div className="pointer-events-none absolute left-1/4 top-[-14rem] h-[34rem] w-[34rem] rounded-full bg-rose-600/20 blur-[150px]" />
      <div className="pointer-events-none absolute right-[-12rem] top-1/3 h-[30rem] w-[30rem] rounded-full bg-red-500/10 blur-[140px]" />
      <section className={`${panel} relative overflow-hidden border-rose-500/20 bg-rose-500/5 p-5 sm:p-7`}>
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_20%,rgba(244,63,94,0.18),transparent_35%)]" />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div><div className="mb-3 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-rose-400"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400 shadow-[0_0_12px_#fb7185]" /> Threat surface / live scan</div><h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Anomaly command</h1><p className="mt-2 max-w-xl text-sm leading-6 text-zinc-400">Surface the signals that need attention before they become downtime.</p></div>
          <div className="flex items-center gap-3 rounded-2xl border border-rose-500/20 bg-black/20 p-3"><div className={`${iconFrame} h-10 w-10 border-rose-500/30 text-rose-400`}><Activity className="h-4 w-4" /></div><div><p className="font-mono text-sm text-white">Scanning continuously</p><p className="font-mono text-[10px] uppercase tracking-widest text-rose-300">Threat level elevated</p></div></div>
        </div>
      </section>
      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</div>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          ["Critical machines", critical.length, "Immediate attention", ShieldAlert, "text-rose-400", "border-rose-500/30 bg-rose-500/10"],
          ["At risk", atRisk, "Watch closely", Activity, "text-amber-400", "border-amber-500/20 bg-amber-500/5"],
          ["Healthy fleet", healthy, "Nominal health", HeartPulse, "text-emerald-400", "border-emerald-500/20 bg-emerald-500/5"],
        ].map(([label, value, detail, Icon, color, tone]) => <div key={label} className={`${panel} ${tone} flex items-center gap-3 p-4`}><div className={`${iconFrame} h-10 w-10 ${color}`}><Icon className="h-4 w-4" /></div><div><p className={`font-mono text-2xl font-semibold ${color}`}>{value}</p><p className="text-xs text-zinc-400">{label}</p><p className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-zinc-600">{detail}</p></div></div>)}
      </div>
      <section className={`${panel} relative overflow-hidden border-rose-500/20 p-5 sm:p-6`}>
        <div className="mb-5 flex items-end justify-between gap-3"><div><p className="font-mono text-[10px] uppercase tracking-[0.18em] text-rose-400">Priority queue</p><h2 className="mt-1 text-lg font-semibold tracking-tight text-white">Critical alerts</h2><p className="mt-1 text-xs text-zinc-500">Machines requiring immediate intervention.</p></div><span className="font-mono text-xs text-rose-300">{critical.length} active</span></div>
        {critical.length === 0 ? <div className="flex min-h-32 flex-col items-center justify-center gap-2 text-center"><div className={`${iconFrame} h-10 w-10 text-emerald-400`}><HeartPulse className="h-4 w-4" /></div><p className="text-sm text-zinc-400">No critical anomalies detected. All systems nominal.</p></div> : <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{critical.map((machine) => <CriticalCard key={machine.machine_code} machine={machine} selected={selected?.machine_code === machine.machine_code} onSelect={setSelected} />)}</div>}
      </section>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <section className={`${panel} relative overflow-hidden border-rose-500/20 p-5 sm:p-6`}>
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-500/10 blur-[80px]" />
          <div className="relative mb-3"><p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Fleet wellness</p><h2 className="mt-1 text-lg font-semibold tracking-tight text-white">Health distribution</h2></div>
          <div className="relative h-64 min-h-0"><ResponsiveContainer width="100%" height="100%"><RadialBarChart innerRadius="18%" outerRadius="92%" data={distribution} startAngle={90} endAngle={-270}><PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} /><RadialBar background={{ fill: "#ffffff12" }} dataKey="score" cornerRadius={8} angleAxisId={0} /></RadialBarChart></ResponsiveContainer></div>
          <div className="flex flex-wrap justify-center gap-3 text-[10px] text-zinc-500"><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-400" /> Healthy</span><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-400" /> At risk</span><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rose-400" /> Critical</span></div>
        </section>
        <section className={`${panel} xl:col-span-2 p-5 sm:p-6`}>
          <div className="mb-5 flex items-end justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Asset diagnostics</p><h2 className="mt-1 text-lg font-semibold tracking-tight text-white">Machine health scores</h2></div><HeartPulse className="h-4 w-4 text-zinc-600" /></div>
          <div className="max-h-80 space-y-3 overflow-y-auto pr-1">{scores.map((machine) => { const tone = scoreTone(machine.health_score); return <button type="button" key={machine.machine_code} onClick={() => setSelected(machine)} className={`flex w-full items-center gap-3 rounded-xl border border-white/5 bg-black/20 p-3 text-left transition-all hover:border-white/20 hover:bg-white/10 ${selected?.machine_code === machine.machine_code ? "border-rose-500/30 bg-rose-500/5" : ""}`}><div className="w-20 shrink-0"><p className="font-mono text-xs text-white">{machine.machine_code}</p><p className="truncate text-[10px] text-zinc-600">{machine.machine_name}</p></div><div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full ${tone.bar} ${tone.glow} transition-all duration-700`} style={{ width: `${machine.health_score}%` }} /></div><span className={`w-10 text-right font-mono text-sm font-semibold ${tone.text}`}>{machine.health_score}</span></button>; })}</div>
        </section>
      </div>
    </div>
  );
}
