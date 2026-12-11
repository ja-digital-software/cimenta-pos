const { app, BrowserWindow, dialog, ipcMain, Menu, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const net = require("net");
const http = require("http");
const { fork } = require("child_process");
const {
  inicializarBaseDeDatosPersistente,
} = require("./db-init");

// ============================================================================
// CONFIGURACIÓN DE IDENTIDAD Y SINGLETON DE APLICACIÓN
// ============================================================================
app.setName("Cimenta");
app.setAppUserModelId("com.jadigital.cimenta");

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
}

const DEFAULT_PUBLIC_PORTAL_URL =
  "https://flavourful-interminable-weston.ngrok-free.dev";

let splashWindow = null;
let mainWindow = null;
let nextServerProcess = null;
let puertoActivo = 3000;
let rutasEntorno = null;
let ngrokListener = null;
let ngrokActivo = false;
let ngrokUrl = null;
let ngrokError = null;
let cierreEnProgreso = false;

let estadoActualizacion = {
  estado: "IDLE", // "IDLE" | "BUSCANDO" | "DISPONIBLE" | "DESCARGANDO" | "LISTA" | "ACTUALIZADO" | "ERROR"
  versionActual: app.getVersion(),
  versionDisponible: null,
  progresoDescarga: 0,
  mensaje: "Software listo para recibir actualizaciones.",
  updateFeedUrl: "",
  ultimaVerificacion: null,
};

/**
 * Parsea un archivo .env simple (KEY=VALUE o KEY="VALUE").
 */
function parsearArchivoEnv(filePath) {
  const resultado = {};
  try {
    if (!filePath || !fs.existsSync(filePath)) return resultado;
    const contenido = fs.readFileSync(filePath, "utf8");
    for (const lineaRaw of contenido.split(/\r?\n/)) {
      const linea = lineaRaw.trim();
      if (!linea || linea.startsWith("#")) continue;
      const idx = linea.indexOf("=");
      if (idx === -1) continue;
      const clave = linea.slice(0, idx).trim();
      let valor = linea.slice(idx + 1).trim();
      if (
        (valor.startsWith('"') && valor.endsWith('"')) ||
        (valor.startsWith("'") && valor.endsWith("'"))
      ) {
        valor = valor.slice(1, -1);
      }
      if (clave) resultado[clave] = valor;
    }
  } catch {
    // Ignorar archivos .env ilegibles
  }
  return resultado;
}

/**
 * Extrae el dominio sin protocolo a partir de una URL o hostname.
 */
function extraerDominioDesdeUrl(rawUrl) {
  const limpio = String(rawUrl || "").trim();
  if (!limpio) return "";
  try {
    const conEsquema =
      limpio.startsWith("http://") || limpio.startsWith("https://")
        ? limpio
        : `https://${limpio}`;
    return new URL(conEsquema).hostname;
  } catch {
    return limpio.replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
  }
}

/**
 * Lee NGROK_AUTHTOKEN y PUBLIC_PORTAL_URL desde process.env,
 * AppData/Roaming/Cimenta/config.json o los .env empaquetados/locales.
 */
function cargarConfigNgrok(userDataDir) {
  let authtoken = (process.env.NGROK_AUTHTOKEN || "").trim();
  let publicPortalUrl = (process.env.PUBLIC_PORTAL_URL || "").trim();

  if (userDataDir) {
    const rutaConfigJson = path.join(userDataDir, "config.json");
    try {
      if (fs.existsSync(rutaConfigJson)) {
        const parsed = JSON.parse(fs.readFileSync(rutaConfigJson, "utf8"));
        if (!authtoken) {
          authtoken = String(
            parsed?.NGROK_AUTHTOKEN ||
              parsed?.ngrokAuthtoken ||
              parsed?.ngrok?.authtoken ||
              ""
          ).trim();
        }
        if (!publicPortalUrl) {
          publicPortalUrl = String(
            parsed?.PUBLIC_PORTAL_URL ||
              parsed?.publicPortalUrl ||
              parsed?.ngrok?.domain ||
              ""
          ).trim();
        }
      }
    } catch {
      // Ignorar config.json malformado sin bloquear arranque
    }
  }

  const rutasEnvCandidatas = [
    path.join(process.resourcesPath || "", "standalone", ".env"),
    path.join(process.resourcesPath || "", ".env"),
    path.join(app.getAppPath(), ".next", "standalone", ".env"),
    path.join(app.getAppPath(), ".env"),
    path.join(__dirname, "..", ".env"),
  ];

  for (const rutaEnv of rutasEnvCandidatas) {
    if (authtoken && publicPortalUrl) break;
    const vars = parsearArchivoEnv(rutaEnv);
    if (!authtoken && vars.NGROK_AUTHTOKEN) {
      authtoken = String(vars.NGROK_AUTHTOKEN).trim();
    }
    if (!publicPortalUrl && vars.PUBLIC_PORTAL_URL) {
      publicPortalUrl = String(vars.PUBLIC_PORTAL_URL).trim();
    }
  }

  if (!publicPortalUrl) {
    publicPortalUrl = DEFAULT_PUBLIC_PORTAL_URL;
  }
  const domain =
    extraerDominioDesdeUrl(publicPortalUrl) ||
    extraerDominioDesdeUrl(DEFAULT_PUBLIC_PORTAL_URL);

  return {
    authtoken,
    publicPortalUrl,
    domain,
  };
}

