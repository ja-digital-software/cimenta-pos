"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Power,
  QrCode,
  ShieldCheck,
  Smartphone,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { QrCodeSvg } from "./QrCodeSvg";
import { obtenerUrlPortalComprobantes } from "@/config/app.config";

interface EnlaceMovilModalProps {
  abierto: boolean;
  nombreEmpresa: string;
  tunelActivo: boolean;
  cambiandoTunel: boolean;
  errorTunel?: string | null;
  onCambiarEstadoTunel: (encender: boolean) => void;
  onClose: () => void;
}

export function EnlaceMovilModal({
  abierto,
  nombreEmpresa,
  tunelActivo,
  cambiandoTunel,
  errorTunel = null,
  onCambiarEstadoTunel,
  onClose,
}: EnlaceMovilModalProps) {
  const urlMovil = obtenerUrlPortalComprobantes();
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    setCopiado(false);
  }, [abierto]);

  if (!abierto) return null;

  const handleCopiarEnlace = async () => {
    try {
      await navigator.clipboard?.writeText(urlMovil);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border-2 border-slate-300 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
        {/* Cabecera */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-300 shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-sky-300 block">
                SUBIDA REMOTA DE EVIDENCIAS Y COMPROBANTES
              </span>
              <h2 className="text-base font-black leading-tight">
                Portal Móvil y Control de Túnel Ngrok
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white shrink-0 transition"
            title="Cerrar (Esc)"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cuerpo */}
        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Interruptor Principal de Encendido / Apagado del Túnel Ngrok */}
          <div
            className={`rounded-xl p-4 border-2 transition ${
              tunelActivo
                ? "bg-emerald-50 border-emerald-500"
                : "bg-slate-100 border-slate-300"
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div
                  className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                    tunelActivo
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-300 text-slate-700"
                  }`}
                >
                  {tunelActivo ? (
                    <Wifi className="w-5 h-5" />
                  ) : (
                    <WifiOff className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black uppercase text-slate-900">
                      Servicio de Túnel Ngrok
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        tunelActivo
                          ? "bg-emerald-700 text-white"
                          : "bg-slate-800 text-amber-300"
                      }`}
                    >
                      {cambiandoTunel
                        ? "CAMBIANDO..."
                        : tunelActivo
                        ? "ENCENDIDO"
                        : "APAGADO (AHORRO 1 GB)"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-700 mt-1 leading-snug">
                    {tunelActivo
                      ? "El enlace público está activo en internet. Los celulares pueden subir comprobantes y fotos."
                      : "El túnel está apagado para no gastar el 1 GB/mes de datos gratuitos. Enciéndelo solo cuando vayan a subir un comprobante o evidencia."}
                  </p>
                </div>
              </div>

              {/* Switch interactivo */}
              <button
                type="button"
                role="switch"
                aria-checked={tunelActivo}
                disabled={cambiandoTunel}
                onClick={() => onCambiarEstadoTunel(!tunelActivo)}
                className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-60 ${
                  tunelActivo ? "bg-emerald-600" : "bg-slate-400"
                }`}
                title={
                  tunelActivo
                    ? "Apagar túnel ngrok para ahorrar datos (1 GB/mes)"
                    : "Encender túnel ngrok para recibir comprobantes desde celular"
                }
              >
                <span
                  className={`pointer-events-none inline-block h-7 w-7 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out flex items-center justify-center ${
                    tunelActivo ? "translate-x-6" : "translate-x-0"
                  }`}
                >
                  <Power
                    className={`w-3.5 h-3.5 ${
                      tunelActivo ? "text-emerald-700" : "text-slate-500"
                    }`}
                  />
                </span>
              </button>
            </div>

            {errorTunel && (
              <div className="mt-2.5 p-2.5 rounded-lg bg-red-50 border border-red-300 text-[11px] font-bold text-red-800">
                Aviso de conexión: {errorTunel}
              </div>
            )}
          </div>

          {/* Código QR directo */}
          <div className="bg-[#F8F9FA] border-2 border-slate-200 rounded-xl p-5 flex flex-col items-center text-center space-y-3 relative">
            <div
              className={`p-2 bg-white rounded-xl border border-slate-300 shadow-xs transition ${
                tunelActivo ? "" : "opacity-55"
              }`}
            >
              <QrCodeSvg value={urlMovil} size={195} />
            </div>

            {!tunelActivo && (
              <button
                type="button"
                disabled={cambiandoTunel}
                onClick={() => onCambiarEstadoTunel(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black shadow-sm transition"
              >
                <Power className="w-4 h-4" />
                {cambiandoTunel
                  ? "Encendiendo Túnel..."
                  : "Encender Túnel Ngrok Ahora"}
              </button>
            )}

            <div className="space-y-1">
              <p className="text-xs font-black text-slate-900 flex items-center justify-center gap-1.5">
                <QrCode className="w-4 h-4 text-blue-700" />
                Escanea con la cámara de tu celular
              </p>
              <p className="text-[11px] text-slate-600 max-w-sm">
                Abre directamente el portal público de{" "}
                <strong>{nombreEmpresa}</strong> para subir fotos de carga,
                entregas o comprobantes SPEI por folio.
              </p>
            </div>
          </div>

          {/* URL Fija Copiable */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-extrabold uppercase text-slate-600 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-blue-700" />
              URL Fija para Acceso Directo en Teléfono
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={urlMovil}
                onClick={(e) => (e.target as HTMLInputElement).select()}
                className="flex-1 px-3 py-2.5 rounded-xl border-2 border-slate-300 bg-slate-50 font-mono text-xs font-bold text-slate-900 select-all focus:outline-none focus:border-blue-700"
              />
              <button
                type="button"
                onClick={handleCopiarEnlace}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-black transition shrink-0 ${
                  copiado
                    ? "bg-emerald-700 text-white"
                    : "bg-slate-900 hover:bg-slate-800 text-white"
                }`}
              >
                {copiado ? (
                  <>
                    <Check className="w-4 h-4" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copiar
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Nota de seguridad + instrucción de acceso directo */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-[11px] text-blue-950 space-y-1.5">
            <p className="font-extrabold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0" />
              Blindaje Activo y Control de Consumo (1 GB/mes)
            </p>
            <p className="text-blue-900 leading-snug">
              Desde internet únicamente es accesible{" "}
              <strong className="font-mono">/comprobantes</strong>; el POS,
              cortes e inventarios permanecen bloqueados. Recuerda apagar el
              interruptor una vez recibida la evidencia para cuidar tu cuota
              mensual gratuita de ngrok.
            </p>
          </div>
        </div>

        {/* Pie */}
        <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 flex items-center justify-between gap-2">
          <a
            href={urlMovil}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-blue-700 hover:underline"
          >
            Abrir enlace en navegador
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black transition"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
