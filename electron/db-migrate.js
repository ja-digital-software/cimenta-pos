/**
 * Verificador y migrador idempotente de esquema SQLite para modo productivo en Electron.
 * No requiere Prisma CLI instalado en la PC destino: utiliza directamente @prisma/client
 * incluido en standalone/node_modules/@prisma/client y preserva el 100% de los datos.
 */
const fs = require("fs");
const path = require("path");

function localizarPrismaClient() {
  const candidatos = [
    process.env.CIMENTA_STANDALONE_DIR
      ? path.join(
          process.env.CIMENTA_STANDALONE_DIR,
          "node_modules",
          "@prisma",
          "client"
        )
      : null,
    process.resourcesPath
      ? path.join(
          process.resourcesPath,
          "standalone",
          "node_modules",
          "@prisma",
          "client"
        )
      : null,
    path.join(process.cwd(), "node_modules", "@prisma", "client"),
    path.join(__dirname, "..", "node_modules", "@prisma", "client"),
  ].filter(Boolean);

  for (const ruta of candidatos) {
    if (fs.existsSync(ruta)) {
      return require(ruta);
    }
  }
  return require("@prisma/client");
}

const DDL_INICIAL = [
  `CREATE TABLE IF NOT EXISTS "productos" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "categoria" TEXT NOT NULL,
    "unidadMedida" TEXT NOT NULL,
    "unidadEtiqueta" TEXT NOT NULL,
    "permiteDecimales" BOOLEAN NOT NULL DEFAULT true,
    "pasoIncremento" REAL NOT NULL DEFAULT 0.5,
    "precioUnitario" REAL NOT NULL,
    "costoUnitario" REAL,
    "stockActual" REAL NOT NULL DEFAULT 0,
    "stockMinimo" REAL NOT NULL DEFAULT 5,
    "ubicacionPatio" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
  );`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "productos_codigo_key" ON "productos"("codigo");`,
  `CREATE INDEX IF NOT EXISTS "productos_categoria_idx" ON "productos"("categoria");`,
  `CREATE INDEX IF NOT EXISTS "productos_nombre_idx" ON "productos"("nombre");`,
  `CREATE INDEX IF NOT EXISTS "productos_codigo_idx" ON "productos"("codigo");`,

  `CREATE TABLE IF NOT EXISTS "clientes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "codigoCliente" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "rfc" TEXT,
    "telefono" TEXT,
    "email" TEXT,
    "direccionObraDefault" TEXT,
    "contactoObra" TEXT,
    "limiteCredito" REAL NOT NULL DEFAULT 0,
    "saldoPendiente" REAL NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
  );`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "clientes_codigoCliente_key" ON "clientes"("codigoCliente");`,
  `CREATE INDEX IF NOT EXISTS "clientes_nombre_idx" ON "clientes"("nombre");`,
  `CREATE INDEX IF NOT EXISTS "clientes_telefono_idx" ON "clientes"("telefono");`,

  `CREATE TABLE IF NOT EXISTS "notas_remision" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "folio" TEXT NOT NULL,
    "codigoQrToken" TEXT NOT NULL,
    "clienteId" TEXT,
    "nombreCliente" TEXT NOT NULL,
    "telefonoCliente" TEXT,
    "direccionEntregaObra" TEXT NOT NULL,
    "referenciaObra" TEXT,
    "choferAsignado" TEXT,
    "estatusEntrega" TEXT NOT NULL DEFAULT 'EN_PATIO',
    "estatusPago" TEXT NOT NULL DEFAULT 'PENDIENTE',
    "metodoPago" TEXT NOT NULL DEFAULT 'EFECTIVO',
    "subtotal" REAL NOT NULL,
    "impuestos" REAL NOT NULL DEFAULT 0,
    "descuento" REAL NOT NULL DEFAULT 0,
    "total" REAL NOT NULL,
    "montoPagado" REAL NOT NULL DEFAULT 0,
    "observaciones" TEXT,
    "operadorCajero" TEXT NOT NULL DEFAULT 'Operador Caja 01',
    "inventarioDescontado" BOOLEAN NOT NULL DEFAULT true,
    "esCotizacion" BOOLEAN NOT NULL DEFAULT false,
    "fechaExpiracion" DATETIME,
    "alertaRevisionVista" BOOLEAN NOT NULL DEFAULT false,
    "fechaEmision" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fechaEntrega" DATETIME,
    "fechaValidacionPago" DATETIME,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "notas_remision_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "clientes" ("id") ON DELETE SET NULL ON UPDATE CASCADE
  );`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "notas_remision_folio_key" ON "notas_remision"("folio");`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "notas_remision_codigoQrToken_key" ON "notas_remision"("codigoQrToken");`,
  `CREATE INDEX IF NOT EXISTS "notas_remision_folio_idx" ON "notas_remision"("folio");`,
  `CREATE INDEX IF NOT EXISTS "notas_remision_esCotizacion_idx" ON "notas_remision"("esCotizacion");`,
  `CREATE INDEX IF NOT EXISTS "notas_remision_estatusPago_idx" ON "notas_remision"("estatusPago");`,
  `CREATE INDEX IF NOT EXISTS "notas_remision_estatusEntrega_idx" ON "notas_remision"("estatusEntrega");`,
  `CREATE INDEX IF NOT EXISTS "notas_remision_fechaEmision_idx" ON "notas_remision"("fechaEmision");`,
  `CREATE INDEX IF NOT EXISTS "notas_remision_clienteId_idx" ON "notas_remision"("clienteId");`,

  `CREATE TABLE IF NOT EXISTS "detalle_nota" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "notaRemisionId" TEXT NOT NULL,
    "productoId" TEXT,
    "codigoProducto" TEXT NOT NULL,
    "nombreProducto" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "cantidad" REAL NOT NULL,
    "unidadEtiqueta" TEXT NOT NULL,
    "precioUnitario" REAL NOT NULL,
    "subtotal" REAL NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "detalle_nota_notaRemisionId_fkey" FOREIGN KEY ("notaRemisionId") REFERENCES "notas_remision" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "detalle_nota_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "productos" ("id") ON DELETE SET NULL ON UPDATE CASCADE
  );`,
  `CREATE INDEX IF NOT EXISTS "detalle_nota_notaRemisionId_idx" ON "detalle_nota"("notaRemisionId");`,
  `CREATE INDEX IF NOT EXISTS "detalle_nota_productoId_idx" ON "detalle_nota"("productoId");`,

  `CREATE TABLE IF NOT EXISTS "archivos_adjuntos" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "notaRemisionId" TEXT NOT NULL,
    "tipoArchivo" TEXT NOT NULL,
    "nombreOriginal" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "tamanoBytes" INTEGER NOT NULL,
    "tamanoOriginalBytes" INTEGER,
    "urlArchivo" TEXT NOT NULL,
    "descripcion" TEXT,
    "referenciaBancaria" TEXT,
    "montoReportado" REAL,
    "subidoPor" TEXT NOT NULL DEFAULT 'OPERADOR_POS',
    "validadoPorOperador" BOOLEAN NOT NULL DEFAULT false,
    "fechaSubida" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "archivos_adjuntos_notaRemisionId_fkey" FOREIGN KEY ("notaRemisionId") REFERENCES "notas_remision" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  );`,
  `CREATE INDEX IF NOT EXISTS "archivos_adjuntos_notaRemisionId_idx" ON "archivos_adjuntos"("notaRemisionId");`,
  `CREATE INDEX IF NOT EXISTS "archivos_adjuntos_tipoArchivo_idx" ON "archivos_adjuntos"("tipoArchivo");`,
];

