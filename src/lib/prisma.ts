import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Obtiene la URL de conexión a SQLite.
 * En modo escritorio (Electron), Electron inyecta DATABASE_URL apuntando a:
 * file:C:/Users/<Usuario>/AppData/Roaming/Cimenta/data/cimenta.db
 * En desarrollo local utiliza file:./dev.db por defecto.
 */
export function obtenerDatabaseUrl(): string {
  return process.env.DATABASE_URL || "file:./dev.db";
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: {
      db: {
        url: obtenerDatabaseUrl(),
      },
    },
    log: ["error", "warn"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
