// Seeds 5 realistic demo records across ALL main sections in the Neon database
import { initDb, closeDb, run, row } from "../src/db/connection.js";
import { listPlans, userRowByEmail, getStudio } from "../src/db/repo.js";
import { createStudio } from "../src/services/auth.js";
import { systemCtx } from "../src/services/ctx.js";
import { today } from "../src/lib/clock.js";
import { addDays } from "../src/lib/dates.js";
import type { Lead, Proposal, Project, Payment, Task, Expense, Handover, Member } from "../src/domain/types.js";

await initDb();
await listPlans();

const EMAIL = "demo@studio.test";
const PASSWORD = "Demo@1234";

let studioId: string;
const existingUser = await userRowByEmail(EMAIL);
if (existingUser) {
  studioId = existingUser.studio_id;
  console.log(`Using existing studio ID: ${studioId}`);
} else {
  const { studio } = await createStudio(
    { studioName: "Colour Cube Media", ownerName: "Monika", email: EMAIL, phone: "9876500000", password: PASSWORD },
    { planId: "pro", trialDays: 365 }
  );
  studioId = studio.id;
  console.log(`Created new studio ID: ${studioId}`);
}

const c = await systemCtx(studioId, "Seed5All");
const t = today();

// ---------------- 1. MEMBERS (5) ----------------
const members: Member[] = [
  { id: "m_monika", name: "Monika (Owner)", phone: "9876500000", email: EMAIL, type: "owner", isCrew: false, isEditor: false, roleLabel: "Owner / Director", status: "active", crewRoleIds: [], capacity: 1 },
  { id: "m_arun", name: "Arun Kumar", phone: "9876500001", email: "arun.candid@gmail.com", type: "production", isCrew: true, isEditor: false, roleLabel: "Lead Candid Photographer", status: "active", crewRoleIds: ["cr_tp"], capacity: 1, payoutFull: 12000, payoutSingle: 7000 },
  { id: "m_bala", name: "Bala Murugan", phone: "9876500002", email: "bala.video@gmail.com", type: "production", isCrew: true, isEditor: false, roleLabel: "Traditional Videographer", status: "active", crewRoleIds: ["cr_tv"], capacity: 1, payoutFull: 10000, payoutSingle: 6000 },
  { id: "m_karthik", name: "Karthik Raja", phone: "9876500003", email: "karthik.drone@gmail.com", type: "production", isCrew: true, isEditor: false, roleLabel: "Cinematographer & Drone Pilot", status: "active", crewRoleIds: ["cr_dr", "cr_cp"], capacity: 1, payoutFull: 15000, payoutSingle: 9000 },
  { id: "m_divya", name: "Divya Ramesh", phone: "9876500004", email: "divya.editor@gmail.com", type: "production", isCrew: false, isEditor: true, roleLabel: "Senior Video Editor", status: "active", crewRoleIds: [], capacity: 3 },
  { id: "m_priya", name: "Priya Senthil", phone: "9876500005", email: "priya.album@gmail.com", type: "production", isCrew: false, isEditor: true, roleLabel: "Album Designer & Colorist", status: "active", crewRoleIds: [], capacity: 3 },
];
for (const m of members) await c.docs.put("members", m);

