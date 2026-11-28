// One sales flow: Lead → Proposal → Advance → Booked (Project). Every client is exactly ONE "deal" in exactly ONE stage.
// The stage is worked out from the real data, so Leads, Proposals and Advance can never disagree.
import { price } from "./pricing";
import { TODAY } from "./format";
import type { Advance, Lead, Project, Proposal } from "./types";

export type Stage = "lead" | "proposal" | "advance" | "lost";

export interface Deal {
  key: string;
  stage: Stage;
  name: string;
  phone?: string;
  lead?: Lead;
  proposal?: Proposal;
  project?: Project;
  shootDate?: string;
  total: number;
  advance?: Advance;
  booked: boolean;       // a project exists
  expired: boolean;      // proposal validity passed (not booked)
  late: boolean;         // advance pending and the promised date is over
  readyToBook: boolean;  // advance is paid but the project is not created yet
  sortAt: string;
}

const first = (dates: (string | undefined)[]) => dates.filter((d): d is string => !!d).sort()[0];

export function buildDeals(leads: Lead[], proposals: Proposal[], projects: Project[]): Deal[] {
  const out: Deal[] = [];
  const proposalLeadIds = new Set(proposals.map((p) => p.leadId).filter(Boolean));
  const proposalProjectIds = new Set(proposals.map((p) => p.projectId).filter(Boolean));

  for (const p of proposals) {
    const project = projects.find((x) => x.id === p.projectId);
    if (project && project.state === "archived") continue;
    const adv = project?.advance ?? p.advance;
    const expired = !project && (p.status === "expired" || (!!p.validUntil && p.validUntil < TODAY));
    const late = adv.status === "pending" && adv.amount > 0 && !!adv.expectedDate && adv.expectedDate < TODAY;
    const total = project?.budget ?? price(p).grandTotal;
    let stage: Stage;
    if (p.lostAt && !project) stage = "lost";
    else if (project) stage = adv.status === "pending" && adv.amount > 0 ? "advance" : "proposal"; // booked + paid → leaves the pipeline
    else if (expired) stage = "proposal";
    else if (adv.amount > 0) stage = "advance";
    else stage = "proposal";
    if (project && stage === "proposal") continue; // fully done → lives in Projects
    out.push({
      key: p.id, stage, name: p.clientName, phone: p.clientPhone, proposal: p, project, lead: leads.find((l) => l.id === p.leadId),
      shootDate: first((project?.events ?? p.events).map((e) => e.date)), total, advance: adv, booked: !!project, expired, late,
      readyToBook: !project && !expired && !p.lostAt && adv.status === "paid" && adv.amount > 0, sortAt: p.createdAt,
    });
  }
  for (const l of leads) {
    if (proposalLeadIds.has(l.id)) continue; // already shown through its proposal
    out.push({
      key: l.id, stage: l.status === "lost" ? "lost" : "lead", name: l.name, phone: l.phone, lead: l, shootDate: first(l.events.map((e) => e.date)),
      total: 0, booked: false, expired: false, late: false, readyToBook: false, sortAt: l.createdAt,
    });
  }
  for (const pr of projects) { // projects created without a proposal but with a pending advance
    if (pr.state === "archived" || proposalProjectIds.has(pr.id) || !pr.advance || pr.advance.amount <= 0 || pr.advance.status !== "pending") continue;
    out.push({
      key: pr.id, stage: "advance", name: pr.clientName, phone: pr.clientPhone, project: pr, shootDate: first(pr.events.map((e) => e.date)), total: pr.budget, advance: pr.advance,
      booked: true, expired: false, late: !!pr.advance.expectedDate && pr.advance.expectedDate < TODAY, readyToBook: false, sortAt: pr.number,
    });
  }
  return out;
}

export const STAGES: { id: Stage; label: string; help: string }[] = [
  { id: "lead", label: "Leads", help: "Enquiries you are calling" },
  { id: "proposal", label: "Proposals", help: "Quote sent, waiting for a yes" },
  { id: "advance", label: "Advance", help: "Client said yes — advance to collect" },
  { id: "lost", label: "Lost", help: "Said no" },
];

/** Where a deal sits on the 4-step line (0 Lead · 1 Proposal · 2 Advance · 3 Booked). */
export const stepOf = (d: Deal): number => (d.booked ? 3 : d.stage === "advance" ? 2 : d.stage === "proposal" ? 1 : 0);
