"use client";
import * as React from "react";
import { CheckCircle2, Circle, Lock, Plus, Printer, Send, Trash2, Truck, Link2, Undo2 } from "lucide-react";
import { useStore, projectMoney, isHardDeliverable } from "@/lib/store";
import { TODAY, cn, dShort, rupee, uid } from "@/lib/format";
import type { PrintOrder, Project } from "@/lib/types";
import { Badge, Button, Card, CardHeader, Field, InfoBar, Input, Modal, Select, toast } from "@/components/ui";
import { PaymentModal } from "@/components/payment-modal";

/** Ch 13: printing gate → print order → digital + hard delivery → Completed. */
export function PrintDelivery({ p }: { p: Project }) {
  const s = useStore();
  const m = projectMoney(s, p);
  const allApproved = s.tasks.filter((t) => t.projectId === p.id).length > 0 && s.tasks.filter((t) => t.projectId === p.id).every((t) => t.status === "done");
  const orders = s.printOrders.filter((o) => o.projectId === p.id);
  const hard = p.deliverables.filter(isHardDeliverable), digital = p.deliverables.filter((d) => !isHardDeliverable(d));
  const [pay, setPay] = React.useState(false);
  const [hand, setHand] = React.useState<{ id: string; on: string; by: string; otp: string; photo?: string } | null>(null);
  const [rcv, setRcv] = React.useState<PrintOrder | null>(null);
  const confirmed = !!p.finalPay?.confirmedAt;
  const owner = s.session.role === "owner";

  if (p.state === "completed" && !p.deliverables.length) return null;
  return (
    <>
      <Card className="lg:col-span-2">
        <CardHeader icon={<Printer size={18} />} iconTone="violet" title="Final payment & printing" subtitle="Printing costs real money — hard items go to print only after the final balance is settled"
          right={p.stage === "ready_for_print" ? <Badge tone="violet">Ready for print</Badge> : p.state === "completed" ? <Badge tone="ok">Completed · P&L locked</Badge> : undefined} />
        <div className="space-y-3 px-5 pb-5">
          <div className="grid gap-2 sm:grid-cols-3">
            {[{ ok: allApproved, label: "All deliverables approved" }, { ok: m.remaining <= 0, label: m.remaining <= 0 ? "Balance ₹0" : `Balance ${rupee(m.remaining)}` }, { ok: confirmed, label: confirmed ? `Payment confirmed ${dShort(p.finalPay!.confirmedAt!.slice(0, 10))}` : "Payment not confirmed" }].map((c) => (
              <div key={c.label} className={cn("flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm", c.ok ? "bg-ok-soft text-ok" : "bg-page text-muted")}>{c.ok ? <CheckCircle2 size={16} /> : <Circle size={16} />}{c.label}</div>
            ))}
          </div>
          <div className="text-sm text-muted">Digital: {digital.map((d) => d.name).join(", ") || "—"} · Hard copy: {hard.map((d) => d.name).join(", ") || "—"}</div>
          <div className="flex flex-wrap gap-2">
            <Button icon={<Send size={15} />} disabled={!allApproved || m.remaining <= 0} onClick={() => { const e = s.sendFinalPayment(p.id); if (e) return toast(e, "bad"); toast("Final payment message sent on WhatsApp"); }}>{p.finalPay?.sentAt ? "Resend final payment message" : "Send final payment message"}</Button>
            <Button variant="secondary" onClick={() => setPay(true)} disabled={m.remaining <= 0}>Record payment</Button>
            <Button variant="secondary" icon={<CheckCircle2 size={15} />} disabled={confirmed || !allApproved} onClick={() => { const e = s.confirmFinalPayment(p.id); if (e) return toast(e, "bad"); toast("Confirmed — Send to print is now unlocked"); }}>Confirm received</Button>
          </div>
          {p.finalPay?.sentAt && <p className="text-xs text-muted">Message sent {dShort(p.finalPay.sentAt.slice(0, 10))}. Record the payment (amount, mode, reference, proof), then click Confirm received.</p>}

          <div className="border-t border-line pt-3">
            <div className="mb-2 flex items-center gap-2"><div className="text-sm font-semibold">Print orders</div>
              <Button size="sm" variant="secondary" icon={<Plus size={14} />} className="ml-auto" onClick={() => s.createPrintOrder(p.id)}>New print order</Button></div>
            {orders.length === 0 && <p className="text-sm text-muted">No print order yet.</p>}
            <div className="space-y-3">{orders.map((o) => <PrintOrderCard key={o.id} o={o} locked={!confirmed || m.remaining > 0} balance={m.remaining} onReceive={() => setRcv(o)} />)}</div>
          </div>
        </div>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader icon={<Truck size={18} />} title="Delivery" subtitle="Digital: final links per deliverable · Hard: hand-over with received-by"
          right={p.state === "completed" ? (owner ? <Button size="sm" variant="secondary" icon={<Undo2 size={14} />} onClick={() => { const e = s.reopenCompleted(p.id); if (e) toast(e, "bad"); else toast("Reopened — P&L unlocked"); }}>Reopen</Button> : <Badge tone="neutral"><Lock size={11} /> Only the owner can reopen</Badge>) : undefined} />
        <div className="space-y-4 px-5 pb-5">
          {p.deliverables.length === 0 && <p className="text-sm text-muted">No deliverables on this project.</p>}
          {digital.length > 0 && <div>
            <div className="mb-1.5 text-sm font-semibold">Digital</div>
            <div className="space-y-2">{digital.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-page px-3 py-2">
                <span className="min-w-[160px] flex-1 text-sm">{d.name}</span>
                <Input icon={<Link2 size={14} />} value={d.link ?? ""} disabled={d.status === "delivered" || p.plLocked} onChange={(e) => s.patchProject(p.id, (x) => { const y = x.deliverables.find((z) => z.id === d.id); if (y) y.link = e.target.value; })} placeholder="Drive folder link" className="h-9 w-72" />
                {d.status === "delivered" ? <Badge tone="ok">Delivered {d.deliveredAt ? dShort(d.deliveredAt.slice(0, 10)) : ""}</Badge> : <Badge tone="neutral">Pending</Badge>}
              </div>))}</div>
            <Button className="mt-2" size="sm" icon={<Send size={14} />} disabled={digital.every((d) => d.status === "delivered")} onClick={() => { const e = s.sendFinalLinks(p.id); if (e) return toast(e, "bad"); toast("Final links sent and saved on the project"); }}>Send final links to client</Button>
          </div>}
          {hard.length > 0 && <div>
            <div className="mb-1.5 text-sm font-semibold">Hard copy</div>
            <div className="space-y-2">{hard.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-page px-3 py-2">
                <span className="min-w-[160px] flex-1 text-sm">{d.name}</span>
                {d.status === "delivered" ? <span className="text-xs text-muted">Handed {d.handedOn ? dShort(d.handedOn) : ""} · received by <b className="text-ink">{d.receivedBy}</b>{d.ackOtp ? " · OTP ✓" : ""}{d.ackPhoto ? " · photo ✓" : ""}</span> : <Button size="sm" variant="secondary" onClick={() => setHand({ id: d.id, on: TODAY, by: "", otp: "" })}>Record hand-over</Button>}
                <Badge tone={d.status === "delivered" ? "ok" : "neutral"}>{d.status === "delivered" ? "Delivered" : "Pending"}</Badge>
              </div>))}</div>
          </div>}
          {m.remaining > 0 && p.deliverables.length > 0 && <InfoBar tone="neutral">The project becomes Completed when every deliverable is Delivered and the balance is ₹0 ({rupee(m.remaining)} pending).</InfoBar>}
        </div>
      </Card>

      <PaymentModal open={pay} projectId={p.id} onClose={() => setPay(false)} />
      <Modal open={!!hand} onClose={() => setHand(null)} title="Hard copy hand-over" width={460}
        footer={<><Button variant="secondary" onClick={() => setHand(null)}>Cancel</Button><Button disabled={!hand?.by.trim()} onClick={() => { if (!hand) return; const e = s.handOver(p.id, hand.id, { on: hand.on, receivedBy: hand.by, ackPhoto: hand.photo, ackOtp: hand.otp || undefined }); if (e) return toast(e, "bad"); toast("Hand-over recorded"); setHand(null); }}>Save</Button></>}>
        {hand && <div className="space-y-3">
          <Field label="Hand-over date"><Input type="date" value={hand.on} onChange={(e) => setHand({ ...hand, on: e.target.value })} /></Field>
          <Field label="Received by (name)" required><Input value={hand.by} onChange={(e) => setHand({ ...hand, by: e.target.value })} /></Field>
          <Field label="Client OTP (optional acknowledgement)" helper="Optional — or add a photo of the hand-over below"><Input inputMode="numeric" value={hand.otp} onChange={(e) => setHand({ ...hand, otp: e.target.value.replace(/\D/g, "").slice(0, 6) })} /></Field>
          <Field label="Photo of hand-over (optional)"><input type="file" accept="image/*" className="text-sm" onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; if (f.size > 600_000) return toast("Use a photo under 600 KB", "bad"); const fr = new FileReader(); fr.onload = () => setHand((x) => (x ? { ...x, photo: String(fr.result) } : x)); fr.readAsDataURL(f); }} /></Field>
        </div>}
      </Modal>
      <Modal open={!!rcv} onClose={() => setRcv(null)} title="Print order received" width={440}
        footer={<><Button variant="secondary" onClick={() => setRcv(null)}>Cancel</Button><Button onClick={() => { if (rcv) { s.patch("printOrders", rcv.id, { receivedDate: rcv.receivedDate ?? TODAY, vendorCost: rcv.vendorCost, quality: rcv.quality, qualityNote: rcv.qualityNote }); toast("Saved"); setRcv(null); } }}>Save</Button></>}>
        {rcv && <div className="space-y-3">
          <Field label="Received date"><Input type="date" value={rcv.receivedDate ?? TODAY} onChange={(e) => setRcv({ ...rcv, receivedDate: e.target.value })} /></Field>
          <Field label="Vendor cost (actual bill, for P&L)"><Input inputMode="numeric" icon={<span>₹</span>} value={rcv.vendorCost ?? ""} onChange={(e) => setRcv({ ...rcv, vendorCost: e.target.value ? Number(e.target.value.replace(/\D/g, "")) : undefined })} /></Field>
          <Field label="Quality check"><Select value={rcv.quality} onChange={(e) => setRcv({ ...rcv, quality: e.target.value as PrintOrder["quality"] })}><option value="pending">Pending</option><option value="passed">Passed</option><option value="failed">Failed</option></Select></Field>
          <Field label="Note"><Input value={rcv.qualityNote ?? ""} onChange={(e) => setRcv({ ...rcv, qualityNote: e.target.value })} /></Field>
        </div>}
      </Modal>
    </>
  );
}

