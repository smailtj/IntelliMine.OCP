import { useEffect, useState } from "react";
import { Bell, ChevronDown, LayoutDashboard, Radio, User, X } from "lucide-react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import Anomalies from "./pages/Anomalies";
import Dashboard from "./pages/Dashboard";
import Maintenance from "./pages/Maintenance";
import Telemetry from "./pages/Telemetry";
import { getHealth } from "./services/api";

const navItems = [
  ["/", "Dashboard"],
  ["/telemetry", "Véhicules"],
  ["/maintenance", "Maintenance"],
  ["/anomalies", "Rapports"],
];

const iconFrame =
  "flex items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-white/10 to-transparent shadow-lg backdrop-blur-md";

export default function App() {
  const location = useLocation();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  
  const [conn, setConn] = useState({ status: "CHECKING" });
  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      try {
        await getHealth();
        if (!cancelled) setConn({ status: "LIVE" });
      } catch {
        if (!cancelled) setConn({ status: "DEGRADED" });
      }
    };
    tick();
    const id = setInterval(tick, 15000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#07090e] p-2 font-sans text-zinc-300">
      <div className="pointer-events-none absolute left-1/4 top-0 h-96 w-96 rounded-full bg-[#d4ff00]/10 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-[-12%] right-[8%] h-[30rem] w-[30rem] rounded-full bg-emerald-500/10 blur-[140px]" />
      <div className="pointer-events-none absolute left-[-10%] top-1/2 h-80 w-80 rounded-full bg-cyan-500/5 blur-[120px]" />

      <div className="relative z-10 flex h-[96vh] w-[98vw] max-w-[2560px] flex-col gap-5 overflow-hidden rounded-[2.5rem] border border-white/10 bg-zinc-900/40 p-4 shadow-[0_8px_32px_rgba(0,0,0,0.6)] backdrop-blur-3xl sm:p-5">
        <header className="relative flex shrink-0 items-center justify-between rounded-[2rem] border border-white/10 bg-white/5 p-4 shadow-[0_8px_30px_rgb(0,0,0,0.12)] backdrop-blur-xl sm:p-5">
          <Link to="/" className="flex items-center gap-3">
            <div className={`${iconFrame} h-10 w-10 text-[#d4ff00]`}>
              <LayoutDashboard className="h-5 w-5" />
            </div>
            <span className="hidden text-lg font-semibold tracking-tight text-white sm:inline">
              IntelliMine<span className="text-[#d4ff00]">.OCP</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 rounded-full border border-white/5 bg-black/20 p-1.5 backdrop-blur-md lg:flex">
            {navItems.map(([path, label]) => (
              <Link
                key={path}
                to={path}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-all duration-300 ${
                  location.pathname === path
                    ? "bg-[#d4ff00] font-semibold text-black shadow-[0_0_16px_rgba(212,255,0,0.25)]"
                    : "text-zinc-400 hover:bg-white/10 hover:text-white"
                }`}
              >
                {label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen((open) => !open)}
                className={`${iconFrame} h-10 w-10 text-zinc-300 transition-all duration-300 hover:border-white/20 hover:bg-white/10`}
              >
                <Bell className="h-4 w-4" />
                <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#d4ff00] shadow-[0_0_8px_#d4ff00]" />
              </button>
              {notificationsOpen && (
                <div className="absolute right-0 top-12 z-30 w-72 rounded-2xl border border-white/10 bg-zinc-950/95 p-4 shadow-2xl backdrop-blur-xl">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-sm font-semibold tracking-tight text-white">Live alerts</p>
                    <button type="button" aria-label="Close notifications" onClick={() => setNotificationsOpen(false)}>
                      <X className="h-4 w-4 text-zinc-500 hover:text-white" />
                    </button>
                  </div>
                  <p className="border-l border-rose-400/50 pl-3 text-xs leading-5 text-zinc-400">
                    MCH-003 is above the thermal threshold. Review recommended within 2 hours.
                  </p>
                </div>
              )}
            </div>
            <div className="relative">
              <button
                type="button"
                aria-label="Open profile menu"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen((open) => !open)}
                className={`${iconFrame} h-10 w-10 text-zinc-300 transition-all duration-300 hover:border-white/20 hover:bg-white/10`}
              >
                <User className="h-4 w-4" />
              </button>
              {profileOpen && (
                <div className="absolute right-0 top-12 z-30 w-48 rounded-2xl border border-white/10 bg-zinc-950/95 p-3 shadow-2xl backdrop-blur-xl">
                  <p className="px-2 text-xs text-zinc-500">Signed in as</p>
                  <p className="px-2 py-1 text-sm font-medium text-white">Operations lead</p>
                  <button type="button" onClick={() => setProfileOpen(false)} className="mt-2 flex w-full items-center justify-between rounded-xl px-2 py-2 text-xs text-zinc-400 hover:bg-white/10 hover:text-white">
                    Workspace settings <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
          <div className="flex min-h-0 flex-1 overflow-y-auto">
            <main className="min-w-0 flex-1">
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/telemetry" element={<Telemetry />} />
                <Route path="/maintenance" element={<Maintenance />} />
                <Route path="/anomalies" element={<Anomalies />} />
              </Routes>
            </main>
          </div>
          <div className="hidden shrink-0 items-center gap-2 self-end rounded-full border border-white/10 bg-white/5 px-3 py-2 text-[10px] font-mono uppercase tracking-widest xl:flex">
            <Radio className={`h-3.5 w-3.5 ${
              conn.status === "LIVE" ? "text-emerald-400" :
              conn.status === "DEGRADED" ? "text-rose-400" : "text-amber-400"
            }`} />
            <span className={
              conn.status === "LIVE" ? "text-emerald-400" :
              conn.status === "DEGRADED" ? "text-rose-400" : "text-amber-400"
            }>
              {conn.status === "LIVE" ? "Backend live" : conn.status === "DEGRADED" ? "Backend offline" : "Connecting…"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}