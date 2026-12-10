import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { obtenerDirectorioUploadsFisico } from "@/lib/server-storage";

const MIME_MAP: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
};

/**
 * Endpoint dinámico /api/uploads/[...path]
 * Sirve fotografías de respaldo y comprobantes directamente desde UPLOADS_DIR
 * (ej. AppData/Roaming/Cimenta/uploads en modo escritorio Electron) sin depender
 * de la carpeta public/ dentro de Program Files.
 */
export async function GET(
  _req: NextRequest,
  context: { params: { path: string[] } }
) {
  try {
    const segmentos = context.params?.path || [];
    if (segmentos.length === 0) {
      return NextResponse.json(
        { ok: false, mensaje: "Ruta de archivo no especificada" },
        { status: 400 }
      );
    }

    const baseDir = obtenerDirectorioUploadsFisico();
    const rutaRelativaSegura = path
      .normalize(segmentos.join("/"))
      .replace(/^(\.\.(\/|\\|$))+/, "");
    const archivoEnUploads = path.resolve(baseDir, rutaRelativaSegura);

    // Prevenir Path Traversal fuera de UPLOADS_DIR
    if (!archivoEnUploads.startsWith(path.resolve(baseDir))) {
      return NextResponse.json(
        { ok: false, mensaje: "Acceso denegado" },
        { status: 403 }
      );
    }

    // Fallback seguro a public/uploads empaquetado si el archivo base aún no se ha copiado a UPLOADS_DIR
    const fallbackPublicUploads = path.resolve(process.cwd(), "public", "uploads");
    const archivoFallback = path.resolve(fallbackPublicUploads, rutaRelativaSegura);

    const archivoAbsoluto =
      fs.existsSync(archivoEnUploads) && fs.statSync(archivoEnUploads).isFile()
        ? archivoEnUploads
        : archivoFallback.startsWith(fallbackPublicUploads) &&
          fs.existsSync(archivoFallback) &&
          fs.statSync(archivoFallback).isFile()
        ? archivoFallback
        : null;

    if (!archivoAbsoluto) {
      return NextResponse.json(
        { ok: false, mensaje: "Archivo no encontrado en UPLOADS_DIR" },
        { status: 404 }
      );
    }

    const ext = path.extname(archivoAbsoluto).toLowerCase();
    const contentType = MIME_MAP[ext] || "application/octet-stream";
    const fileBuffer = fs.readFileSync(archivoAbsoluto);

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, mensaje: "Error al leer archivo desde UPLOADS_DIR" },
      { status: 500 }
    );
  }
}