// ---------------- 2. LEADS (5) ----------------
const leads: Lead[] = [
  {
    id: "l_1",
    name: "Siddharth & Ananya",
    phone: "+919840111001",
    email: "ananya.sid@gmail.com",
    occasion: "Wedding & Reception",
    budget: "2l_plus",
    source: "Instagram",
    status: "new",
    createdAt: new Date().toISOString(),
    address: "Anna Nagar, Chennai",
    notes: "Requires drone coverage and candid highlight teaser",
    events: [{ id: "le_1", name: "Wedding", date: addDays(t, 25), venue: "Mayor Ramanathan Hall, Chennai" }],
  },
  {
    id: "l_2",
    name: "Deepak & Keerthi",
    phone: "+919840111002",
    email: "deepak.k@gmail.com",
    occasion: "Pre-wedding Shoot",
    budget: "50k_1l",
    source: "Referral",
    status: "contacted",
    createdAt: addDays(t, -2) + "T10:30:00.000Z",
    followUpAt: addDays(t, 2),
    address: "Coimbatore",
    notes: "Client called, wants outdoor shoot at Ooty / Kodaikanal",
    events: [{ id: "le_2", name: "Outdoor Pre-wedding", date: addDays(t, 18), venue: "Botanical Garden, Ooty" }],
  },
  {
    id: "l_3",
    name: "Ramesh Textiles Ltd",
    phone: "+919840111003",
    email: "events@rameshtextiles.in",
    occasion: "Corporate Event & Product Shoot",
    budget: "1l_2l",
    source: "Google",
    status: "not_attended",
    createdAt: addDays(t, -1) + "T14:15:00.000Z",
    address: "Tiruppur",
    notes: "Enquiry submitted on website form, need to call back",
    events: [{ id: "le_3", name: "Annual Day Gala", date: addDays(t, 30), venue: "Tiruppur Club" }],
  },
  {
    id: "l_4",
    name: "Vignesh & Harini",
    phone: "+919840111004",
    email: "harini.vicky@weddingdemo.com",
    occasion: "Wedding",
    budget: "1l_2l",
    source: "Instagram",
    status: "proposal",
    createdAt: addDays(t, -4) + "T11:00:00.000Z",
    address: "Erode",
    notes: "Waiting for client advance to confirm booking",
    events: [{ id: "le_4", name: "Muhurtham & Reception", date: addDays(t, 15), venue: "Sri Mahal, Erode" }],
  },
  {
    id: "l_5",
    name: "Gokul & Nandhini",
    phone: "+919840111005",
    email: "gokul.n@gmail.com",
    occasion: "Engagement",
    budget: "under_50k",
    source: "Facebook",
    status: "lost",
    createdAt: addDays(t, -10) + "T09:00:00.000Z",
    lostAt: addDays(t, -3) + "T12:00:00.000Z",
    lostReason: "Price negotiation / Chose local photographer",
    address: "Salem",
    events: [{ id: "le_5", name: "Engagement Ceremony", date: addDays(t, 12), venue: "Salem" }],
  },
];
for (const l of leads) await c.docs.put("leads", l);

