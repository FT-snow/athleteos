import { Check, Minus } from "lucide-react";

interface RtpCriterion { criterion: string; met: boolean; details: string; }

export function ReturnToPlayPanel({
  ready, score, criteria, risk, projectedDays,
}: {
  ready: boolean; score: number; criteria: RtpCriterion[]; risk: string; projectedDays: number;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  return (
    <section className="panel">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="section-title">Return to play</h3>
        <span className={`tag ${ready ? "tag-good" : ""}`}>{ready ? "Cleared" : `About ${projectedDays} days`}</span>
      </div>
      <p className="figure mt-3">{clamped} <span className="text-sm text-muted">/ 100</span></p>
      <div className="bar mt-2" aria-hidden><span style={{ width: `${clamped}%` }} /></div>

      <ul className="mt-5 space-y-3">
        {criteria.map((c) => (
          <li key={c.criterion} className="flex items-start gap-3">
            {c.met
              ? <Check className="mt-0.5 size-4 flex-none text-success" strokeWidth={2} aria-label="Met" />
              : <Minus className="mt-0.5 size-4 flex-none text-faint" strokeWidth={2} aria-label="Not met yet" />}
            <div>
              <p>{c.criterion}</p>
              <p className="meta">{c.details}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="meta mt-4">Risk of re-injury: <span className="text-fg">{risk}</span></p>
    </section>
  );
}
