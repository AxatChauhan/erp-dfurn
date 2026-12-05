import './lead-engine.css';

export default function LeadEngineLoading() {
  return (
    <div className="le-container animate-fade-in">
      <div className="le-insights-grid">
        {['Total Leads', 'Tier A+ / A', 'Corp & IT Targets', 'Priority Starred'].map((label) => (
          <div key={label} className="insight-card">
            <div className="insight-label">{label}</div>
            <div className="h-7 w-20 bg-stone-200/80 rounded-md animate-pulse my-1" />
            <div className="h-3 w-24 bg-stone-100 rounded-sm animate-pulse mt-1" />
          </div>
        ))}
      </div>

      <div className="clt-filterbar">
        <div className="clt-filters">
          <div className="w-[260px] h-[36px] bg-white border border-[#DCD5C4] rounded-full animate-pulse" />
          <div className="h-8 w-28 bg-white border border-[#DCD5C4] rounded-full animate-pulse" />
          <div className="h-8 w-28 bg-white border border-[#DCD5C4] rounded-full animate-pulse" />
          <div className="h-8 w-28 bg-white border border-[#DCD5C4] rounded-full animate-pulse" />
        </div>
        <div className="clt-actions">
          <div className="h-[38px] w-28 bg-stone-100 rounded-lg animate-pulse" />
          <div className="h-[38px] w-32 bg-orange-200/60 rounded-lg animate-pulse" />
        </div>
      </div>

      <div className="le-table-wrap">
        <div className="p-4 flex flex-col gap-3">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="h-12 w-full bg-[#FAF8F5] rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    </div>
  );
}