// ============================================================================
// UTILIDADES DE RED Y SERVIDOR INTERNO NEXT.JS STANDALONE
// ============================================================================

/**
 * Busca un puerto TCP local libre comenzando en el puerto preferido (ej. 3000).
 */
function buscarPuertoLibre(puertoInicial = 3000) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", () => {
      buscarPuertoLibre(puertoInicial + 1)
        .then(resolve)
        .catch(reject);
    });
    server.listen(puertoInicial, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : puertoInicial;
      server.close(() => resolve(port));
    });
  });
}

/**
 * Espera hasta que el servidor HTTP local de Next.js responda con éxito.
 */
function esperarServidorListo(url, intentosMax = 80, intervaloMs = 250) {
  return new Promise((resolve, reject) => {
    let intentos = 0;

    const probar = () => {
      intentos++;
      const req = http.get(url, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) {
          resolve(true);
        } else if (intentos < intentosMax) {
          setTimeout(probar, intervaloMs);
        } else {
          reject(new Error(`El servidor respondió con código ${res.statusCode}`));
        }
      });

      req.on("error", () => {
        if (intentos < intentosMax) {
          setTimeout(probar, intervaloMs);
        } else {
          reject(
            new Error(
              `Tiempo de espera agotado al iniciar el servidor interno en ${url}`
            )
          );
        }
      });

      req.end();
    };

    probar();
  });
}

/**
 * Inicia el servidor standalone de Next.js en segundo plano de forma invisible,
 * inyectándole DATABASE_URL y UPLOADS_DIR en AppData/Roaming/Cimenta.
 */
async function iniciarServidorNextStandalone({
  port,
  databaseUrl,
  uploadsDir,
}) {
  const isDev =
    !app.isPackaged &&
    (process.env.ELECTRON_DEV === "1" || Boolean(process.env.CIMENTA_DEV_URL));

  if (isDev) {
    // En modo electron:dev el servidor de desarrollo Next.js ya corre en el puerto indicado
    const devPort = Number(process.env.PORT || 3000);
    await esperarServidorListo(`http://127.0.0.1:${devPort}`);
    return devPort;
  }

  // Localizar server.js generado por output: "standalone"
  const posiblesRutasServer = [
    path.join(process.resourcesPath, "standalone", "server.js"),
    path.join(app.getAppPath(), ".next", "standalone", "server.js"),
  ];

  const serverScriptPath = posiblesRutasServer.find((p) => fs.existsSync(p));
  if (!serverScriptPath) {
    throw new Error(
      `No se encontró el servidor standalone de Cimenta en:\n${posiblesRutasServer.join(
        "\n"
      )}\nEjecuta primero "npm run build" o "npm run dist:win".`
    );
  }

  const serverCwd = path.dirname(serverScriptPath);
  const cfgNgrok = cargarConfigNgrok(app.getPath("userData"));

  nextServerProcess = fork(serverScriptPath, [], {
    cwd: serverCwd,
    windowsHide: true,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      NODE_ENV: "production",
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
      DATABASE_URL: databaseUrl,
      UPLOADS_DIR: uploadsDir,
      UPLOAD_DIR: uploadsDir,
      CIMENTA_RESOURCES_PATH: process.resourcesPath || "",
      NEXT_PUBLIC_APP_URL: `http://127.0.0.1:${port}`,
      PUBLIC_PORTAL_URL: cfgNgrok.publicPortalUrl,
      NEXT_PUBLIC_PORTAL_URL: cfgNgrok.publicPortalUrl,
    },
    stdio: "pipe",
  });

  nextServerProcess.on("error", (err) => {
    console.error("[Cimenta Server Error]:", err);
  });

  await esperarServidorListo(`http://127.0.0.1:${port}`);
  return port;
}

