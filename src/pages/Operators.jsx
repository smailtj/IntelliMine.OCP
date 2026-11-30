import { useMemo, useState, useEffect } from "react";
import { 
  Users, ShieldCheck, Clock, Search, 
  ChevronRight, Zap 
} from "lucide-react";

const panel = "rounded-2xl border border-white/10 bg-white/5 shadow-[0_8px_30px_rgb(0,0,0,0.12)] backdrop-blur-xl";
const iconFrame = "flex items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-white/10 to-transparent shadow-lg";

const MACHINES = ["CAT 210", "CAT 211", "CAT 212", "CAT 213", "CAT 214", "CAT 215", "CAT 216", "CAT 217", "KOM 303", "KOM 305", "KOM 315", "KOM 317", "KOM 326", "KOM 327", "KOM 330", "HIT 01", "HIT 02", "HIT 03", "HIT 04"];
const SHIFTS = ["Matin (06:00 - 14:00)", "Soir (14:00 - 22:00)", "Nuit (22:00 - 06:00)"];
const STATUSES = ["ON DUTY", "ON BREAK", "OFF SHIFT"];

const initialOperators = Array.from({ length: 19 }).map((_, i) => {
  const firstName = ["Youssef", "Amine", "Hamza", "Omar", "Mehdi", "Anas", "Ilyas", "Tariq", "Reda", "Karim", "Zakaria", "Bilal", "Said", "Rachid", "Hicham", "Ayoub", "Soufiane", "Yassine", "Nabil"][i % 19];
  const lastName = ["El Amrani", "Benali", "Tazi", "Mansouri", "Chraibi", "Alaoui", "Bennani", "Berrada", "Kettani", "Lahlou", "Bouzidi", "Ziani", "Fassi", "Berrada", "Tazi", "Sekkat", "Naciri", "Bennouna", "Idrissi"][i % 19];
  
  return {
    id: `OP-${2041 + i}`,
    name: `${firstName} ${lastName}`,
    machine: MACHINES[i % MACHINES.length],
    shift: SHIFTS[i % 3],
    status: STATUSES[i % 3],
    safetyScore: 85 + ((i * 7) % 15),
  };
});