function PrintOrderCard({ o, locked, balance, onReceive }: { o: PrintOrder; locked: boolean; balance: number; onReceive: () => void }) {
  const s = useStore();
  const upd = (patch: Partial<PrintOrder>) => s.patch("printOrders", o.id, patch);
  const sent = !!o.sentDate;
  return (
    <div className="rounded-xl border border-line p-3">
      <div className="grid gap-2 sm:grid-cols-4">
        <Field label="Print vendor"><Input value={o.vendor} disabled={sent} onChange={(e) => upd({ vendor: e.target.value })} /></Field>
        <Field label="Sent date"><Input type="date" value={o.sentDate ?? ""} disabled /></Field>
        <Field label="Expected date"><Input type="date" value={o.expectedDate ?? ""} onChange={(e) => upd({ expectedDate: e.target.value || undefined })} /></Field>
        <Field label="Vendor cost (actual)"><Input inputMode="numeric" icon={<span>₹</span>} value={o.vendorCost ?? ""} onChange={(e) => upd({ vendorCost: e.target.value ? Number(e.target.value.replace(/\D/g, "")) : undefined })} /></Field>
      </div>
      <div className="mt-2 space-y-1.5">
        <div className="text-xs font-semibold uppercase tracking-wider text-muted">Items (albums with full configuration, frames, calendars)</div>
        {o.items.map((it) => (
          <div key={it.id} className="flex items-center gap-2"><Input value={it.name} disabled={sent} onChange={(e) => upd({ items: o.items.map((x) => (x.id === it.id ? { ...x, name: e.target.value } : x)) })} className="h-9 flex-1" /><Input value={it.config ?? ""} placeholder="size / pad / box…" disabled={sent} onChange={(e) => upd({ items: o.items.map((x) => (x.id === it.id ? { ...x, config: e.target.value } : x)) })} className="h-9 w-48" />
            {!sent && <button aria-label="Remove item" className="text-muted hover:text-bad" onClick={() => upd({ items: o.items.filter((x) => x.id !== it.id) })}><Trash2 size={14} /></button>}</div>
        ))}
        {!sent && <Button size="sm" variant="ghost" icon={<Plus size={13} />} onClick={() => upd({ items: [...o.items, { id: uid("pi"), name: "" }] })}>Add item</Button>}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!sent && <Button size="sm" icon={locked ? <Lock size={14} /> : <Send size={14} />} disabled={locked} title={locked ? "Locked until the final payment is confirmed" : ""} onClick={() => { const e = s.sendToPrint(o.id); if (e) toast(e, "bad"); else toast("Sent to print"); }}>{locked ? `Send to print — locked${balance > 0 ? ` (balance ${rupee(balance)})` : ""}` : "Send to print"}</Button>}
        {sent && !o.receivedDate && <Button size="sm" variant="secondary" onClick={onReceive}>Mark received / quality check</Button>}
        {o.receivedDate && <Badge tone={o.quality === "passed" ? "ok" : o.quality === "failed" ? "bad" : "warn"}>Received {dShort(o.receivedDate)} · quality {o.quality}</Badge>}
        {sent && <Badge tone="info">Sent {dShort(o.sentDate!)}</Badge>}
        {sent && o.receivedDate && <Button size="sm" variant="ghost" onClick={onReceive}>Edit</Button>}
        {!sent && <button aria-label="Delete order" className="ml-auto text-muted hover:text-bad" onClick={() => s.remove("printOrders", o.id)}><Trash2 size={15} /></button>}
      </div>
    </div>
  );
}
