import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { NOTAS_INICIALES } from "@/lib/mock-data";
import { persistirArchivoEnUploads } from "@/lib/server-storage";

export async function GET() {
  try {
    const notas = await prisma.notasRemision.findMany({
      include: {
        detalles: true,
        archivosAdjuntos: true,
      },
      orderBy: { fechaEmision: "desc" },
    });

    return NextResponse.json({
      ok: true,
      notas,
      pendientesRevision: notas.filter(
        (n) =>
          !n.esCotizacion &&
          !n.folio.toUpperCase().startsWith("COT-") &&
          n.estatusPago === "EN_REVISION"
      ).length,
    });
  } catch {
    return NextResponse.json({
      ok: true,
      notas: NOTAS_INICIALES,
      pendientesRevision: NOTAS_INICIALES.filter(
        (n) =>
          !n.esCotizacion &&
          !n.folio.toUpperCase().startsWith("COT-") &&
          n.estatusPago === "EN_REVISION"
      ).length,
      modoLocal: true,
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      id,
      folio,
      codigoQrToken,
      clienteId,
      nombreCliente,
      telefonoCliente,
      direccionEntregaObra,
      referenciaObra,
      choferAsignado,
      estatusEntrega,
      estatusPago,
      metodoPago,
      subtotal,
      impuestos = 0,
      descuento = 0,
      total,
      observaciones,
      esCotizacion = false,
      fechaExpiracion = null,
      detalles,
    } = body;

    const esCot =
      Boolean(esCotizacion) ||
      String(folio || "").trim().toUpperCase().startsWith("COT-");

    if (esCot && !fechaExpiracion) {
      return NextResponse.json(
        {
          ok: false,
          mensaje:
            "La fecha de expiración es obligatoria para guardar una cotización.",
        },
        { status: 200 }
      );
    }

    const fechaExpiracionDate =
      fechaExpiracion && !isNaN(Date.parse(String(fechaExpiracion)))
        ? new Date(String(fechaExpiracion))
        : null;

    const nuevaNota = await prisma.$transaction(async (tx) => {
      if (!esCot) {
        for (const item of detalles) {
          if (item.productoId) {
            const cantidadDescontarEnBase =
              typeof item.descuentoStockEnUnidadBase === "number" &&
              item.descuentoStockEnUnidadBase > 0
                ? Number(item.descuentoStockEnUnidadBase)
                : Number(item.cantidad);
            await tx.productos.updateMany({
              where: { id: item.productoId },
              data: {
                stockActual: {
                  decrement: cantidadDescontarEnBase,
                },
              },
            });
          }
        }
      }

      // Verificar si el cliente existe en BD antes de enlazar FK
      let clienteValidoId: string | null = null;
      if (clienteId && clienteId !== "cli-mostrador") {
        const existeCli = await tx.clientes.findUnique({
          where: { id: clienteId },
        });
        if (existeCli) clienteValidoId = clienteId;
      }

      const detallesSanitizados = [];
      for (const d of detalles) {
        let prodIdValido: string | null = null;
        if (d.productoId) {
          const existeProd = await tx.productos.findUnique({
            where: { id: d.productoId },
          });
          if (existeProd) prodIdValido = d.productoId;
        }
        detallesSanitizados.push({
          productoId: prodIdValido,
          codigoProducto: d.codigoProducto,
          nombreProducto: d.nombreProducto,
          categoria: d.categoria,
          cantidad: Number(d.cantidad),
          unidadEtiqueta: d.unidadEtiqueta,
          precioUnitario: Number(d.precioUnitario),
          subtotal: Number(d.subtotal),
        });
      }

      return tx.notasRemision.create({
        data: {
          ...(id ? { id } : {}),
          folio,
          ...(codigoQrToken ? { codigoQrToken } : {}),
          clienteId: clienteValidoId,
          nombreCliente,
          telefonoCliente,
          direccionEntregaObra,
          referenciaObra,
          choferAsignado,
          estatusEntrega,
          estatusPago,
          metodoPago,
          subtotal: Number(subtotal),
          impuestos: Number(impuestos),
          descuento: Number(descuento),
          total: Number(total),
          montoPagado: esCot ? 0 : estatusPago === "PAGADO" ? Number(total) : 0,
          observaciones,
          inventarioDescontado: !esCot,
          esCotizacion: esCot,
          fechaExpiracion: fechaExpiracionDate,
          detalles: {
            create: detallesSanitizados,
          },
        },
        include: {
          detalles: true,
          archivosAdjuntos: true,
        },
      });
    });

    return NextResponse.json({ ok: true, nota: nuevaNota });
  } catch (error: any) {
    return NextResponse.json(
      {
        ok: false,
        mensaje:
          error?.message ||
          "Error al registrar la nota de remisión en base de datos",
      },
      { status: 200 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      notaId,
      nuevoFolio,
      estatusEntrega,
      estatusPago,
      subtotal,
      descuento,
      total,
      montoPagado,
      observaciones,
      alertaRevisionVista,
      nuevoAdjunto,
      detalles,
      notasAbsorbidasIds,
    } = body;

    const existeNota = await prisma.notasRemision.findUnique({
      where: { id: notaId },
    });

    if (!existeNota) {
      return NextResponse.json({ ok: true, modoLocal: true });
    }

    if (nuevoAdjunto) {
      const urlPersistida = persistirArchivoEnUploads(
        nuevoAdjunto.urlArchivo,
        `nota_${notaId}`,
        nuevoAdjunto.nombreOriginal || "evidencia.jpg"
      );

      await prisma.archivosAdjuntos.create({
        data: {
          notaRemisionId: notaId,
          tipoArchivo: nuevoAdjunto.tipoArchivo,
          nombreOriginal: nuevoAdjunto.nombreOriginal,
          mimeType: nuevoAdjunto.mimeType,
          tamanoBytes: nuevoAdjunto.tamanoBytes,
          tamanoOriginalBytes: nuevoAdjunto.tamanoOriginalBytes,
          urlArchivo: urlPersistida,
          descripcion: nuevoAdjunto.descripcion,
          referenciaBancaria: nuevoAdjunto.referenciaBancaria,
          montoReportado: nuevoAdjunto.montoReportado,
          subidoPor: nuevoAdjunto.subidoPor || "OPERADOR_POS",
          validadoPorOperador: nuevoAdjunto.subidoPor === "OPERADOR_POS",
        },
      });
    }

    const actualizada = await prisma.$transaction(async (tx) => {
      // Si se están actualizando las partidas (edición de precios o merge de notas)
      if (Array.isArray(detalles) && detalles.length > 0) {
        await tx.detalleNota.deleteMany({
          where: { notaRemisionId: notaId },
        });

        const detallesSanitizados = [];
        for (const d of detalles) {
          let prodIdValido: string | null = null;
          if (d.productoId) {
            const existeProd = await tx.productos.findUnique({
              where: { id: d.productoId },
            });
            if (existeProd) prodIdValido = d.productoId;
          }
          detallesSanitizados.push({
            notaRemisionId: notaId,
            productoId: prodIdValido,
            codigoProducto: String(d.codigoProducto || "MAT"),
            nombreProducto: String(d.nombreProducto || "Material"),
            categoria: String(d.categoria || "POLVOS"),
            cantidad: Number(d.cantidad || 1),
            unidadEtiqueta: String(d.unidadEtiqueta || "Pza"),
            precioUnitario: Number(d.precioUnitario || 0),
            subtotal: Number(d.subtotal || 0),
          });
        }

        await tx.detalleNota.createMany({
          data: detallesSanitizados,
        });
      }

      // Si es un Merge de notas, transferir archivos adjuntos y eliminar las notas absorbidas sin alterar el stock
      if (Array.isArray(notasAbsorbidasIds) && notasAbsorbidasIds.length > 0) {
        const idsAbsorbidos = notasAbsorbidasIds.filter(
          (idAbs: unknown) => typeof idAbs === "string" && idAbs !== notaId
        ) as string[];

        if (idsAbsorbidos.length > 0) {
          await tx.archivosAdjuntos.updateMany({
            where: { notaRemisionId: { in: idsAbsorbidos } },
            data: { notaRemisionId: notaId },
          });

          await tx.notasRemision.deleteMany({
            where: { id: { in: idsAbsorbidos } },
          });
        }
      }

      return tx.notasRemision.update({
        where: { id: notaId },
        data: {
          ...(nuevoFolio
            ? { folio: String(nuevoFolio).trim().toUpperCase() }
            : {}),
          ...(estatusEntrega ? { estatusEntrega } : {}),
          ...(typeof subtotal === "number" ? { subtotal } : {}),
          ...(typeof descuento === "number" ? { descuento } : {}),
          ...(typeof total === "number" ? { total } : {}),
          ...(typeof montoPagado === "number" ? { montoPagado } : {}),
          ...(typeof observaciones === "string" ? { observaciones } : {}),
          ...(estatusPago
            ? {
                estatusPago,
                ...(estatusPago === "PAGADO"
                  ? {
                      fechaValidacionPago: new Date(),
                      alertaRevisionVista: true,
                    }
                  : {}),
              }
            : {}),
          ...(typeof alertaRevisionVista === "boolean"
            ? { alertaRevisionVista }
            : {}),
        },
        include: {
          detalles: true,
          archivosAdjuntos: true,
        },
      });
    });

    return NextResponse.json({ ok: true, nota: actualizada });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, mensaje: error?.message || "Error al actualizar la nota" },
      { status: 200 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const devolverStock = searchParams.get("devolverStock") !== "false";

    if (!id) {
      return NextResponse.json(
        { ok: false, mensaje: "ID de nota requerido" },
        { status: 200 }
      );
    }

    const existeNota = await prisma.notasRemision.findUnique({
      where: { id },
      include: { detalles: true },
    });

    if (!existeNota) {
      return NextResponse.json({ ok: true, modoLocal: true });
    }

    await prisma.$transaction(async (tx) => {
      if (
        devolverStock &&
        existeNota.inventarioDescontado &&
        !existeNota.esCotizacion &&
        !existeNota.folio.toUpperCase().startsWith("COT-")
      ) {
        for (const det of existeNota.detalles) {
          if (det.productoId) {
            await tx.productos.updateMany({
              where: { id: det.productoId },
              data: {
                stockActual: {
                  increment: Number(det.cantidad),
                },
              },
            });
          }
        }
      }

      await tx.notasRemision.delete({
        where: { id },
      });
    });

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, mensaje: error?.message || "Error al eliminar la nota" },
      { status: 200 }
    );
  }
}