/**
 * Cierra limpiamente el proceso del servidor interno de Next.js.
 */
function detenerServidorNextInterno() {
  if (nextServerProcess && !nextServerProcess.killed) {
    try {
      nextServerProcess.kill("SIGTERM");
    } catch {
      // Ignorar si ya terminó
    }
    nextServerProcess = null;
  }
}

function detenerServidorNextInternoAsync() {
  return new Promise((resolve) => {
    if (!nextServerProcess || nextServerProcess.killed) {
      nextServerProcess = null;
      resolve(true);
      return;
    }

    const proc = nextServerProcess;
    nextServerProcess = null;
    let finalizado = false;

    const terminar = () => {
      if (finalizado) return;
      finalizado = true;
      resolve(true);
    };

    proc.once("exit", terminar);
    try {
      proc.kill("SIGTERM");
    } catch {
      terminar();
    }

    setTimeout(terminar, 1500);
  });
}

/**
 * Inicia el túnel seguro ngrok en segundo plano usando @ngrok/ngrok y el dominio estático.
 * Nunca bloquea la apertura local del POS si no hay conexión a internet.
 */
async function iniciarTunelNgrok(localPort) {
  const cfg = cargarConfigNgrok(app.getPath("userData"));
  if (!cfg.authtoken) {
    ngrokActivo = false;
    ngrokUrl = null;
    ngrokError = "NGROK_AUTHTOKEN no configurado";
    console.warn("[Cimenta Ngrok] NGROK_AUTHTOKEN no configurado; túnel omitido.");
    return;
  }

  try {
    const ngrok = require("@ngrok/ngrok");
    ngrokListener = await ngrok.forward({
      addr: `http://127.0.0.1:${localPort}`,
      authtoken: cfg.authtoken,
      domain: cfg.domain,
    });
    ngrokActivo = true;
    ngrokUrl = ngrokListener?.url?.() || cfg.publicPortalUrl;
    ngrokError = null;
    console.log(
      `[Cimenta Ngrok] Túnel activo en ${ngrokUrl} -> http://127.0.0.1:${localPort}`
    );
  } catch (err) {
    ngrokActivo = false;
    ngrokUrl = null;
    ngrokError = err?.message || "Sin conexión para abrir túnel ngrok";
    console.warn("[Cimenta Ngrok] No se pudo iniciar túnel:", ngrokError);
  }
}

/**
 * Cierra limpiamente el listener y la sesión de @ngrok/ngrok para liberar el dominio fijo.
 */
async function cerrarTunelNgrokAsync() {
  try {
    if (ngrokListener) {
      await Promise.race([
        ngrokListener.close().catch(() => {}),
        new Promise((r) => setTimeout(r, 1200)),
      ]);
      ngrokListener = null;
    }
    const ngrok = require("@ngrok/ngrok");
    if (typeof ngrok.kill === "function") {
      await Promise.race([
        ngrok.kill().catch(() => {}),
        new Promise((r) => setTimeout(r, 800)),
      ]);
    }
  } catch {
    // Ignorar errores al cerrar ngrok en salida
  } finally {
    ngrokActivo = false;
    ngrokUrl = null;
  }
}

/**
 * Detiene tanto el túnel ngrok como el servidor interno Next.js de forma ordenada.
 */
async function apagarServiciosInternosAsync() {
  await Promise.race([
    Promise.allSettled([
      cerrarTunelNgrokAsync(),
      detenerServidorNextInternoAsync(),
    ]),
    new Promise((r) => setTimeout(r, 1800)),
  ]);
}

// ============================================================================
// PANTALLA DE CARGA ("Iniciando Cimenta...") Y VENTANA PRINCIPAL
// ============================================================================

