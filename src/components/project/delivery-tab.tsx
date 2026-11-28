"use client";
import { PrintDelivery } from "@/components/project/print-delivery";
import * as React from "react";
import Link from "next/link";
import { Plus, Trash2, FileSignature, PackageCheck, Send, ShieldCheck, Lock, CheckCircle2, Circle, Truck, History, Smartphone, Copy, ExternalLink, MessageSquareWarning } from "lucide-react";
import { useStore, projectMoney } from "@/lib/store";
import { taskStatus } from "@/lib/meta";
import { TODAY, cn, dShort, rupee, uid, ago } from "@/lib/format";
import type { Project } from "@/lib/types";
import { AllocateModal } from "@/components/project/shoots-tab";
import type { ProjectEvent } from "@/lib/types";
import { Badge, Button, Card, CardHeader, Field, IconButton, InfoBar, Input, Modal, Progress, Select, Textarea, Toggle, toast } from "@/components/ui";

export function DeliveryTab({ p }: { p: Project }) {
  const s = useStore();
  const m = projectMoney(s, p);
  const tasks = s.tasks.filter((t) => t.projectId === p.id);
  const [eq, setEq] = React.useState({ name: "", qty: "1" });
  const [contract, setContract] = React.useState(p.contract);
  const [link, setLink] = React.useState(p.driveLink ?? `https://drive.google.com/drive/folders/${p.number.toLowerCase()}-final`);
  const [alloc, setAlloc] = React.useState<ProjectEvent | null>(null);
  const [override, setOverride] = React.useState<string | null>(null);
  const [chg, setChg] = React.useState<{ open: boolean; desc: string; delta: string; notify: boolean }>({ open: false, desc: "", delta: "", notify: true });

  const allApproved = tasks.length > 0 && tasks.every((t) => t.status === "done");
  const paid = m.remaining <= 0;
  const canRelease = allApproved && paid;

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="lg:col-span-2">
        <CardHeader icon={<ShieldCheck size={18} />} iconTone="ok" title="Final release" subtitle="Full-resolution files go to the customer only after approval and full payment" />
        <div className="px-5 pb-5">
          {p.released ? (
            <InfoBar tone="ok">Released {p.steps.find((x) => x.label === "Delivery")?.date ? dShort(p.steps.find((x) => x.label === "Delivery")!.date) : ""}. Drive link: <a className="underline" href={p.driveLink} target="_blank" rel="noreferrer">{p.driveLink}</a></InfoBar>
          ) : (
            <>
              <div className="mb-4 grid gap-2 sm:grid-cols-2">
                {[{ ok: allApproved, label: `All editing approved by client (${tasks.filter((t) => t.status === "done").length}/${tasks.length})` }, { ok: paid, label: paid ? "Balance fully paid" : `Balance pending: ${rupee(m.remaining)}` }].map((c) => (
                  <div key={c.label} className={cn("flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm", c.ok ? "bg-ok-soft text-ok" : "bg-page text-muted")}>{c.ok ? <CheckCircle2 size={16} /> : <Circle size={16} />}{c.label}</div>
                ))}
              </div>
              <Field label="Google Drive delivery folder" helper="Created in the studio's Drive and shared to the customer's email on release">
                <Input value={link} onChange={(e) => setLink(e.target.value)} />
              </Field>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button icon={canRelease ? <Send size={15} /> : <Lock size={15} />} disabled={!canRelease} title={canRelease ? "" : "Locked until approval and full payment"} onClick={() => { const e = s.releaseFinal(p.id, link); if (e) return toast(e, "bad"); toast("Final files shared — WhatsApp sent to client"); }}>Share final files</Button>
                {!canRelease && <Button variant="ghost" onClick={() => setOverride("")}>Owner override…</Button>}
              </div>
            </>
          )}
        </div>
      </Card>

      <PrintDelivery p={p} />

      <Card className="lg:col-span-2">
        <CardHeader icon={<PackageCheck size={18} />} title="Editing & client review" subtitle="Editor marks Ready → you send it → client approves or asks for changes" right={<Link href="/post-production" className="text-[13px] text-brand">All editing →</Link>} />
        <div className="space-y-2 px-5 pb-5">
          {p.events.filter((e) => !e.cancelled && !tasks.some((t) => t.eventId === e.id)).map((e) => (
            <div key={e.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-line px-4 py-3">
              <div className="min-w-[180px] flex-1"><div className="text-sm font-medium">Editor — {e.name} · {dShort(e.date)}</div><div className="text-xs text-muted">Not assigned yet. Optional — you can assign the editor later, after the shoot.</div></div>
              <Badge tone="neutral">Assign later</Badge>
              <Button size="sm" variant="soft" onClick={() => setAlloc(e)}>Assign editor</Button>
            </div>
          ))}
          {tasks.map((t) => {
            const ed = s.members.find((x) => x.id === t.editorId);
            const ev = p.events.find((e) => e.id === t.eventId);
            const url = t.reviewToken ? `${typeof window !== "undefined" ? window.location.origin : ""}/review/${t.reviewToken}` : "";
            return (
              <div key={t.id} className="rounded-xl bg-page px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="min-w-[180px] flex-1"><div className="text-sm font-medium">{t.title}</div><div className="text-xs text-muted">{ed?.name ?? "No editor"}{ev ? ` · ${ev.name} ${dShort(ev.date)}` : ""}{t.due ? ` · due ${dShort(t.due)}` : ""}</div></div>
                  <Badge tone={taskStatus[t.status].tone} dot>{t.status === "ready" && t.sentToClientAt ? "With client" : taskStatus[t.status].label}</Badge>
                  {t.outputLink && <a href={t.outputLink} target="_blank" rel="noreferrer" className="rounded-full p-1.5 text-brand hover:bg-brand-soft" aria-label="Open edited link"><ExternalLink size={14} /></a>}
                  {t.status === "ready" && !t.sentToClientAt && <Button size="sm" icon={<Send size={14} />} onClick={() => { const e = s.sendToClient(t.id); if (e) return toast(e, "bad"); toast("Sent to client on WhatsApp"); }}>Send to client</Button>}
                  {t.status === "ready" && t.sentToClientAt && <>
                    <Button size="sm" variant="secondary" icon={<Copy size={14} />} onClick={() => { navigator.clipboard?.writeText(url); toast("Review link copied"); }}>Copy link</Button>
                    <a href={`/review/${t.reviewToken}`} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost">Open as client</Button></a>
                  </>}
                </div>
                {(t.reviewLog?.length ?? 0) > 0 && (
                  <div className="mt-2 rounded-lg border border-line bg-card px-3 py-2 text-[12.5px]">
                    <div className="mb-1 font-medium">Review history · {t.reviewLog!.filter((x) => x.kind === "sent").length} sent to client · {t.reviewLog!.filter((x) => x.kind === "changes").length} change request(s){t.reviewLog!.some((x) => x.kind === "approved") ? " · approved" : ""}</div>
                    <ul className="space-y-0.5 text-muted">
                      {t.reviewLog!.map((x, i) => (
                        <li key={i}>{ago(x.at)} — {x.kind === "sent" ? "Sent to client for review" : x.kind === "approved" ? "Client approved" : `Client asked for changes: “${x.note}”`}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {t.status === "changes" && t.clientComment && <div className="mt-2 flex items-start gap-2 rounded-lg bg-bad-soft px-3 py-2 text-[12.5px] text-bad"><MessageSquareWarning size={14} className="mt-0.5 shrink-0" />Client: “{t.clientComment}” — back with the editor</div>}
              </div>
            );
          })}
        </div>
      </Card>

      <Card>
        <CardHeader icon={<Smartphone size={18} />} iconTone="violet" title="Customer portal" subtitle="Customer logs in with phone OTP to see timeline, proofs and pay" />
        <div className="space-y-3 px-5 pb-5 text-sm">
          <div className="flex items-center justify-between"><span>{p.clientName} · {p.clientPhone}</span>{p.customerInvited ? <Badge tone="ok">Invited</Badge> : <Badge tone="neutral">Not invited</Badge>}</div>
          <div className="flex gap-2">
            <Button size="sm" variant={p.customerInvited ? "secondary" : "primary"} onClick={() => { s.patchProject(p.id, (x) => { x.customerInvited = true; }); s.sendWhatsApp({ projectId: p.id, to: p.clientPhone, toName: p.clientName, template: "portal_invite", text: `Track your ${s.brand.name} project, review proofs and pay online: https://app/portal (login with this number)` }); toast("Portal invite sent on WhatsApp"); }}>{p.customerInvited ? "Resend invite" : "Invite customer"}</Button>
            <Button size="sm" variant="ghost" onClick={() => { s.setSession({ role: "customer", projectId: p.id }); window.open("/portal", "_blank"); }}>Open as customer</Button>
          </div>
          <Field label="Expected delivery"><Input type="date" value={p.expectedDelivery ?? ""} onChange={(e) => { s.patchProject(p.id, (x) => { x.expectedDelivery = e.target.value; }); toast("Delivery date updated — customer timeline shows the new date"); }} /></Field>
        </div>
      </Card>

      <Card>
        <CardHeader icon={<Truck size={18} />} title="Physical items" subtitle="Albums, frames, pen drive, hard disk" />
        <div className="space-y-2 px-5 pb-5">
          {p.physical.map((ph) => (
            <div key={ph.id} className="flex items-center gap-2 text-sm">
              <span className="flex-1">{ph.item}</span>
              <Select value={ph.status} onChange={(e) => s.patchProject(p.id, (x) => { x.physical.find((y) => y.id === ph.id)!.status = e.target.value as typeof ph.status; })} className="h-9 w-40 text-[13px]">
                <option value="pending">Pending</option><option value="ready">Ready</option><option value="handed">Handed over</option><option value="couriered">Couriered</option>
              </Select>
            </div>
          ))}
          <form className="flex gap-2 pt-1" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); const v = String(f.get("item") ?? "").trim(); if (!v) return; s.patchProject(p.id, (x) => { x.physical.push({ id: uid("ph"), item: v, status: "pending" }); }); e.currentTarget.reset(); }}>
            <Input name="item" placeholder="e.g. 2 frames 16×24" className="h-10" />
            <Button type="submit" variant="secondary" aria-label="Add item"><Plus size={16} /></Button>
          </form>
        </div>
      </Card>

      <Card>
        <CardHeader icon={<FileSignature size={18} />} iconTone="accent" title="Equipment & contract" />
        <div className="space-y-4 px-5 pb-5">
          <div className="space-y-1.5">
            {p.equipment.map((x) => (
              <div key={x.id} className="flex items-center gap-2 rounded-lg bg-page px-3 py-1.5 text-sm"><span className="flex-1">{x.name}</span><span className="tabular text-muted">× {x.qty}</span>
                <IconButton label="Remove" className="h-7 w-7" onClick={() => s.patchProject(p.id, (pp) => { pp.equipment = pp.equipment.filter((y) => y.id !== x.id); })}><Trash2 size={13} /></IconButton></div>
            ))}
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!eq.name.trim()) return; s.patchProject(p.id, (pp) => { pp.equipment.push({ id: uid("eq"), name: eq.name.trim(), qty: Number(eq.qty) || 1 }); }); setEq({ name: "", qty: "1" }); }}>
              <Input value={eq.name} onChange={(e) => setEq({ ...eq, name: e.target.value })} placeholder="e.g. Camera, Drone" className="h-10" />
              <Input value={eq.qty} onChange={(e) => setEq({ ...eq, qty: e.target.value.replace(/\D/g, "") })} className="h-10 w-16" aria-label="Quantity" />
              <Button type="submit" variant="secondary" aria-label="Add equipment"><Plus size={16} /></Button>
            </form>
          </div>
          <div className="grid grid-cols-[150px_1fr] gap-2">
            <Select value={contract.status} onChange={(e) => setContract({ ...contract, status: e.target.value as typeof contract.status })} className="h-10 text-[13px]"><option value="not_started">Not started</option><option value="sent">Sent</option><option value="signed">Signed</option></Select>
            <Input value={contract.link} onChange={(e) => setContract({ ...contract, link: e.target.value })} placeholder="Contract link (Drive, PDF…)" className="h-10" />
          </div>
          <Button size="sm" variant="secondary" onClick={() => { s.patchProject(p.id, (x) => { x.contract = contract; }); toast("Contract saved"); }}>Save contract</Button>
        </div>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader icon={<History size={18} />} title="Booking changes" subtitle="Budget = accepted proposal + all changes" right={<Button size="sm" variant="secondary" icon={<Plus size={14} />} onClick={() => setChg({ open: true, desc: "", delta: "", notify: true })}>Log a change</Button>} />
        <div className="divide-y divide-line px-5 pb-4">
          {p.changes.length === 0 && <p className="py-3 text-sm text-muted">No changes after acceptance.</p>}
          {p.changes.map((c) => (
            <div key={c.id} className="flex items-center gap-3 py-2.5 text-sm"><span className="flex-1">{c.desc}</span><span className="text-xs text-muted">{dShort(c.date)}</span><span className={cn("font-mono", c.delta >= 0 ? "text-ok" : "text-bad")}>{c.delta >= 0 ? "+" : ""}{rupee(c.delta)}</span></div>
          ))}
        </div>
      </Card>

      <Modal open={chg.open} onClose={() => setChg({ ...chg, open: false })} title="Log a booking change" width={440}
        footer={<><Button variant="secondary" onClick={() => setChg({ ...chg, open: false })}>Cancel</Button><Button disabled={!chg.desc || !chg.delta} onClick={() => {
          const delta = Number(chg.delta);
          s.patchProject(p.id, (x) => { x.changes.push({ id: uid("bc"), desc: chg.desc, delta, date: TODAY }); });
          if (chg.notify) s.sendWhatsApp({ projectId: p.id, to: p.clientPhone, toName: p.clientName, template: "booking_change", text: `Update to your booking: ${chg.desc} (${delta >= 0 ? "+" : ""}${rupee(delta)}).` });
          s.log("Projects", "Updated", `Booking change for ${p.clientName}: ${chg.desc} (${rupee(delta)})`, `/projects/${p.id}`);
          setChg({ ...chg, open: false }); toast("Change logged — budget updated");
        }}>Save</Button></>}>
        <div className="space-y-3">
          <Field label="Description"><Textarea value={chg.desc} onChange={(e) => setChg({ ...chg, desc: e.target.value })} placeholder="e.g. Added drone for reception" className="min-h-[64px]" /></Field>
          <Field label="Amount change (₹, use - for reduction)"><Input value={chg.delta} onChange={(e) => setChg({ ...chg, delta: e.target.value.replace(/[^\d-]/g, "") })} className="font-mono" /></Field>
          <label className="flex items-center gap-3 text-sm"><Toggle checked={chg.notify} onChange={(v) => setChg({ ...chg, notify: v })} label="Notify client" />Notify client on WhatsApp</label>
        </div>
      </Modal>
      <Modal open={override !== null} onClose={() => setOverride(null)} title="Release without full conditions?" width={460}
        footer={<><Button variant="secondary" onClick={() => setOverride(null)}>Cancel</Button><Button variant="danger" disabled={!override?.trim()} onClick={() => { s.releaseFinal(p.id, link, override ?? ""); setOverride(null); toast("Released with override — logged"); }}>Release anyway</Button></>}>
        <p className="mb-3 text-sm text-muted">This is logged in the activity log. Use for trusted clients only.</p>
        <Field label="Reason"><Textarea value={override ?? ""} onChange={(e) => setOverride(e.target.value)} placeholder="e.g. Balance promised on album handover" /></Field>
      </Modal>
      <AllocateModal p={p} ev={alloc} onClose={() => setAlloc(null)} />
    </div>
  );
}

