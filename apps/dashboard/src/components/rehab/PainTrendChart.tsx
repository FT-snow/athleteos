import { LineChart } from "@/components/LineChart";

interface PainEntry { date: string; painLevel: number; phase?: string; }

export function PainTrendChart({ entries }: { entries: PainEntry[] }) {
  if (!entries || entries.length === 0) return null;
  const latest = entries[entries.length - 1];

  return (
    <section className="panel">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h3 className="section-title">Pain</h3>
        <span className="num text-muted">{latest.painLevel} / 10 now</span>
      </div>
      <LineChart label="Pain" labels={entries.map((e) => e.date.slice(5))} values={entries.map((e) => e.painLevel)} />
    </section>
  );
}
