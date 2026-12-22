import { CoachThread } from "@/components/CoachThread";

interface CoachAdviceProps {
  context?: string;
  placeholder?: string;
  suggestions?: string[];
}

export function CoachAdvice({ context = "general", placeholder = "Ask your coach", suggestions }: CoachAdviceProps) {
  return (
    <section className="panel">
      <h2 className="section-title mb-3">Ask the coach</h2>
      <CoachThread context={context} placeholder={placeholder} suggestions={suggestions} className="max-h-[480px]" />
    </section>
  );
}
