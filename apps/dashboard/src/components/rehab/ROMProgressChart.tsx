import { LineChart } from "@/components/LineChart";

interface RomEntry { date: string; rom: number; targetRom?: number; }

export function ROMProgressChart({ entries, targetRom = 140 }: { entries: RomEntry[]; targetRom?: number }) {
  if (!entries || entries.length === 0) return null;
  const latest = entries[entries.length - 1];

  return (
    <section className="panel">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h3 className="section-title">Range of motion</h3>
        <span className="num text-muted">{latest.rom}° of {targetRom}°, dashed line</span>
      </div>
      <LineChart
        label="Range of motion"
        labels={entries.map((e) => e.date.slice(5))}
        values={entries.map((e) => e.rom)}
        max={Math.ceil((targetRom + 1) / 20) * 20}
        unit="°"
        reference={{ label: "Target", value: targetRom }}
      />
    </section>
  );
}
