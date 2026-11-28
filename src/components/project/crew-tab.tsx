"use client";
import * as React from "react";
import { CalendarDays, Clock, MapPin, Star, Plus, X, ChevronDown, Receipt, IndianRupee, AlertTriangle } from "lucide-react";
import { useStore, memberDay, type DayStatus } from "@/lib/store";
import { expenseCategories } from "@/lib/seed";
import { TODAY, cn, dLong, rupee, uid } from "@/lib/format";
import type { ExpenseStatus, Project } from "@/lib/types";
import { Badge, Button, Card, Field, Input, Menu, MenuLabel, Modal, Select, Textarea, toast } from "@/components/ui";

export const dayTone: Record<DayStatus, { label: string; dot: string }> = {
  free: { label: "Free", dot: "bg-ok" },
  partial: { label: "Partial", dot: "bg-warn" },
  booked: { label: "Booked", dot: "bg-bad" },
  rework: { label: "Rework", dot: "bg-info" },
  blocked: { label: "Blocked", dot: "bg-muted" },
  tentative: { label: "Tentative", dot: "bg-[#6B4A3A]" },
};
const order: DayStatus[] = ["free", "partial", "rework", "tentative", "booked", "blocked"];

export function CrewTab({ p }: { p: Project }) {
  const s = useStore();
  const [openExp, setOpenExp] = React.useState<string | null>(null);
  const [addExp, setAddExp] = React.useState<string | null>(null);
  const [ef, setEf] = React.useState({ category: "Travel", amount: "", memberId: "", note: "" });
  const crew = s.members.filter((m) => m.isCrew && m.status === "active");

  const setEv = (eventId: string, fn: (e: Project["events"][number]) => void) => s.patchProject(p.id, (x) => { const e = x.events.find((y) => y.id === eventId); if (e) fn(e); });

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">Crew &amp; shoot day — assign team per event, set a crew head, and issue cash funding. Assigned crew get a WhatsApp with Accept / Decline.</p>
      {[...p.events].sort((a, b) => a.date.localeCompare(b.date)).map((e, idx) => {
        const exps = s.expenses.filter((x) => x.projectId === p.id && x.eventId === e.id);
        return (
          <Card key={e.id}>
            <div className="flex flex-wrap items-start gap-4 border-b border-line px-5 py-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">{idx + 1}</span>
              <div className="min-w-[180px] flex-1">
                <div className="font-semibold">{e.name}</div>
                <div className="text-[13px] text-muted">{dLong(e.date)}{e.date < TODAY && " · done"}</div>
                {e.addOns?.length ? <div className="mt-1.5 flex flex-wrap gap-1">{e.addOns.map((a) => <Badge key={a} tone="violet">{a}</Badge>)}</div> : null}
              </div>
              <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-3">
                <Input type="date" value={e.date} aria-label="Date" icon={<CalendarDays size={14} />} className="h-10 text-[13px]"
                  onChange={(x) => { const d = x.target.value; setEv(e.id, (ev) => { ev.date = d; }); s.patchProject(p.id, (pp) => pp.steps.forEach((st) => { if (st.label === `Shoot — ${e.name}`) st.date = d; })); toast("Date changed — reminders rescheduled"); }} />
                <Input type="time" value={e.callTime ?? ""} aria-label="Call time" icon={<Clock size={14} />} className="h-10 text-[13px]" onChange={(x) => setEv(e.id, (ev) => { ev.callTime = x.target.value; })} />
                <Input value={e.venue ?? ""} aria-label="Venue" icon={<MapPin size={14} />} className="h-10 text-[13px]" onChange={(x) => setEv(e.id, (ev) => { ev.venue = x.target.value; })} />
              </div>
            </div>

            <div className="divide-y divide-line">
              {e.slots.map((sl) => {
                const role = s.crewRoles.find((r) => r.id === sl.roleId);
                const member = s.members.find((m) => m.id === sl.memberId);
                const options = crew
                  .map((m) => ({ m, d: memberDay(s, m, e.date), hasRole: m.crewRoleIds.includes(sl.roleId) }))
                  .sort((a, b) => Number(b.hasRole) - Number(a.hasRole) || order.indexOf(a.d.status) - order.indexOf(b.d.status));
                // double-booking guard: same person on the same date in another project
                const clash = member && s.projects.some((pp) => pp.id !== p.id && pp.events.some((ev) => ev.date === e.date && ev.slots.some((x) => x.memberId === member.id)));
                return (
                  <div key={sl.id} className="grid items-center gap-3 px-5 py-3 md:grid-cols-[1.1fr_1.5fr_auto_1fr_auto]">
                    <div className="text-sm font-medium">{role?.name}</div>
                    <div className="flex items-center gap-2">
                      <Menu align="left" width={300} trigger={(t) => (
                        <button onClick={t} className={cn("flex h-10 w-full items-center justify-between gap-2 rounded-field px-3 text-left text-sm", member ? "bg-field" : "border border-dashed border-warn/60 bg-warn-soft/40 text-warn")}>
                          <span className="truncate">{member ? member.name : "Assign member"}</span><ChevronDown size={14} className="shrink-0 text-muted" />
                        </button>
                      )}>
                        {(close) => (
                          <>
                            <MenuLabel>{role?.name} · {dLong(e.date)}</MenuLabel>
                            <div className="max-h-72 overflow-y-auto">
                              {options.map(({ m, d, hasRole }) => (
                                <button key={m.id} onClick={() => { close(); s.assignSlot(p.id, e.id, sl.id, m.id); toast(`${m.name} assigned — WhatsApp sent`); }}
                                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left hover:bg-field">
                                  <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", dayTone[d.status].dot)} />
                                  <span className="flex-1"><span className="block text-[13.5px]">{m.name}{m.external && <span className="text-xs text-muted"> · freelancer</span>}</span>
                                    <span className="block text-[11px] text-muted">{hasRole ? m.roleLabel : `Other role: ${m.roleLabel}`}</span></span>
                                  <span className={cn("text-[11px]", d.status === "free" ? "text-ok" : "text-muted")}>{dayTone[d.status].label}</span>
                                </button>
                              ))}
                            </div>
                            {sl.memberId && <button onClick={() => { close(); s.assignSlot(p.id, e.id, sl.id, undefined); }} className="w-full border-t border-line px-3.5 py-2 text-left text-[13px] text-bad hover:bg-field">Unassign</button>}
                          </>
                        )}
                      </Menu>
                      {member && (
                        <button aria-label="Crew head" title="Crew head" onClick={() => setEv(e.id, (ev) => { ev.crewHeadId = ev.crewHeadId === member.id ? undefined : member.id; })}
                          className={cn("rounded-full p-2", e.crewHeadId === member.id ? "text-warn" : "text-line hover:text-warn")}>
                          <Star size={17} fill={e.crewHeadId === member.id ? "currentColor" : "none"} />
                        </button>
                      )}
                    </div>
                    <div>
                      {sl.status === "accepted" && <Badge tone="ok">Accepted</Badge>}
                      {sl.status === "tentative" && <Badge tone="violet">Requested</Badge>}
                      {sl.status === "empty" && <Badge tone="warn">Empty</Badge>}
                      {clash && <div className="mt-1 flex items-center gap-1 text-[11px] text-bad"><AlertTriangle size={11} />Booked elsewhere</div>}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted">
                      <label className="flex items-center gap-1">Payout<input type="number" value={sl.payout} onChange={(x) => setEv(e.id, (ev) => { const y = ev.slots.find((z) => z.id === sl.id)!; y.payout = Number(x.target.value); })} className="h-8 w-20 rounded-md bg-field px-2 font-mono text-[13px] text-ink outline-none" /></label>
                      <label className="flex items-center gap-1">Adv.<input type="number" value={sl.advance} onChange={(x) => setEv(e.id, (ev) => { const y = ev.slots.find((z) => z.id === sl.id)!; y.advance = Number(x.target.value); })} className="h-8 w-16 rounded-md bg-field px-2 font-mono text-[13px] text-ink outline-none" /></label>
                    </div>
                    <button aria-label="Remove slot" onClick={() => setEv(e.id, (ev) => { ev.slots = ev.slots.filter((z) => z.id !== sl.id); })} className="justify-self-end rounded-full p-1.5 text-muted hover:text-bad"><X size={15} /></button>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3">
              <Menu align="left" width={260} trigger={(t) => <Button size="sm" variant="secondary" icon={<Plus size={14} />} onClick={t}>Add slot</Button>}>
                {(close) => s.crewRoles.map((r) => <button key={r.id} onClick={() => { close(); setEv(e.id, (ev) => { ev.slots.push({ id: uid("s"), roleId: r.id, status: "empty", payout: r.payout, advance: 0 }); }); }} className="block w-full px-3.5 py-2 text-left text-[13.5px] hover:bg-field">{r.name}</button>)}
              </Menu>
              <label className="flex items-center gap-2 text-[13px] text-muted">
                <IndianRupee size={14} />Cash funding to crew head
                <input type="number" value={e.cashFunding ?? 0} onChange={(x) => setEv(e.id, (ev) => { ev.cashFunding = Number(x.target.value); })} className="h-8 w-24 rounded-md bg-field px-2 font-mono text-[13px] text-ink outline-none" />
              </label>
              <span className="text-[13px] text-muted">Head: <b className="text-ink">{s.members.find((m) => m.id === e.crewHeadId)?.name ?? "—"}</b></span>
            </div>

            <div className="border-t border-line">
              <button onClick={() => setOpenExp(openExp === e.id ? null : e.id)} className="flex w-full items-center gap-3 px-5 py-3 text-left">
                <Receipt size={16} className="text-muted" />
                <span className="flex-1 text-sm font-medium">Expenses</span>
                <span className="text-[13px] text-muted">{exps.length ? `${rupee(exps.reduce((a, x) => a + x.amount, 0))} · ${exps.length} item${exps.length > 1 ? "s" : ""}` : "No expenses"}</span>
                <ChevronDown size={15} className={cn("text-muted transition-transform", openExp === e.id && "rotate-180")} />
              </button>
              {openExp === e.id && (
                <div className="space-y-2 px-5 pb-4">
                  {exps.map((x) => (
                    <div key={x.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-page px-3 py-2 text-sm">
                      <Badge tone="neutral">{x.category}</Badge>
                      <span className="flex-1">{x.note || "—"} <span className="text-xs text-muted">· {s.members.find((m) => m.id === x.memberId)?.name ?? "Studio"}</span></span>
                      <span className="font-mono tabular">{rupee(x.amount)}</span>
                      <Select value={x.status} onChange={(ev) => { s.patch("expenses", x.id, { status: ev.target.value as ExpenseStatus }); s.log("Expenses", ev.target.value === "approved" ? "Approved" : "Settled", `${ev.target.value} ₹${x.amount} ${x.category} for ${p.clientName}`); }} className="h-8 w-32 text-[13px]">
                        <option value="submitted">Submitted</option><option value="approved">Approved</option><option value="settled">Settled</option>
                      </Select>
                    </div>
                  ))}
                  <Button size="sm" variant="ghost" icon={<Plus size={14} />} onClick={() => { setEf({ category: "Travel", amount: "", memberId: e.crewHeadId ?? "", note: "" }); setAddExp(e.id); }}>Add expense</Button>
                </div>
              )}
            </div>
          </Card>
        );
      })}

      <Modal open={!!addExp} onClose={() => setAddExp(null)} title="Add expense" width={460}
        footer={<><Button variant="secondary" onClick={() => setAddExp(null)}>Cancel</Button><Button disabled={!Number(ef.amount)} onClick={() => { s.upsert("expenses", { id: uid("x"), projectId: p.id, eventId: addExp!, category: ef.category, amount: Number(ef.amount), memberId: ef.memberId || undefined, note: ef.note, status: "approved", date: TODAY }); s.log("Expenses", "Created", `Added ₹${ef.amount} ${ef.category} for ${p.clientName}`); setAddExp(null); toast("Expense added"); }}>Add</Button></>}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category"><Select value={ef.category} onChange={(e) => setEf({ ...ef, category: e.target.value })}>{expenseCategories.map((c) => <option key={c}>{c}</option>)}</Select></Field>
          <Field label="Amount"><Input inputMode="numeric" icon={<span>₹</span>} value={ef.amount} onChange={(e) => setEf({ ...ef, amount: e.target.value.replace(/\D/g, "") })} /></Field>
          <Field label="Member" className="col-span-2"><Select value={ef.memberId} onChange={(e) => setEf({ ...ef, memberId: e.target.value })}><option value="">Studio</option>{crew.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
          <Field label="Note" className="col-span-2"><Textarea value={ef.note} onChange={(e) => setEf({ ...ef, note: e.target.value })} className="min-h-[60px]" /></Field>
          <Field label="Receipt photo" className="col-span-2"><input type="file" accept="image/*" className="text-sm" /></Field>
        </div>
      </Modal>
    </div>
  );
}
