"use client";

import React, { useState } from "react";
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Download,
  FileText,
  CheckCircle2,
  Camera,
} from "lucide-react";
import { ArchivoAdjuntoItem } from "@/types/pos";
import { formatearBytes } from "@/lib/storage";

interface VisorEvidenciaLightboxProps {
  adjunto: ArchivoAdjuntoItem | null;
  folioNota?: string;
  onClose: () => void;
}

export function VisorEvidenciaLightbox({
  adjunto,
  folioNota,
  onClose,
}: VisorEvidenciaLightboxProps) {
  const [zoom, setZoom] = useState(1);

  if (!adjunto) return null;

  const esPdf = adjunto.mimeType === "application/pdf";

  const handleDescargar = () => {
    const link = document.createElement("a");
    link.href = adjunto.urlArchivo;
    link.download = adjunto.nombreOriginal || `Evidencia_${folioNota || "POS"}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/90 backdrop-blur-xs flex flex-col justify-between p-4"
      onClick={onClose}
    >
      {/* Barra superior del visor de imágenes */}
      <div
        className="max-w-6xl w-full mx-auto bg-slate-900 border border-slate-700 text-white rounded-xl px-5 py-3 flex items-start justify-between gap-3 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-blue-700 text-white shrink-0">
              <Camera className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-blue-600 text-[10px] font-black uppercase">
                  {adjunto.tipoArchivo.replace(/_/g, " ")}
                </span>
                {folioNota && (
                  <span className="text-xs font-extrabold text-blue-300">
                    Folio {folioNota}
                  </span>
                )}
              </div>
              <h3 className="text-sm font-bold text-white truncate max-w-md">
                {adjunto.nombreOriginal}
              </h3>
            </div>
          </div>

          {/* Controles de Zoom y Descarga */}
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {!esPdf && (
              <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-lg p-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                  className="p-1.5 rounded hover:bg-slate-700 text-slate-200"
                  title="Alejar"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="px-2 text-xs font-mono font-bold text-white">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                  className="p-1.5 rounded hover:bg-slate-700 text-slate-200"
                  title="Acercar"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  className="p-1.5 rounded hover:bg-slate-700 text-slate-300 text-xs"
                  title="Restablecer tamaño"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleDescargar}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold transition"
            >
              <Download className="w-4 h-4" />
              Descargar Archivo
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-lg bg-slate-800 hover:bg-red-700 text-white shrink-0 transition"
          title="Cerrar visor"
          aria-label="Cerrar visor"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Área central de visualización de la imagen o PDF */}
      <div
        className="flex-1 flex items-center justify-center overflow-auto my-4 p-4"
        onClick={(e) => e.stopPropagation()}
      >
        {esPdf ? (
          <div className="bg-white rounded-xl p-6 max-w-3xl w-full h-[70vh] flex flex-col items-center justify-center text-slate-900 shadow-2xl">
            <iframe
              src={adjunto.urlArchivo}
              title={adjunto.nombreOriginal}
              className="w-full h-full rounded border border-slate-300"
            />
          </div>
        ) : (
          <div className="overflow-auto max-h-[75vh] max-w-[92vw] flex items-center justify-center bg-slate-900/70 p-3 rounded-xl border border-slate-700 shadow-2xl">
            <img
              src={adjunto.urlArchivo}
              alt={adjunto.nombreOriginal}
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: "center center",
              }}
              className="max-h-[70vh] w-auto object-contain rounded-lg transition-transform duration-150 bg-white"
            />
          </div>
        )}
      </div>

      {/* Pie de metadatos del respaldo fotográfico */}
      <div
        className="max-w-4xl w-full mx-auto bg-slate-900 border border-slate-700 text-slate-200 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <p className="font-bold text-white">
            {adjunto.descripcion || "Respaldo fotográfico de nota de remisión"}
          </p>
          <p className="text-[11px] text-slate-400">
            Subido el{" "}
            {new Date(adjunto.fechaSubida).toLocaleString("es-MX", {
              dateStyle: "medium",
              timeStyle: "short",
            })}{" "}
            • Origen: {adjunto.subidoPor === "CLIENTE_PORTAL" ? "Portal Público (/comprobantes)" : "Operador en POS"}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {adjunto.referenciaBancaria && (
            <span className="px-2.5 py-1 rounded bg-amber-500/20 border border-amber-400 text-amber-300 font-bold">
              Ref: {adjunto.referenciaBancaria}
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-green-900/50 border border-green-600 text-green-300 font-bold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Tamaño: {formatearBytes(adjunto.tamanoBytes)}
            {adjunto.tamanoOriginalBytes &&
            adjunto.tamanoOriginalBytes > adjunto.tamanoBytes
              ? ` (Original: ${formatearBytes(adjunto.tamanoOriginalBytes)})`
              : ""}
          </span>
        </div>
      </div>
    </div>
  );
}

