const { PrismaClient } = require("@prisma/client");

const adminPassword = process.env.POSTGRES_ADMIN_PASSWORD;
const appPassword = process.env.POSTGRES_APP_PASSWORD;

if (!adminPassword || !appPassword) {
  throw new Error("Brak haseł potrzebnych do konfiguracji PostgreSQL.");
}

if (!/^[a-f0-9]+$/i.test(adminPassword) || !/^[a-f0-9]+$/i.test(appPassword)) {
  throw new Error("Hasła lokalnej bazy mają nieprawidłowy format.");
}

async function main() {
  const admin = new PrismaClient({
    datasources: {
      db: {
        url: `postgresql://postgres:${adminPassword}@127.0.0.1:5432/postgres?schema=public`,
      },
    },
  });

  try {
    const roles = await admin.$queryRawUnsafe(
      "SELECT 1 AS present FROM pg_roles WHERE rolname = 'budget_user'",
    );
    if (roles.length === 0) {
      await admin.$executeRawUnsafe(
        `CREATE ROLE budget_user WITH LOGIN PASSWORD '${appPassword}'`,
      );
    }
    for (const databaseName of ["budget_db", "budget_shadow"]) {
      const databases = await admin.$queryRawUnsafe(
        `SELECT 1 AS present FROM pg_database WHERE datname = '${databaseName}'`,
      );
      if (databases.length === 0) {
        await admin.$executeRawUnsafe(
          `CREATE DATABASE ${databaseName} OWNER budget_user`,
        );
      }
    }
  } finally {
    await admin.$disconnect();
  }

  const application = new PrismaClient({
    datasources: {
      db: {
        url: `postgresql://budget_user:${appPassword}@127.0.0.1:5432/budget_db?schema=public`,
      },
    },
  });

  try {
    const result = await application.$queryRawUnsafe(
      "SELECT current_user AS user_name, current_database() AS database_name",
    );
    const connection = result[0];
    if (connection?.user_name !== "budget_user" || connection?.database_name !== "budget_db") {
      throw new Error("Połączenie z bazą aplikacji zwróciło nieprawidłową rolę lub bazę.");
    }
  } finally {
    await application.$disconnect();
  }

  console.log("Rola budget_user oraz bazy budget_db i budget_shadow są gotowe.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
