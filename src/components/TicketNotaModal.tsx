"use client";

import React, { useEffect, useState } from "react";
import {
  Printer,
  FileDown,
  X,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MapPin,
  Phone,
  Camera,
  ExternalLink,
  QrCode,
  ShieldCheck,
  Eye,
  FileSpreadsheet,
  Hash,
  Pencil,
  Trash2,
  Calendar,
  GitMerge,
  Lock,
} from "lucide-react";
import {
  ArchivoAdjuntoItem,
  EstatusEntrega,
  EstatusPago,
  NotaRemisionItem,
} from "@/types/pos";
import { formatearBytes, formatearMoneda } from "@/lib/storage";
import { QrCodeSvg } from "./QrCodeSvg";
import {
  APP_CONFIG,
  EmpresaClienteConfig,
  obtenerUrlPortalComprobantes,
  PUBLIC_PORTAL_URL,
} from "@/config/app.config";
import { esCotizacionNota } from "@/lib/credito";

interface TicketNotaModalProps {
  nota: NotaRemisionItem | null;
  configEmpresa?: EmpresaClienteConfig;
  onClose: () => void;
  onCambiarEstatusPago: (notaId: string, nuevoEstatus: EstatusPago) => void;
  onCambiarEstatusEntrega: (
    notaId: string,
    nuevoEstatus: EstatusEntrega
  ) => void;
  onActualizarFolioNota?: (notaId: string, nuevoFolio: string) => void;
  onSolicitarEditarPrecioNota?: (nota: NotaRemisionItem) => void;
  onSolicitarMergeNota?: (nota: NotaRemisionItem) => void;
  onSolicitarEliminarNota?: (nota: NotaRemisionItem) => void;
  onAbrirEvidencias: (nota: NotaRemisionItem) => void;
  onVisualizarAdjunto: (
    adjunto: ArchivoAdjuntoItem,
    folioNota?: string
  ) => void;
  onAbrirEstadoCuentaCliente: (nota: NotaRemisionItem) => void;
}

