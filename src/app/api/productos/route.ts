import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { PRODUCTOS_INICIALES } from "@/lib/mock-data";
import {
  guardarUnidadesProductoDisco,
  leerMapaUnidadesProductosDisco,
} from "@/lib/server-storage";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const categoria = searchParams.get("categoria");
  const busqueda = searchParams.get("q")?.toLowerCase().trim() || "";
  const soloStockBajo = searchParams.get("stockBajo") === "true";

  try {
    const mapaUnidades = leerMapaUnidadesProductosDisco();
    const productos = await prisma.productos.findMany({
      where: {
        activo: true,
        ...(categoria && categoria !== "TODOS"
          ? { categoria: categoria as string }
          : {}),
      },
      orderBy: [{ categoria: "asc" }, { nombre: "asc" }],
    });

    const enriquecidos = productos.map((p) => {
      const unidadesEnDisco = mapaUnidades[p.id];
      const semilla = PRODUCTOS_INICIALES.find(
        (s) => s.id === p.id || s.codigo === p.codigo
      );
      return {
        ...p,
        unidadesVenta:
          Array.isArray(unidadesEnDisco) && unidadesEnDisco.length > 0
            ? unidadesEnDisco
            : semilla?.unidadesVenta || undefined,
      };
    });

    const filtrados = enriquecidos.filter((p) => {
      const coincideTexto =
        !busqueda ||
        p.nombre.toLowerCase().includes(busqueda) ||
        p.codigo.toLowerCase().includes(busqueda);
      const coincideStock = !soloStockBajo || p.stockActual <= p.stockMinimo;
      return coincideTexto && coincideStock;
    });

    return NextResponse.json({
      ok: true,
      productos: filtrados,
      alertasStockMinimo: enriquecidos.filter(
        (p) => p.stockActual <= p.stockMinimo
      ).length,
    });
  } catch {
    const filtrados = PRODUCTOS_INICIALES.filter((p) => {
      const coincideCat =
        !categoria || categoria === "TODOS" || p.categoria === categoria;
      const coincideTexto =
        !busqueda ||
        p.nombre.toLowerCase().includes(busqueda) ||
        p.codigo.toLowerCase().includes(busqueda);
      const coincideStock = !soloStockBajo || p.stockActual <= p.stockMinimo;
      return coincideCat && coincideTexto && coincideStock;
    });

    return NextResponse.json({
      ok: true,
      productos: filtrados,
      alertasStockMinimo: PRODUCTOS_INICIALES.filter(
        (p) => p.stockActual <= p.stockMinimo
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
      codigo,
      nombre,
      descripcion,
      categoria,
      unidadMedida,
      unidadEtiqueta,
      permiteDecimales,
      pasoIncremento,
      precioUnitario,
      costoUnitario,
      stockActual,
      stockMinimo,
      ubicacionPatio,
      unidadesVenta,
    } = body;

    const creado = await prisma.productos.create({
      data: {
        ...(id ? { id } : {}),
        codigo: String(codigo).trim().toUpperCase(),
        nombre: String(nombre).trim(),
        descripcion: descripcion || null,
        categoria: categoria || "POLVOS",
        unidadMedida: unidadMedida || "M2",
        unidadEtiqueta: unidadEtiqueta || "m²",
        permiteDecimales: Boolean(permiteDecimales),
        pasoIncremento: Number(pasoIncremento || (permiteDecimales ? 0.5 : 1)),
        precioUnitario: Number(precioUnitario || 0),
        costoUnitario: costoUnitario ? Number(costoUnitario) : null,
        stockActual: Number(stockActual || 0),
        stockMinimo: Number(stockMinimo || 5),
        ubicacionPatio: ubicacionPatio || "Patio General",
        activo: true,
      },
    });

    if (Array.isArray(unidadesVenta) && unidadesVenta.length > 0) {
      guardarUnidadesProductoDisco(creado.id, unidadesVenta);
    }

    return NextResponse.json({
      ok: true,
      producto: {
        ...creado,
        unidadesVenta: Array.isArray(unidadesVenta) ? unidadesVenta : undefined,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, mensaje: error?.message || "Error al crear producto" },
      { status: 200 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      productoId,
      nuevoStock,
      nuevoPrecio,
      codigo,
      nombre,
      descripcion,
      categoria,
      unidadMedida,
      unidadEtiqueta,
      permiteDecimales,
      pasoIncremento,
      precioUnitario,
      costoUnitario,
      stockActual,
      stockMinimo,
      ubicacionPatio,
      unidadesVenta,
    } = body;

    if (
      productoId &&
      Array.isArray(unidadesVenta) &&
      unidadesVenta.length > 0
    ) {
      guardarUnidadesProductoDisco(productoId, unidadesVenta);
    }

    const existe = await prisma.productos.findUnique({
      where: { id: productoId },
    });

    if (!existe) {
      return NextResponse.json({ ok: true, modoLocal: true });
    }

    const actualizado = await prisma.productos.update({
      where: { id: productoId },
      data: {
        ...(typeof nuevoStock === "number" ? { stockActual: nuevoStock } : {}),
        ...(typeof nuevoPrecio === "number"
          ? { precioUnitario: nuevoPrecio }
          : {}),
        ...(codigo ? { codigo: String(codigo).trim().toUpperCase() } : {}),
        ...(nombre ? { nombre: String(nombre).trim() } : {}),
        ...(typeof descripcion === "string" ? { descripcion } : {}),
        ...(categoria ? { categoria } : {}),
        ...(unidadMedida ? { unidadMedida } : {}),
        ...(unidadEtiqueta ? { unidadEtiqueta } : {}),
        ...(typeof permiteDecimales === "boolean"
          ? { permiteDecimales }
          : {}),
        ...(typeof pasoIncremento === "number" ? { pasoIncremento } : {}),
        ...(typeof precioUnitario === "number" ? { precioUnitario } : {}),
        ...(typeof costoUnitario === "number" ? { costoUnitario } : {}),
        ...(typeof stockActual === "number" ? { stockActual } : {}),
        ...(typeof stockMinimo === "number" ? { stockMinimo } : {}),
        ...(typeof ubicacionPatio === "string" ? { ubicacionPatio } : {}),
      },
    });

    return NextResponse.json({ ok: true, producto: actualizado });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, mensaje: error?.message || "Error al actualizar inventario" },
      { status: 200 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { ok: false, mensaje: "Falta el ID del producto a eliminar" },
        { status: 400 }
      );
    }

    await prisma.productos.deleteMany({
      where: { id },
    });

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, mensaje: error?.message || "Error al eliminar producto" },
      { status: 200 }
    );
  }
}
