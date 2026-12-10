"use client";

import React, { useState } from "react";
import {
  Camera,
  Upload,
  X,
  CheckCircle2,
  Truck,
  FileSignature,
  MapPin,
  Sparkles,
  Eye,
  FileText,
} from "lucide-react";
import {
  ArchivoAdjuntoItem,
  NotaRemisionItem,
  TipoArchivoAdjunto,
} from "@/types/pos";
import {
  comprimirImagenAutomatica,
  formatearBytes,
  ResultadoCompresion,
} from "@/lib/storage";

interface EvidenciaFotograficaModalProps {
  nota: NotaRemisionItem | null;
  onClose: () => void;
  onGuardarEvidencia: (
    notaId: string,
    nuevoAdjunto: ArchivoAdjuntoItem
  ) => void;
  onVisualizarAdjunto: (
    adjunto: ArchivoAdjuntoItem,
    folioNota?: string
  ) => void;
}

export function EvidenciaFotograficaModal({
  nota,
  onClose,
  onGuardarEvidencia,
  onVisualizarAdjunto,
}: EvidenciaFotograficaModalProps) {
  const [tipoEvidencia, setTipoEvidencia] =
    useState<TipoArchivoAdjunto>("EVIDENCIA_CARGA");
  const [descripcion, setDescripcion] = useState("");
  const [archivoNombre, setArchivoNombre] = useState("");
  const [compresion, setCompresion] = useState<ResultadoCompresion | null>(
    null
  );
  const [comprimiendo, setComprimiendo] = useState(false);

  if (!nota) return null;

  const handleSeleccionarImagen = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setComprimiendo(true);
    setArchivoNombre(file.name);
    try {
      const resultado = await comprimirImagenAutomatica(file, 1280, 0.72);
      setCompresion(resultado);
    } catch {
      alert("No se pudo comprimir la fotografía seleccionada.");
    } finally {
      setComprimiendo(false);
    }
  };

  const handleGenerarEvidenciaSimulada = () => {
    const svgDemo = `<svg xmlns="http://www.w3.org/2000/svg" width="680" height="420" viewBox="0 0 680 420"><rect width="680" height="420" fill="#EFF6FF"/><rect x="24" y="24" width="632" height="58" rx="8" fill="#1D4ED8"/><text x="44" y="59" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="19" font-weight="bold">EVIDENCIA: ${tipoEvidencia.replace(
      /_/g,
      " "
    )} (${nota.folio})</text><text x="44" y="118" fill="#0F172A" font-family="Arial, sans-serif" font-size="17" font-weight="bold">Cliente: ${
      nota.nombreCliente
    }</text><text x="44" y="148" fill="#334155" font-family="Arial, sans-serif" font-size="15">Obra: ${
      nota.direccionEntregaObra
    }</text><rect x="44" y="176" width="592" height="200" rx="10" fill="#DBEAFE" stroke="#60A5FA" stroke-width="2"/><text x="135" y="280" fill="#1E3A8A" font-family="Arial, sans-serif" font-size="17" font-weight="bold">FOTOGRAFÍA DE RESPALDO COMPRIMIDA (-91%)</text></svg>`;

    setArchivoNombre(`Evidencia_${tipoEvidencia}_${nota.folio}.jpg`);
    setCompresion({
      dataUrl: `data:image/svg+xml;utf8,${encodeURIComponent(svgDemo)}`,
      mimeType: "image/jpeg",
      tamanoOriginalBytes: 2450000,
      tamanoFinalBytes: 198400,
      porcentajeAhorro: 92,
    });
    if (!descripcion) {
      setDescripcion(
        tipoEvidencia === "EVIDENCIA_CARGA"
          ? `Unidad cargada en patio para folio ${nota.folio}`
          : tipoEvidencia === "FIRMA_RECIBIDO"
          ? `Nota ${nota.folio} firmada de recibido en obra`
          : `Material descargado a pie de obra (${nota.folio})`
      );
    }
  };

  const handleConfirmarAdjunto = (e: React.FormEvent) => {
    e.preventDefault();
    if (!compresion) return;

    const nuevo: ArchivoAdjuntoItem = {
      id: `adj-${Date.now()}`,
      notaRemisionId: nota.id,
      tipoArchivo: tipoEvidencia,
      nombreOriginal: archivoNombre || `Evidencia_${nota.folio}.jpg`,
      mimeType: compresion.mimeType,
      tamanoBytes: compresion.tamanoFinalBytes,
      tamanoOriginalBytes: compresion.tamanoOriginalBytes,
      urlArchivo: compresion.dataUrl,
      descripcion:
        descripcion.trim() ||
        `Respaldo fotográfico (${tipoEvidencia.replace(/_/g, " ")})`,
      subidoPor: "OPERADOR_POS",
      validadoPorOperador: true,
      fechaSubida: new Date().toISOString(),
    };

    onGuardarEvidencia(nota.id, nuevo);
    setCompresion(null);
    setDescripcion("");
    setArchivoNombre("");
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white border border-slate-300 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Cabecera Azul Semántica para Respaldo Fotográfico (Fija arriba) */}
        <div className="bg-blue-700 text-white px-6 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-blue-800 shrink-0">
              <Camera className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold">
                Respaldo Fotográfico de Nota • {nota.folio}
              </h2>
              <p className="text-xs text-blue-100">
                Subida con compresión automática y visor de imágenes en pantalla
                completa
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-blue-800 hover:bg-blue-900 text-white shrink-0 transition"
            title="Cerrar"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
        <form onSubmit={handleConfirmarAdjunto} className="p-6 space-y-5">
          {/* Selección de Tipo de Evidencia */}
          <div>
            <label className="block text-xs font-extrabold uppercase text-slate-700 mb-2">
              1. Tipo de Evidencia Fotográfica
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setTipoEvidencia("EVIDENCIA_CARGA")}
                className={`p-3 rounded-lg border text-left transition flex items-start gap-2.5 ${
                  tipoEvidencia === "EVIDENCIA_CARGA"
                    ? "bg-blue-50 border-blue-600 text-blue-950 ring-2 ring-blue-600/20"
                    : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Truck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold">Camión Cargado</p>
                  <p className="text-[11px] text-slate-500">
                    Salida de patio / báscula
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTipoEvidencia("EVIDENCIA_ENTREGA")}
                className={`p-3 rounded-lg border text-left transition flex items-start gap-2.5 ${
                  tipoEvidencia === "EVIDENCIA_ENTREGA"
                    ? "bg-blue-50 border-blue-600 text-blue-950 ring-2 ring-blue-600/20"
                    : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
                }`}
              >
                <MapPin className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold">Descarga en Obra</p>
                  <p className="text-[11px] text-slate-500">
                    Material entregado en sitio
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTipoEvidencia("FIRMA_RECIBIDO")}
                className={`p-3 rounded-lg border text-left transition flex items-start gap-2.5 ${
                  tipoEvidencia === "FIRMA_RECIBIDO"
                    ? "bg-blue-50 border-blue-600 text-blue-950 ring-2 ring-blue-600/20"
                    : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
                }`}
              >
                <FileSignature className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold">Firma de Recibido</p>
                  <p className="text-[11px] text-slate-500">
                    Nota firmada por residente
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Carga de Fotografía con Compresión Automática */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-extrabold uppercase text-slate-700">
                2. Seleccionar o Capturar Fotografía (Compresión Automática)
              </label>
              <button
                type="button"
                onClick={handleGenerarEvidenciaSimulada}
                className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Cargar foto de prueba instantánea
              </button>
            </div>

            <label className="flex flex-col items-center justify-center border-2 border-dashed border-blue-300 hover:border-blue-600 bg-blue-50/40 rounded-xl p-5 cursor-pointer transition">
              <Upload className="w-7 h-7 text-blue-700 mb-1.5" />
              <span className="text-xs font-bold text-slate-800">
                Haz clic para seleccionar foto (JPG, PNG, WebP)
              </span>
              <span className="text-[11px] text-slate-500 mt-0.5">
                Se redimensiona automáticamente a máx. 1280px (calidad 72%) para
                ahorrar espacio
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleSeleccionarImagen}
                className="hidden"
              />
            </label>
          </div>

          {/* Resultado de la Compresión Automática */}
          {comprimiendo && (
            <p className="text-xs font-bold text-blue-700">
              Comprimiendo imagen automáticamente...
            </p>
          )}

          {compresion && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex flex-col sm:flex-row items-center gap-4">
              <img
                src={compresion.dataUrl}
                alt="Previsualización comprimida"
                className="w-32 h-24 object-cover rounded-lg border border-blue-300 bg-white shrink-0"
              />
              <div className="flex-1 text-xs space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-green-100 text-green-800 font-bold text-[11px]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Compresión Automática Aplicada (-{compresion.porcentajeAhorro}
                  %)
                </div>
                <p className="font-bold text-slate-900">{archivoNombre}</p>
                <p className="text-slate-600">
                  Original:{" "}
                  <strong>
                    {formatearBytes(compresion.tamanoOriginalBytes)}
                  </strong>{" "}
                  → Optimizado:{" "}
                  <strong className="text-blue-800">
                    {formatearBytes(compresion.tamanoFinalBytes)}
                  </strong>
                </p>
              </div>
            </div>
          )}

          {/* Observación de la Evidencia */}
          <div>
            <label className="block text-xs font-extrabold uppercase text-slate-700 mb-1.5">
              3. Nota / Descripción de la Evidencia
            </label>
            <input
              type="text"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Ej. Camión Torton cargado con 1.5 Ton de varilla y 2 m² de arena, recibió Ing. Méndez"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              Cerrar
            </button>
            <button
              type="submit"
              disabled={!compresion}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white text-xs font-bold transition"
            >
              <Camera className="w-4 h-4" />
              Anexar Fotografía a {nota.folio}
            </button>
          </div>
        </form>

        {/* Galería de Evidencias ya anexadas con botón para VISUALIZAR IMAGEN */}
        <div className="bg-[#F8F9FA] border-t border-slate-200 px-6 py-4">
          <p className="text-xs font-extrabold uppercase text-slate-700 mb-3">
            Imágenes de Respaldo y Comprobantes en {nota.folio} (
            {nota.archivosAdjuntos.length})
          </p>

          {nota.archivosAdjuntos.length === 0 ? (
            <p className="text-xs text-slate-500 py-3 text-center border border-dashed border-slate-300 rounded-lg bg-white">
              Aún no hay fotografías anexadas a esta nota. Sube una arriba para
              visualizarla.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-60 overflow-y-auto">
              {nota.archivosAdjuntos.map((adj) => (
                <div
                  key={adj.id}
                  className="bg-white border border-slate-300 rounded-xl p-3 flex items-center gap-3 shadow-2xs hover:border-blue-500 transition"
                >
                  {adj.mimeType.startsWith("image/") ? (
                    <button
                      type="button"
                      onClick={() => onVisualizarAdjunto(adj, nota.folio)}
                      className="relative group shrink-0"
                      title="Haz clic para ampliar imagen"
                    >
                      <img
                        src={adj.urlArchivo}
                        alt={adj.nombreOriginal}
                        className="w-20 h-16 object-cover rounded-lg border border-slate-300 bg-white"
                      />
                      <span className="absolute inset-0 bg-slate-900/50 opacity-0 group-hover:opacity-100 rounded-lg flex items-center justify-center text-white transition">
                        <Eye className="w-5 h-5" />
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onVisualizarAdjunto(adj, nota.folio)}
                      className="w-20 h-16 rounded-lg bg-slate-900 text-white flex flex-col items-center justify-center text-xs font-bold shrink-0"
                    >
                      <FileText className="w-4 h-4 mb-0.5" />
                      PDF
                    </button>
                  )}

                  <div className="min-w-0 flex-1 text-xs">
                    <span className="inline-block px-2 py-0.5 rounded bg-blue-100 text-blue-900 font-bold text-[10px] uppercase mb-1">
                      {adj.tipoArchivo.replace(/_/g, " ")}
                    </span>
                    <p className="font-bold text-slate-900 truncate">
                      {adj.nombreOriginal}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {adj.descripcion || formatearBytes(adj.tamanoBytes)}
                    </p>
                    <button
                      type="button"
                      onClick={() => onVisualizarAdjunto(adj, nota.folio)}
                      className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-700 hover:bg-blue-800 text-white font-bold text-[11px] transition"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Ver Imagen
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
