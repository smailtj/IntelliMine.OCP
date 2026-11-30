import { useState } from "react";
import {
  Bot,
  CircleDollarSign,
  Clock3,
  Loader2,
  Send,
  Sparkles,
  User,
  Wrench,
  BrainCircuit,
} from "lucide-react";
import StatusBadge from "../components/StatusBadge";
import { askAssistant, predictMaintenance } from "../services/api";

const panel =
  "rounded-2xl border border-white/10 bg-white/5 shadow-[0_8px_30px_rgb(0,0,0,0.12)] backdrop-blur-xl";
const iconFrame =
  "flex items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-white/10 to-transparent shadow-lg";

// THE REAL MACHINES FROM YOUR EXCEL FILE
const machineOptions = [
  "CAT 210", "CAT 211", "CAT 212", "CAT 213", "CAT 214", "CAT 215", "CAT 216", "CAT 217",
  "KOM 303", "KOM 305", "KOM 315", "KOM 317", "KOM 326", "KOM 327", "KOM 330",
  "HIT 01", "HIT 02", "HIT 03", "HIT 04"
];

const maintenanceTypes = ["Engine check", "Full overhaul", "Hydraulic service"];

function renderMarkdown(text) {
  return text?.split("\n").map((line, index) => {
    if (line.startsWith("**") && line.endsWith("**")) return <p key={index} className="mb-1 mt-3 font-semibold text-white">{line.replace(/\*\*/g, "")}</p>;
    if (line.startsWith("- ")) return <p key={index} className="py-0.5 pl-3 text-sm text-zinc-400">• {line.slice(2)}</p>;
    if (!line.trim()) return <div key={index} className="h-2" />;
    return <p key={index} className="py-0.5 text-sm leading-6 text-zinc-300">{line}</p>;
  });
}

