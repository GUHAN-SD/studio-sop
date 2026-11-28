"use client";
import * as React from "react";
import { Wallet, MessageCircle, CheckCircle2, Clock, Pencil } from "lucide-react";
import { useStore } from "@/lib/store";
import { TODAY, cn, dShort, rupee, waLink } from "@/lib/format";
import type { Advance } from "@/lib/types";
import { Badge, Button, Card, Field, Input, Modal, Select, toast } from "./ui";

const MODES = ["UPI", "Cash", "Bank transfer", "Online link", "Cheque"];

/** Pop-up to set the advance amount and the date the client promised to pay. */
export function AdvanceEditModal({ open, onClose, advance, suggested, total, onSave }: {
  open: boolean; onClose: () => void; advance: Advance; suggested?: number; total?: number; onSave: (a: Partial<Advance>) => void;
}) {
  const [f, setF] = React.useState({ amount: String(advance.amount || suggested || ""), expectedDate: advance.expectedDate ?? "" });
  React.useEffect(() => { if (open) setF({ amount: String(advance.amount || suggested || ""), expectedDate: advance.expectedDate ?? "" }); }, [open, advance.amount, advance.expectedDate, suggested]);
  const amt = Number(f.amount);
  const amountErr = total !== undefined && total <= 0 ? "This quote has no price yet — add deliverables or a total first" : !f.amount ? "Enter the advance amount" : !(amt > 0) ? "Amount must be more than ₹0" : total !== undefined && amt > total ? `Can't be more than the total ${rupee(total)}` : null;
  const dateErr = f.expectedDate && f.expectedDate < TODAY ? "Pick today or a future date" : null;
  return (
    <Modal open={open} onClose={onClose} title="Advance amount & date" width={440}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!!amountErr || !!dateErr} onClick={() => { onSave({ amount: amt, expectedDate: f.expectedDate || undefined, status: "pending" }); onClose(); }}>Save</Button></>}>
      <div className="space-y-4">
        <Field label="Advance amount (₹)" required error={f.amount || (total !== undefined && total <= 0) ? amountErr : null} helper={suggested ? `Suggested from Advance % on this quote: ${rupee(suggested)}` : "Check the shoot type and total, then type the amount you agreed."}>
          <Input inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/\D/g, "") })} />
        </Field>
        <Field label="Client will pay on (if pending)" error={dateErr} helper="Shows in red on the Advance list if this date passes unpaid.">
          <Input type="date" min={TODAY} value={f.expectedDate} onChange={(e) => setF({ ...f, expectedDate: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}

/** Pop-up to mark the advance as received (date, mode, reference). */
export function AdvancePaidModal({ open, onClose, amount, onConfirm }: {
  open: boolean; onClose: () => void; amount: number; onConfirm: (a: Partial<Advance>) => void;
}) {
  const s = useStore();
  const [pay, setPay] = React.useState({ date: TODAY, mode: "UPI", reference: "" });
  React.useEffect(() => { if (open) setPay({ date: TODAY, mode: "UPI", reference: "" }); }, [open]);
  return (
    <Modal open={open} onClose={onClose} title={`Mark ${rupee(amount)} advance as paid`} width={440}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!pay.date || !pay.mode} onClick={() => {
        const dupRef = pay.reference && s.payments.some((x) => x.reference?.trim().toLowerCase() === pay.reference.trim().toLowerCase());
        if (dupRef) return toast("This payment reference is already recorded", "bad");
        onConfirm({ status: "paid", paidDate: pay.date, mode: pay.mode, reference: pay.reference || undefined }); onClose();
      }}>Mark as paid</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Paid on" required><Input type="date" max={TODAY} value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} /></Field>
        <Field label="Mode" required><Select value={pay.mode} onChange={(e) => setPay({ ...pay, mode: e.target.value })}>{MODES.map((m) => <option key={m}>{m}</option>)}</Select></Field>
        <Field label="Reference no." className="sm:col-span-2" helper="UTR / cheque no. — the same number can't be entered twice."><Input value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} placeholder="e.g. UTR 4412" /></Field>
      </div>
    </Modal>
  );
}

