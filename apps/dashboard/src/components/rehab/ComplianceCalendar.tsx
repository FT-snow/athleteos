interface ComplianceDay { date: string; compliance: number; }

const LEVELS = [
  { label: "80% or more", min: 80, className: "bg-accent" },
  { label: "50 to 79%", min: 50, className: "bg-accent/55" },
  { label: "Under 50%", min: 1, className: "bg-accent/25" },
  { label: "Missed", min: -Infinity, className: "border border-control" },
];

export function ComplianceCalendar({ days }: { days: ComplianceDay[] }) {
  const last30 = days.slice(-30);
  const avg = last30.length > 0 ? Math.round(last30.reduce((s, d) => s + d.compliance, 0) / last30.length) : 0;

  return (
    <section className="panel">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h3 className="section-title">Exercises done, 30 days</h3>
        <span className="num text-muted">{avg}% on average</span>
      </div>
      <div className="grid grid-cols-10 gap-1.5" role="img" aria-label={`${avg}% of exercises done on average over 30 days`}>
        {last30.map((d) => (
          <div
            key={d.date}
            className={`h-7 rounded-sm ${LEVELS.find((l) => d.compliance >= l.min)!.className}`}
            title={`${d.date}: ${d.compliance}%`}
          />
        ))}
      </div>
      <ul className="meta mt-4 flex flex-wrap gap-x-4 gap-y-1">
        {LEVELS.map((l) => (
          <li key={l.label} className="flex items-center gap-1.5">
            <span className={`size-3 rounded-sm ${l.className}`} aria-hidden />
            {l.label}
          </li>
        ))}
      </ul>
    </section>
  );
}