// ---------------- 3. PROPOSALS (5) ----------------
const proposals: Proposal[] = [
  {
    id: "pr_1",
    number: "PR-2026-0001",
    token: "tk_vignesh_harini_2026",
    leadId: "l_4",
    clientName: "Vignesh & Harini",
    clientPhone: "+919840111004",
    clientEmail: "harini.vicky@weddingdemo.com",
    notes: "Quoted package with 2 photo + 2 video + Drone",
    markupPct: 15,
    discount: 5000,
    totalOverride: 135000,
    gstPct: 18,
    advancePct: 30,
    expiryDays: 14,
    terms: "30% Advance to confirm date. 50% on first shoot day. 20% on final files delivery.",
    status: "sent",
    createdAt: addDays(t, -3) + "T11:00:00.000Z",
    sentAt: addDays(t, -3) + "T11:30:00.000Z",
    validUntil: addDays(t, 11),
    version: 1,
    advance: { amount: 40500, status: "pending", expectedDate: addDays(t, 3) },
    deliverables: [],
    events: [{ id: "pe_1", name: "Muhurtham & Reception", date: addDays(t, 15), venue: "Sri Mahal, Erode", crew: [] }],
  },
  {
    id: "pr_2",
    number: "PR-2026-0002",
    token: "tk_arun_keerthana_2026",
    clientName: "Arun & Keerthana",
    clientPhone: "+919843210011",
    clientEmail: "keerthana.arun@gmail.com",
    notes: "Traditional + Candid Wedding Coverage",
    markupPct: 20,
    discount: 0,
    totalOverride: 185000,
    gstPct: 18,
    advancePct: 30,
    expiryDays: 14,
    terms: "30% Advance. 50% on shoot day. Balance on album approval.",
    status: "booked",
    createdAt: addDays(t, -15) + "T10:00:00.000Z",
    sentAt: addDays(t, -14) + "T12:00:00.000Z",
    acceptedName: "Keerthana Arun",
    acceptedAt: addDays(t, -12) + "T18:00:00.000Z",
    bookedAt: addDays(t, -12) + "T18:00:00.000Z",
    validUntil: addDays(t, 5),
    projectId: "p_1",
    version: 1,
    advance: { amount: 55000, status: "paid", paidDate: addDays(t, -12), mode: "UPI", reference: "UPI-UTR-99124" },
    deliverables: [],
    events: [{ id: "pe_2", name: "Grand Wedding & Reception", date: addDays(t, 10), venue: "Kongu Kalyana Mandapam, Erode", crew: [] }],
  },
  {
    id: "pr_3",
    number: "PR-2026-0003",
    token: "tk_suresh_divya_2026",
    clientName: "Suresh & Divya",
    clientPhone: "+919843210022",
    clientEmail: "suresh.divya@gmail.com",
    notes: "Reception + Muhurtham Package",
    markupPct: 15,
    discount: 0,
    totalOverride: 95000,
    gstPct: 18,
    advancePct: 30,
    expiryDays: 14,
    terms: "30% advance to confirm.",
    status: "booked",
    createdAt: addDays(t, -25) + "T09:00:00.000Z",
    sentAt: addDays(t, -24) + "T10:00:00.000Z",
    acceptedName: "Suresh Kumar",
    acceptedAt: addDays(t, -22) + "T11:00:00.000Z",
    bookedAt: addDays(t, -22) + "T11:00:00.000Z",
    validUntil: addDays(t, -10),
    projectId: "p_2",
    version: 1,
    advance: { amount: 28500, status: "paid", paidDate: addDays(t, -22), mode: "Bank transfer", reference: "NEFT-88310" },
    deliverables: [],
    events: [{ id: "pe_3", name: "Reception", date: addDays(t, -5), venue: "Sakthi Mahal, Salem", crew: [] }],
  },
  {
    id: "pr_4",
    number: "PR-2026-0004",
    token: "tk_praveen_sowmya_2026",
    clientName: "Praveen & Sowmya",
    clientPhone: "+919843210077",
    clientEmail: "praveen.sowmya@gmail.com",
    notes: "Pre-wedding Ooty Outdoor",
    markupPct: 10,
    discount: 2000,
    totalOverride: 48000,
    gstPct: 18,
    advancePct: 35,
    expiryDays: 10,
    terms: "Advance to reserve date.",
    status: "draft",
    createdAt: addDays(t, -1) + "T16:00:00.000Z",
    version: 1,
    advance: { amount: 16800, status: "pending" },
    deliverables: [],
    events: [{ id: "pe_4", name: "Pre-wedding shoot", date: addDays(t, 22), venue: "Ooty Tea Estate", crew: [] }],
  },
  {
    id: "pr_5",
    number: "PR-2026-0005",
    token: "tk_lakshmi_narayanan_2026",
    clientName: "Lakshmi Narayanan",
    clientPhone: "+919843210066",
    notes: "Puberty Ceremony coverage",
    markupPct: 10,
    discount: 0,
    totalOverride: 35000,
    gstPct: 18,
    advancePct: 30,
    expiryDays: 7,
    terms: "Validity 7 days.",
    status: "expired",
    createdAt: addDays(t, -15) + "T11:00:00.000Z",
    sentAt: addDays(t, -15) + "T11:30:00.000Z",
    validUntil: addDays(t, -8),
    version: 1,
    advance: { amount: 10500, status: "pending" },
    deliverables: [],
    events: [{ id: "pe_5", name: "Manjal Neerattu Vizha", date: addDays(t, -2), venue: "Gobi Arts Hall", crew: [] }],
  },
];
for (const p of proposals) await c.docs.put("proposals", p);

