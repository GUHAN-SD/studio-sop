// Pushes all current app seed/demo data into the PostgreSQL database specified by DATABASE_URL.
// Idempotent: safe to run again without creating duplicate rows.
import { initDb, closeDb, row, table } from "../src/db/connection.js";
import { Docs } from "../src/db/docs.js";
import { listPlans, userRowByEmail, getStudio, saveStudio } from "../src/db/repo.js";
import { createStudio } from "../src/services/auth.js";
import * as seed from "../../src/lib/seed.js";

const EMAIL = "demo@studio.test";
const PASSWORD = "Demo@1234";

async function main() {
  await initDb();
  await listPlans();

  let studioId: string;
  const existingUser = await userRowByEmail(EMAIL);
  if (existingUser) {
    studioId = existingUser.studio_id;
    console.log(`Found existing studio (${studioId}) for ${EMAIL}`);
  } else {
    const created = await createStudio(
      {
        studioName: seed.brand.name || "Hari Photograpgy",
        ownerName: "Mythkuki11",
        email: EMAIL,
        phone: seed.brand.phone || "+919876500001",
        password: PASSWORD,
      },
      { planId: "business", trialDays: 365 }
    );
    studioId = created.studio.id;
    console.log(`Created studio (${studioId}) for ${EMAIL}`);
  }

  const studio = await getStudio(studioId);
  if (studio) {
    await saveStudio({
      ...studio,
      planId: "business",
      storageLimitMb: 204800,
      brand: {
        ...studio.brand,
        ...seed.brand,
        id: studio.id,
        slug: studio.slug,
      },
      business: {
        ...studio.business,
        ...seed.business,
      },
    });
  }

  const docs = new Docs(studioId);

  // Insert in reverse order so ORDER BY seq DESC preserves the exact frontend ordering
  const putAll = async <T extends { id: string }>(
    coll: Parameters<Docs["put"]>[0],
    items: T[]
  ) => {
    for (const item of [...items].reverse()) {
      await docs.put(coll, item as any);
    }
  };

  await putAll("leads", seed.leads);
  await putAll("projects", seed.projects);
  await putAll("members", seed.members);
  await putAll("tasks", seed.tasks);
  await putAll("eventTypes", seed.eventTypes);
  await putAll("crewRoles", seed.crewRoles);
  await putAll("deliverables", seed.deliverables);
  await putAll("presets", seed.presets);
  await putAll("inquiryPages", seed.inquiryPages);
  await putAll("templates", seed.templates);
  await putAll("sheetSources", seed.sheetSources);

  // Verify live DB row counts
  const collections = [
    "leads",
    "projects",
    "members",
    "tasks",
    "eventTypes",
    "crewRoles",
    "deliverables",
    "presets",
    "inquiryPages",
    "templates",
    "sheetSources",
  ] as const;

  console.log("\nPushed data to PostgreSQL (verified row counts):");
  for (const coll of collections) {
    const res = await row<{ n: number }>(
      `SELECT COUNT(*) AS n FROM ${table(coll)} WHERE studio_id = ?`,
      studioId
    );
    console.log(`  - ${coll}: ${res?.n ?? 0}`);
  }
  console.log(`\nStudio ID: ${studioId} | Login: ${EMAIL} / ${PASSWORD}`);
}

main()
  .catch((err) => {
    console.error("Failed to push seed data:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
