interface FormAnalysisData {
  angles?: { joint: string; angleDeg: number; status: string }[];
}

const STATUS: Record<string, { label: string; className: string }> = {
  good: { label: "Good", className: "tag-good" },
  warning: { label: "Watch", className: "tag-warn" },
  poor: { label: "Fix", className: "tag-bad" },
  critical: { label: "Fix", className: "tag-bad" },
};

export function FormRiskAlert({ analysis, exerciseName }: { analysis: FormAnalysisData | null; exerciseName?: string }) {
  const angles = Array.isArray(analysis?.angles) ? analysis.angles : [];
  const flagged = angles.filter((a) => a.status !== "good").length;

  return (
    <section className="panel">
      <h2 className="section-title">Joint angles{exerciseName ? `, ${exerciseName.toLowerCase()}` : ""}</h2>
      {angles.length === 0 ? (
        <p className="empty mt-4">
          {analysis ? "The last frame returned no joint angles. Keep your whole body in view." : "Angles appear here once a frame has been analysed."}
        </p>
      ) : (
        <>
          <p className="meta mt-1">{flagged === 0 ? "Nothing flagged in the last frame." : `${flagged} of ${angles.length} flagged in the last frame.`}</p>
          <ul className="rows mt-2">
            {angles.map((a, i) => {
              const status = STATUS[a.status] ?? STATUS.warning;
              return (
                <li key={`${a.joint}-${i}`} className="grid grid-cols-[1fr_auto_4rem] items-center gap-4 py-2.5">
                  <span className="capitalize">{a.joint}</span>
                  <span className="num">{Math.round(a.angleDeg)}°</span>
                  <span className={`tag justify-self-end ${status.className}`}>{status.label}</span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
