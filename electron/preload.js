const { contextBridge, ipcRenderer } = require("electron");

/**
 * Puente seguro (Context Bridge) de Cimenta Desktop (Electron)
 * Expone información del entorno de escritorio, control de actualizaciones,
 * carpeta de datos persistente y cierre seguro del servidor.
 */
contextBridge.exposeInMainWorld("cimentaDesktop", {
  esElectron: true,
  plataforma: process.platform,
  obtenerInfoEntorno: () => ipcRenderer.invoke("cimenta:info-entorno"),
  obtenerEstadoActualizacion: () =>
    ipcRenderer.invoke("cimenta:estado-actualizacion"),
  buscarActualizaciones: (urlOpcional) =>
    ipcRenderer.invoke("cimenta:buscar-actualizaciones", urlOpcional),
  guardarUrlActualizacion: (nuevaUrl) =>
    ipcRenderer.invoke("cimenta:guardar-url-actualizacion", nuevaUrl),
  instalarActualizacion: () =>
    ipcRenderer.invoke("cimenta:instalar-actualizacion"),
  abrirCarpetaDatos: () => ipcRenderer.invoke("cimenta:abrir-carpeta-datos"),
  suscribirEventosActualizacion: (callback) => {
    const handler = (_event, payload) => {
      if (typeof callback === "function") callback(payload);
    };
    ipcRenderer.on("cimenta:evento-actualizacion", handler);
    return () => {
      ipcRenderer.removeListener("cimenta:evento-actualizacion", handler);
    };
  },
  apagarServidorInterno: () =>
    ipcRenderer.invoke("cimenta:apagar-servidor-interno"),
  cerrarAplicacion: () => ipcRenderer.invoke("cimenta:cerrar-aplicacion"),
  cambiarEstadoTunel: (encender) =>
    ipcRenderer.invoke("cimenta:cambiar-estado-tunel", Boolean(encender)),
  obtenerZoom: () => ipcRenderer.invoke("cimenta:obtener-zoom"),
  establecerZoom: (factor) =>
    ipcRenderer.invoke("cimenta:establecer-zoom", factor),
});
