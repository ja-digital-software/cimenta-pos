export const ZOOM_STORAGE_KEY = "cimenta_pos_zoom";
export const ZOOM_CHANGE_EVENT = "cimenta-zoom-change";
export const ZOOM_BROADCAST_CHANNEL = "pos_materialista_zoom_channel";

export const ZOOM_NOTA_STORAGE_KEY = "cimenta_pos_zoom_nota";
export const ZOOM_NOTA_CHANGE_EVENT = "cimenta-zoom-nota-change";
export const ZOOM_NOTA_BROADCAST_CHANNEL = "pos_materialista_zoom_nota_channel";

export const ZOOM_MIN = 0.65;
export const ZOOM_MAX = 1.3;
export const ZOOM_STEP = 0.05;
export const ZOOM_DEFAULT = 1.0;

export const ZOOM_PRESETS: ReadonlyArray<{ factor: number; etiqueta: string }> = [
  { factor: 0.75, etiqueta: "75% · Chico" },
  { factor: 0.85, etiqueta: "85% · Compacto" },
  { factor: 0.9, etiqueta: "90% · Ajustado" },
  { factor: 1.0, etiqueta: "100% · Normal" },
  { factor: 1.15, etiqueta: "115% · Grande" },
];

export function normalizarFactorZoom(valor: unknown): number {
  const num = Number(valor);
  if (!Number.isFinite(num) || num <= 0) return ZOOM_DEFAULT;
  const clamped = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, num));
  return Math.round(clamped * 100) / 100;
}

function leerZoomCanalLocal(storageKey: string): number {
  if (typeof window === "undefined") return ZOOM_DEFAULT;
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (!saved) return ZOOM_DEFAULT;
    return normalizarFactorZoom(saved);
  } catch {
    return ZOOM_DEFAULT;
  }
}

function persistirYEmitirZoomCanal(
  storageKey: string,
  eventName: string,
  channelName: string,
  zoom: number
): number {
  const z = normalizarFactorZoom(zoom);
  if (typeof window === "undefined") return z;

  try {
    window.localStorage.setItem(storageKey, String(z));
  } catch {
    // Ignorar errores de almacenamiento
  }

  try {
    window.dispatchEvent(new CustomEvent<number>(eventName, { detail: z }));
  } catch {
    // Ignorar si falla CustomEvent
  }

  if (typeof BroadcastChannel !== "undefined") {
    try {
      const ch = new BroadcastChannel(channelName);
      ch.postMessage({ zoom: z });
      ch.close();
    } catch {
      // Ignorar si BroadcastChannel no está disponible
    }
  }

  return z;
}

export function obtenerZoomLocal(): number {
  return leerZoomCanalLocal(ZOOM_STORAGE_KEY);
}

export function obtenerZoomNotaLocal(): number {
  return leerZoomCanalLocal(ZOOM_NOTA_STORAGE_KEY);
}

export function aplicarZoomDocumento(zoom: number): number {
  const z = normalizarFactorZoom(zoom);
  if (typeof document === "undefined") return z;

  const root = document.documentElement;
  root.style.setProperty("--cimenta-zoom", String(z));

  if (typeof window !== "undefined" && window.cimentaDesktop?.establecerZoom) {
    // Electron maneja el zoom nativo a nivel Chromium sin escalar CSS doble.
    root.style.zoom = "";
    window.cimentaDesktop.establecerZoom(z).catch(() => {});
  } else {
    root.style.zoom = z === 1 ? "" : String(z);
  }

  return z;
}

export function guardarYAplicarZoom(zoom: number): number {
  const z = aplicarZoomDocumento(zoom);
  return persistirYEmitirZoomCanal(
    ZOOM_STORAGE_KEY,
    ZOOM_CHANGE_EVENT,
    ZOOM_BROADCAST_CHANNEL,
    z
  );
}

export function guardarZoomNota(zoom: number): number {
  return persistirYEmitirZoomCanal(
    ZOOM_NOTA_STORAGE_KEY,
    ZOOM_NOTA_CHANGE_EVENT,
    ZOOM_NOTA_BROADCAST_CHANNEL,
    zoom
  );
}
