import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const require = createRequire(import.meta.url);

function copyRecursiveSync(src, dest, shouldSkip = null) {
  if (!fs.existsSync(src)) return;
  if (shouldSkip && shouldSkip(src)) return;

  const stats = fs.statSync(src);
  if (stats.isDirectory()) {
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }
    for (const childItemName of fs.readdirSync(src)) {
      copyRecursiveSync(
        path.join(src, childItemName),
        path.join(dest, childItemName),
        shouldSkip
      );
    }
  } else {
    const parentDir = path.dirname(dest);
    if (!fs.existsSync(parentDir)) {
      fs.mkdirSync(parentDir, { recursive: true });
    }
    fs.copyFileSync(src, dest);
  }
}

function esArchivoDePruebaUploads(fullPath) {
  const base = path.basename(fullPath).toLowerCase();
  return (
    base.startsWith("evidencia_") ||
    base.startsWith("comprobante_") ||
    base.endsWith(".backup.db")
  );
}

console.log(
  "[Cimenta Build] Preparando plantilla SQLite productiva y servidor Next.js Standalone..."
);

// 1. Generar plantilla limpia de producción en prisma/template/cimenta-seed.db
//    Conserva el catálogo de productos y clientes base, eliminando notas/ventas de prueba de dev.
const devDbPath = path.join(rootDir, "prisma", "dev.db");
const templateDir = path.join(rootDir, "prisma", "template");
const seedDbPath = path.join(templateDir, "cimenta-seed.db");

if (!fs.existsSync(templateDir)) {
  fs.mkdirSync(templateDir, { recursive: true });
}

async function prepararPlantillaSqlProductiva() {
  if (!fs.existsSync(devDbPath) || fs.statSync(devDbPath).size < 4096) {
    if (fs.existsSync(seedDbPath)) {
      console.log(
        "[Cimenta Build] Plantilla prisma/template/cimenta-seed.db verificada."
      );
    }
    return;
  }

  fs.copyFileSync(devDbPath, seedDbPath);

  try {
    const { PrismaClient } = require("@prisma/client");
    const dbUrlSeed = `file:${seedDbPath.replace(/\\/g, "/")}`;
    const prismaSeed = new PrismaClient({
      datasources: { db: { url: dbUrlSeed } },
      log: [],
    });

    try {
      await prismaSeed.archivosAdjuntos.deleteMany();
      await prismaSeed.detalleNota.deleteMany();
      await prismaSeed.notasRemision.deleteMany();
      await prismaSeed.clientes.updateMany({
        data: { saldoPendiente: 0 },
      });

      const totalProds = await prismaSeed.productos.count({
        where: { activo: true },
      });
      console.log(
        `[Cimenta Build] Plantilla productiva lista en prisma/template/cimenta-seed.db (${totalProds} productos, 0 ventas de prueba).`
      );
    } finally {
      await prismaSeed.$disconnect();
    }
  } catch (err) {
    console.warn(
      "[Cimenta Build] Plantilla copiada desde dev.db (no se pudo limpiar tablas de prueba):",
      err?.message || err
    );
  }
}

await prepararPlantillaSqlProductiva();

// 2. Preparar archivos dentro de .next/standalone
const standaloneDir = path.join(rootDir, ".next", "standalone");
if (fs.existsSync(standaloneDir)) {
  const staticSrc = path.join(rootDir, ".next", "static");
  const staticDest = path.join(standaloneDir, ".next", "static");
  if (fs.existsSync(staticSrc)) {
    copyRecursiveSync(staticSrc, staticDest);
    console.log(
      "[Cimenta Build] Copiado .next/static -> .next/standalone/.next/static"
    );
  }

  const publicSrc = path.join(rootDir, "public");
  const publicDest = path.join(standaloneDir, "public");
  if (fs.existsSync(publicSrc)) {
    if (fs.existsSync(publicDest)) {
      fs.rmSync(publicDest, { recursive: true, force: true });
    }
    copyRecursiveSync(publicSrc, publicDest, (p) =>
      esArchivoDePruebaUploads(p)
    );
    console.log(
      "[Cimenta Build] Copiado public (sin evidencias temporales de prueba) -> .next/standalone/public"
    );
  }

  // Asegurar motor Prisma (.prisma) y @prisma/client dentro de standalone
  const dotPrismaSrc = path.join(rootDir, "node_modules", ".prisma");
  const dotPrismaDest = path.join(standaloneDir, "node_modules", ".prisma");
  if (fs.existsSync(dotPrismaSrc)) {
    copyRecursiveSync(dotPrismaSrc, dotPrismaDest);
    console.log(
      "[Cimenta Build] Copiado motor Prisma (.prisma) -> .next/standalone/node_modules/.prisma"
    );
  }

  const prismaClientSrc = path.join(rootDir, "node_modules", "@prisma", "client");
  const prismaClientDest = path.join(
    standaloneDir,
    "node_modules",
    "@prisma",
    "client"
  );
  if (fs.existsSync(prismaClientSrc)) {
    copyRecursiveSync(prismaClientSrc, prismaClientDest);
    console.log(
      "[Cimenta Build] Copiado @prisma/client -> .next/standalone/node_modules/@prisma/client"
    );
  }

  // Asegurar @ngrok/ngrok y binarios nativos dentro de standalone
  const ngrokSrc = path.join(rootDir, "node_modules", "@ngrok");
  const ngrokDest = path.join(standaloneDir, "node_modules", "@ngrok");
  if (fs.existsSync(ngrokSrc)) {
    copyRecursiveSync(ngrokSrc, ngrokDest);
    console.log(
      "[Cimenta Build] Copiado @ngrok -> .next/standalone/node_modules/@ngrok"
    );
  }

  // Escribir .env limpio para producción (sin DATABASE_URL ni UPLOAD_DIR locales de dev)
  const envSrc = path.join(rootDir, ".env");
  const envDest = path.join(standaloneDir, ".env");
  const lineasSeguras = ['STORAGE_DRIVER="local"'];
  if (fs.existsSync(envSrc)) {
    const raw = fs.readFileSync(envSrc, "utf8");
    for (const lineaRaw of raw.split(/\r?\n/)) {
      const linea = lineaRaw.trim();
      if (!linea || linea.startsWith("#")) continue;
      if (
        linea.startsWith("PUBLIC_PORTAL_URL=") ||
        linea.startsWith("NEXT_PUBLIC_PORTAL_URL=") ||
        linea.startsWith("NGROK_AUTHTOKEN=") ||
        linea.startsWith("GEMINI_API_KEY=") ||
        linea.startsWith("GOOGLE_GENERATIVE_AI_API_KEY=") ||
        linea.startsWith("CIMENTA_UPDATE_URL=")
      ) {
        lineasSeguras.push(linea);
      }
    }
  }
  fs.writeFileSync(envDest, `${lineasSeguras.join("\n")}\n`, "utf8");
  console.log(
    "[Cimenta Build] Escrito .env productivo limpio -> .next/standalone/.env"
  );

  console.log(
    "[Cimenta Build] Servidor Next.js Standalone listo para empaquetado Electron productivo."
  );
} else {
  console.log(
    "[Cimenta Build] Aviso: .next/standalone aún no existe (ejecuta 'next build' primero)."
  );
}
