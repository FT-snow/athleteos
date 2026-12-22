import type { InjuryRecord } from "@recoveryiq/rehab";
import { formatDay } from "@/lib/readiness";
import { cn } from "@/lib/utils";

const STATUS: Record<string, { label: string; className: string }> = {
  recovered: { label: "Recovered", className: "tag-good" },
  rehab: { label: "In rehab", className: "tag-warn" },
  active: { label: "Active", className: "tag-bad" },
};

export function RehabInjuryDetail({ injury, selected, onSelect }: { injury: InjuryRecord; selected: boolean; onSelect: () => void }) {
  const status = STATUS[injury.status] ?? STATUS.active;
  return (
    <button
      onClick={onSelect}
      aria-pressed={selected}
      className={cn("w-full rounded-lg px-3 py-3 text-left transition-colors", selected ? "bg-active" : "hover:bg-raised")}
    >
      <span className="flex items-start justify-between gap-3">
        <span className="font-medium">{injury.diagnosis}</span>
        <span className={`tag ${status.className}`}>{status.label}</span>
      </span>
      <span className="meta mt-0.5 block">
        <span className="capitalize">{injury.severity}</span>, since {formatDay(injury.dateOccurred, { month: "short", day: "numeric" })}
      </span>
    </button>
  );
}
