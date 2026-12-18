const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const project = JSON.parse(fs.readFileSync(path.join(root, ".firebaserc"), "utf8")).projects.default;

if (
  !fs.existsSync(path.join(root, "apps/web/dist/index.html")) ||
  !fs.existsSync(path.join(root, "apps/api/dist/main.js"))
) {
  console.error("Wykonaj npm run build w katalogu głównym.");
  process.exit(1);
}
process.env.BILANS_LOCAL = "1";
process.env.FIREBASE_PROJECT_ID = project;
process.env.PORT = "8080";
if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  throw new Error("Do normalnego uruchomienia wyłącz zmienne emulatorów.");
}
require("../apps/api/dist/main.js");
