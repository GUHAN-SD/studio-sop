"use client";
import * as React from "react";
import { Plus, Trash2, Link2, Users, CalendarClock, Send, Wallet } from "lucide-react";
import { useStore, projectMoney, finalDueDate } from "@/lib/store";
import { finalDueMeta } from "@/lib/meta";
import { AdvanceCard } from "@/components/advance-card";
import type { FinalDue } from "@/lib/types";
import { TODAY, cn, dShort, rupee, uid, waLink } from "@/lib/format";
import type { Project } from "@/lib/types";
import { Badge, Button, Card, CardHeader, Confirm, EmptyState, Field, IconButton, Input, Modal, Progress, Stat, toast } from "@/components/ui";
import { PaymentModal } from "@/components/payment-modal";
import { ProjectPnl } from "@/components/project/project-pnl";

export function MoneyTab({ p }: { p: Project }) {
  const s = useStore();
  const m = projectMoney(s, p);
  const pays = s.payments.filter((x) => x.projectId === p.id).sort((a, b) => b.date.localeCompare(a.date));
  const [pay, setPay] = React.useState(false);
  const [sched, setSched] = React.useState(false);
  const [sf, setSf] = React.useState({ label: "Mid", mode: "amount" as "amount" | "pct", value: "", due: TODAY });
  const [del, setDel] = React.useState<string | null>(null);
  const [voidWhy, setVoidWhy] = React.useState("");
  const voided = s.voidedPayments.filter((x) => x.projectId === p.id);
  const slots = p.events.flatMap((e) => e.slots.filter((x) => x.memberId).map((x) => ({ e, x })));

  const addRow = () => {
    const v = Number(sf.value);
    const amount = sf.mode === "pct" ? Math.round((m.budget * v) / 100) : v;
    s.patchProject(p.id, (x) => { x.schedule.push({ id: uid("sc"), label: sf.label || "Instalment", amount, due: sf.due, status: sf.due < TODAY ? "overdue" : "due" }); x.schedule.sort((a, b) => a.due.localeCompare(b.due)); });
    setSched(false); toast("Instalment added");
  };
  const payLink = (amount: number, label: string) => {
    const url = `https://rzp.io/l/${p.number.toLowerCase()}-${label.toLowerCase().replace(/\W+/g, "")}`;
    s.sendWhatsApp({ projectId: p.id, to: p.clientPhone, toName: p.clientName, template: "payment_link", text: `Hi ${p.clientName}, ${label} of ${rupee(amount)} is due. Pay securely: ${url}` });
    window.open(waLink(p.clientPhone, `Hi ${p.clientName}, ${label} of ${rupee(amount)} is due for your booking with ${s.brand.name}. Pay securely: ${url}`), "_blank");
    toast("Razorpay payment link sent on WhatsApp");
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <AdvanceCard advance={p.advance ?? { amount: 0, status: "pending" }} total={p.budget} clientName={p.clientName} clientPhone={p.clientPhone} onChange={(a) => s.setProjectAdvance(p.id, a)} compact />
        <Card className="p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand"><Wallet size={19} /></span>
            <div className="flex-1">
              <div className="text-[12px] font-semibold uppercase tracking-wider text-muted">Final payment</div>
              <div className="flex items-center gap-2"><span className="text-[22px] font-semibold tabular">{rupee(Math.max(0, m.remaining))}</span>
                <Badge tone={m.status === "paid" ? "ok" : m.status === "partial" ? "warn" : "neutral"} dot>{m.status === "paid" ? "Fully paid" : m.status === "partial" ? "Partially paid" : "Pending"}</Badge></div>
              <div className="text-[13px] text-muted">{m.remaining <= 0 ? "Nothing left to collect." : (() => { const d = finalDueDate(s, p); return d ? `Due ${d <= TODAY ? "now" : dShort(d)}` : "Due when the client approves the final edit"; })()}</div>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-1 rounded-[12px] bg-field/70 p-1">
            {(Object.keys(finalDueMeta) as FinalDue[]).map((k) => (
              <button key={k} type="button" onClick={() => { s.setFinalDue(p.id, k); toast(`Final payment: ${finalDueMeta[k]}`); }}
                className={cn("h-9 rounded-[10px] text-[12.5px] font-medium", p.finalDue === k ? "bg-card text-ink shadow-sm ring-1 ring-line" : "text-muted hover:text-ink")}>{finalDueMeta[k]}</button>
            ))}
          </div>
          {m.remaining > 0 && <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" icon={<Plus size={14} />} onClick={() => setPay(true)}>Record payment</Button>
            <Button size="sm" variant="secondary" icon={<Send size={14} />} onClick={() => { s.sendPaymentRequest(p.id); toast("Payment request sent on WhatsApp"); }}>Send payment request</Button>
          </div>}
        </Card>
      </div>
      <p className="text-sm text-muted">Budget, profit, payment schedule, and recorded payments for this booking.</p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Budget" value={rupee(m.budget)} sub={p.changes.length ? `incl. ${p.changes.length} booking change(s)` : "Quotation total"} />
        <Stat label="Expenses" value={rupee(m.cost)} sub={`${rupee(m.payouts)} crew + ${rupee(m.expenses)} other`} tone="warn" />
        <Stat label="Profit" value={rupee(m.profit)} sub={m.profit >= 0 ? `${m.budget ? Math.round((m.profit / m.budget) * 100) : 0}% · under budget` : "over budget"} tone={m.profit >= 0 ? "ok" : "bad"} />
        <Stat label="Paid" value={rupee(m.paid)} sub={`${rupee(Math.max(0, m.remaining))} remaining`} tone="brand" />
      </div>

      <ProjectPnl p={p} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader icon={<CalendarClock size={18} />} title="Payment schedule" right={<Button size="sm" variant="secondary" icon={<Plus size={14} />} onClick={() => setSched(true)}>Schedule</Button>} />
          <div className="px-5 pb-5">
            {p.schedule.length === 0 ? <EmptyState icon={<CalendarClock size={20} />} title="No scheduled payments" text="Plan advance / mid / final instalments." /> : (
              <div className="divide-y divide-line">
                {p.schedule.map((r) => {
                  const st = r.status !== "paid" && r.due < TODAY ? "overdue" : r.status;
                  return (
                    <div key={r.id} className="flex items-center gap-3 py-2.5 text-sm">
                      <div className="flex-1"><div className="font-medium">{r.label}</div><div className="text-xs text-muted">Due {dShort(r.due)}</div></div>
                      <span className="font-mono tabular">{rupee(r.amount)}</span>
                      <Badge tone={st === "paid" ? "ok" : st === "overdue" ? "bad" : "neutral"}>{st === "paid" ? "Paid" : st === "overdue" ? "Overdue" : "Due"}</Badge>
                      {st !== "paid" && <IconButton label="Send Razorpay link" onClick={() => payLink(r.amount, r.label)}><Link2 size={15} /></IconButton>}
                      <IconButton label="Delete" onClick={() => s.patchProject(p.id, (x) => { x.schedule = x.schedule.filter((y) => y.id !== r.id); })}><Trash2 size={15} /></IconButton>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Payment tracking" subtitle={`${Math.round(m.progress * 100)}% collected`} right={<Button size="sm" icon={<Plus size={14} />} onClick={() => setPay(true)}>Add payment</Button>} />
          <div className="px-5 pb-5">
            <Progress value={m.progress} tone={m.remaining <= 0 ? "ok" : "brand"} />
            <div className="mt-2 flex justify-between text-[13px]"><span className="text-ok">Paid {rupee(m.paid)}</span><span className="text-accent">Remaining {rupee(Math.max(0, m.remaining))}</span></div>
            <div className="mt-3 divide-y divide-line">
              {pays.length === 0 && <p className="py-4 text-center text-sm text-muted">No payments yet.</p>}
              {pays.map((x) => (
                <div key={x.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className={cn("h-2 w-2 rounded-full", x.type === "refund" ? "bg-bad" : x.type === "final" ? "bg-ok" : x.type === "advance" ? "bg-brand" : "bg-warn")} />
                  <div className="flex-1"><div className="font-medium capitalize">{x.type}</div><div className="text-xs text-muted">{dShort(x.date)} · {x.method}{x.reference ? ` · ${x.reference}` : ""}</div></div>
                  <span className={cn("font-mono tabular", x.type === "refund" && "text-bad")}>{x.type === "refund" ? "-" : ""}{rupee(x.amount)}</span>
                  <IconButton label="Void payment" onClick={() => setDel(x.id)}><Trash2 size={15} /></IconButton>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader icon={<Users size={18} />} iconTone="violet" title="Crew payouts" subtitle="Balance becomes payable after the crew member's data handover is approved" />
        <div className="overflow-x-auto px-5 pb-5">
          <table className="w-full min-w-[620px] text-sm">
            <thead><tr className="text-left text-[11px] uppercase tracking-wider text-muted"><th className="py-2">Member</th><th>Event</th><th className="text-right">Agreed</th><th className="text-right">Advance</th><th className="text-right">Balance</th><th className="pl-4">Status</th></tr></thead>
            <tbody className="divide-y divide-line">
              {slots.map(({ e, x }) => {
                const mem = s.members.find((mm) => mm.id === x.memberId);
                const approved = s.handovers.some((h) => h.projectId === p.id && h.eventId === e.id && h.memberId === x.memberId && h.status === "approved");
                return (
                  <tr key={x.id}>
                    <td className="py-2.5 font-medium">{mem?.name}</td><td className="text-muted">{e.name}</td>
                    <td className="text-right font-mono">{rupee(x.payout)}</td><td className="text-right font-mono">{rupee(x.advance)}</td>
                    <td className="text-right font-mono">{rupee(x.paid ? 0 : x.payout - x.advance)}</td>
                    <td className="pl-4">{x.paid ? <Badge tone="ok">Settled</Badge> : approved ? (
                      <Button size="sm" variant="soft" onClick={() => { s.patchProject(p.id, (pp) => { const y = pp.events.find((z) => z.id === e.id)!.slots.find((z) => z.id === x.id)!; y.paid = true; }); if (mem) s.sendWhatsApp({ projectId: p.id, to: mem.phone, toName: mem.name, template: "payout_settled", text: `Payment settled: ${rupee(x.payout - x.advance)} for ${p.clientName} — ${e.name}. Thank you!` }); toast("Payout marked paid — WhatsApp sent"); }}>Mark paid</Button>
                    ) : <Badge tone="neutral">{e.date < TODAY ? "Awaiting data" : "Upcoming"}</Badge>}</td>
                  </tr>
                );
              })}
              {slots.length === 0 && <tr><td colSpan={6} className="py-4 text-center text-muted">No crew assigned yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      {voided.length > 0 && (
        <Card className="p-5"><div className="font-semibold">Voided payments</div><div className="mt-2 divide-y divide-line text-sm">{voided.map((x) => <div key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2"><span className="font-mono line-through">{rupee(x.amount)}</span><span className="text-muted">{x.type} · {x.method} · {dShort(x.date)}</span><span className="flex-1 text-muted">Reason: {x.voidReason} · {dShort(x.voidedAt.slice(0, 10))}</span></div>)}</div></Card>
      )}
      <PaymentModal open={pay} projectId={p.id} onClose={() => setPay(false)} />
      <Modal open={sched} onClose={() => setSched(false)} title="Add instalment" width={440}
        footer={<><Button variant="secondary" onClick={() => setSched(false)}>Cancel</Button><Button disabled={!Number(sf.value)} onClick={addRow}>Add</Button></>}>
        <div className="space-y-3">
          <Field label="Label"><Input value={sf.label} onChange={(e) => setSf({ ...sf, label: e.target.value })} placeholder="Advance / Mid / Final" /></Field>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <Field label={sf.mode === "pct" ? "Percent of budget" : "Amount"}><Input inputMode="numeric" value={sf.value} onChange={(e) => setSf({ ...sf, value: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
            <div className="flex items-end"><div className="inline-flex h-12 rounded-field bg-field p-1">{(["amount", "pct"] as const).map((k) => <button key={k} onClick={() => setSf({ ...sf, mode: k })} className={cn("rounded-[9px] px-3 text-sm", sf.mode === k ? "bg-card shadow-card" : "text-muted")}>{k === "amount" ? "₹" : "%"}</button>)}</div></div>
          </div>
          <Field label="Due date"><Input type="date" value={sf.due} onChange={(e) => setSf({ ...sf, due: e.target.value })} /></Field>
        </div>
      </Modal>
      <Modal open={!!del} onClose={() => setDel(null)} title="Void this payment?" width={420}
        footer={<><Button variant="secondary" onClick={() => setDel(null)}>Cancel</Button><Button variant="danger" onClick={() => { if (!del) return; const err = s.voidPayment(del, voidWhy); if (err) return toast(err, "bad"); toast("Payment voided — it stays in the record"); setVoidWhy(""); setDel(null); }}>Void payment</Button></>}>
        <p className="mb-3 text-sm text-muted">It is taken out of the totals and reports, but the entry is never erased — it stays below with the reason.</p>
        <Field label="Reason"><Input value={voidWhy} onChange={(e) => setVoidWhy(e.target.value)} placeholder="e.g. Entered twice, cheque bounced" /></Field>
      </Modal>
    </div>
  );
}