// ---------------- 4. PROJECTS (5) ----------------
const projects: Project[] = [
  {
    id: "p_1",
    number: "CCM-2026-0001",
    proposalId: "pr_2",
    clientName: "Arun & Keerthana",
    clientPhone: "+919843210011",
    clientEmail: "keerthana.arun@gmail.com",
    stage: "in_progress",
    budget: 185000,
    finalDue: "after_editing",
    state: "active",
    equipment: [{ id: "eq_1", name: "Sony A7 IV", qty: 2 }, { id: "eq_2", name: "DJI Mavic 3 Drone", qty: 1 }],
    contract: { status: "signed", link: "https://drive.google.com/contract-arun" },
    changes: [],
    deliverables: [
      { id: "del_1", name: "Cinematic Highlight Video (3-5 min)", kind: "highlight", units: 1, unitLabel: "Film" },
      { id: "del_2", name: "Traditional Full Video (Muhurtham)", kind: "video", units: 2, unitLabel: "Event" },
      { id: "del_3", name: "Photobook Album (2 x 40 sheets)", kind: "album", units: 40, unitLabel: "Sheet" },
    ],
    events: [
      {
        id: "ev_1a",
        name: "Nalangu & Sangeet",
        date: addDays(t, 9),
        callTime: "17:00",
        venue: "Sri Mahal, Erode",
        slots: [
          { id: "sl_1", roleId: "cr_tp", memberId: "m_arun", status: "accepted", payout: 7000, advance: 2000, paid: true },
          { id: "sl_2", roleId: "cr_tv", memberId: "m_bala", status: "accepted", payout: 6000, advance: 1500, paid: true },
        ],
      },
      {
        id: "ev_1b",
        name: "Muhurtham & Reception",
        date: addDays(t, 10),
        callTime: "05:00",
        venue: "Kongu Kalyana Mandapam, Erode",
        slots: [
          { id: "sl_3", roleId: "cr_tp", memberId: "m_arun", status: "accepted", payout: 12000, advance: 3000, paid: true },
          { id: "sl_4", roleId: "cr_tv", memberId: "m_bala", status: "accepted", payout: 10000, advance: 2500, paid: true },
          { id: "sl_5", roleId: "cr_dr", memberId: "m_karthik", status: "accepted", payout: 15000, advance: 4000, paid: true },
        ],
      },
    ],
    schedule: [
      { id: "sc_1", label: "Advance Payment", amount: 55000, due: addDays(t, -12), status: "paid" },
      { id: "sc_2", label: "Shoot Day Mid Payment", amount: 90000, due: addDays(t, 9), status: "due" },
      { id: "sc_3", label: "Final Balance", amount: 40000, due: addDays(t, 40), status: "due" },
    ],
    steps: [
      { id: "st_1", label: "Booking confirmed", date: addDays(t, -12), done: true },
      { id: "st_2", label: "Crew assigned", date: addDays(t, -8), done: true },
      { id: "st_3", label: "Shoot day", date: addDays(t, 9), done: false },
      { id: "st_4", label: "Post production", done: false },
      { id: "st_5", label: "Delivery", done: false },
    ],
    physical: [{ id: "ph_1", item: "2 Premium Acrylic Albums 12x36", status: "pending" }],
  },
  {
    id: "p_2",
    number: "CCM-2026-0002",
    proposalId: "pr_3",
    clientName: "Suresh & Divya",
    clientPhone: "+919843210022",
    clientEmail: "suresh.divya@gmail.com",
    stage: "post",
    budget: 95000,
    finalDue: "after_editing",
    state: "active",
    equipment: [],
    contract: { status: "signed", link: "" },
    changes: [],
    deliverables: [
      { id: "del_4", name: "Colour grading all photos (600 photos)", kind: "photo", units: 6, unitLabel: "Batch" },
      { id: "del_5", name: "Reception video highlight", kind: "highlight", units: 1, unitLabel: "Film" },
    ],
    events: [
      {
        id: "ev_2",
        name: "Grand Reception",
        date: addDays(t, -5),
        callTime: "18:00",
        venue: "Sakthi Mahal, Salem",
        slots: [
          { id: "sl_6", roleId: "cr_tp", memberId: "m_arun", status: "accepted", payout: 8000, advance: 0, paid: true },
          { id: "sl_7", roleId: "cr_tv", memberId: "m_bala", status: "accepted", payout: 7000, advance: 0, paid: true },
        ],
      },
    ],
    schedule: [
      { id: "sc_4", label: "Advance", amount: 28500, due: addDays(t, -22), status: "paid" },
      { id: "sc_5", label: "Shoot Day Mid Payment", amount: 40000, due: addDays(t, -5), status: "paid" },
      { id: "sc_6", label: "Final Balance", amount: 26500, due: addDays(t, 15), status: "due" },
    ],
    steps: [
      { id: "st_6", label: "Shoot completed", date: addDays(t, -5), done: true },
      { id: "st_7", label: "Data handover received", date: addDays(t, -4), done: true },
      { id: "st_8", label: "Editing in progress", date: addDays(t, -2), done: true },
    ],
    physical: [],
  },
  {
    id: "p_3",
    number: "CCM-2026-0003",
    clientName: "Ramya Senthil (Aadhya 1st Birthday)",
    clientPhone: "+919843210033",
    stage: "delivered",
    budget: 35000,
    finalDue: "shoot_day",
    state: "completed",
    completedAt: addDays(t, -1) + "T16:00:00.000Z",
    equipment: [],
    contract: { status: "signed", link: "" },
    changes: [],
    deliverables: [{ id: "del_6", name: "Photo edits + mini video", kind: "highlight", units: 1, unitLabel: "Film" }],
    events: [
      {
        id: "ev_3",
        name: "First Birthday Celebration",
        date: addDays(t, -18),
        venue: "Hotel Rathna Residency, Erode",
        slots: [{ id: "sl_8", roleId: "cr_tp", memberId: "m_arun", status: "accepted", payout: 5000, advance: 0, paid: true }],
      },
    ],
    schedule: [
      { id: "sc_7", label: "Advance", amount: 15000, due: addDays(t, -25), status: "paid" },
      { id: "sc_8", label: "Final", amount: 20000, due: addDays(t, -18), status: "paid" },
    ],
    steps: [
      { id: "st_9", label: "Shoot done", done: true },
      { id: "st_10", label: "Delivered", done: true },
    ],
    physical: [{ id: "ph_2", item: "Mini album (10x15)", status: "handed" }],
  },
  {
    id: "p_4",
    number: "CCM-2026-0004",
    clientName: "Karthik & Priya",
    clientPhone: "+919843210201",
    stage: "booked",
    budget: 85000,
    finalDue: "after_editing",
    state: "active",
    equipment: [],
    contract: { status: "sent", link: "" },
    changes: [],
    deliverables: [{ id: "del_7", name: "Traditional video & photos", kind: "video", units: 1, unitLabel: "Event" }],
    events: [
      {
        id: "ev_4",
        name: "Wedding",
        date: addDays(t, 20),
        venue: "Sri Mahal, Erode",
        slots: [
          { id: "sl_9", roleId: "cr_tp", memberId: "m_arun", status: "accepted", payout: 9000, advance: 2000, paid: true },
          { id: "sl_10", roleId: "cr_tv", memberId: "m_bala", status: "accepted", payout: 8000, advance: 2000, paid: true },
        ],
      },
    ],
    schedule: [{ id: "sc_9", label: "Advance", amount: 25000, due: addDays(t, -3), status: "paid" }],
    steps: [{ id: "st_11", label: "Booked", done: true }],
    physical: [],
  },
  {
    id: "p_5",
    number: "CCM-2026-0005",
    clientName: "Meena Kumari (Baby Shoot)",
    clientPhone: "+919843210088",
    stage: "booked",
    budget: 25000,
    finalDue: "after_shoot",
    state: "active",
    equipment: [],
    contract: { status: "not_started", link: "" },
    changes: [],
    deliverables: [{ id: "del_8", name: "Baby portraits retouch", kind: "retouch", units: 25, unitLabel: "Photo" }],
    events: [
      {
        id: "ev_5",
        name: "Valaikappu / Baby Shower",
        date: addDays(t, 14),
        venue: "Perundurai Home",
        slots: [{ id: "sl_11", roleId: "cr_tp", memberId: "m_arun", status: "accepted", payout: 5000, advance: 1000, paid: true }],
      },
    ],
    schedule: [{ id: "sc_10", label: "Advance", amount: 8000, due: addDays(t, -2), status: "paid" }],
    steps: [{ id: "st_12", label: "Booked", done: true }],
    physical: [],
  },
];
for (const proj of projects) await c.docs.put("projects", proj);