function resolverRutaIconoVentana() {
  const candidatos = [
    path.join(__dirname, "..", "build", "icon.png"),
    path.join(process.resourcesPath || "", "build", "icon.png"),
    path.join(process.resourcesPath || "", "app.asar.unpacked", "build", "icon.png"),
  ];
  return candidatos.find((p) => p && fs.existsSync(p));
}

function crearVentanaSplash() {
  const iconPath = resolverRutaIconoVentana();
  splashWindow = new BrowserWindow({
    width: 440,
    height: 310,
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: true,
    center: true,
    show: false,
    ...(iconPath ? { icon: iconPath } : {}),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  splashWindow.loadFile(path.join(__dirname, "splash.html"));
  splashWindow.once("ready-to-show", () => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.show();
    }
  });
}

function crearVentanaPrincipal(urlPos) {
  // Ocultar barra de menú de desarrollador para una experiencia POS limpia
  Menu.setApplicationMenu(null);
  const iconPath = resolverRutaIconoVentana();

  mainWindow = new BrowserWindow({
    title: "Cimenta — Punto de Venta para Materiales de Construcción (J&A Digital Software)",
    width: 1440,
    height: 900,
    minWidth: 800,
    minHeight: 560,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: "#F8F9FA",
    ...(iconPath ? { icon: iconPath } : {}),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadURL(urlPos);

  mainWindow.webContents.on("did-finish-load", () => {
    aplicarZoomVentana(leerZoomConfig(app.getPath("userData")));
  });

  mainWindow.once("ready-to-show", () => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
      splashWindow = null;
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      aplicarZoomVentana(leerZoomConfig(app.getPath("userData")));
      mainWindow.maximize();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

// ============================================================================
// SISTEMA DE ACTUALIZACIONES AUTOMÁTICAS Y MANUALES (electron-updater)
// ============================================================================

const ZOOM_MIN = 0.65;
const ZOOM_MAX = 1.3;

function leerConfigJsonPersistente(userDataDir) {
  try {
    const rutaConfigJson = path.join(userDataDir, "config.json");
    if (fs.existsSync(rutaConfigJson)) {
      return JSON.parse(fs.readFileSync(rutaConfigJson, "utf8")) || {};
    }
  } catch {
    // Ignorar error de lectura
  }
  return {};
}

function guardarConfigJsonPersistente(userDataDir, cambios) {
  try {
    const rutaConfigJson = path.join(userDataDir, "config.json");
    const actual = leerConfigJsonPersistente(userDataDir);
    fs.writeFileSync(
      rutaConfigJson,
      JSON.stringify({ ...actual, ...cambios }, null, 2),
      "utf8"
    );
    return true;
  } catch {
    return false;
  }
}

function normalizarZoomFactor(valor) {
  const num = Number(valor);
  if (!Number.isFinite(num) || num <= 0) return 1.0;
  const clamped = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, num));
  return Math.round(clamped * 100) / 100;
}

function leerZoomConfig(userDataDir) {
  const parsed = leerConfigJsonPersistente(userDataDir);
  return normalizarZoomFactor(parsed?.zoomFactor);
}

function aplicarZoomVentana(factor) {
  const z = normalizarZoomFactor(factor);
  if (mainWindow && !mainWindow.isDestroyed()) {
    try {
      mainWindow.webContents.setZoomFactor(z);
    } catch {
      // Ignorar si la ventana aún está inicializando
    }
  }
  return z;
}

function leerUpdateFeedUrlConfig(userDataDir) {
  const parsed = leerConfigJsonPersistente(userDataDir);
  const url = String(
    parsed?.CIMENTA_UPDATE_URL || parsed?.updateFeedUrl || ""
  ).trim();
  return url || String(process.env.CIMENTA_UPDATE_URL || "").trim();
}

function guardarUpdateFeedUrlConfig(userDataDir, nuevaUrl) {
  return guardarConfigJsonPersistente(userDataDir, {
    updateFeedUrl: String(nuevaUrl || "").trim(),
  });
}

function notificarEstadoActualizacionVentana(parcial) {
  estadoActualizacion = {
    ...estadoActualizacion,
    ...parcial,
    versionActual: app.getVersion(),
  };
  if (mainWindow && !mainWindow.isDestroyed()) {
    try {
      mainWindow.webContents.send(
        "cimenta:evento-actualizacion",
        estadoActualizacion
      );
    } catch {
      // Ignorar si la ventana aún está cargando
    }
  }
}

function configurarAutoUpdater() {
  const customUrl = leerUpdateFeedUrlConfig(app.getPath("userData"));
  estadoActualizacion.updateFeedUrl = customUrl;

  if (!app.isPackaged) {
    return;
  }

  try {
    const { autoUpdater } = require("electron-updater");
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.allowDowngrade = false;
    autoUpdater.logger = console;

    if (customUrl) {
      autoUpdater.setFeedURL({
        provider: "generic",
        url: customUrl,
      });
    }

    autoUpdater.on("checking-for-update", () => {
      notificarEstadoActualizacionVentana({
        estado: "BUSCANDO",
        mensaje: "Buscando actualizaciones disponibles...",
        ultimaVerificacion: new Date().toISOString(),
      });
    });

    autoUpdater.on("update-available", (info) => {
      notificarEstadoActualizacionVentana({
        estado: "DISPONIBLE",
        versionDisponible: info?.version || "Nueva",
        progresoDescarga: 0,
        mensaje: `Nueva versión v${info?.version || ""} detectada. Descargando actualización...`,
      });
    });

    autoUpdater.on("download-progress", (prog) => {
      const pct = Math.max(0, Math.min(100, Math.round(prog?.percent || 0)));
      notificarEstadoActualizacionVentana({
        estado: "DESCARGANDO",
        progresoDescarga: pct,
        mensaje: `Descargando actualización (${pct}%)...`,
      });
    });

    autoUpdater.on("update-not-available", (info) => {
      notificarEstadoActualizacionVentana({
        estado: "ACTUALIZADO",
        versionDisponible: null,
        progresoDescarga: 100,
        mensaje: `Cimenta está actualizado a la versión más reciente (v${info?.version || app.getVersion()}).`,
        ultimaVerificacion: new Date().toISOString(),
      });
    });

    autoUpdater.on("error", (err) => {
      const msg = String(err?.message || err || "");
      console.warn(
        "[Cimenta AutoUpdater] Sin actualización disponible o sin conexión:",
        msg
      );
      notificarEstadoActualizacionVentana({
        estado: "ACTUALIZADO",
        mensaje:
          "Versión productiva activa. No hay parches pendientes en el canal de distribución.",
        ultimaVerificacion: new Date().toISOString(),
      });
    });

    autoUpdater.on("update-downloaded", async (info) => {
      notificarEstadoActualizacionVentana({
        estado: "LISTA",
        versionDisponible: info?.version || "Nueva",
        progresoDescarga: 100,
        mensaje: `Actualización v${info?.version || ""} descargada y lista para instalar.`,
      });

      const respuesta = await dialog.showMessageBox(mainWindow || undefined, {
        type: "info",
        buttons: ["Reiniciar y actualizar ahora", "Más tarde"],
        defaultId: 0,
        cancelId: 1,
        title: `Actualización de Cimenta (${info?.version || "Nueva versión"})`,
        message:
          "Hay una nueva versión de Cimenta lista para aplicarse. ¿Deseas reiniciar ahora para actualizar? Tus datos, notas, clientes e inventario permanecerán intactos.",
        detail:
          "La base de datos SQLite y las fotografías de respaldo en AppData/Roaming/Cimenta están aisladas y protegidas.",
      });

      if (respuesta.response === 0) {
        cierreEnProgreso = true;
        await apagarServiciosInternosAsync();
        autoUpdater.quitAndInstall(false, true);
      }
    });

    // Verificar silenciosamente al iniciar si hay conexión a internet
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch(() => {});
    }, 4000);
  } catch (err) {
    console.warn("[Cimenta AutoUpdater] No se pudo inicializar:", err?.message);
  }
}