export function MessagesTab({ p }: { p: Project }) {
  const all = useStore((s) => s.messages);
  const msgs = all.filter((m) => m.projectId === p.id);
  const tone = { queued: "neutral", sent: "neutral", delivered: "info", read: "ok", failed: "bad" } as const;
  return (
    <Card>
      <CardHeader title="Messages" subtitle="Every WhatsApp sent for this project, with delivery status" />
      <div className="divide-y divide-line px-5 pb-3">
        {msgs.length === 0 && <p className="py-6 text-center text-sm text-muted">No messages yet.</p>}
        {[...msgs].sort((a, b) => b.at.localeCompare(a.at)).map((m) => (
          <div key={m.id} className="flex items-start gap-3 py-3 text-sm">
            <div className="min-w-0 flex-1"><div className="font-medium">{m.toName} <span className="text-xs font-normal text-muted">· {m.template.replace(/_/g, " ")}</span></div><div className="mt-0.5 text-muted">{m.text}</div></div>
            <div className="text-right"><Badge tone={tone[m.status]}>{m.status === "read" ? "✓✓ Read" : m.status === "delivered" ? "✓✓ Delivered" : m.status === "failed" ? "Failed" : "✓ Sent"}</Badge><div className="mt-1 text-xs text-muted">{ago(m.at)}</div></div>
          </div>
        ))}
      </div>
    </Card>
  );
}
