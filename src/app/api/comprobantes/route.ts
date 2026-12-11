import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { NOTAS_INICIALES } from "@/lib/mock-data";
import {
  leerConfigEmpresaDisco,
  persistirArchivoEnUploads,
} from "@/lib/server-storage";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const folio = searchParams.get("folio")?.trim().toUpperCase();
  const qr = searchParams.get("qr")?.trim();
  const configEmpresa = leerConfigEmpresaDisco();

  if (!folio && !qr) {
    return NextResponse.json({
      ok: true,
      configEmpresa,
    });
  }

  try {
    const nota = await prisma.notasRemision.findFirst({
      where: folio ? { folio } : { codigoQrToken: qr },
      include: {
        detalles: true,
        archivosAdjuntos: true,
      },
    });

    if (
      !nota ||
      nota.esCotizacion ||
      nota.folio.trim().toUpperCase().startsWith("COT-")
    ) {
      return NextResponse.json(
        {
          ok: false,
          configEmpresa,
          mensaje: `No se encontró la nota ${folio || qr}`,
        },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, nota, configEmpresa });
  } catch {
    const notaMock = NOTAS_INICIALES.find(
      (n) =>
        !n.esCotizacion &&
        !n.folio.toUpperCase().startsWith("COT-") &&
        ((folio && n.folio.toUpperCase() === folio) ||
          (qr && n.codigoQrToken === qr))
    );

    if (!notaMock) {
      return NextResponse.json(
        {
          ok: false,
          configEmpresa,
          mensaje: `No se encontró la nota ${folio || qr}`,
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      nota: notaMock,
      configEmpresa,
      modoLocal: true,
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      folio,
      nombreOriginal,
      mimeType,
      tamanoBytes,
      tamanoOriginalBytes,
      urlArchivo,
      referenciaBancaria,
      montoReportado,
      tipoArchivo = "COMPROBANTE_TRANSFERENCIA",
      subidoPor,
      descripcion,
    } = body;

    if (!folio || !urlArchivo) {
      return NextResponse.json(
        { ok: false, mensaje: "Faltan datos del folio o del comprobante" },
        { status: 400 }
      );
    }

    const formatosPermitidos = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];
    if (!formatosPermitidos.includes(mimeType)) {
      return NextResponse.json(
        {
          ok: false,
          mensaje: "Formato no permitido. Solo se aceptan JPG, PNG, WEBP o PDF.",
        },
        { status: 400 }
      );
    }

    const notaExistente = await prisma.notasRemision.findUnique({
      where: { folio: folio.trim().toUpperCase() },
    });

    if (
      !notaExistente ||
      notaExistente.esCotizacion ||
      notaExistente.folio.toUpperCase().startsWith("COT-")
    ) {
      return NextResponse.json(
        { ok: false, mensaje: `Folio ${folio} no encontrado` },
        { status: 404 }
      );
    }

    const tiposValidos = new Set([
      "COMPROBANTE_TRANSFERENCIA",
      "EVIDENCIA_CARGA",
      "EVIDENCIA_ENTREGA",
      "FIRMA_RECIBIDO",
      "NOTA_FISICA",
    ]);
    const tipoFinal = tiposValidos.has(tipoArchivo)
      ? tipoArchivo
      : "COMPROBANTE_TRANSFERENCIA";
    const esComprobantePago = tipoFinal === "COMPROBANTE_TRANSFERENCIA";

    const prefijoArchivo = esComprobantePago
      ? "comprobante"
      : tipoFinal === "NOTA_FISICA"
      ? "nota_fisica"
      : "evidencia";
    const urlPersistida = persistirArchivoEnUploads(
      urlArchivo,
      `${prefijoArchivo}_${notaExistente.folio}`,
      nombreOriginal || "comprobante.jpg"
    );

    const notaActualizada = await prisma.$transaction(async (tx) => {
      await tx.archivosAdjuntos.create({
        data: {
          notaRemisionId: notaExistente.id,
          tipoArchivo: tipoFinal,
          nombreOriginal,
          mimeType,
          tamanoBytes: Number(tamanoBytes || 0),
          tamanoOriginalBytes: Number(tamanoOriginalBytes || tamanoBytes || 0),
          urlArchivo: urlPersistida,
          referenciaBancaria: esComprobantePago
            ? referenciaBancaria || null
            : null,
          montoReportado:
            esComprobantePago && montoReportado ? Number(montoReportado) : null,
          descripcion:
            descripcion ||
            (esComprobantePago
              ? `Comprobante de transferencia subido por móvil (${
                  referenciaBancaria || "Sin ref."
                })`
              : `Evidencia fotográfica subida desde móvil (${tipoFinal.replace(
                  /_/g,
                  " "
                )})`),
          subidoPor:
            subidoPor || (esComprobantePago ? "CLIENTE_PORTAL" : "OPERADOR_MOVIL"),
          validadoPorOperador: !esComprobantePago,
        },
      });

      return tx.notasRemision.update({
        where: { id: notaExistente.id },
        data: esComprobantePago
          ? {
              estatusPago: "EN_REVISION",
              metodoPago: "TRANSFERENCIA",
              alertaRevisionVista: false,
            }
          : {},
        include: {
          detalles: true,
          archivosAdjuntos: true,
        },
      });
    });

    return NextResponse.json({
      ok: true,
      mensaje: esComprobantePago
        ? "Comprobante recibido. El estatus de su nota cambió automáticamente a 'En Revisión'."
        : "Evidencia fotográfica guardada correctamente en la nota.",
      nota: notaActualizada,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        ok: false,
        mensaje:
          error?.message ||
          "Modo local activo: el comprobante se sincronizó en almacenamiento del navegador.",
        modoLocal: true,
      },
      { status: 200 }
    );
  }
}