// ---------------- 5. PAYMENTS (5) ----------------
const payments: Payment[] = [
  { id: "pay_1", projectId: "p_1", type: "advance", amount: 55000, method: "UPI", date: addDays(t, -12), reference: "UPI-99124-HDFC", notes: "Booking confirmation advance" },
  { id: "pay_2", projectId: "p_2", type: "advance", amount: 28500, method: "Bank transfer", date: addDays(t, -22), reference: "NEFT-88310-ICICI", notes: "Advance payment" },
  { id: "pay_3", projectId: "p_2", type: "partial", amount: 40000, method: "Cash", date: addDays(t, -5), reference: "CASH-REC-104", notes: "Shoot day mid payment" },
  { id: "pay_4", projectId: "p_3", type: "final", amount: 20000, method: "UPI", date: addDays(t, -18), reference: "UPI-55102-SBI", notes: "Final settlement" },
  { id: "pay_5", projectId: "p_4", type: "advance", amount: 25000, method: "UPI", date: addDays(t, -3), reference: "UPI-44012-GPAY", notes: "Booking advance received" },
];
for (const pay of payments) await c.docs.put("payments", pay);

// ---------------- 6. TASKS / POST-PRODUCTION (5) ----------------
const tasks: Task[] = [
  {
    id: "tsk_1",
    projectId: "p_2",
    deliverableId: "del_5",
    title: "Cinematic Highlight Teaser (Suresh & Divya)",
    kind: "highlight",
    editorId: "m_divya",
    status: "editing",
    start: addDays(t, -3),
    due: addDays(t, 4),
    unitsTotal: 1,
    unitLabel: "Film",
    unitsDone: [],
    approvedUnits: [],
    version: 1,
    footageLinks: ["https://drive.google.com/drive/folders/suresh-divya-raw"],
  },
  {
    id: "tsk_2",
    projectId: "p_2",
    deliverableId: "del_4",
    title: "Colour Grading & Culling 600 Photos (Suresh & Divya)",
    kind: "photo",
    editorId: "m_priya",
    status: "ready",
    start: addDays(t, -4),
    due: addDays(t, 2),
    unitsTotal: 6,
    unitLabel: "Batch",
    unitsDone: [1, 2, 3, 4, 5, 6],
    approvedUnits: [],
    outputLink: "https://drive.google.com/drive/folders/suresh-divya-color-edits",
    version: 1,
  },
  {
    id: "tsk_3",
    projectId: "p_1",
    deliverableId: "del_1",
    title: "Cinematic Wedding Film Pre-cut (Arun & Keerthana)",
    kind: "highlight",
    editorId: "m_divya",
    status: "to_edit",
    start: addDays(t, 11),
    due: addDays(t, 25),
    unitsTotal: 1,
    unitLabel: "Film",
    unitsDone: [],
    approvedUnits: [],
    version: 1,
  },
  {
    id: "tsk_4",
    projectId: "p_1",
    deliverableId: "del_3",
    title: "Luxury Album Design 40 Sheets (Arun & Keerthana)",
    kind: "album",
    editorId: "m_priya",
    status: "upcoming",
    due: addDays(t, 35),
    unitsTotal: 40,
    unitLabel: "Sheet",
    unitsDone: [],
    approvedUnits: [],
    version: 1,
  },
  {
    id: "tsk_5",
    projectId: "p_3",
    deliverableId: "del_6",
    title: "1st Birthday Highlight Film (Aadhya)",
    kind: "highlight",
    editorId: "m_divya",
    status: "done",
    start: addDays(t, -16),
    due: addDays(t, -5),
    unitsTotal: 1,
    unitLabel: "Film",
    unitsDone: [1],
    approvedUnits: [1],
    version: 2,
    outputLink: "https://drive.google.com/aadhya-final-video",
  },
];
for (const tsk of tasks) await c.docs.put("tasks", tsk);

