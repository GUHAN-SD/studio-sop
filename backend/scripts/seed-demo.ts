// Fills an empty database with a demo studio so you can click around.   npm run seed:demo
import { initDb, closeDb } from "../src/db/connection.js";
import { listPlans } from "../src/db/repo.js";
import { createStudio } from "../src/services/auth.js";
import { systemCtx } from "../src/services/ctx.js";
import * as T from "../src/services/team.js";
import * as S from "../src/services/sales.js";
import * as P from "../src/services/projects.js";
import { addDays } from "../src/lib/dates.js";
import { today } from "../src/lib/clock.js";

await initDb(); await listPlans();
const EMAIL = "demo@studio.test", PASSWORD = "Demo@1234";
try {
  const { studio, userId } = await createStudio({ studioName: "Colour Cube Media", ownerName: "Monika", email: EMAIL, phone: "9876500000", password: PASSWORD }, { planId: "pro", trialDays: 365 });
  const c = await systemCtx(studio.id, "Demo");
  c.user = { ...c.user, id: userId };
  const crew = async (name: string, phone: string, role: string, label: string) =>
    (await T.addMember(c, { name, phone, type: "production", isCrew: true, isEditor: false, roleLabel: label, crewRoleIds: [role], capacity: 1 })).member;
  const roles = await c.docs.list<{ id: string; name: string }>("crewRoles");
  const rid = (n: string) => roles.find((r) => r.name.toLowerCase().includes(n))?.id ?? roles[0].id;
  const photog = await crew("Arun", "9876500001", rid("candid"), "Candid photographer");
  const video = await crew("Bala", "9876500002", rid("video"), "Videographer");
  const editor = (await T.addMember(c, { name: "Divya", phone: "9876500003", type: "production", isCrew: false, isEditor: true, roleLabel: "Editor", crewRoleIds: [], capacity: 3 })).member;

  for (const [n, ph, occ] of [["Karthik & Priya", "9840011111", "Wedding"], ["Suresh", "9840022222", "Birthday"], ["Meena", "9840033333", "Engagement"]] as const) {
    await S.createLead(c, { name: n, phone: ph, occasion: occ, budget: "1l_2l", source: "Instagram", events: [{ name: occ, date: addDays(today(), 20) }] });
  }
  const lead = (await S.listLeads(c))[2]; // first created = Karthik & Priya (newest first)
  const { proposalId } = await S.setLeadStatus(c, lead.id, "proposal");
  const pr = await S.proposalDetail(c, proposalId!);
  await S.saveProposal(c, { ...pr, events: pr.events.map((e) => ({ ...e, date: addDays(today(), 20), crew: [{ roleId: rid("candid"), qty: 1, rateType: "full", rate: 12000 }, { roleId: rid("video"), qty: 1, rateType: "full", rate: 15000 }] })), clientPhone: lead.phone }, proposalId);
  await S.sendProposal(c, proposalId!);
  await S.setAdvance(c, proposalId!, { amount: 15000, status: "paid", mode: "UPI", reference: "DEMO-UPI-1" });
  const { projectId } = await S.bookProposal(c, proposalId!);
  const proj = await P.projectDetail(c, projectId);
  const ev = proj.events[0];
  await P.assignSlot(c, projectId, ev.id, ev.slots[0].id, photog.id);
  await P.assignSlot(c, projectId, ev.id, ev.slots[1].id, video.id);
  void editor;
  console.log(`\nDemo studio ready.\n  Login : ${EMAIL}\n  Pass  : ${PASSWORD}\n  Plan  : Pro (automatic WhatsApp unlocked), reminders in mock mode.\n`);
} catch (e) {
  console.error("Seed failed:", e instanceof Error ? e.message : e);
  process.exit(1);
}
await closeDb();
