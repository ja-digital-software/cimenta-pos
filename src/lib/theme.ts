export type TemaAplicacion = "light" | "dark";

export const THEME_STORAGE_KEY = "cimenta_pos_theme";
export const THEME_CHANGE_EVENT = "cimenta-theme-change";
export const THEME_BROADCAST_CHANNEL = "pos_materialista_theme_channel";

export function obtenerTemaLocal(): TemaAplicacion {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function aplicarTemaDocumento(tema: TemaAplicacion): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (tema === "dark") {
    root.classList.add("dark");
    root.style.colorScheme = "dark";
  } else {
    root.classList.remove("dark");
    root.style.colorScheme = "light";
  }
}

export function guardarYAplicarTema(tema: TemaAplicacion): void {
  aplicarTemaDocumento(tema);

  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, tema);
  } catch {
    // Ignorar errores de almacenamiento (modo privado o cuota)
  }

  try {
    window.dispatchEvent(
      new CustomEvent<TemaAplicacion>(THEME_CHANGE_EVENT, { detail: tema })
    );
  } catch {
    // Ignorar si falla CustomEvent
  }

  if (typeof BroadcastChannel !== "undefined") {
    try {
      const ch = new BroadcastChannel(THEME_BROADCAST_CHANNEL);
      ch.postMessage({ tema });
      ch.close();
    } catch {
      // Ignorar si BroadcastChannel no está disponible
    }
  }
}