function CostResult({ result }) {
  return (
    <div className="mt-6 animate-slide-up rounded-2xl border border-[#d4ff00]/20 bg-[#d4ff00]/5 p-5">
      <div className="flex items-start gap-3">
        <div className={`${iconFrame} h-12 w-12 border-[#d4ff00]/20 text-[#d4ff00]`}><CircleDollarSign className="h-5 w-5" /></div>
        <div>
          <p className="text-xs text-zinc-500">Estimated maintenance cost</p>
          <p className="mt-1 font-mono text-3xl font-semibold tracking-tight text-white">{result.estimated_cost?.toLocaleString()} <span className="text-base text-zinc-500">{result.currency || "MAD"}</span></p>
        </div>
      </div>
      
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <StatusBadge status={result.risk_level} size="lg" />
        <span className="font-mono text-xs text-zinc-500">{result.maintenance_type} · {result.machine_code}</span>
        <span className="ml-auto font-mono text-[10px] bg-black/40 border border-white/10 px-2 py-1 rounded text-zinc-400">MODEL: {result.model_version}</span>
      </div>

      {/* EXPLAINABLE AI SECTION */}
      {result.top_contributors && (
        <div className="mt-4 rounded-xl border border-white/5 bg-black/30 p-4">
          <div className="flex items-center gap-2 mb-3">
            <BrainCircuit className="h-4 w-4 text-[#d4ff00]" />
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#d4ff00]">AI Risk Factors (Score: {result.risk_score}/100)</p>
          </div>
          <div className="space-y-2">
            {result.top_contributors.map((c, i) => (
              <div key={i} className="flex items-center justify-between text-xs font-mono">
                <span className="text-zinc-400 capitalize">{c.feature.replace(/_/g, ' ')}</span>
                <span className="text-rose-400 font-bold">+{c.impact} impact</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MaintenanceForm() {
  const [form, setForm] = useState({ machine_code: machineOptions[0], maintenance_type: maintenanceTypes[0], planned_hours: 8, actual_hours: 0 });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const inputClass = "w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 font-mono text-sm text-zinc-200 outline-none transition-colors focus:border-[#d4ff00]/60 focus:bg-white/10";
  const update = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setResult(null);
    setError("");
    try { 
      setResult(await predictMaintenance(form)); 
    } catch (err) { 
      setError(err.message || "Prediction failed."); 
    } finally { 
      setLoading(false); 
    }
  };

  return (
    <section className={`${panel} p-5 sm:p-6`}>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <div className="mb-3 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#d4ff00]">
            <span className={`${iconFrame} h-6 w-6 text-[#d4ff00]`}><Wrench className="h-3 w-3" /></span> Predictive engine
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-white">Maintenance forecast</h2>
          <p className="mt-1 text-sm leading-5 text-zinc-500">Estimate cost and risk before the machine enters the bay.</p>
        </div>
        <div className={`${iconFrame} h-10 w-10 text-[#d4ff00]`}><Sparkles className="h-4 w-4" /></div>
      </div>
      
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[["machine_code", "Machine code", machineOptions], ["maintenance_type", "Maintenance type", maintenanceTypes]].map(([key, label, options]) => (
            <label key={key} className="block">
              <span className="mb-2 block font-mono text-[10px] uppercase tracking-widest text-zinc-500">{label}</span>
              <select value={form[key]} onChange={(event) => update(key, event.target.value)} className={`${inputClass} cursor-pointer`}>
                {options.map((option) => <option className="bg-zinc-900" key={option}>{option}</option>)}
              </select>
            </label>
          ))}
          <label>
            <span className="mb-2 block font-mono text-[10px] uppercase tracking-widest text-zinc-500">Planned hours</span>
            <input type="number" min="0" step="0.5" value={form.planned_hours} onChange={(event) => update("planned_hours", Number(event.target.value))} className={inputClass} />
          </label>
          <label>
            <span className="mb-2 block font-mono text-[10px] uppercase tracking-widest text-zinc-500">Actual hours</span>
            <input type="number" min="0" step="0.5" value={form.actual_hours} onChange={(event) => update("actual_hours", Number(event.target.value))} className={inputClass} />
          </label>
        </div>
        
        <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#d4ff00]/30 bg-[#d4ff00] px-4 py-3 text-sm font-semibold text-black shadow-[0_0_24px_rgba(212,255,0,0.15)] transition-all duration-300 hover:bg-[#e2ff66] disabled:cursor-not-allowed disabled:opacity-50">
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Analyzing signal...</> : <><Sparkles className="h-4 w-4" /> Predict maintenance cost</>}
        </button>
        
        {error && <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-sm text-rose-400">{error}</div>}
      </form>
      
      {result && <CostResult result={result} />}
    </section>
  );
}

function AssistantPanel() {
  const [messages, setMessages] = useState([{ role: "assistant", content: "**Assistant ready**\n\nI can help analyze machine performance, fuel consumption, maintenance scheduling, and anomaly detection. Ask me anything about your fleet operations." }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSend = async (event) => {
    event.preventDefault();
    if (!input.trim() || loading) return;
    const message = input.trim();
    setMessages((previous) => [...previous, { role: "user", content: message }]);
    setInput("");
    setLoading(true);
    try { 
      const response = await askAssistant(message); 
      setMessages((previous) => [...previous, { role: "assistant", content: response.response }]); 
    } catch { 
      setMessages((previous) => [...previous, { role: "assistant", content: "I could not process that request. Please try again." }]); 
    } finally { 
      setLoading(false); 
    }
  };

  return (
    <section className={`${panel} flex min-h-0 flex-col p-5 sm:p-6`}>
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <div className="mb-3 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-cyan-400">
            <span className={`${iconFrame} h-6 w-6 text-cyan-400`}><Bot className="h-3 w-3" /></span> Intelligence layer
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-white">Operations copilot</h2>
          <p className="mt-1 text-sm text-zinc-500">Ask for a clear read on your fleet.</p>
        </div>
        <span className="flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 font-mono text-[10px] text-emerald-400">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> Online
        </span>
      </div>
      
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        {messages.map((message, index) => (
          <div key={index} className={`flex gap-3 ${message.role === "user" ? "flex-row-reverse" : ""}`}>
            <div className={`${iconFrame} h-8 w-8 shrink-0 ${message.role === "user" ? "text-[#d4ff00]" : "text-cyan-400"}`}>
              {message.role === "user" ? <User className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
            </div>
            <div className={`max-w-[85%] rounded-2xl border p-3 ${message.role === "user" ? "border-[#d4ff00]/20 bg-[#d4ff00]/10" : "border-white/10 bg-black/20"}`}>
              {renderMarkdown(message.content)}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-3">
            <div className={`${iconFrame} h-8 w-8 text-cyan-400`}><Bot className="h-3.5 w-3.5" /></div>
            <div className="flex gap-1 rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400" />
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400 [animation-delay:200ms]" />
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400 [animation-delay:400ms]" />
            </div>
          </div>
        )}
      </div>
      
      <form onSubmit={handleSend} className="mt-5 flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 p-2 focus-within:border-cyan-400/40">
        <div className={`${iconFrame} h-9 w-9 shrink-0 text-zinc-500`}><Clock3 className="h-3.5 w-3.5" /></div>
        <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask about your fleet..." className="min-w-0 flex-1 bg-transparent px-1 text-sm text-zinc-200 outline-none placeholder:text-zinc-600" />
        <button type="submit" disabled={loading || !input.trim()} aria-label="Send message" className={`${iconFrame} h-9 w-9 shrink-0 border-cyan-400/20 text-cyan-400 transition-all hover:bg-cyan-400/10 disabled:cursor-not-allowed disabled:opacity-30`}>
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </section>
  );
}

export default function Maintenance() {
  return (
    <div className="relative space-y-5 p-1 sm:p-2">
      <div className="pointer-events-none absolute left-1/4 top-[-12rem] h-96 w-96 rounded-full bg-[#d4ff00]/10 blur-[130px]" />
      <section className="relative">
        <div className="mb-5">
          <div className="mb-3 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            <span className="h-1.5 w-1.5 rounded-full bg-[#d4ff00] shadow-[0_0_10px_#d4ff00]" /> Maintenance command
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Predict before it breaks.</h1>
          <p className="mt-2 max-w-xl text-sm text-zinc-500">Turn live machine signals into confident maintenance decisions.</p>
        </div>
        <div className="grid min-h-0 grid-cols-1 gap-5 xl:grid-cols-2">
          <MaintenanceForm />
          <AssistantPanel />
        </div>
      </section>
    </div>
  );
}