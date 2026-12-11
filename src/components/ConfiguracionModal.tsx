"use client";

import React, { useEffect, useState } from "react";
import {
  Settings,
  X,
  Building2,
  MapPin,
  Phone,
  FileText,
  Hash,
  Lock,
  CheckCircle2,
  RotateCcw,
  ShieldCheck,
  Landmark,
  Download,
  RefreshCw,
  FolderOpen,
  HardDrive,
  Sun,
  Moon,
  ZoomIn,
  ZoomOut,
  Monitor,
} from "lucide-react";
import {
  APP_CONFIG,
  DEFAULT_EMPRESA_CONFIG,
  EmpresaClienteConfig,
} from "@/config/app.config";
import { EstadoActualizacionDesktop } from "@/types/pos";
import {
  guardarYAplicarTema,
  obtenerTemaLocal,
  TemaAplicacion,
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
} from "@/lib/theme";
import {
  guardarYAplicarZoom,
  guardarZoomNota,
  normalizarFactorZoom,
  obtenerZoomLocal,
  obtenerZoomNotaLocal,
  ZOOM_CHANGE_EVENT,
  ZOOM_DEFAULT,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_NOTA_CHANGE_EVENT,
  ZOOM_NOTA_STORAGE_KEY,
  ZOOM_PRESETS,
  ZOOM_STEP,
  ZOOM_STORAGE_KEY,
} from "@/lib/zoom";

interface ControlEscalaZoomProps {
  titulo: string;
  descripcion: string;
  icono: React.ReactNode;
  valor: number;
  etiquetaAria: string;
  onChange: (nuevoValor: number) => void;
}

/**
 * Tarjeta reutilizable de escala/zoom (-, %, +, restablecer 100%, deslizador y accesos rápidos).
 */