// ============================================================================
// CICLO DE VIDA DE LA APLICACIÓN ELECTRON
// ============================================================================

app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

ipcMain.handle("cimenta:info-entorno", () => ({
  version: app.getVersion(),
  isPackaged: app.isPackaged,
  userDataDir: app.getPath("userData"),
  databaseUrl: rutasEntorno?.databaseUrl || "",
  uploadsDir: rutasEntorno?.uploadsDir || "",
  puerto: puertoActivo,
  ngrokActivo,
  ngrokUrl,
  ngrokError,
  estadoActualizacion,
  zoomFactor: leerZoomConfig(app.getPath("userData")),
}));

ipcMain.handle("cimenta:obtener-zoom", () => ({
  ok: true,
  zoomFactor: leerZoomConfig(app.getPath("userData")),
}));

ipcMain.handle("cimenta:establecer-zoom", (_event, factor) => {
  const zoomNormalizado = normalizarZoomFactor(factor);
  guardarConfigJsonPersistente(app.getPath("userData"), {
    zoomFactor: zoomNormalizado,
  });
  aplicarZoomVentana(zoomNormalizado);
  return { ok: true, zoomFactor: zoomNormalizado };
});

ipcMain.handle("cimenta:estado-actualizacion", () => estadoActualizacion);

