"use client";
import * as React from "react";
import { Lock } from "lucide-react";
import { useStore } from "@/lib/store";
import { actualPnl, estimatePnl, type Lines } from "@/lib/pnl";
import { canSeeCosts } from "@/lib/session";
import { cn, rupee } from "@/lib/format";
import type { Project } from "@/lib/types";
import { Badge, Card, CardHeader } from "@/components/ui";

/** Ch 14.1 — project P&L: Estimated (quotation snapshot) next to Actual, so the owner sees where money leaked. */
export function ProjectPnl({ p }: { p: Project }) {
  const s = useStore();
  if (!canSeeCosts(s.session.role)) return null;
  const d = { projects: s.projects, proposals: s.proposals, expenses: s.expenses, tasks: s.tasks, members: s.members, printOrders: s.printOrders, payments: s.payments, business: s.business };
  const a = actualPnl(d, p), e = estimatePnl(d, p);
  const row = (label: string, k: keyof Lines, opts?: { note?: string; sign?: 1 | -1; bold?: boolean; costLine?: boolean }) => {
    const ev = e[k] as number, av = a[k] as number, diff = av - ev;
    const bad = opts?.costLine ? diff > 0 : diff < 0;
    return (
      <tr key={label} className={cn("border-b border-line/60", opts?.bold && "font-semibold")}>
        <td className="py-2 pr-3">{label}{opts?.note && <span className="ml-1.5 text-xs font-normal text-muted">{opts.note}</span>}</td>
        <td className="px-3 text-right font-mono tabular text-muted">{rupee(ev)}</td>
        <td className="px-3 text-right font-mono tabular">{rupee(av)}</td>
        <td className={cn("pl-3 text-right font-mono tabular", diff === 0 ? "text-muted" : bad ? "text-bad" : "text-ok")}>{diff === 0 ? "—" : `${diff > 0 ? "+" : ""}${rupee(diff)}`}</td>
      </tr>
    );
  };
  return (
    <Card>
      <CardHeader title="Project P&L" subtitle="Estimated (from the quotation) vs Actual (entered expenses and bills)"
        right={p.plLocked ? <Badge tone="neutral"><Lock size={11} /> P&L locked — Completed</Badge> : undefined} />
      <div className="overflow-x-auto px-5 pb-5">
        <table className="w-full min-w-[560px] text-sm">
          <thead><tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-muted"><th className="py-2"> </th><th className="px-3 text-right">Estimated</th><th className="px-3 text-right">Actual</th><th className="pl-3 text-right">Difference</th></tr></thead>
          <tbody>
            {row("Quoted price", "quoted")}
            {row("− Discount", "discount", { costLine: true })}
            {row("+ Approved add-ons", "addons")}
            {row("Revenue", "revenue", { bold: true, note: "GST is shown separately, not revenue" })}
            {row("Crew cost", "crew", { costLine: true, note: "freelancer rates; in-house if allocated" })}
            {row("Post-production cost", "post", { costLine: true, note: "freelance editors / designers" })}
            {row("Album & print cost", "albumPrint", { costLine: true, note: a.albumPrintEstimated ? "estimate until the bill is entered" : "actual bill" })}
            {row("Frames, calendars, storage media", "frames", { costLine: true })}
            {row("Travel, food, stay", "travel", { costLine: true })}
            {row("Equipment rent", "equipment", { costLine: true })}
            {row("Other project expenses", "other", { costLine: true })}
            {row("Direct costs", "direct", { bold: true, costLine: true })}
            {row("Gross profit", "gross", { bold: true })}
            <tr><td className="py-2 font-semibold">Margin %</td><td className="px-3 text-right font-mono text-muted">{e.margin.toFixed(1)}%</td><td className={cn("px-3 text-right font-mono font-semibold", a.margin >= 0 ? "text-ok" : "text-bad")}>{a.margin.toFixed(1)}%</td><td /></tr>
          </tbody>
        </table>
        {a.gst > 0 && <p className="mt-2 text-xs text-muted">GST collected (not revenue): {rupee(a.gst)}</p>}
        <p className="mt-1 text-xs text-muted">Only the quoted crew cost and the album &amp; print estimate are captured at booking; other lines have no estimate.</p>
      </div>
    </Card>
  );
}
