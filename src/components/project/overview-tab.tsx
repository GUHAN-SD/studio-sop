"use client";
import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ChevronRight, Plus, ArrowUp, ArrowDown, X, Users, Wallet, PackageCheck, Film, FileText, BellRing, Check } from "lucide-react";
import { useStore, needsCrew, emptySlots, projectMoney, reminderPlan } from "@/lib/store";
import { TODAY, cn, dShort, uid } from "@/lib/format";
import type { Project } from "@/lib/types";
import { Badge, Button, Card, CardHeader, Input, toast } from "@/components/ui";
import { FamilyReferrals } from "@/components/family-referrals";

export function OverviewTab({ p, go }: { p: Project; go: (tab: string) => void }) {
  const s = useStore();
  const [step, setStep] = React.useState("");
  const addStep = () => {
    const label = step.trim();
    if (!label) return toast("Type the step name first", "bad");
    s.patchProject(p.id, (x) => {
      const i = x.steps.findIndex((y) => y.label === "Delivery"); // new steps always sit before Delivery
      x.steps.splice(i < 0 ? x.steps.length : i, 0, { id: uid("st"), label, done: false });
    });
    setStep(""); toast(`Step added: ${label}`);
  };
  const m = projectMoney(s, p);
  const tasks = s.tasks.filter((t) => t.projectId === p.id);
  const upcoming = [...p.events].filter((e) => e.date >= TODAY).sort((a, b) => a.date.localeCompare(b.date));

  const jump = [
    { label: "Shoots & team", icon: <Users size={16} />, tab: "shoots", warn: needsCrew(p) },
    { label: "Budget & payments", icon: <Wallet size={16} />, tab: "money", warn: m.remaining > 0 && p.schedule.some((r) => r.status !== "paid" && r.due < TODAY) },
    { label: "Delivery & notes", icon: <PackageCheck size={16} />, tab: "delivery", warn: false },
    { label: "Post-production tasks", icon: <Film size={16} />, href: "/post-production", warn: tasks.some((t) => t.status === "changes") },
    { label: "Quotation", icon: <FileText size={16} />, href: p.proposalId ? `/proposals/${p.proposalId}` : undefined, warn: false },
  ];

  return (
    <div className="space-y-5">
      {needsCrew(p) && !["delivered", "closed"].includes(p.stage) && (
        <button onClick={() => go("shoots")} className="flex w-full items-center gap-3 rounded-card bg-warn-soft px-4 py-3 text-left text-sm text-warn">
          <AlertTriangle size={18} />
          <span className="flex-1"><b>Assign crew</b> — {emptySlots(p)} slot{emptySlots(p) > 1 && "s"} across {p.events.filter((e) => e.slots.some((x) => !x.memberId)).length} event(s) still need team members.</span>
          <span className="font-semibold">Open crew ›</span>
        </button>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Timeline" subtitle="Auto-generated checklist — tick as you go" />
          <div className="px-5 pb-5">
            <ol className="relative space-y-1 border-l-2 border-line pl-5">
              {p.steps.map((st, i) => {
                const pinned = st.label === "Delivery" || st.label === "Project created";
                const move = (d: -1 | 1) => s.patchProject(p.id, (x) => {
                  const j = i + d; const tgt = x.steps[j];
                  if (!tgt || tgt.label === "Delivery" || tgt.label === "Project created") return;
                  [x.steps[i], x.steps[j]] = [x.steps[j], x.steps[i]];
                });
                return (
                  <li key={st.id} className="group relative">
                    <button onClick={() => s.patchProject(p.id, (x) => { const t = x.steps.find((y) => y.id === st.id)!; t.done = !t.done; if (t.done && !t.date) t.date = TODAY; })}
                      className={cn("absolute -left-[29px] top-2 flex h-4 w-4 items-center justify-center rounded-full border-2", st.done ? "border-ok bg-ok text-white" : "border-line bg-card")} aria-label={`Toggle ${st.label}`}>
                      {st.done && <Check size={10} strokeWidth={3} />}
                    </button>
                    <div className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-page">
                      <span className={cn("flex-1 text-sm", st.done && "text-muted line-through")}>{st.label}</span>
                      <input type="date" value={st.date ?? ""} aria-label={`Date for ${st.label}`}
                        onChange={(e) => s.patchProject(p.id, (x) => { const t = x.steps.find((y) => y.id === st.id)!; t.date = e.target.value || undefined; })}
                        className="h-7 w-[118px] rounded-md border border-transparent bg-transparent px-1 text-xs text-muted hover:border-line focus:border-brand focus:outline-none" />
                      {!pinned && (
                        <span className="flex items-center opacity-60 group-hover:opacity-100">
                          <button onClick={() => move(-1)} disabled={i <= 1} aria-label="Move up" className="rounded p-1 hover:bg-field disabled:opacity-25"><ArrowUp size={14} /></button>
                          <button onClick={() => move(1)} disabled={i >= p.steps.length - 2} aria-label="Move down" className="rounded p-1 hover:bg-field disabled:opacity-25"><ArrowDown size={14} /></button>
                          <button onClick={() => s.patchProject(p.id, (x) => { x.steps = x.steps.filter((y) => y.id !== st.id); })} aria-label="Remove step" className="rounded p-1 text-bad hover:bg-bad-soft"><X size={14} /></button>
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="mt-3 flex gap-2">
              <Input value={step} onChange={(e) => setStep(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addStep(); } }} placeholder="Add a step…" className="h-10" />
              <Button type="button" variant="secondary" aria-label="Add step" onClick={addStep}><Plus size={16} /></Button>
            </div>
          </div>
        </Card>

        <div className="space-y-5">
          <FamilyReferrals leadId={p.leadId} />
          <Card>
            <CardHeader title="Jump to" />
            <div className="px-3 pb-3">
              {jump.map((j) => {
                const inner = (
                  <span className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-field">
                    <span className="text-muted">{j.icon}</span>
                    <span className="flex-1 text-sm">{j.label}</span>
                    {j.warn && <span className="flex h-5 w-5 items-center justify-center rounded-full bg-warn-soft text-xs font-bold text-warn">!</span>}
                    <ChevronRight size={15} className="text-muted" />
                  </span>
                );
                return j.tab ? <button key={j.label} className="block w-full text-left" onClick={() => go(j.tab!)}>{inner}</button> : j.href ? <Link key={j.label} href={j.href}>{inner}</Link> : null;
              })}
            </div>
          </Card>

          <Card>
            <CardHeader icon={<BellRing size={18} />} iconTone="ok" title="Crew reminders" subtitle={`WhatsApp: ${s.reminderRules.filter((r) => r.enabled).sort((a, b) => b.offset - a.offset).map((r) => (r.offset === 0 ? `shoot day ${r.time}` : `${r.offset}d before ${r.time}`)).join(" · ") || "all off"}`} />
            <div className="space-y-3 px-5 pb-5">
              {upcoming.length === 0 && <p className="text-sm text-muted">No upcoming shoots.</p>}
              {upcoming.slice(0, 2).map((e) => (
                <div key={e.id}>
                  <div className="mb-1.5 text-[13px] font-medium">{e.name} · {dShort(e.date)} · {e.slots.filter((x) => x.memberId).length} crew</div>
                  <div className="flex flex-wrap gap-1.5">
                    {reminderPlan(s.reminderRules, e.date).map((r) => (
                      <Badge key={r.key} tone={r.sendOn < TODAY ? "ok" : r.sendOn === TODAY ? "brand" : "neutral"}>{r.offset === 0 ? "Day" : `D-${r.offset}`} · {dShort(r.sendOn)}{r.sendOn < TODAY ? " ✓" : ""}</Badge>
                    ))}
                  </div>
                </div>
              ))}
              <Link href="/reminders" className="text-[13px] text-brand">Reminder days & WhatsApp status →</Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