// ---------------- 7. EXPENSES (5) ----------------
const expenses: Expense[] = [
  { id: "exp_1", projectId: "p_1", category: "Equipment Rental", amount: 3500, memberId: "m_arun", note: "Godox AD600 strobe + softbox rental", status: "approved", date: addDays(t, -2) },
  { id: "exp_2", projectId: "p_2", category: "Travel & Fuel", amount: 2400, memberId: "m_bala", note: "Innova fuel from Erode to Salem venue", status: "settled", date: addDays(t, -5) },
  { id: "exp_3", projectId: "p_2", category: "Food & Refreshments", amount: 1850, memberId: "m_arun", note: "Dinner & snacks for 4 crew members", status: "settled", date: addDays(t, -5) },
  { id: "exp_4", projectId: "p_1", category: "Props & Decor", amount: 4500, memberId: "m_karthik", note: "Smoke bombs and backdrop stands", status: "submitted", date: addDays(t, -1) },
  { id: "exp_5", projectId: null, category: "Studio Storage", amount: 6200, memberId: "m_monika", note: "Seagate 4TB Backup Plus Hard Drive", status: "approved", date: addDays(t, -10) },
];
for (const exp of expenses) await c.docs.put("expenses", exp);

// ---------------- 8. HANDOVERS (5) ----------------
const handovers: Handover[] = [
  { id: "h_1", projectId: "p_2", eventId: "ev_2", memberId: "m_arun", mode: "card", photos: 1450, videos: 0, sizeGb: 64, status: "approved", submittedAt: addDays(t, -4) + "T10:00:00.000Z" },
  { id: "h_2", projectId: "p_2", eventId: "ev_2", memberId: "m_bala", mode: "hard_disk", photos: 0, videos: 320, sizeGb: 140, status: "verified", submittedAt: addDays(t, -4) + "T11:00:00.000Z" },
  { id: "h_3", projectId: "p_3", eventId: "ev_3", memberId: "m_arun", mode: "drive", link: "https://drive.google.com/aadhya-birthday-raw", photos: 650, videos: 40, sizeGb: 35, status: "approved", submittedAt: addDays(t, -17) + "T09:30:00.000Z" },
  { id: "h_4", projectId: "p_1", eventId: "ev_1a", memberId: "m_karthik", mode: "drive", link: "https://drive.google.com/drone-4k-clips", photos: 80, videos: 65, sizeGb: 48, status: "received", submittedAt: addDays(t, -1) + "T14:00:00.000Z" },
  { id: "h_5", projectId: "p_1", eventId: "ev_1b", memberId: "m_arun", mode: "card", status: "pending" },
];
for (const h of handovers) await c.docs.put("handovers", h);

console.log("\n==========================================");
console.log("SUCCESS! Seeded 5 records in all sections:");
console.log(`- Members   : ${members.length}`);
console.log(`- Leads     : ${leads.length}`);
console.log(`- Proposals : ${proposals.length}`);
console.log(`- Projects  : ${projects.length}`);
console.log(`- Payments  : ${payments.length}`);
console.log(`- Tasks     : ${tasks.length}`);
console.log(`- Expenses  : ${expenses.length}`);
console.log(`- Handovers : ${handovers.length}`);
console.log("==========================================\n");

await closeDb();