// Columnas adicionales seguras para actualizar bases de datos de versiones anteriores
const COLUMNAS_SEGURAS = [
  { tabla: "notas_remision", columna: "montoPagado", defSql: "REAL NOT NULL DEFAULT 0" },
  { tabla: "notas_remision", columna: "esCotizacion", defSql: "BOOLEAN NOT NULL DEFAULT false" },
  { tabla: "notas_remision", columna: "fechaExpiracion", defSql: "DATETIME" },
];

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    process.exit(0);
  }

  const { PrismaClient } = localizarPrismaClient();
  const prisma = new PrismaClient({
    datasources: { db: { url: databaseUrl } },
    log: [],
  });

  try {
    for (const stmt of DDL_INICIAL) {
      await prisma.$executeRawUnsafe(stmt);
    }

    for (const col of COLUMNAS_SEGURAS) {
      const info = await prisma.$queryRawUnsafe(
        `PRAGMA table_info("${col.tabla}");`
      );
      const existe =
        Array.isArray(info) && info.some((r) => r.name === col.columna);
      if (!existe) {
        await prisma.$executeRawUnsafe(
          `ALTER TABLE "${col.tabla}" ADD COLUMN "${col.columna}" ${col.defSql};`
        );
      }
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.warn("[Cimenta Migrate] Aviso:", err?.message || err);
  process.exit(0);
});
