import fs from "fs";
import path from "path";
import {
  DEFAULT_EMPRESA_CONFIG,
  EmpresaClienteConfig,
  normalizarEmpresaConfig,
} from "@/config/app.config";

/**
 * Resuelve el directorio físico donde se guardan las evidencias fotográficas
 * y comprobantes de transferencia.
 * En Electron producción usa process.env.UPLOADS_DIR (AppData/Roaming/Cimenta/uploads).
 */
export function obtenerDirectorioUploadsFisico(): string {
  const envDir = process.env.UPLOADS_DIR || process.env.UPLOAD_DIR;
  const dir = envDir
    ? path.resolve(envDir)
    : path.join(process.cwd(), "public", "uploads");

  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

/**
 * Si recibe un DataURL (data:image/jpeg;base64,... o data:application/pdf;base64,...),
 * guarda el archivo físico dentro de UPLOADS_DIR y devuelve la ruta servida por
 * /api/uploads/<nombreArchivo> para que persista en AppData/Roaming/Cimenta/uploads.
 */
export function persistirArchivoEnUploads(
  urlODataUrl: string,
  prefijo = "evidencia",
  nombreOriginal = "archivo.jpg"
): string {
  if (!urlODataUrl || !urlODataUrl.startsWith("data:")) {
    return urlODataUrl;
  }

  try {
    const match = urlODataUrl.match(/^data:([^;,]+)(?:;charset=[^;,]+)?;(base64|utf8),([\s\S]*)$/);
    if (!match) return urlODataUrl;

    const mimeType = match[1];
    const encoding = match[2];
    const payload = match[3];

    let ext = path.extname(nombreOriginal).replace(".", "").toLowerCase();
    if (!ext) {
      if (mimeType.includes("png")) ext = "png";
      else if (mimeType.includes("pdf")) ext = "pdf";
      else if (mimeType.includes("svg")) ext = "svg";
      else ext = "jpg";
    }

    const limpioPrefijo = prefijo.replace(/[^a-zA-Z0-9_-]/g, "_");
    const fileName = `${limpioPrefijo}_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 7)}.${ext}`;

    const uploadsDir = obtenerDirectorioUploadsFisico();
    const destino = path.join(uploadsDir, fileName);

    const buffer =
      encoding === "base64"
        ? Buffer.from(payload, "base64")
        : Buffer.from(decodeURIComponent(payload), "utf8");

    fs.writeFileSync(destino, buffer);
    return `/api/uploads/${fileName}`;
  } catch {
    // Si por algún motivo no se pudo escribir en disco, conservar el DataURL original
    return urlODataUrl;
  }
}

/**
 * Resuelve la ruta física del archivo config-empresa.json en data/ (AppData/Roaming/Cimenta/data
 * en producción Electron o ./prisma en desarrollo).
 */
export function obtenerRutaArchivoConfigEmpresa(): string {
  const uploadsDir = process.env.UPLOADS_DIR || process.env.UPLOAD_DIR;
  if (uploadsDir) {
    const dataDir = path.resolve(uploadsDir, "..", "data");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    return path.join(dataDir, "config-empresa.json");
  }

  const localDir = path.join(process.cwd(), "prisma");
  if (!fs.existsSync(localDir)) {
    fs.mkdirSync(localDir, { recursive: true });
  }
  return path.join(localDir, "config-empresa.json");
}

function resolverRutaFallbackPublicData(nombreArchivo: string): string | null {
  const resourcesPath = (
    process as NodeJS.Process & { resourcesPath?: string }
  ).resourcesPath;
  const candidatos = [
    path.join(process.cwd(), "public", "data", nombreArchivo),
    resourcesPath
      ? path.join(resourcesPath, "public", "data", nombreArchivo)
      : "",
    resourcesPath
      ? path.join(
          resourcesPath,
          "standalone",
          "public",
          "data",
          nombreArchivo
        )
      : "",
  ];
  return candidatos.find((p) => p && fs.existsSync(p)) || null;
}

/**
 * Lee y normaliza config-empresa.json desde disco (con fallback a plantilla empaquetada y defaults).
 */
export function leerConfigEmpresaDisco(): EmpresaClienteConfig {
  try {
    const rutaPrincipal = obtenerRutaArchivoConfigEmpresa();
    const ruta = fs.existsSync(rutaPrincipal)
      ? rutaPrincipal
      : resolverRutaFallbackPublicData("config-empresa.json");
    if (!ruta || !fs.existsSync(ruta)) {
      return DEFAULT_EMPRESA_CONFIG;
    }
    const contenido = fs.readFileSync(ruta, "utf8");
    const parsed = JSON.parse(contenido) as Partial<EmpresaClienteConfig>;
    return normalizarEmpresaConfig(parsed, DEFAULT_EMPRESA_CONFIG);
  } catch {
    return DEFAULT_EMPRESA_CONFIG;
  }
}

/**
 * Persiste la configuración de la empresa en disco combinándola de forma segura
 * con la configuración actual.
 */
export function guardarConfigEmpresaDisco(
  parcial: Partial<EmpresaClienteConfig>
): EmpresaClienteConfig {
  const actual = leerConfigEmpresaDisco();
  const nuevaConfig = normalizarEmpresaConfig(parcial, actual);
  const ruta = obtenerRutaArchivoConfigEmpresa();
  fs.writeFileSync(ruta, JSON.stringify(nuevaConfig, null, 2), "utf8");
  return nuevaConfig;
}

/**
 * Persistencia en disco de las unidades de venta por producto (`unidades-productos.json`)
 * para complementar la tabla SQLite de productos sin requerir migración destructiva.
 */
function obtenerRutaUnidadesProductos(): string {
  const rutaConfig = obtenerRutaArchivoConfigEmpresa();
  return path.join(path.dirname(rutaConfig), "unidades-productos.json");
}

export function leerMapaUnidadesProductosDisco(): Record<string, unknown[]> {
  try {
    const rutaPrincipal = obtenerRutaUnidadesProductos();
    const ruta = fs.existsSync(rutaPrincipal)
      ? rutaPrincipal
      : resolverRutaFallbackPublicData("unidades-productos.json");
    if (!ruta || !fs.existsSync(ruta)) return {};
    const parsed = JSON.parse(fs.readFileSync(ruta, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function guardarUnidadesProductoDisco(
  productoId: string,
  unidadesVenta: unknown[]
): void {
  try {
    if (!productoId || !Array.isArray(unidadesVenta)) return;
    const actual = leerMapaUnidadesProductosDisco();
    actual[productoId] = unidadesVenta;
    fs.writeFileSync(
      obtenerRutaUnidadesProductos(),
      JSON.stringify(actual, null, 2),
      "utf8"
    );
  } catch {
    // Ignorar errores de escritura en disco en modo solo lectura
  }
}

/**
 * Persistencia en disco de los recuadros de marcas personalizadas del inventario (`marcas-inventario.json`).
 */
function obtenerRutaMarcasInventario(): string {
  const rutaConfig = obtenerRutaArchivoConfigEmpresa();
  return path.join(path.dirname(rutaConfig), "marcas-inventario.json");
}

export function leerMarcasInventarioDisco(): unknown[] | null {
  try {
    const rutaPrincipal = obtenerRutaMarcasInventario();
    const ruta = fs.existsSync(rutaPrincipal)
      ? rutaPrincipal
      : resolverRutaFallbackPublicData("marcas-inventario.json");
    if (!ruta || !fs.existsSync(ruta)) return null;
    const parsed = JSON.parse(fs.readFileSync(ruta, "utf8"));
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function guardarMarcasInventarioDisco(marcas: unknown[]): void {
  try {
    if (!Array.isArray(marcas)) return;
    fs.writeFileSync(
      obtenerRutaMarcasInventario(),
      JSON.stringify(marcas, null, 2),
      "utf8"
    );
  } catch {
    // Ignorar errores de escritura en disco
  }
}
