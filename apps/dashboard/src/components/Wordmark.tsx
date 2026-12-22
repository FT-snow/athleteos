import { cn } from "@/lib/utils";

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("font-display text-xl font-bold tracking-tight text-fg", className)}>
      Athlete<span className="text-accent">.OS</span>
    </span>
  );
}
