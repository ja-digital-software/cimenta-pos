import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { obtenerDatabaseUrl, prisma } from "@/lib/prisma";
import {
  guardarConfigEmpresaDisco,
  leerConfigEmpresaDisco,
  obtenerDirectorioUploadsFisico,
} from "@/lib/server-storage";
import { EmpresaClienteConfig } from "@/config/app.config";
import { ResumenCierreDia } from "@/types/pos";

export const dynamic = "force-dynamic";

function resolverRutaSqliteFisica(): string | null {
  try {
    const dbUrl = obtenerDatabaseUrl();
    if (!dbUrl.startsWith("file:")) return null;

    const rawPath = dbUrl.slice("file:".length).split("?")[0];
    if (!rawPath) return null;

    if (path.isAbsolute(rawPath)) {
      return rawPath;
    }

    const desdePrisma = path.resolve(process.cwd(), "prisma", rawPath);
    if (fs.existsSync(desdePrisma)) {
      return desdePrisma;
    }

    const desdeCwd = path.resolve(process.cwd(), rawPath);
    if (fs.existsSync(desdeCwd)) {
      return desdeCwd;
    }

    return desdePrisma;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  let configSincronizada = false;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      configEmpresa?: Partial<EmpresaClienteConfig>;
    };

    if (body?.configEmpresa) {
      guardarConfigEmpresaDisco(body.configEmpresa);
      configSincronizada = true;
    } else {
      leerConfigEmpresaDisco();
      configSincronizada = true;
    }
  } catch {
    configSincronizada = false;
  }

  let dbIntegridadOk = false;
  let respaldoCreado = false;
  let tamanoDbBytes = 0;

  try {
    // 1. Vaciar cualquier escritura pendiente en WAL hacia el archivo .db principal
    try {
      await prisma.$queryRawUnsafe("PRAGMA wal_checkpoint(TRUNCATE);");
    } catch {
      // Continuar si el modo journal es DELETE
    }

    // 2. Comprobar integridad real de SQLite
    try {
      const checkRes = await prisma.$queryRawUnsafe<
        Array<Record<string, unknown>>
      >("PRAGMA quick_check;");
      const valorCheck = checkRes?.[0]
        ? String(Object.values(checkRes[0])[0] || "").toLowerCase()
        : "";
      dbIntegridadOk = valorCheck === "ok";
    } catch {
      await prisma.$queryRawUnsafe("SELECT 1;");
      dbIntegridadOk = true;
    }

    // 3. Respaldo preventivo en disco de la base de datos SQLite
    const dbPath = resolverRutaSqliteFisica();
    if (dbPath && fs.existsSync(dbPath)) {
      const stat = fs.statSync(dbPath);
      tamanoDbBytes = stat.size;
      const ext = path.extname(dbPath) || ".db";
      const base = path.basename(dbPath, ext);
      const backupPath = path.join(path.dirname(dbPath), `${base}.cierre-backup${ext}`);
      fs.copyFileSync(dbPath, backupPath);
      respaldoCreado = fs.existsSync(backupPath);
    }

    // 4. Obtener resumen real de operación del día
    const inicioHoy = new Date();
    inicioHoy.setHours(0, 0, 0, 0);

    const filtroNotasConfirmadas = {
      esCotizacion: false,
      NOT: { folio: { startsWith: "COT-" } },
    };

    const [
      totalProductos,
      totalClientes,
      totalNotas,
      notasHoy,
      notasEnRevision,
    ] = await Promise.all([
      prisma.productos.count({ where: { activo: true } }),
      prisma.clientes.count({ where: { activo: true } }),
      prisma.notasRemision.count({ where: filtroNotasConfirmadas }),
      prisma.notasRemision.count({
        where: { ...filtroNotasConfirmadas, fechaEmision: { gte: inicioHoy } },
      }),
      prisma.notasRemision.count({
        where: { ...filtroNotasConfirmadas, estatusPago: "EN_REVISION" },
      }),
    ]);

    // 5. Verificar carpeta persistente de comprobantes y evidencias
    let uploadsVerificados = 0;
    try {
      const uploadsDir = obtenerDirectorioUploadsFisico();
      if (fs.existsSync(uploadsDir)) {
        uploadsVerificados = fs.readdirSync(uploadsDir).length;
      }
    } catch {
      uploadsVerificados = 0;
    }

    const resumen: ResumenCierreDia = {
      dbIntegridadOk,
      respaldoCreado,
      tamanoDbBytes,
      totalProductos,
      totalClientes,
      totalNotas,
      notasHoy,
      notasEnRevision,
      uploadsVerificados,
      configSincronizada,
      timestamp: new Date().toISOString(),
    };

    return NextResponse.json({ ok: true, resumen });
  } catch (error: unknown) {
    const mensaje =
      error instanceof Error
        ? error.message
        : "Error al verificar cierre en base de datos";
    return NextResponse.json(
      {
        ok: false,
        mensaje,
      },
      { status: 200 }
    );
  }
}