function ControlEscalaZoom({
  titulo,
  descripcion,
  icono,
  valor,
  etiquetaAria,
  onChange,
}: ControlEscalaZoomProps) {
  const porcentaje = Math.round(valor * 100);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 rounded-lg bg-slate-100 border border-slate-200 text-blue-700 shrink-0">
            {icono}
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              {titulo}
            </h3>
            <p className="text-[11px] text-slate-600 mt-0.5">{descripcion}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onChange(valor - ZOOM_STEP)}
            disabled={valor <= ZOOM_MIN}
            title={`Alejar ${etiquetaAria} (-5%)`}
            aria-label={`Alejar ${etiquetaAria}`}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-300 bg-[#F8F9FA] hover:bg-slate-200 disabled:opacity-45 text-xs font-extrabold text-slate-800 transition"
          >
            <ZoomOut className="w-4 h-4 text-blue-700" />
          </button>

          <span
            className="min-w-[60px] text-center px-2.5 py-2 rounded-lg bg-slate-900 text-white font-mono text-xs font-black"
            title={`Escala actual de ${etiquetaAria}`}
          >
            {porcentaje}%
          </span>

          <button
            type="button"
            onClick={() => onChange(valor + ZOOM_STEP)}
            disabled={valor >= ZOOM_MAX}
            title={`Acercar ${etiquetaAria} (+5%)`}
            aria-label={`Acercar ${etiquetaAria}`}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-300 bg-[#F8F9FA] hover:bg-slate-200 disabled:opacity-45 text-xs font-extrabold text-slate-800 transition"
          >
            <ZoomIn className="w-4 h-4 text-blue-700" />
          </button>

          {porcentaje !== 100 && (
            <button
              type="button"
              onClick={() => onChange(ZOOM_DEFAULT)}
              title={`Restablecer escala de ${etiquetaAria} a 100%`}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-300 bg-slate-100 hover:bg-slate-200 text-[11px] font-extrabold text-slate-700 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              100%
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 pt-1">
        <span className="text-[11px] font-mono font-bold text-slate-500">
          {Math.round(ZOOM_MIN * 100)}%
        </span>
        <input
          type="range"
          min={Math.round(ZOOM_MIN * 100)}
          max={Math.round(ZOOM_MAX * 100)}
          step={Math.round(ZOOM_STEP * 100)}
          value={porcentaje}
          onChange={(e) => onChange(Number(e.target.value) / 100)}
          aria-label={`Porcentaje de zoom de ${etiquetaAria}`}
          className="flex-1 accent-blue-700 cursor-pointer"
        />
        <span className="text-[11px] font-mono font-bold text-slate-500">
          {Math.round(ZOOM_MAX * 100)}%
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {ZOOM_PRESETS.map((preset) => {
          const activo = porcentaje === Math.round(preset.factor * 100);
          return (
            <button
              key={preset.factor}
              type="button"
              onClick={() => onChange(preset.factor)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-extrabold transition ${
                activo
                  ? "bg-blue-700 border-blue-700 text-white shadow-2xs"
                  : "bg-[#F8F9FA] border-slate-300 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {preset.etiqueta}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface ConfiguracionModalProps {
  abierto: boolean;
  configActual: EmpresaClienteConfig;
  onClose: () => void;
  onGuardarConfig: (nuevaConfig: EmpresaClienteConfig) => void;
}

export function ConfiguracionModal({
  abierto,
  configActual,
  onClose,
  onGuardarConfig,
}: ConfiguracionModalProps) {
  const [nombreEmpresa, setNombreEmpresa] = useState(
    configActual.nombreEmpresa
  );
  const [giroEmpresa, setGiroEmpresa] = useState(configActual.giroEmpresa);
  const [rfc, setRfc] = useState(configActual.rfc);
  const [direccion, setDireccion] = useState(configActual.direccion);
  const [telefono, setTelefono] = useState(configActual.telefono);
  const [esloganEmpresa, setEsloganEmpresa] = useState(
    configActual.esloganEmpresa
  );
  const [folioInicialNota, setFolioInicialNota] = useState(
    String(configActual.folioInicialNota || 1043)
  );
  const [leyendaListaPrecios, setLeyendaListaPrecios] = useState(
    configActual.leyendaListaPrecios ||
      DEFAULT_EMPRESA_CONFIG.leyendaListaPrecios ||
      ""
  );
  const [bancoNombre, setBancoNombre] = useState(
    configActual.bancoNombre || DEFAULT_EMPRESA_CONFIG.bancoNombre
  );
  const [bancoTitular, setBancoTitular] = useState(
    configActual.bancoTitular ?? DEFAULT_EMPRESA_CONFIG.bancoTitular
  );
  const [bancoCuenta, setBancoCuenta] = useState(
    configActual.bancoCuenta ?? DEFAULT_EMPRESA_CONFIG.bancoCuenta
  );
  const [bancoClabe, setBancoClabe] = useState(
    configActual.bancoClabe ?? DEFAULT_EMPRESA_CONFIG.bancoClabe
  );
  const [bancoInstrucciones, setBancoInstrucciones] = useState(
    configActual.bancoInstrucciones ??
      DEFAULT_EMPRESA_CONFIG.bancoInstrucciones ??
      ""
  );
  const [errorForm, setErrorForm] = useState("");
  const [temaVisual, setTemaVisual] = useState<TemaAplicacion>("light");
  const [zoomVisual, setZoomVisual] = useState<number>(ZOOM_DEFAULT);
  const [zoomNotaVisual, setZoomNotaVisual] = useState<number>(ZOOM_DEFAULT);

  useEffect(() => {
    if (!abierto) return;
    setTemaVisual(obtenerTemaLocal());
    setZoomVisual(obtenerZoomLocal());
    setZoomNotaVisual(obtenerZoomNotaLocal());

    if (typeof window !== "undefined" && window.cimentaDesktop?.obtenerZoom) {
      window.cimentaDesktop
        .obtenerZoom()
        .then((res) => {
          const factor = normalizarFactorZoom(res?.zoomFactor);
          setZoomVisual(factor);
        })
        .catch(() => {});
    }

    const syncTema = () => setTemaVisual(obtenerTemaLocal());
    const syncZoom = () => setZoomVisual(obtenerZoomLocal());
    const syncZoomNota = () => setZoomNotaVisual(obtenerZoomNotaLocal());
    const handleStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) syncTema();
      if (e.key === ZOOM_STORAGE_KEY) syncZoom();
      if (e.key === ZOOM_NOTA_STORAGE_KEY) syncZoomNota();
    };

    window.addEventListener(THEME_CHANGE_EVENT, syncTema);
    window.addEventListener(ZOOM_CHANGE_EVENT, syncZoom);
    window.addEventListener(ZOOM_NOTA_CHANGE_EVENT, syncZoomNota);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(THEME_CHANGE_EVENT, syncTema);
      window.removeEventListener(ZOOM_CHANGE_EVENT, syncZoom);
      window.removeEventListener(ZOOM_NOTA_CHANGE_EVENT, syncZoomNota);
      window.removeEventListener("storage", handleStorage);
    };
  }, [abierto]);

  const handleToggleTema = () => {
    const siguiente: TemaAplicacion = temaVisual === "dark" ? "light" : "dark";
    setTemaVisual(siguiente);
    guardarYAplicarTema(siguiente);
  };

  const handleCambiarZoom = (nuevoZoom: number) => {
    const aplicado = guardarYAplicarZoom(nuevoZoom);
    setZoomVisual(aplicado);
  };

  const handleCambiarZoomNota = (nuevoZoom: number) => {
    const aplicado = guardarZoomNota(nuevoZoom);
    setZoomNotaVisual(aplicado);
  };

  // Estado de entorno de escritorio y actualizaciones (Electron / Producción)
  const [esElectronDesktop, setEsElectronDesktop] = useState(false);
  const [esEmpaquetadoProd, setEsEmpaquetadoProd] = useState(false);
  const [rutaDatosPersistente, setRutaDatosPersistente] = useState("");
  const [urlServidorActualizacion, setUrlServidorActualizacion] = useState("");
  const [buscandoUpdate, setBuscandoUpdate] = useState(false);
  const [estadoUpdate, setEstadoUpdate] =
    useState<EstadoActualizacionDesktop | null>(null);

  useEffect(() => {
    if (!abierto) return;
    if (typeof window !== "undefined" && window.cimentaDesktop) {
      setEsElectronDesktop(true);
      window.cimentaDesktop
        .obtenerInfoEntorno()
        .then((info) => {
          setEsEmpaquetadoProd(Boolean(info.isPackaged));
          setRutaDatosPersistente(info.userDataDir || "");
          if (info.estadoActualizacion) {
            setEstadoUpdate(info.estadoActualizacion);
            setUrlServidorActualizacion(
              info.estadoActualizacion.updateFeedUrl || ""
            );
          }
        })
        .catch(() => {});

      const desuscribir =
        window.cimentaDesktop.suscribirEventosActualizacion?.((nuevoEstado) => {
          setEstadoUpdate(nuevoEstado);
          if (
            nuevoEstado.estado !== "BUSCANDO" &&
            nuevoEstado.estado !== "DESCARGANDO"
          ) {
            setBuscandoUpdate(false);
          }
        });

      return () => {
        if (typeof desuscribir === "function") desuscribir();
      };
    }
  }, [abierto]);

  const handleBuscarActualizaciones = async () => {
    setBuscandoUpdate(true);
    try {
      if (typeof window !== "undefined" && window.cimentaDesktop) {
        const res = await window.cimentaDesktop.buscarActualizaciones(
          urlServidorActualizacion.trim() || undefined
        );
        if (res.estadoActualizacion) {
          setEstadoUpdate(res.estadoActualizacion);
        } else {
          setEstadoUpdate({
            estado: res.versionDisponible ? "DISPONIBLE" : "ACTUALIZADO",
            versionActual: APP_CONFIG.version,
            versionDisponible: res.versionDisponible || null,
            progresoDescarga: 100,
            mensaje:
              res.mensaje ||
              `Cimenta v${APP_CONFIG.version} está actualizado a la versión más reciente.`,
          });
        }
      } else {
        setEstadoUpdate({
          estado: "ACTUALIZADO",
          versionActual: APP_CONFIG.version,
          versionDisponible: null,
          progresoDescarga: 100,
          mensaje: `Cimenta v${APP_CONFIG.version} actualizado. En la PC de producción con el instalador Cimenta-Setup.exe las actualizaciones se descargan e instalan conservando la base de datos intacta.`,
        });
      }
    } finally {
      setBuscandoUpdate(false);
    }
  };

  const handleInstalarActualizacion = async () => {
    if (
      typeof window !== "undefined" &&
      window.cimentaDesktop?.instalarActualizacion
    ) {
      await window.cimentaDesktop.instalarActualizacion();
    }
  };

  const handleAbrirCarpetaDatos = async () => {
    if (
      typeof window !== "undefined" &&
      window.cimentaDesktop?.abrirCarpetaDatos
    ) {
      await window.cimentaDesktop.abrirCarpetaDatos();
    }
  };

  useEffect(() => {
    if (abierto) {
      setNombreEmpresa(configActual.nombreEmpresa);
      setGiroEmpresa(configActual.giroEmpresa);
      setRfc(configActual.rfc);
      setDireccion(configActual.direccion);
      setTelefono(configActual.telefono);
      setEsloganEmpresa(configActual.esloganEmpresa);
      setFolioInicialNota(String(configActual.folioInicialNota || 1043));
      setLeyendaListaPrecios(
        configActual.leyendaListaPrecios ||
          DEFAULT_EMPRESA_CONFIG.leyendaListaPrecios ||
          ""
      );
      setBancoNombre(
        configActual.bancoNombre || DEFAULT_EMPRESA_CONFIG.bancoNombre
      );
      setBancoTitular(
        configActual.bancoTitular ?? DEFAULT_EMPRESA_CONFIG.bancoTitular
      );
      setBancoCuenta(
        configActual.bancoCuenta ?? DEFAULT_EMPRESA_CONFIG.bancoCuenta
      );
      setBancoClabe(
        configActual.bancoClabe ?? DEFAULT_EMPRESA_CONFIG.bancoClabe
      );
      setBancoInstrucciones(
        configActual.bancoInstrucciones ??
          DEFAULT_EMPRESA_CONFIG.bancoInstrucciones ??
          ""
      );
      setErrorForm("");
    }
  }, [abierto, configActual]);

  if (!abierto) return null;

  const numeroFolioPreview = Math.max(
    1,
    parseInt(folioInicialNota.replace(/\D/g, ""), 10) || 1
  );
  const clabeDigitos = bancoClabe.replace(/\s+/g, "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorForm("");

    if (!nombreEmpresa.trim()) {
      setErrorForm("El nombre de la materialista / empresa es obligatorio.");
      return;
    }

    if (!direccion.trim()) {
      setErrorForm("La ubicación / dirección de la empresa es obligatoria.");
      return;
    }

    const folioNum = parseInt(folioInicialNota.replace(/\D/g, ""), 10);
    if (isNaN(folioNum) || folioNum < 1) {
      setErrorForm(
        "El número inicial de folio para las notas NR debe ser un número entero mayor o igual a 1."
      );
      return;
    }

    if (!bancoNombre.trim() && (clabeDigitos || bancoCuenta.trim())) {
      setErrorForm(
        "Indica el nombre del banco o institución financiera para las transferencias."
      );
      return;
    }

    const nuevaConfig: EmpresaClienteConfig = {
      nombreEmpresa: nombreEmpresa.trim(),
      giroEmpresa:
        giroEmpresa.trim() || DEFAULT_EMPRESA_CONFIG.giroEmpresa,
      rfc: rfc.trim() || "XAXX010101000",
      direccion: direccion.trim(),
      telefono: telefono.trim() || "Sin teléfono registrado",
      esloganEmpresa: esloganEmpresa.trim(),
      logoUrl: configActual.logoUrl || "/icon-192.svg",
      folioInicialNota: folioNum,
      leyendaListaPrecios: leyendaListaPrecios.trim(),
      bancoNombre: bancoNombre.trim() || DEFAULT_EMPRESA_CONFIG.bancoNombre,
      bancoTitular: bancoTitular.trim() || nombreEmpresa.trim(),
      bancoCuenta: bancoCuenta.trim(),
      bancoClabe: clabeDigitos,
      bancoInstrucciones: bancoInstrucciones.trim(),
    };

    onGuardarConfig(nuevaConfig);
    onClose();
  };

  const handleRestaurarDefaults = () => {
    setNombreEmpresa(DEFAULT_EMPRESA_CONFIG.nombreEmpresa);
    setGiroEmpresa(DEFAULT_EMPRESA_CONFIG.giroEmpresa);
    setRfc(DEFAULT_EMPRESA_CONFIG.rfc);
    setDireccion(DEFAULT_EMPRESA_CONFIG.direccion);
    setTelefono(DEFAULT_EMPRESA_CONFIG.telefono);
    setEsloganEmpresa(DEFAULT_EMPRESA_CONFIG.esloganEmpresa);
    setFolioInicialNota(String(DEFAULT_EMPRESA_CONFIG.folioInicialNota));
    setLeyendaListaPrecios(DEFAULT_EMPRESA_CONFIG.leyendaListaPrecios || "");
    setBancoNombre(DEFAULT_EMPRESA_CONFIG.bancoNombre);
    setBancoTitular(DEFAULT_EMPRESA_CONFIG.bancoTitular);
    setBancoCuenta(DEFAULT_EMPRESA_CONFIG.bancoCuenta);
    setBancoClabe(DEFAULT_EMPRESA_CONFIG.bancoClabe);
    setBancoInstrucciones(DEFAULT_EMPRESA_CONFIG.bancoInstrucciones || "");
    setErrorForm("");
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white border border-slate-300 rounded-xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabecera */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-slate-800 border border-slate-700 text-amber-400 shrink-0">
              <Settings className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-400 block">
                PANEL DE ADMINISTRACIÓN DEL NEGOCIO
              </span>
              <h2 className="text-base sm:text-lg font-black">
                Configuración General, Datos Bancarios y Folios NR
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white shrink-0 transition"
            title="Cerrar (Esc)"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulario con scroll */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#F8F9FA]"
        >
          {errorForm && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-xs font-bold text-red-800">
              {errorForm}
            </div>
          )}

          {/* APARIENCIA VISUAL: Interruptor solo iconos (Modo Claro / Modo Oscuro) */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 rounded-lg bg-slate-100 border border-slate-200 shrink-0">
                {temaVisual === "dark" ? (
                  <Moon className="w-4 h-4 text-amber-400" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-500" />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  Apariencia y Descanso Visual
                </h3>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Alterna entre modo claro y oscuro para reducir la fatiga visual en mostrador.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={temaVisual === "dark"}
              aria-label={
                temaVisual === "dark"
                  ? "Cambiar a modo claro"
                  : "Cambiar a modo oscuro"
              }
              title={
                temaVisual === "dark"
                  ? "Cambiar a modo claro"
                  : "Cambiar a modo oscuro"
              }
              onClick={handleToggleTema}
              className={`relative inline-flex h-[42px] w-[78px] shrink-0 cursor-pointer items-center justify-between rounded-full border px-1 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-amber-400/70 ${
                temaVisual === "dark"
                  ? "bg-slate-800 border-amber-400/50"
                  : "bg-slate-200 border-slate-300"
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-1 left-1 h-8 w-8 rounded-full shadow-sm transition-transform duration-200 ${
                  temaVisual === "dark"
                    ? "translate-x-9 bg-slate-950 border border-slate-700"
                    : "translate-x-0 bg-white border border-slate-200"
                }`}
              />
              <span className="relative z-10 w-8 h-8 flex items-center justify-center">
                <Sun
                  className={`w-4 h-4 transition-colors duration-200 ${
                    temaVisual === "dark" ? "text-slate-400" : "text-amber-500"
                  }`}
                />
              </span>
              <span className="relative z-10 w-8 h-8 flex items-center justify-center">
                <Moon
                  className={`w-4 h-4 transition-colors duration-200 ${
                    temaVisual === "dark" ? "text-amber-300" : "text-slate-500"
                  }`}
                />
              </span>
            </button>
          </div>

          {/* ESCALA Y ZOOM DE PANTALLA (Ajuste global para monitores pequeños) */}
          <ControlEscalaZoom
            titulo="Escala y Zoom de Pantalla"
            descripcion="Aleja o acerca toda la interfaz para ver las pantallas completas sin desplazamiento según tu monitor."
            icono={<Monitor className="w-4 h-4" />}
            valor={zoomVisual}
            etiquetaAria="toda la pantalla"
            onChange={handleCambiarZoom}
          />

          {/* ESCALA DEL PANEL DE NOTA DE REMISIÓN (Zoom independiente para el módulo derecho de nota) */}
          <ControlEscalaZoom
            titulo="Escala del Panel de Nota de Remisión"
            descripcion="Ajusta únicamente el tamaño del apartado donde se genera la nota de remisión (cliente, materiales, totales y cobro) para ver todo completo sin desplazarte."
            icono={<FileText className="w-4 h-4" />}
            valor={zoomNotaVisual}
            etiquetaAria="la nota de remisión"
            onChange={handleCambiarZoomNota}
          />

          {/* SECCIÓN 1: Datos de la Empresa Cliente (Materialista) */}
          <div className="bg-white border border-slate-300 rounded-xl p-4 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-700" />
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                  1. Datos de la Empresa / Casa de Materiales
                </h3>
              </div>
              <span className="text-[11px] text-slate-500 font-semibold">
                Se reflejan en POS, Tickets, Lista de Precios y Portal QR
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                  Nombre de la Materialista / Razón Comercial *
                </label>
                <input
                  type="text"
                  value={nombreEmpresa}
                  onChange={(e) => setNombreEmpresa(e.target.value)}
                  placeholder="Ej. GRUPO MATERIALISTA SANCHEZ o Grupo Materialista"
                  className="w-full px-3.5 py-2.5 rounded-lg border-2 border-slate-300 bg-white text-sm font-black text-slate-900 focus:outline-none focus:border-blue-700"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Puedes usar mayúsculas, minúsculas o el nombre comercial libre
                  de la sucursal.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                  Giro o Subtítulo Fiscal
                </label>
                <input
                  type="text"
                  value={giroEmpresa}
                  onChange={(e) => setGiroEmpresa(e.target.value)}
                  placeholder="Ej. CASA DE MATERIALES PARA CONSTRUCCIÓN"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
                />
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                  RFC de la Empresa
                </label>
                <input
                  type="text"
                  value={rfc}
                  onChange={(e) => setRfc(e.target.value.toUpperCase())}
                  placeholder="Ej. MAC1904228A1"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono font-bold text-slate-900 uppercase focus:outline-none focus:border-blue-700"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="flex items-center gap-1 text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                  <MapPin className="w-3.5 h-3.5 text-blue-700" />
                  Ubicación / Dirección del Patio o Sucursal *
                </label>
                <input
                  type="text"
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  placeholder="Ej. Carr. Federal Km 14.5, Zona Industrial"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
                />
              </div>

              <div>
                <label className="flex items-center gap-1 text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                  <Phone className="w-3.5 h-3.5 text-green-700" />
                  Teléfono(s) / WhatsApp de Pedidos
                </label>
                <input
                  type="text"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="Ej. (55) 5390-1120"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
                />
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                  Eslogan / Especialidades del Negocio
                </label>
                <input
                  type="text"
                  value={esloganEmpresa}
                  onChange={(e) => setEsloganEmpresa(e.target.value)}
                  placeholder="Ej. Surtimos tu obra a tiempo • Polvos, Aceros y Cementos"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="flex items-center gap-1 text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                  <FileText className="w-3.5 h-3.5 text-slate-600" />
                  Nota al pie para Lista de Precios Exportable
                </label>
                <input
                  type="text"
                  value={leyendaListaPrecios}
                  onChange={(e) => setLeyendaListaPrecios(e.target.value)}
                  placeholder="Ej. Precios sujetos a cambio sin previo aviso."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
                />
              </div>
            </div>
          </div>

          {/* SECCIÓN 2: Configuración de Folio Inicial de Notas de Remisión (NR-) */}
          <div className="bg-white border border-slate-300 rounded-xl p-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <div className="flex items-center gap-2">
                <Hash className="w-4 h-4 text-amber-600" />
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                  2. Numeración de Notas de Remisión (Prefijo Fijo NR-)
                </h3>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-black">
                Vista previa: NR-{numeroFolioPreview}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-6">
                <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                  Número Inicial / Base de Nota de Remisión
                </label>
                <div className="flex items-center">
                  <span className="px-3.5 py-2.5 rounded-l-lg border-2 border-r-0 border-slate-300 bg-slate-900 text-white font-mono text-sm font-black select-none">
                    NR-
                  </span>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={folioInicialNota}
                    onChange={(e) => setFolioInicialNota(e.target.value)}
                    placeholder="1043"
                    className="w-full px-3.5 py-2.5 rounded-r-lg border-2 border-slate-300 bg-white font-mono text-sm font-black text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>

              <div className="sm:col-span-6 bg-[#F8F9FA] border border-slate-200 rounded-lg p-3 text-xs text-slate-600 space-y-1">
                <p className="font-bold text-slate-800">
                  ¿Cómo funciona el folio NR?
                </p>
                <p className="text-[11px] leading-relaxed">
                  • Todas las notas conservan el prefijo{" "}
                  <strong className="text-slate-900">NR-</strong>.
                  <br />• El sistema sugerirá automáticamente el consecutivo a
                  partir de este número inicial.
                  <br />• Además, el operador puede{" "}
                  <strong className="text-slate-900">
                    editar manualmente el número
                  </strong>{" "}
                  directo en la nota si el bloc físico tiene una numeración
                  distinta.
                </p>
              </div>
            </div>
          </div>

          {/* SECCIÓN 3: Datos Bancarios para Transferencias (SPEI / Depósitos) */}
          <div className="bg-white border border-slate-300 rounded-xl p-4 space-y-3.5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <div className="flex items-center gap-2">
                <Landmark className="w-4 h-4 text-emerald-700" />
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                  3. Datos Bancarios Generales (Transferencias SPEI / Abonos)
                </h3>
              </div>
              <span className="text-[11px] text-slate-500 font-semibold">
                Visibles en Estados de Cuenta, Notas QR, Caja y /comprobantes
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                  Banco / Institución Bancaria
                </label>
                <input
                  type="text"
                  value={bancoNombre}
                  onChange={(e) => setBancoNombre(e.target.value)}
                  placeholder="Ej. BBVA Empresarial, Banorte, Santander"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
                />
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                  Beneficiario / Titular de la Cuenta
                </label>
                <input
                  type="text"
                  value={bancoTitular}
                  onChange={(e) => setBancoTitular(e.target.value)}
                  placeholder="Ej. GRUPO MATERIALISTA SANCHEZ S.A. DE C.V."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
                />
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                  Número de Cuenta (Opcional)
                </label>
                <input
                  type="text"
                  value={bancoCuenta}
                  onChange={(e) => setBancoCuenta(e.target.value)}
                  placeholder="Ej. 0194827364"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-700"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700">
                    CLABE Interbancaria (18 dígitos)
                  </label>
                  <span
                    className={`text-[10px] font-mono font-bold ${
                      clabeDigitos.length === 18
                        ? "text-emerald-700"
                        : clabeDigitos.length === 0
                        ? "text-slate-400"
                        : "text-amber-700"
                    }`}
                  >
                    {clabeDigitos.length}/18 díg.
                  </span>
                </div>
                <input
                  type="text"
                  value={bancoClabe}
                  onChange={(e) =>
                    setBancoClabe(e.target.value.replace(/[^0-9\s-]/g, ""))
                  }
                  placeholder="Ej. 012180001948273645"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-700"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                  Instrucción o Concepto de Transferencia (Opcional)
                </label>
                <input
                  type="text"
                  value={bancoInstrucciones}
                  onChange={(e) => setBancoInstrucciones(e.target.value)}
                  placeholder="Ej. Incluir el folio NR o número de referencia en el concepto de pago."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
                />
              </div>
            </div>
          </div>

          {/* SECCIÓN 4: Actualizaciones del Software, Base de Datos Persistente y Modo Productivo */}
          <div className="bg-white border-2 border-blue-200 rounded-xl p-4 space-y-3.5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <div className="flex items-center gap-2">
                <Download className="w-4 h-4 text-blue-700" />
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                  4. Actualizaciones del Sistema y Datos Persistentes (Modo
                  Productivo)
                </h3>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                  esEmpaquetadoProd
                    ? "bg-emerald-100 text-emerald-900 border-emerald-400"
                    : "bg-blue-100 text-blue-900 border-blue-300"
                }`}
              >
                {esEmpaquetadoProd
                  ? "Instalador Productivo Activo"
                  : esElectronDesktop
                  ? "Escritorio Local Activo"
                  : `Versión v${APP_CONFIG.version}`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-start">
              <div className="sm:col-span-7 space-y-2.5">
                <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-700">
                      Versión Instalada:
                    </span>
                    <span className="font-mono font-black text-slate-900">
                      v{estadoUpdate?.versionActual || APP_CONFIG.version}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-700">
                      Base de Datos Protegida en Actualizaciones:
                    </span>
                    <span className="text-emerald-700 font-black">
                      Sí (SQLite Aislada)
                    </span>
                  </div>
                  {rutaDatosPersistente && (
                    <div className="pt-1 border-t border-slate-200">
                      <span className="text-[10px] font-extrabold uppercase text-slate-500 flex items-center gap-1">
                        <HardDrive className="w-3 h-3 text-blue-700" />
                        Ruta de Datos en esta PC (Conservada al actualizar):
                      </span>
                      <p className="font-mono text-[11px] text-slate-800 break-all mt-0.5">
                        {rutaDatosPersistente}\data\cimenta.db
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Servidor / Canal de Actualizaciones (Opcional — URL o GitHub
                    Releases)
                  </label>
                  <input
                    type="text"
                    value={urlServidorActualizacion}
                    onChange={(e) =>
                      setUrlServidorActualizacion(e.target.value)
                    }
                    onBlur={() => {
                      if (
                        typeof window !== "undefined" &&
                        window.cimentaDesktop?.guardarUrlActualizacion
                      ) {
                        window.cimentaDesktop.guardarUrlActualizacion(
                          urlServidorActualizacion.trim()
                        );
                      }
                    }}
                    placeholder="Canal por defecto: GitHub Releases (ja-digital-software/cimenta-pos) o URL propia..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>

              <div className="sm:col-span-5 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={buscandoUpdate}
                  onClick={handleBuscarActualizaciones}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 text-white text-xs font-black transition shadow-2xs"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${
                      buscandoUpdate ? "animate-spin" : ""
                    }`}
                  />
                  {buscandoUpdate
                    ? "Buscando Actualizaciones..."
                    : "Buscar Actualizaciones Ahora"}
                </button>

                {estadoUpdate?.estado === "LISTA" && (
                  <button
                    type="button"
                    onClick={handleInstalarActualizacion}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black transition shadow-sm"
                  >
                    <Download className="w-4 h-4" />
                    Reiniciar y Aplicar v{estadoUpdate.versionDisponible}
                  </button>
                )}

                {esElectronDesktop && (
                  <button
                    type="button"
                    onClick={handleAbrirCarpetaDatos}
                    className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 bg-[#F8F9FA] hover:bg-slate-200 text-slate-800 text-xs font-bold transition"
                  >
                    <FolderOpen className="w-4 h-4 text-amber-600" />
                    Abrir Carpeta de Base de Datos y Respaldos
                  </button>
                )}

                {estadoUpdate && (
                  <div
                    className={`p-2.5 rounded-xl border text-[11px] font-semibold leading-snug ${
                      estadoUpdate.estado === "LISTA" ||
                      estadoUpdate.estado === "DISPONIBLE"
                        ? "bg-amber-50 border-amber-300 text-amber-950"
                        : "bg-emerald-50 border-emerald-200 text-emerald-950"
                    }`}
                  >
                    {estadoUpdate.mensaje}
                    {estadoUpdate.estado === "DESCARGANDO" && (
                      <div className="w-full bg-slate-200 rounded-full h-2 mt-1.5 overflow-hidden">
                        <div
                          className="bg-blue-600 h-2 rounded-full transition-all"
                          style={{
                            width: `${estadoUpdate.progresoDescarga}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* SECCIÓN 5: Identidad Comercial del Software (Solo Lectura / Bloqueado) */}
          <div className="bg-slate-900 text-white border border-slate-800 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-400" />
                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400">
                  Datos Comerciales del Software (Protegidos · No Editables)
                </span>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-bold border border-slate-700">
                <ShieldCheck className="w-3 h-3 text-emerald-400" />
                Licencia Activa
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs pt-1">
              <div className="bg-slate-800/80 border border-slate-700 rounded-lg p-2.5">
                <span className="text-[10px] uppercase text-slate-400 font-bold block">
                  Nombre del Sistema
                </span>
                <span className="font-black text-white">
                  {APP_CONFIG.nombreSoftware} (v{APP_CONFIG.version})
                </span>
              </div>
              <div className="bg-slate-800/80 border border-slate-700 rounded-lg p-2.5">
                <span className="text-[10px] uppercase text-slate-400 font-bold block">
                  Firma Desarrolladora
                </span>
                <span className="font-black text-white">
                  {APP_CONFIG.firmaDesarrolladora}
                </span>
              </div>
              <div className="bg-slate-800/80 border border-slate-700 rounded-lg p-2.5">
                <span className="text-[10px] uppercase text-slate-400 font-bold block">
                  Sello en Tickets y Portal
                </span>
                <span className="font-bold text-slate-300 text-[11px]">
                  {APP_CONFIG.software.leyendaPieTicket}
                </span>
              </div>
            </div>
          </div>

          {/* Botones de acción */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={handleRestaurarDefaults}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restaurar Valores por Defecto
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-green-700 hover:bg-green-800 text-white text-xs font-black shadow-md transition"
              >
                <CheckCircle2 className="w-4 h-4" />
                Guardar Configuración General
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