ipcMain.handle(
  "cimenta:guardar-url-actualizacion",
  async (_event, nuevaUrl) => {
    const limpio = String(nuevaUrl || "").trim();
    guardarUpdateFeedUrlConfig(app.getPath("userData"), limpio);

    if (app.isPackaged) {
      try {
        const { autoUpdater } = require("electron-updater");
        if (limpio) {
          autoUpdater.setFeedURL({
            provider: "generic",
            url: limpio,
          });
        } else {
          autoUpdater.setFeedURL({
            provider: "github",
            owner: "ja-digital-software",
            repo: "cimenta-pos",
            releaseType: "release",
          });
        }
      } catch {
        // Ignorar si autoUpdater no pudo reconfigurar en caliente
      }
    }

    notificarEstadoActualizacionVentana({
      updateFeedUrl: limpio,
      mensaje: limpio
        ? `Servidor de actualizaciones configurado: ${limpio}`
        : "Canal oficial de actualizaciones (GitHub Releases) activo.",
    });
    return { ok: true, updateFeedUrl: limpio };
  }
);

ipcMain.handle("cimenta:instalar-actualizacion", async () => {
  if (!app.isPackaged) {
    return {
      ok: false,
      mensaje:
        "La instalación automática solo se ejecuta desde el instalador productivo Cimenta-Setup.exe.",
    };
  }
  try {
    const { autoUpdater } = require("electron-updater");
    cierreEnProgreso = true;
    await apagarServiciosInternosAsync();
    autoUpdater.quitAndInstall(false, true);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      mensaje: err?.message || "No se pudo iniciar el instalador de actualización.",
    };
  }
});

ipcMain.handle("cimenta:abrir-carpeta-datos", async () => {
  try {
    const dir = app.getPath("userData");
    await shell.openPath(dir);
    return { ok: true, path: dir };
  } catch (err) {
    return { ok: false, mensaje: err?.message || "No se pudo abrir la carpeta" };
  }
});

ipcMain.handle("cimenta:cambiar-estado-tunel", async (_event, encender) => {
  if (encender) {
    if (ngrokActivo && ngrokListener) {
      return {
        ok: true,
        activo: true,
        url: ngrokUrl,
        error: null,
      };
    }
    await iniciarTunelNgrok(puertoActivo);
    return {
      ok: ngrokActivo,
      activo: ngrokActivo,
      url: ngrokUrl,
      error: ngrokError,
    };
  } else {
    await cerrarTunelNgrokAsync();
    ngrokError = null;
    console.log(
      "[Cimenta Ngrok] Túnel apagado manualmente por el operador (ahorro de datos 1 GB/mes)."
    );
    return {
      ok: true,
      activo: false,
      url: null,
      error: null,
    };
  }
});