export default function Operators() {
  const [operators, setOperators] = useState(initialOperators);
  const [search, setSearch] = useState("");
  const [shiftFilter, setShiftFilter] = useState("ALL");
  const [changedOpId, setChangedOpId] = useState(null); // Tracks which row just updated

  // LIVE SIMULATION ENGINE
  useEffect(() => {
    const interval = setInterval(() => {
      setOperators((prev) => {
        // Pick a random operator to change
        const randomIndex = Math.floor(Math.random() * prev.length);
        const newOps = [...prev];
        const op = { ...newOps[randomIndex] };

        // Cycle their status (ON DUTY -> ON BREAK -> OFF SHIFT)
        const currentStatusIndex = STATUSES.indexOf(op.status);
        op.status = STATUSES[(currentStatusIndex + 1) % STATUSES.length];

        // Slightly tweak safety score
        op.safetyScore = Math.min(100, Math.max(80, op.safetyScore + (Math.random() > 0.5 ? 1 : -1)));

        newOps[randomIndex] = op;
        
        // Trigger the visual highlight for this specific operator
        setChangedOpId(op.id);
        setTimeout(() => setChangedOpId(null), 2000); // Clear highlight after 2s

        return newOps;
      });
    }, 4000); // Every 4 seconds

    return () => clearInterval(interval);
  }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return operators.filter(op => {
      const matchesSearch = op.name.toLowerCase().includes(q) || op.id.toLowerCase().includes(q) || op.machine.toLowerCase().includes(q);
      const matchesShift = shiftFilter === "ALL" || op.shift.includes(shiftFilter);
      return matchesSearch && matchesShift;
    });
  }, [operators, search, shiftFilter]);

  const activeCount = operators.filter(o => o.status === "ON DUTY").length;
  const avgSafety = Math.round(operators.reduce((acc, curr) => acc + curr.safetyScore, 0) / operators.length);

  return (
    <div className="relative space-y-5 p-1 sm:p-2">
      <div className="pointer-events-none absolute right-[-10%] top-[-10%] h-[30rem] w-[30rem] rounded-full bg-[#d4ff00]/5 blur-[120px]" />
      
      {/* HEADER */}
      <section className={`${panel} relative overflow-hidden p-5 sm:p-6`}>
        <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-end">
          <div>
            <div className="mb-3 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#d4ff00]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#d4ff00] shadow-[0_0_10px_#d4ff00]" /> Personnel command / Shift 01
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Operator Supervision</h1>
            <p className="mt-2 text-sm text-zinc-500">Monitor shift rosters, safety compliance, and machine assignments.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className={`${iconFrame} h-10 w-10 text-cyan-400`}><Users className="h-4 w-4" /></div>
            <div>
              <p className="font-mono text-xs text-white">{activeCount} operators on duty</p>
              <p className="text-xs text-zinc-500">Live shift tracking active</p>
            </div>
          </div>
        </div>
      </section>

      {/* KPI ROW */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          ["Active Operators", activeCount, "Deployed in field", Users, "text-[#d4ff00]", "border-[#d4ff00]/20 bg-[#d4ff00]/5"],
          ["Fleet Safety Score", `${avgSafety}%`, "Zero incidents today", ShieldCheck, "text-emerald-400", "border-emerald-500/20 bg-emerald-500/5"],
          ["Next Handover", "18:00", "In 2h 15m", Clock, "text-amber-400", "border-amber-500/20 bg-amber-500/5"],
        ].map(([label, value, detail, Icon, color, tone]) => (
          <div key={label} className={`${panel} ${tone} flex items-center gap-4 p-5 transition-all duration-300`}>
            <div className={`${iconFrame} h-12 w-12 ${color}`}><Icon className="h-5 w-5" /></div>
            <div>
              <p className={`font-mono text-3xl font-semibold ${color}`}>{value}</p>
              <p className="text-sm font-medium text-zinc-200">{label}</p>
              <p className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-zinc-500">{detail}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ROSTER TABLE */}
      <section className={`${panel} p-5 sm:p-6`}>
        <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-white">Shift Roster</h2>
            <p className="text-xs text-zinc-500">Live personnel assignments and compliance status.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2 focus-within:border-[#d4ff00]/50">
              <Search className="h-3.5 w-3.5 text-zinc-500" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search operator or machine..." className="bg-transparent text-sm text-zinc-200 outline-none placeholder:text-zinc-600 w-full sm:w-56" />
            </label>
            <select value={shiftFilter} onChange={(e) => setShiftFilter(e.target.value)} className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-300 outline-none cursor-pointer">
              <option value="ALL">All Shifts</option>
              <option value="Matin">Matin</option>
              <option value="Soir">Soir</option>
              <option value="Nuit">Nuit</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px]">
            <thead>
              <tr className="border-b border-white/10 text-left font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                <th className="px-4 py-3 font-normal">Operator</th>
                <th className="px-4 py-3 font-normal">Assigned Asset</th>
                <th className="px-4 py-3 font-normal">Shift</th>
                <th className="px-4 py-3 font-normal">Safety Score</th>
                <th className="px-4 py-3 font-normal">Duty Status</th>
                <th className="px-4 py-3 font-normal text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((op) => {
                const isChanged = op.id === changedOpId;
                
                return (
                  <tr 
                    key={op.id} 
                    className={`border-b border-white/5 transition-all duration-500 ${
                      isChanged ? "bg-[#d4ff00]/10" : "hover:bg-white/5"
                    }`}
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`flex h-8 w-8 items-center justify-center rounded-lg font-mono text-xs font-bold text-white transition-colors ${isChanged ? "bg-[#d4ff00] text-black" : "bg-white/10"}`}>
                          {op.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-mono text-sm font-semibold text-white">{op.name}</p>
                          <p className="text-[10px] text-zinc-500">{op.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className="inline-flex items-center gap-2 rounded-md bg-black/40 border border-white/10 px-2 py-1 font-mono text-xs text-zinc-300">
                        <Zap className="h-3 w-3 text-[#d4ff00]" /> {op.machine}
                      </span>
                    </td>
                    <td className="px-4 py-4 font-mono text-xs text-zinc-400">{op.shift}</td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/10">
                          <div className={`h-full rounded-full transition-all duration-500 ${op.safetyScore > 95 ? "bg-emerald-400" : "bg-amber-400"}`} style={{ width: `${op.safetyScore}%` }} />
                        </div>
                        <span className={`font-mono text-xs transition-colors ${op.safetyScore > 95 ? "text-emerald-400" : "text-amber-400"}`}>{op.safetyScore}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] font-bold tracking-wider transition-colors ${
                        op.status === "ON DUTY" ? "bg-emerald-500/10 text-emerald-400" :
                        op.status === "ON BREAK" ? "bg-amber-500/10 text-amber-400" : "bg-zinc-500/10 text-zinc-400"
                      }`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${
                          op.status === "ON DUTY" ? "bg-emerald-400 animate-pulse" :
                          op.status === "ON BREAK" ? "bg-amber-400" : "bg-zinc-400"
                        }`} />
                        {op.status}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <button className="rounded-lg p-2 text-zinc-500 hover:bg-white/10 hover:text-white transition-colors">
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}