export function TicketNotaModal({
  nota,
  configEmpresa,
  onClose,
  onCambiarEstatusPago,
  onCambiarEstatusEntrega,
  onActualizarFolioNota,
  onSolicitarEditarPrecioNota,
  onSolicitarMergeNota,
  onSolicitarEliminarNota,
  onAbrirEvidencias,
  onVisualizarAdjunto,
  onAbrirEstadoCuentaCliente,
}: TicketNotaModalProps) {
  const [formatoImpresion, setFormatoImpresion] = useState<
    "MEDIA_CARTA" | "TICKET_80MM"
  >("MEDIA_CARTA");
  const [editandoFolio, setEditandoFolio] = useState(false);
  const [numeroFolioEdit, setNumeroFolioEdit] = useState("");

  useEffect(() => {
    if (nota) {
      setEditandoFolio(false);
      const esCot = esCotizacionNota(nota);
      const soloNum = nota.folio.replace(esCot ? /^COT-?/i : /^NR-?/i, "");
      setNumeroFolioEdit(soloNum);
    }
  }, [nota]);

  if (!nota) return null;

  const esCotizacion = esCotizacionNota(nota);
  const prefijoFolio = esCotizacion ? "COT-" : "NR-";
  const fechaExpiracionFormateada = nota.fechaExpiracion
    ? new Date(nota.fechaExpiracion).toLocaleDateString("es-MX", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : null;

  const empresaActual = configEmpresa || APP_CONFIG;

  const esTicket = formatoImpresion === "TICKET_80MM";

  const urlComprobanteQr = obtenerUrlPortalComprobantes(nota.folio);

  const referenciaBancariaNota =
    nota.archivosAdjuntos.find((a) => a.referenciaBancaria)
      ?.referenciaBancaria || nota.codigoQrToken;

  const handleImprimirOExportarPdf = () => {
    window.print();
  };

  const badgePago = (estatus: EstatusPago) => {
    if (estatus === "PAGADO") {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-green-100 text-green-800 border border-green-300">
          <CheckCircle2 className="w-3.5 h-3.5" />
          PAGADO / VALIDADO
        </span>
      );
    }
    if (estatus === "EN_REVISION") {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-400">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
          EN REVISIÓN (VALIDAR SPEI)
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-200 text-slate-800 border border-slate-300">
        <Clock className="w-3.5 h-3.5" />
        PENDIENTE DE PAGO
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 print:static print:bg-white print:p-0">
      <div className="bg-white border border-slate-300 rounded-xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden print:max-h-none print:border-0 print:shadow-none print:block">
        {/* =============================================================== */}
        {/* BARRA SUPERIOR FIJA (Con botón X en la esquina superior derecha) */}
        {/* =============================================================== */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-start justify-between gap-3 shrink-0 print:hidden">
          <div className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`px-2.5 py-1 rounded text-xs font-bold tracking-wider uppercase ${
                  esCotizacion
                    ? "bg-amber-500 text-slate-950"
                    : "bg-blue-600 text-white"
                }`}
              >
                {esCotizacion ? "Cotización" : "Desglose de Nota"}
              </span>

              {!editandoFolio ? (
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold tracking-tight">
                    Folio {nota.folio}
                  </h2>
                  {onActualizarFolioNota && (
                    <button
                      type="button"
                      onClick={() => {
                        setNumeroFolioEdit(
                          nota.folio.replace(
                            esCotizacion ? /^COT-?/i : /^NR-?/i,
                            ""
                          )
                        );
                        setEditandoFolio(true);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-bold text-amber-300 transition"
                      title="Editar número de folio"
                    >
                      <Pencil className="w-3 h-3" />
                      Editar Folio
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-1.5 bg-slate-800 p-1 rounded-lg border border-amber-400">
                  <span className="px-2 py-1 rounded bg-slate-950 text-amber-400 font-mono text-xs font-black">
                    {prefijoFolio}
                  </span>
                  <input
                    type="text"
                    value={numeroFolioEdit}
                    onChange={(e) =>
                      setNumeroFolioEdit(
                        e.target.value.replace(/[^a-zA-Z0-9_-]/g, "")
                      )
                    }
                    className="w-24 px-2 py-1 rounded bg-white text-slate-900 font-mono text-xs font-black focus:outline-none"
                    placeholder="1043"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const limpio = numeroFolioEdit.trim();
                      if (limpio && onActualizarFolioNota) {
                        onActualizarFolioNota(nota.id, `${prefijoFolio}${limpio}`);
                      }
                      setEditandoFolio(false);
                    }}
                    className="px-2.5 py-1 rounded bg-green-700 hover:bg-green-600 text-white text-xs font-black"
                  >
                    Guardar
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditandoFolio(false)}
                    className="px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-bold"
                  >
                    Cancelar
                  </button>
                </div>
              )}

              {esCotizacion ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-950 border border-amber-400">
                  <Calendar className="w-3.5 h-3.5 text-amber-700" />
                  {fechaExpiracionFormateada
                    ? `EXPIRA: ${fechaExpiracionFormateada}`
                    : "COTIZACIÓN SIN APARTADO"}
                </span>
              ) : (
                badgePago(nota.estatusPago)
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 ml-auto">
              {/* Selector de formato Ticket vs Media Carta */}
              <div className="bg-slate-800 p-1 rounded-lg flex items-center text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setFormatoImpresion("MEDIA_CARTA")}
                  className={`px-3 py-1.5 rounded-md transition ${
                    formatoImpresion === "MEDIA_CARTA"
                      ? "bg-blue-600 text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  Media Carta (Obra)
                </button>
                <button
                  type="button"
                  onClick={() => setFormatoImpresion("TICKET_80MM")}
                  className={`px-3 py-1.5 rounded-md transition ${
                    formatoImpresion === "TICKET_80MM"
                      ? "bg-blue-600 text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  Ticket 80mm
                </button>
              </div>

              <button
                type="button"
                onClick={handleImprimirOExportarPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-green-700 hover:bg-green-800 text-white text-xs font-bold transition"
              >
                <Printer className="w-4 h-4" />
                Imprimir / Exportar PDF
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 hover:text-white shrink-0 transition"
            title="Cerrar (Esc)"
            aria-label="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Alerta Ámbar interactiva si la nota tiene un comprobante EN REVISIÓN */}
        {!esCotizacion && nota.estatusPago === "EN_REVISION" && (
          <div className="bg-amber-50 border-b-2 border-amber-400 px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0 print:hidden">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-amber-500 text-white">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-amber-950">
                  Comprobante de Transferencia en Revisión ({nota.folio})
                </p>
                <p className="text-[11px] text-amber-800">
                  Verifica el comprobante abajo y autoriza el pago.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onCambiarEstatusPago(nota.id, "PAGADO")}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-green-700 hover:bg-green-800 text-white text-xs font-bold shadow-xs transition"
              >
                <ShieldCheck className="w-4 h-4" />
                Validar y Marcar PAGADO
              </button>
              <button
                type="button"
                onClick={() => onCambiarEstatusPago(nota.id, "PENDIENTE")}
                className="px-2.5 py-1.5 rounded-lg border border-amber-400 bg-white hover:bg-amber-100 text-amber-900 text-xs font-semibold transition"
              >
                Dejar Pendiente
              </button>
            </div>
          </div>
        )}

        {/* Controles rápidos de Estatus de Entrega y Pago (Ocultos en Cotizaciones) */}
        {!esCotizacion && (
          <div className="bg-[#F8F9FA] border-b border-slate-200 px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0 print:hidden">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-bold text-slate-700 uppercase">
                Entrega:
              </span>
              {(["EN_PATIO", "EN_RUTA", "ENTREGADO"] as EstatusEntrega[]).map(
                (est) => (
                  <button
                    key={est}
                    type="button"
                    onClick={() => onCambiarEstatusEntrega(nota.id, est)}
                    className={`px-2.5 py-1 rounded-md font-bold border transition ${
                      nota.estatusEntrega === est
                        ? "bg-blue-700 text-white border-blue-700"
                        : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                    }`}
                  >
                    {est === "EN_PATIO"
                      ? "1. En Patio"
                      : est === "EN_RUTA"
                      ? "2. En Ruta"
                      : "3. Entregado"}
                  </button>
                )
              )}
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-bold text-slate-700 uppercase">Pago:</span>
              <button
                type="button"
                onClick={() => onCambiarEstatusPago(nota.id, "PAGADO")}
                className={`px-2.5 py-1 rounded font-bold border ${
                  nota.estatusPago === "PAGADO"
                    ? "bg-green-700 text-white border-green-700"
                    : "bg-white text-slate-700 border-slate-300"
                }`}
              >
                Pagado
              </button>
              <button
                type="button"
                onClick={() => onCambiarEstatusPago(nota.id, "EN_REVISION")}
                className={`px-2.5 py-1 rounded font-bold border ${
                  nota.estatusPago === "EN_REVISION"
                    ? "bg-amber-600 text-white border-amber-600"
                    : "bg-white text-slate-700 border-slate-300"
                }`}
              >
                En Revisión
              </button>
              <button
                type="button"
                onClick={() => onCambiarEstatusPago(nota.id, "PENDIENTE")}
                className={`px-2.5 py-1 rounded font-bold border ${
                  nota.estatusPago === "PENDIENTE"
                    ? "bg-slate-800 text-white border-slate-800"
                    : "bg-white text-slate-700 border-slate-300"
                }`}
              >
                Pendiente
              </button>
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* CUERPO CON SCROLL INTERNO + ACCIONES EN LATERAL IZQUIERDA       */}
        {/* =============================================================== */}
        <div className="flex-1 overflow-y-auto bg-[#F8F9FA] print:overflow-visible print:bg-white">
          <div className="p-4 sm:p-6 flex flex-col md:flex-row items-start gap-5 print:p-0 print:block">
            {/* Lateral izquierda con acciones de la nota */}
            {(!esCotizacion || Boolean(onSolicitarEliminarNota)) && (
              <aside className="w-full md:w-52 shrink-0 bg-white border border-slate-300 rounded-xl p-3 space-y-2 shadow-2xs md:sticky md:top-4 print:hidden">
                <span className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 px-1 pb-1 border-b border-slate-200">
                  Acciones de la Nota
                </span>

                {!esCotizacion && (
                  <>
                    <button
                      type="button"
                      onClick={() => onAbrirEstadoCuentaCliente(nota)}
                      className="w-full inline-flex items-center gap-2 px-3 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition shadow-2xs text-left"
                      title="Generar Estado de Cuenta de este cliente o consultar por Número de Referencia"
                    >
                      <FileSpreadsheet className="w-4 h-4 shrink-0" />
                      <span>Estado de Cuenta / Ref.</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onAbrirEvidencias(nota)}
                      className="w-full inline-flex items-center gap-2 px-3 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold transition text-left"
                    >
                      <Camera className="w-4 h-4 shrink-0" />
                      <span>Evidencias ({nota.archivosAdjuntos.length})</span>
                    </button>

                    {onSolicitarMergeNota && (
                      <button
                        type="button"
                        onClick={() => onSolicitarMergeNota(nota)}
                        className="w-full inline-flex items-center gap-2 px-3 py-2.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold transition text-left"
                        title="Fusionar esta nota con otras notas del mismo cliente (Merge)"
                      >
                        <GitMerge className="w-4 h-4 shrink-0" />
                        <span>Fusionar Notas (Merge)</span>
                      </button>
                    )}
                  </>
                )}

                {onSolicitarEditarPrecioNota && (
                  <button
                    type="button"
                    onClick={() => onSolicitarEditarPrecioNota(nota)}
                    className="w-full inline-flex items-center gap-2 px-3 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-500/60 text-xs font-black transition text-left"
                    title="Editar precios de las partidas de esta nota (Requiere contraseña)"
                  >
                    <Lock className="w-4 h-4 shrink-0 text-amber-400" />
                    <span>Editar Precios</span>
                  </button>
                )}

                {onSolicitarEliminarNota && (
                  <button
                    type="button"
                    onClick={() => onSolicitarEliminarNota(nota)}
                    className="w-full inline-flex items-center gap-2 px-3 py-2.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-bold transition text-left"
                    title={
                      esCotizacion
                        ? "Eliminar esta Cotización (Requiere contraseña)"
                        : "Eliminar esta Nota de Remisión (Requiere contraseña)"
                    }
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>
                      {esCotizacion ? "Eliminar Cotización" : "Eliminar Nota"}
                    </span>
                  </button>
                )}
              </aside>
            )}

            {/* Documento de la Nota / Ticket */}
            <div className="flex-1 w-full flex justify-center min-w-0 print:block">
              <div
                className={`bg-white border border-slate-300 rounded-lg text-slate-900 shadow-xs transition-all print:border-0 print:shadow-none ${
                  esTicket
                    ? "w-full max-w-[340px] p-4 text-xs"
                    : "w-full max-w-3xl p-6 text-sm"
                }`}
              >
              {/* Encabezado de Nota de Remisión con Datos Configurables de la Materialista */}
              <div
                className={`border-b-2 border-slate-900 pb-3 mb-3 flex ${
                  esTicket
                    ? "flex-col items-center text-center gap-1.5"
                    : "flex-wrap justify-between items-start gap-4"
                }`}
              >
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500">
                    {empresaActual.giroEmpresa}
                  </p>
                  <h3
                    className={`font-black text-slate-900 ${
                      esTicket ? "text-base" : "text-xl"
                    }`}
                  >
                    {empresaActual.nombreEmpresa}
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    RFC: {empresaActual.rfc} • {empresaActual.direccion}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Tel: {empresaActual.telefono}
                  </p>
                </div>

                <div className={esTicket ? "text-center mt-1" : "text-right"}>
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      esCotizacion
                        ? "bg-amber-500 text-slate-950"
                        : "bg-slate-900 text-white"
                    }`}
                  >
                    {esCotizacion ? "Cotización" : "Nota de Remisión"}
                  </span>
                  <p
                    className={`font-black text-slate-900 mt-0.5 ${
                      esTicket ? "text-xl" : "text-2xl"
                    }`}
                  >
                    {nota.folio}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Emisión:{" "}
                    {new Date(nota.fechaEmision).toLocaleString("es-MX", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                  {esCotizacion && fechaExpiracionFormateada && (
                    <p className="text-[11px] font-extrabold text-amber-900 mt-0.5">
                      Válida hasta: {fechaExpiracionFormateada}
                    </p>
                  )}
                </div>
              </div>

              {/* Datos de Cliente, Número de Referencia y Dirección de Entrega en Obra */}
              <div
                className={`grid gap-2.5 bg-[#F8F9FA] p-3 rounded-lg border border-slate-200 mb-3 ${
                  esTicket ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      {esCotizacion
                        ? "Cliente / Prospecto"
                        : "Cliente / Constructora"}
                    </p>
                    {!esCotizacion && (
                      <button
                        type="button"
                        onClick={() => onAbrirEstadoCuentaCliente(nota)}
                        className="inline-flex items-center gap-1 text-[10px] font-extrabold text-blue-700 hover:underline print:hidden"
                      >
                        <FileSpreadsheet className="w-3 h-3" />
                        Ver Estado de Cuenta →
                      </button>
                    )}
                  </div>
                  <p className="font-bold text-slate-900">
                    {nota.nombreCliente || "Público en General"}
                  </p>
                  {nota.telefonoCliente && (
                    <p className="text-[11px] text-slate-600 flex items-center gap-1 mt-0.5">
                      <Phone className="w-3 h-3" /> {nota.telefonoCliente}
                    </p>
                  )}
                  {!esCotizacion && (
                    <p className="text-[11px] font-mono text-slate-700 flex items-center gap-1 mt-1">
                      <Hash className="w-3 h-3 text-amber-600" />
                      Ref: <strong>{referenciaBancariaNota}</strong>
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-500">
                    {esCotizacion
                      ? "Dirección Referencial (Opcional)"
                      : "Dirección de Entrega en Obra"}
                  </p>
                  <p className="font-bold text-slate-900 flex items-start gap-1">
                    <MapPin className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" />
                    <span>
                      {nota.direccionEntregaObra || "Por definir en sitio"}
                    </span>
                  </p>
                  {nota.referenciaObra && (
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Ref Obra: {nota.referenciaObra}
                    </p>
                  )}
                </div>
              </div>

              {/* Tabla de Materiales */}
              <div className="overflow-x-auto mb-3">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b-2 border-slate-800 text-left text-[11px] uppercase text-slate-600">
                      <th className="py-1.5 pr-1">Cant.</th>
                      <th className="py-1.5 px-1">Unid.</th>
                      <th className="py-1.5 px-1">Material</th>
                      {!esTicket && (
                        <th className="py-1.5 px-1 text-right">P. Unit.</th>
                      )}
                      <th className="py-1.5 pl-1 text-right">Importe</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {nota.detalles.map((det) => (
                      <tr key={det.id} className="text-slate-900">
                        <td className="py-2 pr-1 font-black">
                          {det.cantidad}
                        </td>
                        <td className="py-2 px-1 font-semibold text-[11px] text-slate-700">
                          {det.unidadEtiqueta}
                        </td>
                        <td className="py-2 px-1">
                          <p className="font-bold leading-snug">
                            {det.nombreProducto}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {det.codigoProducto}
                            {esTicket
                              ? ` • ${formatearMoneda(det.precioUnitario)} c/u`
                              : ""}
                            {det.descuentoUnidadCompletaAplicado &&
                            (det.ahorroDescuentoTotal || 0) > 0
                              ? ` • ${
                                  (det.cantidadMinimaDescuento || 1) > 1
                                    ? `Precio Tonelada ≥${det.cantidadMinimaDescuento} pzas`
                                    : "Desc. unidad completa"
                                } (-${formatearMoneda(
                                  det.ahorroDescuentoTotal || 0
                                )})`
                              : ""}
                          </p>
                        </td>
                        {!esTicket && (
                          <td className="py-2 px-1 text-right font-medium">
                            {formatearMoneda(det.precioUnitario)}
                          </td>
                        )}
                        <td className="py-2 pl-1 text-right font-bold">
                          {formatearMoneda(det.subtotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Resumen Financiero + Código QR / Aviso de Cotización */}
              <div
                className={`border-t-2 border-slate-900 pt-3 flex gap-3 ${
                  esTicket
                    ? "flex-col-reverse items-stretch"
                    : "flex-col md:flex-row justify-between items-start md:items-center"
                }`}
              >
                {esCotizacion ? (
                  <div className="flex-1 bg-amber-50 border-2 border-amber-500 rounded-lg p-3 text-left">
                    <p className="text-xs font-black uppercase text-amber-950 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                      AVISO IMPORTANTE DE COTIZACIÓN
                    </p>
                    <p className="text-xs font-extrabold text-slate-900 leading-snug mt-1">
                      Esta cotización NO asegura ni garantiza la entrega,
                      disponibilidad ni apartado del material.
                    </p>
                    <p className="text-[11px] text-amber-900 leading-snug mt-1">
                      {fechaExpiracionFormateada
                        ? `Vigencia válida hasta el ${fechaExpiracionFormateada}. `
                        : ""}
                      Precios y existencias sujetos a confirmación al emitir la
                      Nota de Remisión.
                    </p>
                  </div>
                ) : (
                  <div
                    className={`flex items-center gap-3 bg-[#F8F9FA] p-2.5 rounded-lg border border-slate-300 ${
                      esTicket ? "flex-col text-center" : ""
                    }`}
                  >
                    <QrCodeSvg value={urlComprobanteQr} size={esTicket ? 78 : 88} />
                    <div className={esTicket ? "w-full" : "max-w-[230px]"}>
                      <p
                        className={`text-xs font-extrabold uppercase text-slate-900 flex items-center gap-1 ${
                          esTicket ? "justify-center" : ""
                        }`}
                      >
                        <QrCode className="w-3.5 h-3.5 text-blue-700" />
                        Pago por Transferencia
                      </p>
                      <p className="text-[11px] text-slate-600 leading-snug mt-0.5">
                        Escanea este QR con tu celular o ingresa a{" "}
                        <strong className="text-slate-900 break-all">
                          {PUBLIC_PORTAL_URL}/comprobantes
                        </strong>{" "}
                        con el folio <strong>{nota.folio}</strong>.
                      </p>
                      {(empresaActual.bancoNombre ||
                        empresaActual.bancoClabe ||
                        empresaActual.bancoCuenta) && (
                        <div className="mt-1.5 pt-1.5 border-t border-slate-200 text-[10px] text-slate-700 leading-tight space-y-0.5">
                          <p>
                            <strong className="text-slate-900">
                              {empresaActual.bancoNombre}
                            </strong>
                            {empresaActual.bancoTitular
                              ? ` • ${empresaActual.bancoTitular}`
                              : ""}
                          </p>
                          <p className="font-mono break-all">
                            {empresaActual.bancoClabe
                              ? `CLABE: ${empresaActual.bancoClabe}`
                              : ""}
                            {empresaActual.bancoClabe && empresaActual.bancoCuenta
                              ? " • "
                              : ""}
                            {empresaActual.bancoCuenta
                              ? `Cta: ${empresaActual.bancoCuenta}`
                              : ""}
                          </p>
                        </div>
                      )}
                      <a
                        href={urlComprobanteQr}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:underline mt-1 print:hidden"
                      >
                        Abrir portal público
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                )}

                {/* Totales */}
                <div
                  className={`${
                    esTicket ? "w-full" : "w-full md:w-64"
                  } space-y-1 text-right`}
                >
                  {esCotizacion ? (
                    <>
                      <div className="flex justify-between text-xs text-slate-600">
                        <span>Documento:</span>
                        <span className="font-bold text-amber-900">
                          COTIZACIÓN (SIN APARTADO)
                        </span>
                      </div>
                      {fechaExpiracionFormateada && (
                        <div className="flex justify-between text-xs text-slate-600">
                          <span>Válida hasta:</span>
                          <span className="font-bold text-slate-900">
                            {fechaExpiracionFormateada}
                          </span>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between text-xs text-slate-600">
                        <span>Método de Pago:</span>
                        <span className="font-bold text-slate-900">
                          {nota.metodoPago}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs text-slate-600">
                        <span>Estatus de Entrega:</span>
                        <span className="font-bold text-slate-900">
                          {nota.estatusEntrega.replace("_", " ")}
                        </span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between text-lg font-black text-slate-900 border-t border-slate-300 pt-1.5 mt-1.5">
                    <span>{esCotizacion ? "TOTAL COTIZADO:" : "TOTAL:"}</span>
                    <span>{formatearMoneda(nota.total)}</span>
                  </div>
                </div>
              </div>

              {/* Firma */}
              <div
                className={`mt-4 pt-3 border-t border-dashed border-slate-300 grid gap-4 text-center text-[11px] text-slate-600 ${
                  esTicket ? "grid-cols-1" : "grid-cols-2"
                }`}
              >
                <div>
                  <div className="h-8 border-b border-slate-400 mb-1" />
                  <p className="font-bold text-slate-800">
                    {esCotizacion
                      ? "Elaboró Cotización"
                      : "Despachó en Patio / Chofer"}
                  </p>
                  <p className="text-[10px]">
                    {esCotizacion
                      ? nota.operadorCajero
                      : nota.choferAsignado || nota.operadorCajero}
                  </p>
                </div>
                <div>
                  <div className="h-8 border-b border-slate-400 mb-1" />
                  <p className="font-bold text-slate-800">
                    {esCotizacion
                      ? "Enterado (Sin Garantía de Entrega)"
                      : "Firma de Recibido en Obra"}
                  </p>
                  <p className="text-[10px]">
                    {esCotizacion
                      ? "Sujeto a disponibilidad al confirmar pedido"
                      : "Material verificado a pie de obra"}
                  </p>
                </div>
              </div>

              {/* Leyenda discreta de marca del software al final del Ticket / PDF */}
              <div className="mt-4 pt-2.5 border-t border-slate-200 text-center">
                <p className="text-[10px] font-semibold text-slate-400 tracking-wide">
                  {APP_CONFIG.software.leyendaPieTicket}
                </p>
              </div>
              </div>
            </div>
          </div>

          {/* Galería rápida de Archivos Adjuntos dentro del área con scroll */}
          {nota.archivosAdjuntos.length > 0 && (
            <div className="bg-white border-t border-slate-200 px-6 py-4 print:hidden">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-3 flex items-center gap-1.5">
                <FileDown className="w-4 h-4 text-blue-700" />
                Respaldo Fotográfico y Comprobantes Adjuntos (
                {nota.archivosAdjuntos.length}) — Haz clic para ampliar
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {nota.archivosAdjuntos.map((adj) => (
                  <div
                    key={adj.id}
                    className={`p-3 rounded-lg border flex items-start gap-3 ${
                      adj.tipoArchivo === "COMPROBANTE_TRANSFERENCIA"
                        ? "bg-amber-50/70 border-amber-300"
                        : "bg-blue-50/50 border-blue-200"
                    }`}
                  >
                    {adj.mimeType.startsWith("image/") ? (
                      <button
                        type="button"
                        onClick={() => onVisualizarAdjunto(adj, nota.folio)}
                        className="relative group shrink-0"
                        title="Ver imagen en pantalla completa"
                      >
                        <img
                          src={adj.urlArchivo}
                          alt={adj.nombreOriginal}
                          className="w-24 h-16 object-cover rounded border border-slate-300 bg-white"
                        />
                        <span className="absolute inset-0 bg-slate-900/50 opacity-0 group-hover:opacity-100 rounded flex items-center justify-center text-white transition">
                          <Eye className="w-5 h-5" />
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onVisualizarAdjunto(adj, nota.folio)}
                        className="w-24 h-16 rounded border border-slate-300 bg-slate-900 text-white flex flex-col items-center justify-center text-xs font-bold shrink-0"
                      >
                        <span>PDF</span>
                      </button>
                    )}
                    <div className="min-w-0 flex-1 text-xs">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase mb-1 ${
                          adj.tipoArchivo === "COMPROBANTE_TRANSFERENCIA"
                            ? "bg-amber-200 text-amber-950"
                            : "bg-blue-200 text-blue-950"
                        }`}
                      >
                        {adj.tipoArchivo.replace(/_/g, " ")}
                      </span>
                      <p className="font-bold text-slate-900 truncate">
                        {adj.nombreOriginal}
                      </p>
                      {adj.descripcion && (
                        <p className="text-slate-600 truncate">
                          {adj.descripcion}
                        </p>
                      )}
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">
                          {formatearBytes(adj.tamanoBytes)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onVisualizarAdjunto(adj, nota.folio)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-700 hover:bg-blue-800 text-white font-bold text-[11px] transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Visualizar Imagen
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
