const { execFile } = require("node:child_process");
const { existsSync, readFileSync } = require("node:fs");
const { promisify } = require("node:util");
const { initializeApp, applicationDefault } = require("firebase-admin/app");
const dotenv = require("dotenv");

const run = promisify(execFile);

async function getAccessToken() {
  const windows = process.platform === "win32";
  const command = windows ? "cmd.exe" : "gcloud";
  const args = windows ? ["/d", "/c", "gcloud.cmd"] : [];
  const { stdout } = await run(command, [...args, "auth", "print-access-token", "--quiet"], {
    windowsHide: true,
    timeout: 15000,
  });
  return { access_token: stdout.trim(), expires_in: 600 };
}

async function start() {
  dotenv.config({ quiet: true });
  if (!existsSync("apps/web/dist/index.html") || !existsSync("apps/api/dist/main.js")) {
    throw new Error("Najpierw wykonaj npm run build.");
  }
  const url = new URL(process.env.DATABASE_URL || "file:///");
  if (
    !["postgresql:", "postgres:"].includes(url.protocol) ||
    !["127.0.0.1", "localhost"].includes(url.hostname) ||
    url.searchParams.has("host")
  ) {
    throw new Error("Ustaw DATABASE_URL dla lokalnego PostgreSQL w pliku .env.");
  }
  const web = dotenv.parse(readFileSync("apps/web/.env.local"));
  const projectId = web.VITE_FIREBASE_PROJECT_ID;
  if (!projectId || (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_PROJECT_ID !== projectId)) {
    throw new Error("Sprawdź identyfikatory projektu Firebase we frontendzie i w API.");
  }
  process.env.BILANS_LOCAL = "1";
  process.env.GOOGLE_CLOUD_QUOTA_PROJECT = projectId;
  process.env.PORT = "8080";
  const credential = process.argv.includes("--gcloud") ? { getAccessToken } : applicationDefault();
  const app = initializeApp({ projectId, credential });
  try {
    await app.options.credential.getAccessToken();
  } catch {
    throw new Error("Brak dostępu do Google. Sprawdź konto gcloud i sposób uruchomienia w README.");
  }
  require("../apps/api/dist/main.js");
}

start().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
