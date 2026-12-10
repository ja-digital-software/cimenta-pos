import { NextRequest, NextResponse } from "next/server";
import { MARCAS_INICIALES } from "@/lib/mock-data";
import {
  guardarMarcasInventarioDisco,
  leerMarcasInventarioDisco,
  persistirArchivoEnUploads,
} from "@/lib/server-storage";
import { MarcaPersonalizadaItem } from "@/types/pos";

export async function GET() {
  const guardadas = leerMarcasInventarioDisco() as
    | MarcaPersonalizadaItem[]
    | null;
  return NextResponse.json({
    ok: true,
    marcas:
      Array.isArray(guardadas) && guardadas.length > 0
        ? guardadas
        : MARCAS_INICIALES,
  });
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const marcasRaw: MarcaPersonalizadaItem[] = Array.isArray(body?.marcas)
      ? body.marcas
      : [];

    const marcasPersistidas = marcasRaw.map((m) => {
      let imagenFinal = m.imagenUrl || "";
      if (
        imagenFinal.startsWith("data:image/") &&
        !imagenFinal.startsWith("data:image/svg+xml")
      ) {
        imagenFinal = persistirArchivoEnUploads(
          imagenFinal,
          `marca_${m.palabraClave || m.nombre || "logo"}`,
          `${m.nombre || "marca"}.jpg`
        );
      }
      return {
        ...m,
        imagenUrl: imagenFinal,
      };
    });

    guardarMarcasInventarioDisco(marcasPersistidas);

    return NextResponse.json({
      ok: true,
      marcas: marcasPersistidas,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        ok: false,
        mensaje: err?.message || "No se pudieron guardar las marcas",
      },
      { status: 200 }
    );
  }
}
