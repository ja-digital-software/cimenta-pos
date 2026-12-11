"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Upload,
  CheckCircle2,
  AlertTriangle,
  Search,
  FileText,
  ArrowLeft,
  ShieldCheck,
  QrCode,
  Sparkles,
  Clock,
  Eye,
  Landmark,
  Copy,
  Check,
  Camera,
  Truck,
} from "lucide-react";
import {
  ArchivoAdjuntoItem,
  NotaRemisionItem,
  TipoArchivoAdjunto,
} from "@/types/pos";
import {
  guardarNotasLocal,
  notificarCambioPos,
  obtenerNotasLocal,
} from "@/lib/mock-data";
import {
  comprimirImagenAutomatica,
  formatearBytes,
  formatearMoneda,
  ResultadoCompresion,
} from "@/lib/storage";
import { VisorEvidenciaLightbox } from "@/components/VisorEvidenciaLightbox";
import { esCotizacionNota } from "@/lib/credito";
import {
  APP_CONFIG,
  DEFAULT_EMPRESA_CONFIG,
  EmpresaClienteConfig,
  obtenerConfigEmpresaLocal,
} from "@/config/app.config";

function PortalComprobantesContent() {
  const searchParams = useSearchParams();
  const folioParam = searchParams.get("folio") || "";
  const tipoParam = searchParams.get("tipo") || "";

  const [configEmpresa, setConfigEmpresa] = useState<EmpresaClienteConfig>(
    DEFAULT_EMPRESA_CONFIG
  );
  const [esHostExterno, setEsHostExterno] = useState(false);
  const [folioInput, setFolioInput] = useState(folioParam || "NR-");
  const [notaEncontrada, setNotaEncontrada] =
    useState<NotaRemisionItem | null>(null);
  const [buscandoNota, setBuscandoNota] = useState(false);
  const [errorBusqueda, setErrorBusqueda] = useState("");

  // Tipo de evidencia a subir (Comprobante de cliente, Nota Física o fotografía de patio/entrega)
  const [tipoSubida, setTipoSubida] = useState<
    | "COMPROBANTE_TRANSFERENCIA"
    | "EVIDENCIA_CARGA"
    | "EVIDENCIA_ENTREGA"
    | "NOTA_FISICA"
  >(
    tipoParam === "EVIDENCIA_CARGA" ||
      tipoParam === "EVIDENCIA_ENTREGA" ||
      tipoParam === "NOTA_FISICA"
      ? tipoParam
      : "COMPROBANTE_TRANSFERENCIA"
  );

  // Estado del archivo (JPG, PNG, WEBP o PDF)
  const [nombreArchivo, setNombreArchivo] = useState("");
  const [compresion, setCompresion] = useState<ResultadoCompresion | null>(
    null
  );
  const [referenciaSpei, setReferenciaSpei] = useState("");
  const [montoReportado, setMontoReportado] = useState("");
  const [descripcionEvidencia, setDescripcionEvidencia] = useState("");
  const [procesandoArchivo, setProcesandoArchivo] = useState(false);
  const [enviandoArchivo, setEnviandoArchivo] = useState(false);
  const [enviadoConExito, setEnviadoConExito] = useState<
    "COMPROBANTE" | "EVIDENCIA" | false
  >(false);
  const [visorAdjuntoActivo, setVisorAdjuntoActivo] =
    useState<ArchivoAdjuntoItem | null>(null);
  const [copiadoClabe, setCopiadoClabe] = useState(false);

  const buscarNotaPorFolio = async (folioABuscar: string) => {
    let limpio = folioABuscar.trim().toUpperCase();
    if (/^NR(\d+)$/.test(limpio)) {
      limpio = limpio.replace(/^NR(\d+)$/, "NR-$1");
    } else if (/^\d+$/.test(limpio)) {
      limpio = `NR-${limpio}`;
    }
    setErrorBusqueda("");
    setEnviadoConExito(false);

    if (!limpio || limpio === "NR" || limpio === "NR-") {
      setErrorBusqueda("Ingresa un Folio de Nota válido (ej. NR-1042).");
      return;
    }

    setBuscandoNota(true);
    try {
      const resp = await fetch(
        `/api/comprobantes?folio=${encodeURIComponent(limpio)}`,
        { cache: "no-store" }
      );
      const data = await resp.json().catch(() => null);

      if (data?.configEmpresa) {
        setConfigEmpresa(data.configEmpresa);
      }

      if (resp.ok && data?.ok && data.nota) {
        setNotaEncontrada(data.nota);
        setMontoReportado(String(data.nota.total));
        return;
      }
    } catch {
      // Fallback a almacenamiento local si el dispositivo solo tiene caché local
    } finally {
      setBuscandoNota(false);
    }

    const notasLocales = obtenerNotasLocal();
    const coincide = notasLocales.find(
      (n) => !esCotizacionNota(n) && n.folio.toUpperCase() === limpio
    );

    if (coincide) {
      setNotaEncontrada(coincide);
      setMontoReportado(String(coincide.total));
    } else {
      setNotaEncontrada(null);
      setErrorBusqueda(
        `No encontramos la nota con folio "${limpio}". Verifica el número e intenta de nuevo.`
      );
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const host = window.location.hostname.toLowerCase();
      setEsHostExterno(
        host !== "localhost" && host !== "127.0.0.1" && host !== "::1"
      );
    }

    setConfigEmpresa(obtenerConfigEmpresaLocal());
    if (folioParam) {
      buscarNotaPorFolio(folioParam);
    } else {
      fetch("/api/comprobantes", { cache: "no-store" })
        .then((r) => r.json())
        .then((data) => {
          if (data?.configEmpresa) {
            setConfigEmpresa(data.configEmpresa);
          }
        })
        .catch(() => {});
    }
  }, [folioParam]);

  const handleSeleccionarComprobante = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const tiposValidos = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];
    if (!tiposValidos.includes(file.type)) {
      alert(
        "Formato no válido. Sube una imagen JPG, PNG, WEBP o un archivo PDF."
      );
      return;
    }

    setProcesandoArchivo(true);
    setNombreArchivo(file.name);
    try {
      const resultado = await comprimirImagenAutomatica(file, 1280, 0.78);
      setCompresion(resultado);
    } catch {
      alert("Error al procesar el archivo seleccionado.");
    } finally {
      setProcesandoArchivo(false);
    }
  };

  const handleCargarComprobanteDemo = () => {
    if (!notaEncontrada) return;
    const svgSpei = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="380" viewBox="0 0 600 380"><rect width="600" height="380" fill="#F8FAFC" rx="12"/><rect x="20" y="20" width="560" height="54" fill="#0F172A" rx="8"/><text x="38" y="53" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="17" font-weight="bold">COMPROBANTE DE TRANSFERENCIA SPEI</text><text x="38" y="110" fill="#334155" font-family="Arial, sans-serif" font-size="15">Folio Nota de Remisión: ${
      notaEncontrada.folio
    }</text><text x="38" y="146" fill="#15803D" font-family="Arial, sans-serif" font-size="24" font-weight="bold">Monto Transferido: ${formatearMoneda(
      notaEncontrada.total
    )}</text><text x="38" y="184" fill="#475569" font-family="Arial, sans-serif" font-size="14">Cliente: ${
      notaEncontrada.nombreCliente
    }</text><text x="38" y="214" fill="#475569" font-family="Arial, sans-serif" font-size="14">Obra: ${
      notaEncontrada.direccionEntregaObra
    }</text><rect x="38" y="250" width="280" height="40" fill="#FEF3C7" rx="8"/><text x="54" y="275" fill="#B45309" font-family="Arial, sans-serif" font-size="13" font-weight="bold">PENDIENTE DE VALIDACIÓN EN CAJA</text></svg>`;

    setNombreArchivo(`Comprobante_SPEI_${notaEncontrada.folio}.jpg`);
    setReferenciaSpei(`SPEI-${Date.now().toString().slice(-8)}`);
    setCompresion({
      dataUrl: `data:image/svg+xml;utf8,${encodeURIComponent(svgSpei)}`,
      mimeType: "image/jpeg",
      tamanoOriginalBytes: 960000,
      tamanoFinalBytes: 128400,
      porcentajeAhorro: 87,
    });
  };

  const handleEnviarComprobante = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notaEncontrada || !compresion || enviandoArchivo) return;

    const esComprobantePago = tipoSubida === "COMPROBANTE_TRANSFERENCIA";
    const tipoArchivoPayload: TipoArchivoAdjunto = tipoSubida;
    const descripcionFinal = esComprobantePago
      ? `Comprobante SPEI subido por móvil (${referenciaSpei || "Sin referencia"})`
      : descripcionEvidencia.trim() ||
        (tipoSubida === "EVIDENCIA_CARGA"
          ? "Evidencia fotográfica de carga en patio (móvil)"
          : tipoSubida === "NOTA_FISICA"
          ? "Respaldo fotográfico de Nota Física (móvil)"
          : "Evidencia fotográfica de entrega en obra (móvil)");

    const nuevoAdjunto: ArchivoAdjuntoItem = {
      id: `comp-${Date.now()}`,
      notaRemisionId: notaEncontrada.id,
      tipoArchivo: tipoArchivoPayload,
      nombreOriginal:
        nombreArchivo ||
        `${
          esComprobantePago
            ? "Comprobante"
            : tipoSubida === "NOTA_FISICA"
            ? "NotaFisica"
            : "Evidencia"
        }_${notaEncontrada.folio}.jpg`,
      mimeType: compresion.mimeType,
      tamanoBytes: compresion.tamanoFinalBytes,
      tamanoOriginalBytes: compresion.tamanoOriginalBytes,
      urlArchivo: compresion.dataUrl,
      descripcion: descripcionFinal,
      referenciaBancaria: esComprobantePago
        ? referenciaSpei || undefined
        : undefined,
      montoReportado: esComprobantePago
        ? Number(montoReportado || notaEncontrada.total)
        : undefined,
      subidoPor: esComprobantePago ? "CLIENTE_PORTAL" : "OPERADOR_MOVIL",
      validadoPorOperador: !esComprobantePago,
      fechaSubida: new Date().toISOString(),
    };

    setEnviandoArchivo(true);
    let notaDesdeServidor: NotaRemisionItem | null = null;
    try {
      const resp = await fetch("/api/comprobantes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folio: notaEncontrada.folio,
          tipoArchivo: tipoArchivoPayload,
          nombreOriginal: nuevoAdjunto.nombreOriginal,
          mimeType: nuevoAdjunto.mimeType,
          tamanoBytes: nuevoAdjunto.tamanoBytes,
          tamanoOriginalBytes: nuevoAdjunto.tamanoOriginalBytes,
          urlArchivo: nuevoAdjunto.urlArchivo,
          descripcion: descripcionFinal,
          subidoPor: esComprobantePago ? "CLIENTE_PORTAL" : "OPERADOR_MOVIL",
          referenciaBancaria: esComprobantePago ? referenciaSpei : undefined,
          montoReportado: esComprobantePago
            ? Number(montoReportado || notaEncontrada.total)
            : undefined,
        }),
      });
      const data = await resp.json().catch(() => null);
      if (data?.ok && data?.nota) {
        notaDesdeServidor = data.nota;
      }
    } catch {
      // Continuar con respaldo local si el servidor local no respondió
    } finally {
      setEnviandoArchivo(false);
    }

    const notasActuales = obtenerNotasLocal();
    let encontroLocal = false;
    const actualizadas = notasActuales.map((n) => {
      if (n.id !== notaEncontrada.id && n.folio !== notaEncontrada.folio) {
        return n;
      }
      encontroLocal = true;
      if (notaDesdeServidor) {
        return {
          ...n,
          ...notaDesdeServidor,
          abonos: n.abonos || notaDesdeServidor.abonos,
        };
      }
      return {
        ...n,
        estatusPago: esComprobantePago ? "EN_REVISION" : n.estatusPago,
        metodoPago: esComprobantePago ? "TRANSFERENCIA" : n.metodoPago,
        alertaRevisionVista: esComprobantePago ? false : n.alertaRevisionVista,
        archivosAdjuntos: [nuevoAdjunto, ...n.archivosAdjuntos],
      };
    });

    if (encontroLocal) {
      guardarNotasLocal(actualizadas);
    }

    if (notaDesdeServidor) {
      setNotaEncontrada(notaDesdeServidor);
    } else {
      setNotaEncontrada((prev) =>
        prev
          ? {
              ...prev,
              estatusPago: esComprobantePago ? "EN_REVISION" : prev.estatusPago,
              metodoPago: esComprobantePago
                ? "TRANSFERENCIA"
                : prev.metodoPago,
              alertaRevisionVista: esComprobantePago
                ? false
                : prev.alertaRevisionVista,
              archivosAdjuntos: [nuevoAdjunto, ...prev.archivosAdjuntos],
            }
          : null
      );
    }

    notificarCambioPos(
      esComprobantePago
        ? "NUEVO_COMPROBANTE_CLIENTE"
        : "NUEVA_EVIDENCIA_OPERADOR",
      {
        folio: notaEncontrada.folio,
      }
    );

    setEnviadoConExito(esComprobantePago ? "COMPROBANTE" : "EVIDENCIA");
    setCompresion(null);
    setNombreArchivo("");
    setDescripcionEvidencia("");
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-900 flex flex-col">
      {/* Encabezado limpio del Portal Público con Datos del Negocio Configurables */}
      <header className="bg-slate-900 text-white px-5 py-4 border-b border-slate-800">
        <div className="max-w-2xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={APP_CONFIG.logoUrl || "/icon-192.svg"}
              alt={APP_CONFIG.nombreSoftware}
              className="w-10 h-10 rounded-xl shadow-xs shrink-0"
            />
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-400 block">
                {configEmpresa.nombreEmpresa} • PORTAL MÓVIL DE EVIDENCIAS
              </span>
              <h1 className="text-base font-black">
                Comprobantes y Evidencias Fotográficas
              </h1>
              <p className="text-[11px] text-slate-400">
                {configEmpresa.direccion} • Tel: {configEmpresa.telefono}
              </p>
            </div>
          </div>

          {!esHostExterno && (
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              Ir al POS Operador
            </Link>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto p-4 sm:p-6 space-y-5">
        {/* Paso 1: Ingresar Folio de Nota */}
        <section className="bg-white border-2 border-slate-300 rounded-xl p-5 shadow-2xs">
          <label className="block text-xs font-extrabold uppercase text-slate-700 mb-2">
            1. Ingresa tu Folio de Nota de Remisión
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={folioInput}
                onChange={(e) => setFolioInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    buscarNotaPorFolio(folioInput);
                  }
                }}
                placeholder="Ej. NR-1042"
                className="w-full pl-10 pr-4 py-3 rounded-xl border-2 border-slate-300 bg-[#F8F9FA] font-black text-sm text-slate-900 focus:bg-white focus:border-blue-700 focus:outline-none uppercase"
              />
            </div>
            <button
              type="button"
              disabled={buscandoNota}
              onClick={() => buscarNotaPorFolio(folioInput)}
              className="px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-black text-xs transition"
            >
              {buscandoNota ? "Buscando..." : "Buscar Nota"}
            </button>
          </div>

          {/* Folios rápidos de demostración */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            <span>Folios activos para prueba rápida:</span>
            {["NR-1042", "NR-1041", "NR-1040"].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => {
                  setFolioInput(f);
                  buscarNotaPorFolio(f);
                }}
                className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 border border-slate-300 font-bold text-slate-800"
              >
                {f}
              </button>
            ))}
          </div>

          {errorBusqueda && (
            <div className="mt-3 p-3 rounded-lg bg-red-50 border border-red-300 text-xs font-bold text-red-800">
              {errorBusqueda}
            </div>
          )}
        </section>

        {/* Paso 2: Resumen de la Nota y Carga de Comprobante (JPG, PNG o PDF) */}
        {notaEncontrada && (
          <section className="bg-white border-2 border-slate-300 rounded-xl overflow-hidden shadow-2xs">
            {/* Cabecera con el Estatus Semántico Actual */}
            <div className="bg-[#F8F9FA] border-b border-slate-300 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase text-slate-500">
                  Nota Localizada
                </span>
                <h2 className="text-lg font-black text-slate-900">
                  {notaEncontrada.folio} — {notaEncontrada.nombreCliente}
                </h2>
                <p className="text-xs text-slate-600">
                  Obra: {notaEncontrada.direccionEntregaObra}
                </p>
              </div>

              <div className="text-right">
                <span className="text-xs text-slate-500 block">
                  Importe de la Nota
                </span>
                <span className="text-2xl font-black text-slate-900">
                  {formatearMoneda(notaEncontrada.total)}
                </span>
              </div>
            </div>

            {/* Banda de Estatus de Pago */}
            <div
              className={`px-5 py-3 border-b flex items-center justify-between text-xs font-bold ${
                notaEncontrada.estatusPago === "PAGADO"
                  ? "bg-green-100 text-green-900 border-green-300"
                  : notaEncontrada.estatusPago === "EN_REVISION"
                  ? "bg-amber-100 text-amber-950 border-amber-400"
                  : "bg-slate-100 text-slate-800 border-slate-300"
              }`}
            >
              <div className="flex items-center gap-2">
                {notaEncontrada.estatusPago === "PAGADO" && (
                  <CheckCircle2 className="w-4 h-4 text-green-700" />
                )}
                {notaEncontrada.estatusPago === "EN_REVISION" && (
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                )}
                {notaEncontrada.estatusPago === "PENDIENTE" && (
                  <Clock className="w-4 h-4 text-slate-600" />
                )}
                <span>
                  Estatus de Pago Actual:{" "}
                  <strong className="uppercase">
                    {notaEncontrada.estatusPago.replace("_", " ")}
                  </strong>
                </span>
              </div>
              <span>
                Entrega: {notaEncontrada.estatusEntrega.replace("_", " ")}
              </span>
            </div>

            {/* Confirmación cuando el cliente o el operador acaba de subir un archivo */}
            {enviadoConExito && (
              <div
                className={`m-5 p-4 rounded-xl border-2 space-y-2 ${
                  enviadoConExito === "COMPROBANTE"
                    ? "bg-amber-50 border-amber-500"
                    : "bg-emerald-50 border-emerald-500"
                }`}
              >
                <div
                  className={`flex items-center gap-2 font-black text-sm ${
                    enviadoConExito === "COMPROBANTE"
                      ? "text-amber-950"
                      : "text-emerald-950"
                  }`}
                >
                  <ShieldCheck
                    className={`w-5 h-5 ${
                      enviadoConExito === "COMPROBANTE"
                        ? "text-amber-600"
                        : "text-emerald-600"
                    }`}
                  />
                  <span>
                    {enviadoConExito === "COMPROBANTE"
                      ? '¡Comprobante recibido! Estatus cambiado automáticamente a "En Revisión".'
                      : "¡Evidencia fotográfica guardada correctamente en la nota!"}
                  </span>
                </div>
                <p
                  className={`text-xs leading-relaxed ${
                    enviadoConExito === "COMPROBANTE"
                      ? "text-amber-900"
                      : "text-emerald-900"
                  }`}
                >
                  {enviadoConExito === "COMPROBANTE" ? (
                    <>
                      Se ha enviado una alerta inmediata al operador en el Punto
                      de Venta para que valide tu transferencia del folio{" "}
                      <strong>{notaEncontrada.folio}</strong>.
                    </>
                  ) : (
                    <>
                      La fotografía quedó respaldada en la computadora principal
                      de {configEmpresa.nombreEmpresa} para el folio{" "}
                      <strong>{notaEncontrada.folio}</strong>.
                    </>
                  )}
                </p>
              </div>
            )}

            {/* Datos Bancarios Generales de la Materialista (Configurables en Ajustes) */}
            {(configEmpresa.bancoNombre ||
              configEmpresa.bancoClabe ||
              configEmpresa.bancoCuenta) && (
              <div className="mx-5 mt-5 p-4 rounded-xl bg-slate-900 text-white border border-slate-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Landmark className="w-4 h-4 text-emerald-400" />
                    <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400">
                      Datos Bancarios para Transferencia SPEI
                    </span>
                  </div>
                  {configEmpresa.bancoClabe && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard
                          ?.writeText(configEmpresa.bancoClabe)
                          .catch(() => {});
                        setCopiadoClabe(true);
                        setTimeout(() => setCopiadoClabe(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-200 transition"
                    >
                      {copiadoClabe ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          CLABE Copiada
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copiar CLABE
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 block">
                      Banco / Beneficiario
                    </span>
                    <p className="font-bold text-white">
                      {configEmpresa.bancoNombre}
                      {configEmpresa.bancoTitular
                        ? ` — ${configEmpresa.bancoTitular}`
                        : ""}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 block">
                      CLABE Interbancaria / Cuenta
                    </span>
                    <p className="font-mono font-bold text-amber-300 break-all">
                      {configEmpresa.bancoClabe || "—"}
                      {configEmpresa.bancoCuenta
                        ? ` · Cta: ${configEmpresa.bancoCuenta}`
                        : ""}
                    </p>
                  </div>
                </div>

                {configEmpresa.bancoInstrucciones && (
                  <p className="text-[11px] text-slate-300 border-t border-slate-800 pt-1.5">
                    {configEmpresa.bancoInstrucciones}{" "}
                    <strong className="text-white">
                      Concepto sugerido: {notaEncontrada.folio}
                    </strong>
                  </p>
                )}
              </div>
            )}

            {/* Formulario de Subida de Comprobante o Evidencia Fotográfica */}
            <form onSubmit={handleEnviarComprobante} className="p-5 space-y-4">
              <div>
                <span className="block text-[11px] font-extrabold uppercase text-slate-600 mb-2">
                  Tipo de Archivo a Adjuntar
                </span>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => setTipoSubida("COMPROBANTE_TRANSFERENCIA")}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-extrabold transition ${
                      tipoSubida === "COMPROBANTE_TRANSFERENCIA"
                        ? "bg-amber-500 text-slate-950 border-amber-600 shadow-2xs"
                        : "bg-[#F8F9FA] text-slate-700 border-slate-300 hover:bg-slate-100"
                    }`}
                  >
                    <Landmark className="w-4 h-4 shrink-0" />
                    Comprobante SPEI
                  </button>
                  <button
                    type="button"
                    onClick={() => setTipoSubida("EVIDENCIA_CARGA")}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-extrabold transition ${
                      tipoSubida === "EVIDENCIA_CARGA"
                        ? "bg-slate-900 text-white border-slate-900 shadow-2xs"
                        : "bg-[#F8F9FA] text-slate-700 border-slate-300 hover:bg-slate-100"
                    }`}
                  >
                    <Camera className="w-4 h-4 shrink-0" />
                    Foto Carga / Patio
                  </button>
                  <button
                    type="button"
                    onClick={() => setTipoSubida("EVIDENCIA_ENTREGA")}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-extrabold transition ${
                      tipoSubida === "EVIDENCIA_ENTREGA"
                        ? "bg-emerald-700 text-white border-emerald-800 shadow-2xs"
                        : "bg-[#F8F9FA] text-slate-700 border-slate-300 hover:bg-slate-100"
                    }`}
                  >
                    <Truck className="w-4 h-4 shrink-0" />
                    Foto Entrega / Obra
                  </button>
                  <button
                    type="button"
                    onClick={() => setTipoSubida("NOTA_FISICA")}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-extrabold transition ${
                      tipoSubida === "NOTA_FISICA"
                        ? "bg-indigo-700 text-white border-indigo-800 shadow-2xs"
                        : "bg-[#F8F9FA] text-slate-700 border-slate-300 hover:bg-slate-100"
                    }`}
                  >
                    <FileText className="w-4 h-4 shrink-0" />
                    Nota Física
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label className="block text-xs font-extrabold uppercase text-slate-700">
                  {tipoSubida === "COMPROBANTE_TRANSFERENCIA"
                    ? "2. Subir Comprobante de Transferencia (JPG, PNG, WEBP o PDF)"
                    : tipoSubida === "NOTA_FISICA"
                    ? "2. Subir Fotografía o Escaneo de Nota Física (JPG, PNG, WEBP o PDF)"
                    : "2. Tomar o Seleccionar Foto de Evidencia (JPG, PNG, WEBP o PDF)"}
                </label>
                {tipoSubida === "COMPROBANTE_TRANSFERENCIA" && (
                  <button
                    type="button"
                    onClick={handleCargarComprobanteDemo}
                    className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Simular comprobante SPEI
                  </button>
                )}
              </div>

              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-amber-500 bg-[#F8F9FA] rounded-xl p-6 cursor-pointer transition text-center">
                <Upload className="w-8 h-8 text-amber-600 mb-2" />
                <span className="text-sm font-bold text-slate-900">
                  {tipoSubida === "COMPROBANTE_TRANSFERENCIA"
                    ? "Selecciona o toma captura de tu transferencia bancaria"
                    : tipoSubida === "NOTA_FISICA"
                    ? "Toca aquí para fotografiar o subir la nota física"
                    : "Toca aquí para tomar foto con la cámara o elegir de la galería"}
                </span>
                <span className="text-xs text-slate-500 mt-0.5">
                  Formatos aceptados: Imagen (JPG, PNG, WEBP) o Documento PDF
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleSeleccionarComprobante}
                  className="hidden"
                />
              </label>

              {procesandoArchivo && (
                <p className="text-xs font-bold text-amber-700">
                  Procesando y optimizando archivo...
                </p>
              )}

              {compresion && (
                <div className="bg-amber-50/70 border border-amber-300 rounded-xl p-3.5 flex items-center gap-3">
                  {compresion.mimeType === "application/pdf" ? (
                    <div className="w-16 h-16 rounded-lg bg-slate-900 text-white flex flex-col items-center justify-center text-xs font-black shrink-0">
                      <FileText className="w-5 h-5 mb-0.5" />
                      PDF
                    </div>
                  ) : (
                    <img
                      src={compresion.dataUrl}
                      alt="Vista previa de comprobante"
                      className="w-24 h-16 object-cover rounded-lg border border-amber-400 bg-white shrink-0"
                    />
                  )}
                  <div className="text-xs">
                    <p className="font-bold text-slate-900">{nombreArchivo}</p>
                    <p className="text-slate-600">
                      Tamaño listo para envío:{" "}
                      <strong>
                        {formatearBytes(compresion.tamanoFinalBytes)}
                      </strong>
                    </p>
                  </div>
                </div>
              )}

              {tipoSubida === "COMPROBANTE_TRANSFERENCIA" ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase text-slate-600 mb-1">
                      Clave de Rastreo / Referencia (Opcional)
                    </label>
                    <input
                      type="text"
                      value={referenciaSpei}
                      onChange={(e) => setReferenciaSpei(e.target.value)}
                      placeholder="Ej. SPEI-99481023"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase text-slate-600 mb-1">
                      Monto Transferido (MXN)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={montoReportado}
                      onChange={(e) => setMontoReportado(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-900"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-600 mb-1">
                    {tipoSubida === "NOTA_FISICA"
                      ? "Observaciones de la Nota Física (Opcional)"
                      : "Comentario de Evidencia / Chofer / Obra (Opcional)"}
                  </label>
                  <input
                    type="text"
                    value={descripcionEvidencia}
                    onChange={(e) => setDescripcionEvidencia(e.target.value)}
                    placeholder={
                      tipoSubida === "NOTA_FISICA"
                        ? "Ej. Nota física firmada en patio / copia recibida"
                        : "Ej. Camioneta cargada con 20 bultos en portón principal"
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={!compresion || enviandoArchivo}
                className={`w-full py-3.5 px-4 rounded-xl disabled:bg-slate-300 font-black text-sm shadow-xs transition flex items-center justify-center gap-2 ${
                  tipoSubida === "COMPROBANTE_TRANSFERENCIA"
                    ? "bg-amber-500 hover:bg-amber-600 text-slate-950"
                    : tipoSubida === "NOTA_FISICA"
                    ? "bg-indigo-700 hover:bg-indigo-800 text-white"
                    : "bg-slate-900 hover:bg-slate-800 text-white"
                }`}
              >
                <Upload className="w-4 h-4" />
                {enviandoArchivo
                  ? "ENVIANDO AL SERVIDOR CIMENTA..."
                  : tipoSubida === "COMPROBANTE_TRANSFERENCIA"
                  ? 'ENVIAR COMPROBANTE Y PONER NOTA "EN REVISIÓN"'
                  : tipoSubida === "NOTA_FISICA"
                  ? "SUBIR NOTA FÍSICA A ESTA NOTA"
                  : "SUBIR EVIDENCIA FOTOGRÁFICA A ESTA NOTA"}
              </button>
            </form>

            {/* Comprobantes y Evidencias Adjuntas en la Nota con botón para Visualizar */}
            {notaEncontrada.archivosAdjuntos.length > 0 && (
              <div className="bg-[#F8F9FA] border-t border-slate-200 px-5 py-4">
                <p className="text-xs font-extrabold uppercase text-slate-700 mb-2.5">
                  Comprobantes y Respaldo en {notaEncontrada.folio} (
                  {notaEncontrada.archivosAdjuntos.length})
                </p>
                <div className="space-y-2">
                  {notaEncontrada.archivosAdjuntos.map((adj) => (
                    <div
                      key={adj.id}
                      className="bg-white border border-slate-300 rounded-xl p-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {adj.mimeType.startsWith("image/") && (
                          <img
                            src={adj.urlArchivo}
                            alt={adj.nombreOriginal}
                            className="w-16 h-12 object-cover rounded border border-slate-300 shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-extrabold uppercase mb-1 ${
                              adj.tipoArchivo === "COMPROBANTE_TRANSFERENCIA"
                                ? "bg-amber-100 text-amber-900 border border-amber-300"
                                : adj.tipoArchivo === "NOTA_FISICA"
                                ? "bg-indigo-50 text-indigo-800 border border-indigo-200"
                                : "bg-blue-50 text-blue-800 border border-blue-200"
                            }`}
                          >
                            {adj.tipoArchivo === "NOTA_FISICA"
                              ? "Nota Física"
                              : adj.tipoArchivo === "COMPROBANTE_TRANSFERENCIA"
                              ? "Comprobante SPEI"
                              : adj.tipoArchivo === "EVIDENCIA_CARGA"
                              ? "Foto Carga / Patio"
                              : adj.tipoArchivo === "EVIDENCIA_ENTREGA"
                              ? "Foto Entrega / Obra"
                              : adj.tipoArchivo.replace(/_/g, " ")}
                          </span>
                          <p className="font-bold text-slate-900 truncate">
                            {adj.nombreOriginal}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {adj.descripcion || formatearBytes(adj.tamanoBytes)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setVisorAdjuntoActivo(adj)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Ver Imagen
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      {/* Pie de página del Portal Público */}
      <footer className="border-t border-slate-200 bg-white/80 px-5 py-3 text-center text-xs text-slate-600">
        <p className="font-bold text-slate-700">
          {APP_CONFIG.software.leyendaPiePortal}
        </p>
        <p className="text-[11px] text-slate-500 mt-0.5">
          {APP_CONFIG.esloganSoftware}
        </p>
      </footer>

      <VisorEvidenciaLightbox
        adjunto={visorAdjuntoActivo}
        folioNota={notaEncontrada?.folio}
        onClose={() => setVisorAdjuntoActivo(null)}
      />
    </div>
  );
}

export default function PortalComprobantesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center text-sm font-bold text-slate-700">
          Cargando portal de comprobantes...
        </div>
      }
    >
      <PortalComprobantesContent />
    </Suspense>
  );
}
