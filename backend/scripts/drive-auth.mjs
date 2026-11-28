// One-time helper: prints a Google Drive refresh token for backend/.env  ->  node scripts/drive-auth.mjs
// Needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env (OAuth client type "Desktop app"). Nothing is stored by this script.
import http from "node:http";
import fs from "node:fs";
const env = Object.fromEntries(fs.readFileSync(new URL("../.env", import.meta.url), "utf8").split(/\r?\n/).filter((l) => l && !l.startsWith("#") && l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]));
const id = env.GOOGLE_CLIENT_ID, secret = env.GOOGLE_CLIENT_SECRET;
if (!id || !secret) { console.error("Fill GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env first."); process.exit(1); }
const port = 53682, redirect = `http://localhost:${port}`;
const url = "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: id, redirect_uri: redirect, response_type: "code", scope: "https://www.googleapis.com/auth/drive.file", access_type: "offline", prompt: "consent" });
console.log("\nOpen this link in your browser and sign in with the studio's Google account:\n\n" + url + "\n");
const server = http.createServer(async (req, res) => {
  const code = new URL(req.url, redirect).searchParams.get("code");
  if (!code) { res.end("Waiting for Google..."); return; }
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code, client_id: id, client_secret: secret, redirect_uri: redirect, grant_type: "authorization_code" }) });
  const j = await r.json();
  res.end(j.refresh_token ? "Done! GOOGLE_REFRESH_TOKEN has been saved to backend/.env automatically. You can close this tab." : "Failed - see terminal.");
  if (j.refresh_token) {
    try {
      const envUrl = new URL("../.env", import.meta.url);
      const raw = fs.readFileSync(envUrl, "utf8");
      const updated = /^GOOGLE_REFRESH_TOKEN=.*$/m.test(raw)
        ? raw.replace(/^GOOGLE_REFRESH_TOKEN=.*$/m, `GOOGLE_REFRESH_TOKEN=${j.refresh_token}`)
        : `${raw.trimEnd()}\nGOOGLE_REFRESH_TOKEN=${j.refresh_token}\n`;
      fs.writeFileSync(envUrl, updated, "utf8");
      console.log("\n✅ Automatically saved GOOGLE_REFRESH_TOKEN to backend/.env!\n");
    } catch {}
    console.log("GOOGLE_REFRESH_TOKEN=" + j.refresh_token + "\n");
  }
  else console.error("No refresh token returned:", j.error_description || j.error || "unknown");
  server.close();
});
server.listen(port);
