import { Check } from "lucide-react";
import { cn } from "@/lib/format";

export const FLOW = ["Lead", "Proposal", "Advance", "Booked"] as const;

/** The 4-step line every client walks: Lead → Proposal → Advance → Booked. `step` is the current one (0-3). */
export function SalesFlow({ step, className }: { step: number; className?: string }) {
  return (
    <ol className={cn("flex items-center gap-1.5 text-[12px]", className)} aria-label="Sales flow">
      {FLOW.map((label, i) => (
        <li key={label} className="flex items-center gap-1.5">
          <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium",
            i < step ? "bg-ok-soft text-ok" : i === step ? "bg-brand text-white" : "bg-field text-muted")}>
            {i < step && <Check size={12} />}{label}
          </span>
          {i < FLOW.length - 1 && <span className="h-px w-3 bg-line" />}
        </li>
      ))}
    </ol>
  );
}

/** Tiny version for table rows. */
export function FlowDots({ step }: { step: number }) {
  return (
    <span className="inline-flex items-center gap-1" title={`Step ${step + 1} of 4: ${FLOW[step]}`}>
      {FLOW.map((l, i) => <span key={l} className={cn("h-1.5 w-5 rounded-full", i < step ? "bg-ok" : i === step ? "bg-brand" : "bg-line")} />)}
    </span>
  );
}
