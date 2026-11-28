// Creates every table in the database named by DATABASE_URL (safe to run again).   npm run db:init
// The server does the same at start-up, so this is only needed to prepare a database before the first deploy.
import { initDb, closeDb } from "../src/db/connection.js";
import { listPlans } from "../src/db/repo.js";

await initDb();
const plans = await listPlans(); // also seeds the three default plans
console.log(`Database ready. Plans: ${plans.map((p) => p.name).join(", ")}`);
await closeDb();
