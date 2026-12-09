import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

export const StatCard = ({ title, value, icon: Icon, description, trend, color = 'violet', onClick }) => {
  // Color configuration mapping
  const colorMap = {
    violet: {
      border: 'hover:border-green-500/30',
      iconBg: 'bg-green-500/10 text-green-400',
      glow: 'shadow-green-500/5'
    },
    emerald: {
      border: 'hover:border-emerald-500/30',
      iconBg: 'bg-emerald-500/10 text-emerald-400',
      glow: 'shadow-emerald-500/5'
    },
    rose: {
      border: 'hover:border-rose-500/30',
      iconBg: 'bg-rose-500/10 text-rose-400',
      glow: 'shadow-rose-500/5'
    },
    amber: {
      border: 'hover:border-amber-500/30',
      iconBg: 'bg-amber-500/10 text-amber-400',
      glow: 'shadow-amber-500/5'
    }
  };

  const cfg = colorMap[color] || colorMap.violet;

  return (
    <div
      onClick={onClick}
      className={`bg-glass rounded-2xl p-4 sm:p-5 flex flex-col justify-between border border-dark-border transition-all duration-300 bg-glass-hover ${cfg.border} shadow-lg ${cfg.glow} animate-fade-in ${onClick ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{title}</span>
          <h3 className="text-xl sm:text-2xl font-bold font-heading text-white mt-1.5 tracking-tight break-words">{value}</h3>
        </div>
        <div className={`p-2.5 rounded-xl shrink-0 ${cfg.iconBg}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>

      {(trend || description) && (
        <div className="flex flex-wrap items-center gap-2 mt-4 text-xs">
          {trend && (
            <span className={`flex items-center font-semibold px-2 py-0.5 rounded-full ${
              trend.isPositive 
                ? 'text-emerald-400 bg-emerald-500/10' 
                : 'text-rose-400 bg-rose-500/10'
            }`}>
              {trend.isPositive ? <ArrowUpRight className="w-3 h-3 mr-0.5" /> : <ArrowDownRight className="w-3 h-3 mr-0.5" />}
              {trend.value}%
            </span>
          )}
          <span className="text-gray-400">{description || trend?.label}</span>
        </div>
      )}
    </div>
  );
};
export default StatCard;
