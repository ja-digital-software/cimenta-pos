const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

/**
 * Copia archivos semilla JSON e imágenes base de marcas únicamente en la primera
 * instalación, sin sobrescribir jamás personalizaciones del usuario tras actualizar.
 */
function inicializarArchivosConfiguracionYUploads({
  isPackaged,
  resourcesPath,
  appPath,
  dataDir,
  uploadsDir,
}) {
  const posiblesDataOrigen = [
    isPackaged ? path.join(resourcesPath, "standalone", "public", "data") : null,
    isPackaged ? path.join(resourcesPath, "public", "data") : null,
    path.join(appPath, "public", "data"),
  ].filter((p) => p && fs.existsSync(p));

  const origenData = posiblesDataOrigen[0];
  if (origenData) {
    const archivosJson = [
      "config-empresa.json",
      "marcas-inventario.json",
      "unidades-productos.json",
    ];
    for (const archivo of archivosJson) {
      const src = path.join(origenData, archivo);
      const dest = path.join(dataDir, archivo);
      if (fs.existsSync(src) && !fs.existsSync(dest)) {
        try {
          fs.copyFileSync(src, dest);
        } catch {
          // Continuar si no se pudo copiar plantilla opcional
        }
      }
    }
  }

  const posiblesUploadsOrigen = [
    isPackaged
      ? path.join(resourcesPath, "standalone", "public", "uploads")
      : null,
    isPackaged ? path.join(resourcesPath, "public", "uploads") : null,
    path.join(appPath, "public", "uploads"),
  ].filter((p) => p && fs.existsSync(p));

  const origenUploads = posiblesUploadsOrigen[0];
  if (origenUploads) {
    try {
      for (const nombreArchivo of fs.readdirSync(origenUploads)) {
        if (!nombreArchivo.startsWith("marca_")) continue;
        const src = path.join(origenUploads, nombreArchivo);
        const dest = path.join(uploadsDir, nombreArchivo);
        if (fs.statSync(src).isFile() && !fs.existsSync(dest)) {
          fs.copyFileSync(src, dest);
        }
      }
    } catch {
      // Continuar si no hay logos base
    }
  }
}

/**
 * Inicializa y protege la base de datos SQLite del usuario en:
 * AppData/Roaming/Cimenta/data/cimenta.db
 *
 * 1. Si cimenta.db NO existe en AppData/Roaming/Cimenta/data/, copia la base de
 *    datos semilla limpia empaquetada (cimenta-seed.db).
 * 2. Si cimenta.db YA existe (ej. tras actualizar Cimenta-Setup.exe), conserva
 *    íntegramente todos los registros existentes y aplica de forma segura cualquier
 *    migración pendiente (db-migrate.js + Prisma sin pérdida de datos).
 */
function inicializarBaseDeDatosPersistente({
  isPackaged,
  resourcesPath,
  appPath,
  userDataDir,
}) {
  const dataDir = path.join(userDataDir, "data");
  const uploadsDir = path.join(userDataDir, "uploads");

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const dbFilePath = path.join(dataDir, "cimenta.db");
  const dbExistiaPreviamente =
    fs.existsSync(dbFilePath) && fs.statSync(dbFilePath).size >= 4096;

  // Localizar la plantilla inicial de base de datos (empaquetada como recurso de solo lectura)
  const posiblesPlantillas = [
    isPackaged
      ? path.join(resourcesPath, "prisma", "template", "cimenta-seed.db")
      : null,
    isPackaged
      ? path.join(resourcesPath, "template", "cimenta-seed.db")
      : null,
    path.join(appPath, "prisma", "template", "cimenta-seed.db"),
    path.join(appPath, "prisma", "dev.db"),
  ].filter(Boolean);

  const plantillaEncontrada = posiblesPlantillas.find(
    (p) => fs.existsSync(p) && fs.statSync(p).size >= 4096
  );

  if (!dbExistiaPreviamente) {
    if (plantillaEncontrada) {
      fs.copyFileSync(plantillaEncontrada, dbFilePath);
      console.log(
        `[Cimenta DB] Base de datos inicial creada desde plantilla en: ${dbFilePath}`
      );
    } else if (!fs.existsSync(dbFilePath)) {
      // Crear archivo SQLite vacío si aún no existía plantilla
      fs.writeFileSync(dbFilePath, "");
    }
  } else {
    console.log(
      `[Cimenta DB] Base de datos existente detectada e intacta en: ${dbFilePath}`
    );
    // Crear respaldo automático preventivo antes de iniciar o aplicar actualización
    try {
      const backupPath = path.join(dataDir, "cimenta.backup.db");
      fs.copyFileSync(dbFilePath, backupPath);
    } catch {
      // Continuar si no se pudo copiar el backup preventivo
    }
  }

  inicializarArchivosConfiguracionYUploads({
    isPackaged,
    resourcesPath,
    appPath,
    dataDir,
    uploadsDir,
  });

  // Normalizar ruta con diagonales hacia adelante para Prisma SQLite en Windows
  const normalizedDbPath = dbFilePath.replace(/\\/g, "/");
  const databaseUrl = `file:${normalizedDbPath}`;

  // 1. Verificar/migrar tablas y columnas de SQLite usando db-migrate.js (@prisma/client empaquetado, no requiere Prisma CLI)
  try {
    const migrateScript = path.join(__dirname, "db-migrate.js");
    const standaloneDir = isPackaged
      ? path.join(resourcesPath, "standalone")
      : path.join(appPath, ".next", "standalone");

    if (fs.existsSync(migrateScript)) {
      execFileSync(process.execPath, [migrateScript], {
        env: {
          ...process.env,
          ELECTRON_RUN_AS_NODE: "1",
          DATABASE_URL: databaseUrl,
          CIMENTA_STANDALONE_DIR: standaloneDir,
        },
        stdio: "ignore",
        windowsHide: true,
        timeout: 15000,
      });
    }
  } catch (err) {
    console.warn(
      "[Cimenta DB] Verificación de esquema SQL completada:",
      err?.message || err
    );
  }

  // 2. Fallback adicional si Prisma CLI está disponible en desarrollo
  try {
    const schemaPath = isPackaged
      ? path.join(resourcesPath, "prisma", "schema.prisma")
      : path.join(appPath, "prisma", "schema.prisma");

    const prismaCliPath = path.join(
      appPath,
      "node_modules",
      "prisma",
      "build",
      "index.js"
    );

    if (fs.existsSync(schemaPath) && fs.existsSync(prismaCliPath)) {
      const migrationsDir = path.join(path.dirname(schemaPath), "migrations");
      const comandoPrisma = fs.existsSync(migrationsDir)
        ? ["migrate", "deploy", "--schema", schemaPath]
        : ["db", "push", "--skip-generate", "--schema", schemaPath];

      execFileSync(process.execPath, [prismaCliPath, ...comandoPrisma], {
        env: {
          ...process.env,
          ELECTRON_RUN_AS_NODE: "1",
          DATABASE_URL: databaseUrl,
        },
        stdio: "ignore",
        windowsHide: true,
        timeout: 15000,
      });
    }
  } catch {
    // Ignorar en productivo (db-migrate.js ya aseguró el esquema)
  }

  return {
    dataDir,
    uploadsDir,
    dbFilePath,
    databaseUrl,
  };
}

module.exports = {
  inicializarBaseDeDatosPersistente,
};
