const path = require("node:path");
const dotenv = require("dotenv");
const { PrismaClient } = require("@prisma/client");

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const expectedTables = [
  "accounts",
  "budget_limits",
  "budget_months",
  "categories",
  "category_rules",
  "import_jobs",
  "import_rows",
  "saving_goal_contributions",
  "saving_goals",
  "transactions",
  "users",
];

async function main() {
  const prisma = new PrismaClient();
  try {
    const rows = await prisma.$queryRawUnsafe(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename",
    );
    const tables = rows.map((row) => row.tablename);
    const missing = expectedTables.filter((table) => !tables.includes(table));
    if (missing.length > 0) {
      throw new Error(`Brak tabel: ${missing.join(", ")}`);
    }
    console.log(`PostgreSQL działa. Znaleziono ${expectedTables.length} tabel aplikacji.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