/** Advance card — top of the proposal and on the project. Shows Paid or Pending with the promised date. */
export function AdvanceCard({ advance, suggested, total, clientName, clientPhone, onChange, compact }: {
  advance: Advance; suggested?: number; total?: number; clientName: string; clientPhone?: string; onChange: (a: Partial<Advance>) => { error?: string } | void; compact?: boolean;
}) {
  const s = useStore();
  const [edit, setEdit] = React.useState(false);
  const [paid, setPaid] = React.useState(false);
  const apply = (a: Partial<Advance>, ok: string) => { const r = onChange(a); if (r && r.error) toast(r.error, "bad"); else toast(ok); };
  const late = advance.status === "pending" && !!advance.expectedDate && advance.expectedDate < TODAY;
  const msg = `Hi ${clientName}, to confirm your booking with ${s.brand.name}, please pay the advance of ${rupee(advance.amount)}. UPI: ${s.business.upi}. Thank you!`;

  return (
    <Card className={cn("overflow-hidden border-2", advance.status === "paid" ? "border-ok/30" : late ? "border-bad/30" : "border-warn/30")}>
      <div className="flex flex-wrap items-center gap-3 px-5 py-4">
        <span className={cn("flex h-11 w-11 items-center justify-center rounded-xl", advance.status === "paid" ? "bg-ok-soft text-ok" : late ? "bg-bad-soft text-bad" : "bg-warn-soft text-warn")}><Wallet size={19} /></span>
        <div className="min-w-[160px] flex-1">
          <div className="text-[12px] font-semibold uppercase tracking-wider text-muted">Advance</div>
          <div className="flex items-center gap-2"><span className="text-[22px] font-semibold tabular">{advance.amount ? rupee(advance.amount) : "Not set"}</span>
            <Badge tone={advance.status === "paid" ? "ok" : late ? "bad" : "warn"} dot>{advance.status === "paid" ? "Paid" : "Pending"}</Badge></div>
          <div className="text-[13px] text-muted">
            {advance.status === "paid"
              ? <span className="inline-flex items-center gap-1"><CheckCircle2 size={13} className="text-ok" />Paid {dShort(advance.paidDate)} · {advance.mode}{advance.reference ? ` · ${advance.reference}` : ""}</span>
              : advance.expectedDate ? <span className={cn("inline-flex items-center gap-1", late && "font-medium text-bad")}><Clock size={13} />{late ? "Was promised on" : "Client will pay on"} {dShort(advance.expectedDate)}</span>
              : "No date promised yet"}
          </div>
        </div>
        {advance.status !== "paid" && (
          <div className={cn("flex flex-wrap gap-2", compact && "w-full")}>
            <Button variant="secondary" size="sm" icon={<Pencil size={14} />} onClick={() => setEdit(true)}>Amount & date</Button>
            {clientPhone && advance.amount > 0 && <a href={waLink(clientPhone, msg)} target="_blank" rel="noreferrer"><Button variant="secondary" size="sm" icon={<MessageCircle size={14} className="text-ok" />}>Send request</Button></a>}
            <Button size="sm" icon={<CheckCircle2 size={14} />} disabled={!advance.amount} onClick={() => setPaid(true)}>Mark as paid</Button>
          </div>
        )}
      </div>
      <AdvanceEditModal open={edit} onClose={() => setEdit(false)} advance={advance} suggested={suggested} total={total} onSave={(a) => apply(a, "Advance saved")} />
      <AdvancePaidModal open={paid} onClose={() => setPaid(false)} amount={advance.amount} onConfirm={(a) => apply(a, "Advance marked as paid")} />
    </Card>
  );
}
