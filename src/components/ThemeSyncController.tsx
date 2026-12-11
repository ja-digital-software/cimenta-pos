"use client";

import { useEffect } from "react";
import {
  aplicarTemaDocumento,
  obtenerTemaLocal,
  TemaAplicacion,
  THEME_BROADCAST_CHANNEL,
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
} from "@/lib/theme";
import {
  aplicarZoomDocumento,
  normalizarFactorZoom,
  obtenerZoomLocal,
  ZOOM_BROADCAST_CHANNEL,
  ZOOM_CHANGE_EVENT,
  ZOOM_STORAGE_KEY,
} from "@/lib/zoom";

/**
 * Sincroniza el tema (claro / oscuro) y el factor de zoom entre pestañas,
 * ventanas Electron y recargas de la aplicación.
 */
export function ThemeSyncController() {
  useEffect(() => {
    aplicarTemaDocumento(obtenerTemaLocal());

    if (typeof window !== "undefined" && window.cimentaDesktop?.obtenerZoom) {
      window.cimentaDesktop
        .obtenerZoom()
        .then((res) => {
          const factor = normalizarFactorZoom(res?.zoomFactor);
          try {
            window.localStorage.setItem(ZOOM_STORAGE_KEY, String(factor));
          } catch {
            // Ignorar errores de localStorage
          }
          aplicarZoomDocumento(factor);
        })
        .catch(() => {
          aplicarZoomDocumento(obtenerZoomLocal());
        });
    } else {
      aplicarZoomDocumento(obtenerZoomLocal());
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        aplicarTemaDocumento(e.newValue === "dark" ? "dark" : "light");
      }
      if (e.key === ZOOM_STORAGE_KEY) {
        aplicarZoomDocumento(normalizarFactorZoom(e.newValue));
      }
    };

    const handleLocalThemeEvent = (e: Event) => {
      const custom = e as CustomEvent<TemaAplicacion>;
      if (custom.detail === "dark" || custom.detail === "light") {
        aplicarTemaDocumento(custom.detail);
      } else {
        aplicarTemaDocumento(obtenerTemaLocal());
      }
    };

    const handleLocalZoomEvent = (e: Event) => {
      const custom = e as CustomEvent<number>;
      if (typeof custom.detail === "number") {
        aplicarZoomDocumento(custom.detail);
      } else {
        aplicarZoomDocumento(obtenerZoomLocal());
      }
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(THEME_CHANGE_EVENT, handleLocalThemeEvent);
    window.addEventListener(ZOOM_CHANGE_EVENT, handleLocalZoomEvent);

    let themeChannel: BroadcastChannel | null = null;
    let zoomChannel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        themeChannel = new BroadcastChannel(THEME_BROADCAST_CHANNEL);
        themeChannel.onmessage = (event) => {
          const tema = event?.data?.tema;
          if (tema === "dark" || tema === "light") {
            aplicarTemaDocumento(tema);
          }
        };
      } catch {
        themeChannel = null;
      }

      try {
        zoomChannel = new BroadcastChannel(ZOOM_BROADCAST_CHANNEL);
        zoomChannel.onmessage = (event) => {
          const z = event?.data?.zoom;
          if (typeof z === "number") {
            aplicarZoomDocumento(z);
          }
        };
      } catch {
        zoomChannel = null;
      }
    }

    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(THEME_CHANGE_EVENT, handleLocalThemeEvent);
      window.removeEventListener(ZOOM_CHANGE_EVENT, handleLocalZoomEvent);
      if (themeChannel) themeChannel.close();
      if (zoomChannel) zoomChannel.close();
    };
  }, []);

  return null;
}
