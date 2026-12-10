import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { CLIENTES_INICIALES } from "@/lib/mock-data";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const clientes = await prisma.clientes.findMany({
      where: { activo: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ ok: true, clientes });
  } catch {
    return NextResponse.json({
      ok: true,
      clientes: CLIENTES_INICIALES,
      modoLocal: true,
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      id,
      codigoCliente,
      nombre,
      rfc,
      telefono,
      email,
      direccionObraDefault,
      contactoObra,
      limiteCredito,
    } = body;

    const nuevoCliente = await prisma.clientes.create({
      data: {
        ...(id ? { id } : {}),
        codigoCliente:
          codigoCliente || `CLI-${Date.now().toString().slice(-4)}`,
        nombre: String(nombre).trim(),
        rfc: rfc ? String(rfc).trim().toUpperCase() : null,
        telefono: telefono ? String(telefono).trim() : null,
        email: email ? String(email).trim() : null,
        direccionObraDefault: direccionObraDefault
          ? String(direccionObraDefault).trim()
          : "Entrega en Patio / Mostrador",
        contactoObra: contactoObra ? String(contactoObra).trim() : null,
        limiteCredito: Number(limiteCredito || 0),
        saldoPendiente: 0,
        activo: true,
      },
    });

    return NextResponse.json({ ok: true, cliente: nuevoCliente });
  } catch (error: unknown) {
    const mensaje =
      error instanceof Error ? error.message : "Error al registrar cliente";
    return NextResponse.json({ ok: false, mensaje }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      id,
      nombre,
      rfc,
      telefono,
      email,
      direccionObraDefault,
      contactoObra,
      limiteCredito,
      saldoPendiente,
    } = body;

    if (!id) {
      return NextResponse.json(
        { ok: false, mensaje: "Falta el ID del cliente" },
        { status: 400 }
      );
    }

    const existente = await prisma.clientes.findUnique({ where: { id } });
    if (!existente) {
      return NextResponse.json({ ok: true, modoLocal: true });
    }

    const actualizado = await prisma.clientes.update({
      where: { id },
      data: {
        ...(typeof nombre === "string" && nombre.trim()
          ? { nombre: nombre.trim() }
          : {}),
        ...(rfc !== undefined
          ? { rfc: rfc ? String(rfc).trim().toUpperCase() : null }
          : {}),
        ...(telefono !== undefined
          ? { telefono: telefono ? String(telefono).trim() : null }
          : {}),
        ...(email !== undefined
          ? { email: email ? String(email).trim() : null }
          : {}),
        ...(direccionObraDefault !== undefined
          ? {
              direccionObraDefault: direccionObraDefault
                ? String(direccionObraDefault).trim()
                : "Entrega en Patio / Mostrador",
            }
          : {}),
        ...(contactoObra !== undefined
          ? { contactoObra: contactoObra ? String(contactoObra).trim() : null }
          : {}),
        ...(limiteCredito !== undefined
          ? { limiteCredito: Math.max(0, Number(limiteCredito) || 0) }
          : {}),
        ...(saldoPendiente !== undefined
          ? { saldoPendiente: Math.max(0, Number(saldoPendiente) || 0) }
          : {}),
      },
    });

    return NextResponse.json({ ok: true, cliente: actualizado });
  } catch (error: unknown) {
    const mensaje =
      error instanceof Error ? error.message : "Error al actualizar cliente";
    return NextResponse.json({ ok: false, mensaje }, { status: 200 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { ok: false, mensaje: "Falta el ID del cliente" },
        { status: 400 }
      );
    }

    await prisma.clientes.delete({
      where: { id },
    });

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    const mensaje =
      error instanceof Error ? error.message : "Error al eliminar cliente";
    return NextResponse.json({ ok: false, mensaje }, { status: 500 });
  }
}
