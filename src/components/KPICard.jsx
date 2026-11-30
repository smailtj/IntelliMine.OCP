import { TrendingUp, TrendingDown } from "lucide-react";

export default function KPICard({ title, value, unit, trend, icon: Icon, accent = "primary", subtitle }) {
  const accentColors = {
    primary: "from-[#d4ff00]/20 to-transparent border-[#d4ff00]/20 text-[#d4ff00]",
    success: "from-emerald-500/20 to-transparent border-emerald-500/20 text-emerald-400",
    warning: "from-amber-500/20 to-transparent border-amber-500/20 text-amber-400",
    error: "from-rose-500/20 to-transparent border-rose-500/20 text-rose-400",
  };

  const isPositiveTrend = trend >= 0;

  return (
    <div className={`bg-white/5 backdrop-blur-xl border border-white/10 shadow-lg rounded-[28px] p-5 hover:bg-white/10 transition-all duration-200`}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <p className="text-[10px] font-mono uppercase text-zinc-500">{title}</p>
        </div>
        {Icon && (
          <div className={`p-2 rounded-xl bg-gradient-to-br ${accentColors[accent] || accentColors.primary} backdrop-blur-md border shadow-lg flex items-center justify-center`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>

      <div className="flex items-baseline gap-1.5 mb-2">
        <span className="text-3xl font-bold text-white tabular-nums font-mono">
          {typeof value === "number" ? value.toLocaleString() : value}
        </span>
        {unit && <span className="text-sm font-medium text-zinc-500">{unit}</span>}
      </div>

      {subtitle && <p className="text-xs text-zinc-500 mb-2">{subtitle}</p>}

      {trend !== undefined && trend !== null && (
        <div className="flex items-center gap-1.5 mt-auto">
          <span
            className={`flex items-center gap-1 text-xs font-semibold ${
              isPositiveTrend ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {isPositiveTrend ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
            {Math.abs(trend)}%
          </span>
          <span className="text-xs text-zinc-600 font-mono">vs last period</span>
        </div>
      )}
    </div>
  );
}