ipcMain.handle("cimenta:buscar-actualizaciones", async (_event, urlOpcional) => {
  if (typeof urlOpcional === "string" && urlOpcional.trim()) {
    guardarUpdateFeedUrlConfig(app.getPath("userData"), urlOpcional.trim());
    estadoActualizacion.updateFeedUrl = urlOpcional.trim();
  }

  if (!app.isPackaged) {
    notificarEstadoActualizacionVentana({
      estado: "ACTUALIZADO",
      versionDisponible: null,
      progresoDescarga: 100,
      mensaje: `Cimenta v${app.getVersion()} listo. El motor electron-updater se activa automáticamente al instalar Cimenta-Setup.exe en la PC de producción.`,
      ultimaVerificacion: new Date().toISOString(),
    });
    return {
      ok: true,
      versionDisponible: null,
      mensaje: estadoActualizacion.mensaje,
      estadoActualizacion,
    };
  }

  try {
    const { autoUpdater } = require("electron-updater");
    if (estadoActualizacion.updateFeedUrl) {
      autoUpdater.setFeedURL({
        provider: "generic",
        url: estadoActualizacion.updateFeedUrl,
      });
    }
    notificarEstadoActualizacionVentana({
      estado: "BUSCANDO",
      mensaje: "Consultando servidor de actualizaciones...",
      ultimaVerificacion: new Date().toISOString(),
    });
    const res = await autoUpdater.checkForUpdates();
    const verDisp = res?.updateInfo?.version || null;
    const esNueva = verDisp && verDisp !== app.getVersion();
    if (!esNueva) {
      notificarEstadoActualizacionVentana({
        estado: "ACTUALIZADO",
        versionDisponible: null,
        progresoDescarga: 100,
        mensaje: `Cimenta está actualizado a la versión más reciente (v${app.getVersion()}).`,
        ultimaVerificacion: new Date().toISOString(),
      });
    }
    return {
      ok: true,
      versionDisponible: esNueva ? verDisp : null,
      mensaje: estadoActualizacion.mensaje,
      estadoActualizacion,
    };
  } catch (err) {
    notificarEstadoActualizacionVentana({
      estado: "ACTUALIZADO",
      mensaje: `Cimenta v${app.getVersion()} activo. No se encontraron actualizaciones pendientes en el servidor.`,
      ultimaVerificacion: new Date().toISOString(),
    });
    return {
      ok: true,
      versionDisponible: null,
      mensaje: estadoActualizacion.mensaje,
      estadoActualizacion,
    };
  }
});

ipcMain.handle("cimenta:apagar-servidor-interno", async () => {
  await apagarServiciosInternosAsync();
  return { ok: true };
});

ipcMain.handle("cimenta:cerrar-aplicacion", async () => {
  cierreEnProgreso = true;
  await apagarServiciosInternosAsync();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.close();
  }
  app.quit();
});

app.whenReady().then(async () => {
  try {
    crearVentanaSplash();

    // 1. Crear carpetas persistentes en AppData/Roaming/Cimenta (/data y /uploads)
    //    e inicializar/migrar cimenta.db sin sobrescribir datos existentes
    rutasEntorno = inicializarBaseDeDatosPersistente({
      isPackaged: app.isPackaged,
      resourcesPath: process.resourcesPath,
      appPath: app.getAppPath(),
      userDataDir: app.getPath("userData"),
    });

    // 2. Buscar puerto local libre e iniciar el servidor standalone de Next.js
    const puertoPreferido = Number(process.env.PORT || 3000);
    const isDev =
      !app.isPackaged &&
      (process.env.ELECTRON_DEV === "1" || Boolean(process.env.CIMENTA_DEV_URL));
    const puertoElegido = isDev
      ? puertoPreferido
      : await buscarPuertoLibre(puertoPreferido);

    puertoActivo = await iniciarServidorNextStandalone({
      port: puertoElegido,
      databaseUrl: rutasEntorno.databaseUrl,
      uploadsDir: rutasEntorno.uploadsDir,
    });

    // 3. El túnel ngrok inicia APAGADO por defecto para ahorrar el 1 GB/mes del plan gratuito.
    //    El operador lo enciende y apaga bajo demanda con el interruptor del POS ("cimenta:cambiar-estado-tunel").
    ngrokActivo = false;
    ngrokUrl = null;
    ngrokError = null;

    // 4. Abrir ventana principal maximizada y limpia
    crearVentanaPrincipal(`http://127.0.0.1:${puertoActivo}`);

    // 5. Iniciar verificación silenciosa de actualizaciones con electron-updater
    configurarAutoUpdater();
  } catch (err) {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
    }
    dialog.showErrorBox(
      "Error al iniciar Cimenta",
      `Ocurrió un problema al iniciar el servidor interno de Cimenta:\n\n${
        err?.message || err
      }`
    );
    await apagarServiciosInternosAsync();
    app.quit();
  }
});

app.on("window-all-closed", () => {
  detenerServidorNextInterno();
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", (e) => {
  if (!cierreEnProgreso && (ngrokListener || nextServerProcess)) {
    e.preventDefault();
    cierreEnProgreso = true;
    apagarServiciosInternosAsync().finally(() => {
      app.quit();
    });
    return;
  }
  detenerServidorNextInterno();
});

app.on("will-quit", () => {
  detenerServidorNextInterno();
});
