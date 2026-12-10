/**
 * Utilidades de compresión automática de imágenes para evidencias fotográficas
 * (camión cargado, entrega en obra, firma de recibido) y rutas de almacenamiento
 * persistente en escritorio (AppData/Roaming/Cimenta/uploads).
 */

export interface ResultadoCompresion {
  dataUrl: string;
  mimeType: string;
  tamanoOriginalBytes: number;
  tamanoFinalBytes: number;
  porcentajeAhorro: number;
}

/**
 * Devuelve la ruta del directorio de cargas (UPLOADS_DIR) inyectada por Electron
 * en producción (ej. AppData/Roaming/Cimenta/uploads) o la carpeta local en desarrollo.
 */
export function obtenerRutaUploadsEntorno(): string {
  if (typeof process !== "undefined" && process.env) {
    return (
      process.env.UPLOADS_DIR ||
      process.env.UPLOAD_DIR ||
      "./public/uploads"
    );
  }
  return "./public/uploads";
}

/**
 * Convierte una ruta relativa de archivo de respaldo en la URL servida por el
 * endpoint dinámico /api/uploads/[...path] para que nunca dependa de Program Files.
 */
export function resolverUrlArchivoSubido(urlOArchivo: string): string {
  if (!urlOArchivo) return "";
  if (
    urlOArchivo.startsWith("data:") ||
    urlOArchivo.startsWith("http://") ||
    urlOArchivo.startsWith("https://") ||
    urlOArchivo.startsWith("/api/uploads/")
  ) {
    return urlOArchivo;
  }
  if (urlOArchivo.startsWith("/uploads/")) {
    return `/api${urlOArchivo}`;
  }
  return `/api/uploads/${urlOArchivo.replace(/^\/+/, "")}`;
}

/**
 * Comprime automáticamente una fotografía en el navegador usando HTML5 Canvas
 * antes de subirla al servidor o almacenamiento local persistente.
 */
export async function comprimirImagenAutomatica(
  file: File,
  maxDimension = 1280,
  calidad = 0.72
): Promise<ResultadoCompresion> {
  const tamanoOriginalBytes = file.size;

  // Si es un PDF (ej. comprobante bancario), se conserva íntegro sin alterar
  if (file.type === "application/pdf") {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve({
          dataUrl: reader.result as string,
          mimeType: "application/pdf",
          tamanoOriginalBytes,
          tamanoFinalBytes: tamanoOriginalBytes,
          porcentajeAhorro: 0,
        });
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");

        if (!ctx) {
          reject(new Error("No se pudo inicializar el contexto de compresión"));
          return;
        }

        // Fondo blanco por si es PNG con transparencia convertido a JPEG
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL("image/jpeg", calidad);
        // Estimación exacta en bytes de la cadena base64 resultante
        const base64Length = dataUrl.split(",")[1]?.length || 0;
        const tamanoFinalBytes = Math.round((base64Length * 3) / 4);
        const porcentajeAhorro =
          tamanoOriginalBytes > 0
            ? Math.max(
                0,
                Math.round(
                  ((tamanoOriginalBytes - tamanoFinalBytes) /
                    tamanoOriginalBytes) *
                    100
                )
              )
            : 0;

        resolve({
          dataUrl,
          mimeType: "image/jpeg",
          tamanoOriginalBytes,
          tamanoFinalBytes,
          porcentajeAhorro,
        });
      };
      img.onerror = reject;
      img.src = event.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function formatearBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatearMoneda(monto: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(monto);
}
