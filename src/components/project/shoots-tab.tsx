"use client";
import * as React from "react";
import Link from "next/link";
import { Plus, CalendarDays, Clock, MapPin, Pencil, Trash2, Wand2, UserPlus, X, Film, HardDriveUpload, Bell, CheckCircle2, AlertTriangle, ExternalLink, Info } from "lucide-react";
import { useStore, availability, reminderPlan, DRIVE_RE } from "@/lib/store";
import { taskStatus } from "@/lib/meta";
import { TODAY, addDays, cn, dLong, dShort, uid } from "@/lib/format";
import { waApi, type JobView } from "@/lib/wa-client";
import type { DeliverableKind, Project, ProjectEvent } from "@/lib/types";
import { Avatar, Badge, Button, Card, Confirm, EmptyState, Field, InfoBar, Input, Modal, Select, toast } from "@/components/ui";

const TONE = { green: "bg-ok", amber: "bg-warn", red: "bg-bad", grey: "bg-muted" } as const;
const JOB_TONE: Record<string, "ok" | "warn" | "bad" | "neutral" | "brand" | "info"> = { queued: "info", sent: "brand", delivered: "ok", read: "ok", failed: "bad", skipped: "neutral", cancelled: "neutral", sending: "info" };

/** Shoots of one project: date/time/place, team per role (with clash check), editor allocated in advance, footage, reminders. */
export function ShootsTab({ p }: { p: Project }) {
  const s = useStore();
  const [edit, setEdit] = React.useState<ProjectEvent | null>(null);
  const [del, setDel] = React.useState<ProjectEvent | null>(null);
  const [pick, setPick] = React.useState<{ ev: ProjectEvent; slotId: string; roleId: string } | null>(null);
  const [auto, setAuto] = React.useState<{ ev: ProjectEvent; picks: Record<string, string> } | null>(null);
  const [alloc, setAlloc] = React.useState<ProjectEvent | null>(null);
  const [footage, setFootage] = React.useState<ProjectEvent | null>(null);
  const [jobs, setJobs] = React.useState<JobView[] | null>(null);

  const loadJobs = React.useCallback(() => {
    waApi.jobs(s.brand.id).then((r) => setJobs(r.jobs.filter((j) => j.project_id === p.id))).catch(() => setJobs(null));
  }, [p.id, s.brand.id]);
  React.useEffect(() => { loadJobs(); }, [loadJobs, p.events]);

  const events = p.events.filter((e) => !e.cancelled);
  const othersOnDate = (d: string) => s.projects.filter((x) => x.id !== p.id && x.state !== "archived" && x.stage !== "cancelled").reduce((a, x) => a + x.events.filter((e) => e.date === d && !e.cancelled).length, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Each shoot has its own date, time and team. Saving the team sends the WhatsApp reminders set in <Link href="/reminders" className="font-medium text-brand underline">Reminders</Link>.</p>
        <Button icon={<Plus size={16} />} onClick={() => setEdit({ id: uid("pe"), name: "", date: "", callTime: "", endTime: "", venue: "", slots: [] })}>Add shoot</Button>
      </div>

      {events.length === 0 && <Card><EmptyState icon={<CalendarDays size={22} />} title="No shoot dates yet" text="Add the shoot date the client gave you. It appears on the calendar at once." action={<Button icon={<Plus size={16} />} onClick={() => setEdit({ id: uid("pe"), name: "", date: "", callTime: "", endTime: "", venue: "", slots: [] })}>Add shoot</Button>} /></Card>}

      {events.map((ev) => {
        const others = othersOnDate(ev.date);
        const tasks = s.tasks.filter((t) => t.projectId === p.id && t.eventId === ev.id);
        const hands = s.handovers.filter((h) => h.projectId === p.id && h.eventId === ev.id);
        const past = ev.date < TODAY;
        const evJobs = jobs?.filter((j) => j.shoot_id === `${p.id}__${ev.id}`) ?? [];
        const plan = reminderPlan(s.reminderRules, ev.date);
        return (
          <Card key={ev.id} className="overflow-hidden">
            <div className="flex flex-wrap items-start gap-3 border-b border-line px-5 py-4">
              <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-soft text-brand"><span className="text-[10px] font-bold uppercase">{dShort(ev.date).split(" ")[1]}</span><span className="text-[17px] font-bold leading-none">{dShort(ev.date).split(" ")[0]}</span></span>
              <div className="min-w-[200px] flex-1">
                <div className="text-[17px] font-semibold">{ev.name}</div>
                <div className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-muted">
                  <span className="inline-flex items-center gap-1"><CalendarDays size={13} />{dLong(ev.date)}</span>
                  <span className="inline-flex items-center gap-1"><Clock size={13} />{ev.callTime ? `${ev.callTime}${ev.endTime ? ` – ${ev.endTime}` : ""}` : <span className="text-warn">Time not set</span>}</span>
                  {ev.venue && <span className="inline-flex items-center gap-1"><MapPin size={13} />{ev.venue}</span>}
                </div>
                {others > 0 && <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-field px-2.5 py-0.5 text-[11.5px] text-muted"><Info size={12} />{dShort(ev.date)} also has {others} other shoot{others > 1 ? "s" : ""} — busy people are blocked automatically</div>}
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="secondary" icon={<Pencil size={14} />} onClick={() => setEdit(structuredClone(ev))}>Edit</Button>
                <Button size="sm" variant="ghost" icon={<Trash2 size={14} />} onClick={() => setDel(ev)} aria-label="Remove shoot" />
              </div>
            </div>

            <div className="grid gap-0 lg:grid-cols-2">
              {/* Team */}
              <div className="border-b border-line p-5 lg:border-b-0 lg:border-r">
                <div className="mb-3 flex items-center justify-between">
                  <div className="text-[13px] font-semibold uppercase tracking-wider text-muted">Team</div>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="soft" icon={<Wand2 size={14} />} disabled={!ev.slots.some((x) => !x.memberId)} onClick={() => { const picks = s.autoAssign(p.id, ev.id); if (!Object.keys(picks).length) return toast("No free team member with the right role for the empty roles", "bad"); setAuto({ ev, picks }); }}>Auto assign</Button>
                  </div>
                </div>
                <div className="space-y-2">
                  {ev.slots.map((sl) => {
                    const m = s.members.find((x) => x.id === sl.memberId);
                    const role = s.crewRoles.find((r) => r.id === sl.roleId);
                    return (
                      <div key={sl.id} className="flex items-center gap-3 rounded-xl bg-page px-3 py-2.5">
                        {m ? <Avatar name={m.name} size={32} /> : <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-dashed border-warn/60 text-warn"><UserPlus size={14} /></span>}
                        <div className="min-w-0 flex-1">
                          <div className="text-[13.5px] font-medium">{m ? m.name : <span className="text-warn">Not assigned</span>}</div>
                          <div className="text-[11.5px] text-muted">{role?.name}</div>
                        </div>
                        <Button size="sm" variant={m ? "ghost" : "secondary"} onClick={() => setPick({ ev, slotId: sl.id, roleId: sl.roleId })}>{m ? "Change" : "Assign"}</Button>
                        {m && <button aria-label="Remove person" className="rounded-full p-1.5 text-muted hover:bg-field hover:text-bad" onClick={() => { s.assignSlot(p.id, ev.id, sl.id, undefined); toast(`${m.name} removed — their reminders are cancelled`); }}><X size={14} /></button>}
                        {!m && <button aria-label="Remove role" className="rounded-full p-1.5 text-muted hover:bg-field hover:text-bad" onClick={() => s.removeRole(p.id, ev.id, sl.id)}><Trash2 size={14} /></button>}
                      </div>
                    );
                  })}
                  <Select value="" onChange={(e) => { if (e.target.value) s.addRole(p.id, ev.id, e.target.value); }} className="h-10" aria-label="Add role">
                    <option value="">+ Add role (photo, video, drone…)</option>
                    {s.crewRoles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </Select>
                </div>

                <div className="mt-4 rounded-xl border border-line p-3">
                  <div className="mb-2 flex items-center justify-between text-[12.5px] font-semibold"><span className="inline-flex items-center gap-1.5"><Bell size={13} />WhatsApp reminders</span>
                    {jobs === null ? <span className="font-normal text-muted">Backend offline</span> : <button className="font-normal text-brand" onClick={loadJobs}>Refresh</button>}</div>
                  {ev.slots.every((x) => !x.memberId) ? <p className="text-[12px] text-muted">Assign the team to schedule reminders.</p> : past ? <p className="text-[12px] text-muted">Shoot date has passed.</p> : (
                    <div className="space-y-1">
                      {plan.length === 0 && <p className="text-[12px] text-muted">All reminder days are off — turn them on in Reminders.</p>}
                      {plan.map((r) => {
                        const js = evJobs.filter((j) => j.kind === "reminder" && j.offset_days === r.offset && j.shoot_date === ev.date);
                        return (
                          <div key={r.offset} className="flex flex-wrap items-center gap-2 text-[12px]">
                            <span className="w-28 shrink-0 text-muted">{r.offset === 0 ? "Shoot day" : `${r.offset} day${r.offset > 1 ? "s" : ""} before`}</span>
                            <span className="w-24 shrink-0 tabular">{dShort(r.sendOn)} {r.time}</span>
                            {js.length ? js.map((j) => <Badge key={j.id} tone={JOB_TONE[j.status] ?? "neutral"}>{j.to_name.split(" ")[0]}: {j.status}</Badge>) : <span className="text-muted">{jobs ? "—" : ""}</span>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Editor + footage */}
              <div className="p-5">
                <div className="mb-3 flex items-center justify-between">
                  <div className="text-[13px] font-semibold uppercase tracking-wider text-muted">Editor</div>
                  <Button size="sm" variant="soft" icon={<Film size={14} />} onClick={() => setAlloc(ev)}>Allocate editor</Button>
                </div>
                {tasks.length === 0 ? <p className="rounded-xl bg-page px-3 py-3 text-[13px] text-muted">No editor yet. Allocate one now — the footage link reaches them automatically the day after the shoot.</p> : (
                  <div className="space-y-2">
                    {tasks.map((t) => {
                      const ed = s.members.find((m) => m.id === t.editorId);
                      return (
                        <div key={t.id} className="flex items-center gap-3 rounded-xl bg-page px-3 py-2.5">
                          <Film size={16} className="shrink-0 text-[#6B4A3A]" />
                          <div className="min-w-0 flex-1"><div className="truncate text-[13.5px] font-medium">{t.title}</div><div className="text-[11.5px] text-muted">{ed?.name ?? "No editor"}{t.due ? ` · due ${dShort(t.due)}` : ""}</div></div>
                          <Select value={t.editorId ?? ""} onChange={(e) => { s.changeEditor(t.id, e.target.value); toast("Editor changed"); }} className="h-8 w-32 text-xs" aria-label="Editor" disabled={t.status === "done"}>
                            {!t.editorId && <option value="">Choose…</option>}
                            {s.members.filter((m) => m.isEditor && m.status === "active").map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                          </Select>
                          <Badge tone={taskStatus[t.status].tone}>{taskStatus[t.status].label}</Badge>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="mb-2 mt-5 flex items-center justify-between">
                  <div className="text-[13px] font-semibold uppercase tracking-wider text-muted">Footage</div>
                  <Button size="sm" variant="secondary" icon={<HardDriveUpload size={14} />} onClick={() => setFootage(ev)}>Add Drive link</Button>
                </div>
                {hands.filter((h) => h.link).length ? (
                  <div className="space-y-1.5">
                    {hands.filter((h) => h.link).map((h) => (
                      <div key={h.id} className="flex items-center gap-2 rounded-xl bg-ok-soft/50 px-3 py-2 text-[12.5px]">
                        <CheckCircle2 size={14} className="shrink-0 text-ok" />
                        <span className="flex-1 truncate">{s.members.find((m) => m.id === h.memberId)?.name}: {h.link}</span>
                        <a href={h.link!.split(/\s+/)[0]} target="_blank" rel="noreferrer" aria-label="Open link" className="text-brand"><ExternalLink size={13} /></a>
                      </div>
                    ))}
                    <p className="text-[11.5px] text-muted">{addDays(ev.date, 1) <= TODAY ? "Sent to the editor." : `Goes to the editor on ${dShort(addDays(ev.date, 1))} at ${s.business.footageHandoffTime ?? "09:00"}.`}</p>
                  </div>
                ) : (
                  <p className={cn("flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-[12.5px]", past ? "bg-bad-soft text-bad" : "bg-page text-muted")}>
                    {past ? <AlertTriangle size={14} /> : <HardDriveUpload size={14} />}{past ? "Shoot done but no footage link yet — ask the crew to upload." : "Crew uploads the Drive link in their app after the shoot."}
                  </p>
                )}
              </div>
            </div>
          </Card>
        );
      })}

      <ShootModal p={p} ev={edit} onClose={() => setEdit(null)} />
      <MemberPicker p={p} target={pick} onClose={() => setPick(null)} />
      <Modal open={!!auto} onClose={() => setAuto(null)} title="Auto assign — check and save" width={480}
        footer={<><Button variant="secondary" onClick={() => setAuto(null)}>Cancel</Button><Button onClick={() => { if (auto) { s.applyAssignments(p.id, auto.ev.id, auto.picks); toast("Team saved — WhatsApp sent"); } setAuto(null); }}>Save team</Button></>}>
        <p className="mb-3 text-sm text-muted">Picked free people with the right role, fewest shoots this month first. Nothing is saved until you press Save.</p>
        <div className="space-y-2">{auto && Object.entries(auto.picks).map(([slotId, mid]) => {
          const sl = auto.ev.slots.find((x) => x.id === slotId); const m = s.members.find((x) => x.id === mid); const av = m ? availability(s, m.id, p.id, auto.ev) : null;
          return <div key={slotId} className="flex items-center gap-3 rounded-xl bg-page px-3 py-2"><Avatar name={m?.name ?? "?"} size={30} /><div className="flex-1"><div className="text-sm font-medium">{m?.name}</div><div className="text-xs text-muted">{s.crewRoles.find((r) => r.id === sl?.roleId)?.name}</div></div>{av && <span className={cn("h-2.5 w-2.5 rounded-full", TONE[av.tone])} title={av.note} />}</div>;
        })}</div>
      </Modal>
      <AllocateModal p={p} ev={alloc} onClose={() => setAlloc(null)} />
      <FootageModal p={p} ev={footage} onClose={() => setFootage(null)} />
      <Confirm open={!!del} onClose={() => setDel(null)} danger title={`Remove ${del?.name}?`} text="The team is released, pending WhatsApp reminders are cancelled, and upcoming editor tasks for this shoot are removed." confirmLabel="Remove shoot"
        onConfirm={() => { if (del) { s.cancelShoot(p.id, del.id); toast("Shoot removed"); } }} />
    </div>
  );
}

function ShootModal({ p, ev, onClose }: { p: Project; ev: ProjectEvent | null; onClose: () => void }) {
  const s = useStore();
  const [f, setF] = React.useState<ProjectEvent | null>(ev);
  const [err, setErr] = React.useState<string | null>(null);
  React.useEffect(() => { setF(ev); setErr(null); }, [ev]);
  if (!f) return null;
  const isNew = !p.events.some((e) => e.id === f.id);
  const others = f.date ? s.projects.reduce((a, x) => a + x.events.filter((e) => e.date === f.date && !(x.id === p.id && e.id === f.id) && !e.cancelled).length, 0) : 0;
  const save = () => {
    const e = s.saveShoot(p.id, { ...f, name: f.name.trim() });
    if (e) return setErr(e);
    toast(isNew ? "Shoot added — it is on the calendar" : "Shoot updated — calendar and reminders updated");
    onClose();
  };
  return (
    <Modal open={!!ev} onClose={onClose} title={isNew ? `Add shoot — ${p.clientName}` : `Edit ${f.name}`} width={520}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} disabled={!f.date || !f.name.trim()}>{isNew ? "Add shoot" : "Save"}</Button></>}>
      <div className="space-y-4">
        <Field label="Shoot type" required>
          <Input list="shoot-types" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Wedding, Reception, Baby shoot" />
          <datalist id="shoot-types">{[...s.eventTypes.map((e) => e.name), "Reception", "Haldi", "Engagement", "Photo shoot", "Baby shoot"].map((n) => <option key={n} value={n} />)}</datalist>
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Date" required className="sm:col-span-1"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Start"><Input type="time" value={f.callTime ?? ""} onChange={(e) => setF({ ...f, callTime: e.target.value })} /></Field>
          <Field label="End" error={f.callTime && f.endTime && f.endTime <= f.callTime ? "After start" : null}><Input type="time" value={f.endTime ?? ""} onChange={(e) => setF({ ...f, endTime: e.target.value })} /></Field>
        </div>
        {f.date && f.date < TODAY && <InfoBar tone="warn">This date is in the past.</InfoBar>}
        {others > 0 && <InfoBar tone="neutral">{dShort(f.date)} already has {others} other shoot{others > 1 ? "s" : ""}. That&apos;s fine — the time decides who is free.</InfoBar>}
        <Field label="Place"><Input icon={<MapPin size={15} />} value={f.venue ?? ""} onChange={(e) => setF({ ...f, venue: e.target.value })} placeholder="Mahal / venue, city" /></Field>
        <Field label="Google Maps link" helper="Sent in the WhatsApp reminder."><Input value={f.mapUrl ?? ""} onChange={(e) => setF({ ...f, mapUrl: e.target.value })} placeholder="https://maps.app.goo.gl/…" /></Field>
        {err && <InfoBar tone="bad">{err}</InfoBar>}
      </div>
    </Modal>
  );
}

function MemberPicker({ p, target, onClose }: { p: Project; target: { ev: ProjectEvent; slotId: string; roleId: string } | null; onClose: () => void }) {
  const s = useStore();
  const [all, setAll] = React.useState(false);
  React.useEffect(() => setAll(false), [target]);
  if (!target) return null;
  const ev = p.events.find((e) => e.id === target.ev.id) ?? target.ev;
  const role = s.crewRoles.find((r) => r.id === target.roleId);
  const crew = s.members.filter((m) => m.status === "active" && m.isCrew && (all || m.crewRoleIds.includes(target.roleId)));
  const rows = crew.map((m) => ({ m, av: availability(s, m.id, p.id, ev), here: ev.slots.some((x) => x.memberId === m.id && x.id !== target.slotId) }))
    .sort((a, b) => ["green", "amber", "grey", "red"].indexOf(a.av.tone) - ["green", "amber", "grey", "red"].indexOf(b.av.tone));
  return (
    <Modal open onClose={onClose} title={`${role?.name} — ${ev.name}, ${dShort(ev.date)}${ev.callTime ? ` ${ev.callTime}` : ""}`} width={520}>
      <div className="mb-3 flex flex-wrap gap-3 text-[11.5px] text-muted">
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-ok" />Free</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-warn" />Other shoot same day, different time</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-bad" />Busy at this time</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-muted" />Leave</span>
      </div>
      <div className="space-y-1.5">
        {rows.length === 0 && <p className="py-6 text-center text-sm text-muted">No active team member has this role.</p>}
        {rows.map(({ m, av, here }) => {
          const blocked = av.tone === "red" || av.tone === "grey" || here;
          return (
            <button key={m.id} disabled={blocked} onClick={() => { const e = s.assignSlot(p.id, ev.id, target.slotId, m.id); if (e) return toast(e, "bad"); toast(`${m.name} assigned — WhatsApp sent`); onClose(); }}
              className={cn("flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left", blocked ? "cursor-not-allowed border-line opacity-60" : "border-line hover:border-brand hover:bg-brand-soft/40")}>
              <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", TONE[av.tone])} />
              <Avatar name={m.name} size={32} />
              <div className="min-w-0 flex-1"><div className="text-sm font-medium">{m.name}{m.external ? <span className="ml-1 text-xs font-normal text-muted">freelancer</span> : null}</div>
                <div className={cn("truncate text-[11.5px]", av.tone === "red" ? "text-bad" : "text-muted")}>{here ? "Already on this shoot" : av.note}</div></div>
              <span className="text-[11px] text-muted">{m.roleLabel}</span>
            </button>
          );
        })}
      </div>
      <button className="mt-3 text-[12.5px] font-medium text-brand" onClick={() => setAll((x) => !x)}>{all ? "Show only people with this role" : "Show all crew"}</button>
    </Modal>
  );
}

export function AllocateModal({ p, ev, onClose }: { p: Project; ev: ProjectEvent | null; onClose: () => void }) {
  const s = useStore();
  const [f, setF] = React.useState({ deliverable: "", title: "", editorId: "", due: "" });
  React.useEffect(() => { if (ev) setF({ deliverable: p.deliverables[0]?.id ?? "custom", title: "", editorId: "", due: addDays(ev.date, 14) }); }, [ev, p.deliverables]);
  if (!ev) return null;
  const d = p.deliverables.find((x) => x.id === f.deliverable);
  const title = d ? d.name : f.title.trim();
  const editors = s.members.filter((m) => m.isEditor && m.status === "active");
  const load = (id: string) => s.tasks.filter((t) => t.editorId === id && !["done", "upcoming"].includes(t.status)).length;
  return (
    <Modal open onClose={onClose} title={`Allocate editor — ${ev.name}`} width={480}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!title || !f.editorId || !f.due} onClick={() => {
        s.allocateEditor({ projectId: p.id, eventId: ev.id, title, kind: (d?.kind ?? "photo") as DeliverableKind, editorId: f.editorId, due: f.due, units: d?.units, unitLabel: d?.unitLabel });
        toast("Editor allocated — footage reaches them the day after the shoot"); onClose();
      }}>Allocate</Button></>}>
      <div className="space-y-4">
        <Field label="What to edit" required>
          <Select value={f.deliverable} onChange={(e) => setF({ ...f, deliverable: e.target.value })}>
            {p.deliverables.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            <option value="custom">Other…</option>
          </Select>
        </Field>
        {f.deliverable === "custom" && <Field label="Name" required><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Highlight reel" /></Field>}
        <Field label="Editor" required helper="Number = tasks they are working on now.">
          <Select value={f.editorId} onChange={(e) => setF({ ...f, editorId: e.target.value })}>
            <option value="">Choose editor…</option>
            {editors.map((m) => <option key={m.id} value={m.id}>{m.name} — {m.roleLabel} ({load(m.id)} active)</option>)}
          </Select>
        </Field>
        <Field label="Due date" required><Input type="date" min={ev.date} value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></Field>
        <InfoBar tone="soft">The day after the shoot ({dShort(addDays(ev.date, 1))}) at {s.business.footageHandoffTime ?? "09:00"}, the footage link goes to this editor on WhatsApp and the task moves to <b>To edit</b>.</InfoBar>
      </div>
    </Modal>
  );
}

function FootageModal({ p, ev, onClose }: { p: Project; ev: ProjectEvent | null; onClose: () => void }) {
  const s = useStore();
  const [f, setF] = React.useState({ memberId: "", link: "" });
  React.useEffect(() => { if (ev) setF({ memberId: ev.slots.find((x) => x.memberId)?.memberId ?? s.session.memberId ?? "", link: "" }); }, [ev]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ev) return null;
  const links = f.link.split(/\s+/).filter(Boolean);
  const bad = links.find((l) => !DRIVE_RE.test(l));
  return (
    <Modal open onClose={onClose} title={`Footage — ${ev.name}`} width={480}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!links.length || !!bad || !f.memberId} onClick={() => {
        s.submitHandover({ projectId: p.id, eventId: ev.id, memberId: f.memberId, mode: "drive", link: links.join(" ") }); toast("Footage link saved"); onClose();
      }}>Save</Button></>}>
      <div className="space-y-4">
        <Field label="Shot by"><Select value={f.memberId} onChange={(e) => setF({ ...f, memberId: e.target.value })}>{[...new Set([...ev.slots.map((x) => x.memberId).filter(Boolean) as string[], s.session.memberId ?? ""])].filter(Boolean).map((id) => <option key={id} value={id}>{s.members.find((m) => m.id === id)?.name}</option>)}</Select></Field>
        <Field label="Google Drive folder link(s)" required error={bad ? "Only Google Drive links (https://drive.google.com/…)" : null} helper="One per camera if needed — separate with a space.">
          <Input value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} placeholder="https://drive.google.com/drive/folders/…" />
        </Field>
      </div>
    </Modal>
  );
}
