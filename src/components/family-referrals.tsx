"use client";
import * as React from "react";
import { useStore, projectMoney } from "@/lib/store";
import { rupee } from "@/lib/format";
import { useCanSeeCosts } from "@/lib/session";
import { Card, CardHeader } from "@/components/ui";

/** Ch 3.1 "Family & referrals": who referred this client, and who they brought in (the referral chain). */
export function FamilyReferrals({ leadId }: { leadId?: string }) {
  const s = useStore();
  const showMoney = useCanSeeCosts();
  const lead = s.leads.find((l) => l.id === leadId);
  if (!lead) return null;
  // upward chain: referred by → their referrer → ...
  const chain: { name: string; id?: string }[] = [];
  let cur = lead; const seen = new Set<string>([lead.id]);
  while (cur.referredByLeadId && !seen.has(cur.referredByLeadId)) {
    const up = s.leads.find((l) => l.id === cur.referredByLeadId);
    if (!up) break;
    chain.unshift({ name: up.name, id: up.id }); seen.add(up.id); cur = up;
  }
  const children = s.leads.filter((l) => l.referredByLeadId === lead.id);
  if (!chain.length && !children.length && !lead.referredBy) return null;
  const bookedValue = (id: string) => s.projects.filter((p) => p.leadId === id && p.stage !== "cancelled").reduce((a, p) => a + projectMoney(s, p).budget, 0);
  const total = children.reduce((a, c) => a + bookedValue(c.id), 0);
  return (
    <Card>
      <CardHeader title="Family & referrals" subtitle="Referral chain for this client" />
      <div className="space-y-2 px-5 pb-5 text-sm">
        {(chain.length > 0 || lead.referredBy) && (
          <div><span className="text-muted">Referred by: </span>{chain.length ? [...chain.map((c) => c.name), lead.name].join(" → ") : lead.referredBy}</div>
        )}
        {children.length > 0 && (
          <>
            <div className="text-muted">Brought in {children.length} {children.length === 1 ? "client" : "clients"}{showMoney && total > 0 ? ` · ${rupee(total)} booked` : ""} — a good one to thank or reward.</div>
            {children.map((c) => (
              <div key={c.id} className="flex justify-between border-t border-line py-1.5"><span>{c.name} <span className="text-xs text-muted">· {c.occasion}</span></span><span className="text-xs text-muted">{s.projects.some((p) => p.leadId === c.id) ? "Booked" : c.status === "lost" ? "Rejected" : "Open"}</span></div>
            ))}
          </>
        )}
      </div>
    </Card>
  );
}
