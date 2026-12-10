"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Lock,
  Trash2,
  X,
  ShieldAlert,
  RotateCcw,
} from "lucide-react";

export const CONTRASENA_AUTORIZACION_POS = "563078";

export interface SolicitudEliminacion {
  tipo: "NOTA" | "ABONO";
  titulo: string;
  subtitulo: string;
  detalleImporte?: string;
  notaId: string;
  abonoId?: string;
  esCotizacion?: boolean;
}

interface ConfirmarEliminacionModalProps {
  solicitud: SolicitudEliminacion | null;
  onClose: () => void;
  onConfirmar: (
    solicitud: SolicitudEliminacion,
    devolverStockInventario: boolean
  ) => void;
}

export function ConfirmarEliminacionModal({
  solicitud,
  onClose,
  onConfirmar,
}: ConfirmarEliminacionModalProps) {
  const [contrasena, setContrasena] = useState("");
  const [devolverStock, setDevolverStock] = useState(true);
  const [errorContrasena, setErrorContrasena] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (solicitud) {
      setContrasena("");
      setDevolverStock(true);
      setErrorContrasena("");
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  }, [solicitud]);

  if (!solicitud) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (contrasena.trim() !== CONTRASENA_AUTORIZACION_POS) {
      setErrorContrasena(
        "Contraseña incorrecta. Ingresa la clave de autorización válida para eliminar."
      );
      inputRef.current?.select();
      return;
    }

    onConfirmar(solicitud, devolverStock);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[80] bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border-2 border-red-600 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Cabecera de Alerta de Seguridad */}
        <div className="bg-red-700 text-white px-5 py-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-red-900/70 text-amber-300 shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-red-200 block">
                ACCIÓN PROTEGIDA DEL SISTEMA
              </span>
              <h3 className="text-base font-black leading-tight">
                {solicitud.tipo === "NOTA"
                  ? solicitud.esCotizacion
                    ? "Confirmar Eliminación de Cotización"
                    : "Confirmar Eliminación de Nota"
                  : "Confirmar Eliminación de Abono"}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-red-800 hover:bg-red-900 text-white shrink-0 transition"
            title="Cancelar (Esc)"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Resumen del registro a eliminar */}
          <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 space-y-1">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-black text-red-950">{solicitud.titulo}</p>
                <p className="text-red-800 font-semibold mt-0.5">
                  {solicitud.subtitulo}
                </p>
                {solicitud.detalleImporte && (
                  <p className="text-red-900 font-black mt-1">
                    Importe: {solicitud.detalleImporte}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Opción para reintegrar stock si es una Nota de Remisión confirmada */}
          {solicitud.tipo === "NOTA" && !solicitud.esCotizacion && (
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F8F9FA] border border-slate-300 cursor-pointer select-none text-xs">
              <input
                type="checkbox"
                checked={devolverStock}
                onChange={(e) => setDevolverStock(e.target.checked)}
                className="mt-0.5 rounded border-slate-400 text-blue-700 focus:ring-blue-600"
              />
              <div>
                <span className="font-extrabold text-slate-900 flex items-center gap-1">
                  <RotateCcw className="w-3.5 h-3.5 text-blue-700" />
                  Devolver materiales al inventario automáticamente
                </span>
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  Reintegra las cantidades de esta nota al stock actual de cada
                  material.
                </span>
              </div>
            </label>
          )}

          {/* Campo de contraseña */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-slate-700 mb-1.5">
              <Lock className="w-3.5 h-3.5 text-red-700" />
              Contraseña de Autorización *
            </label>
            <input
              ref={inputRef}
              type="password"
              value={contrasena}
              onChange={(e) => {
                setContrasena(e.target.value);
                if (errorContrasena) setErrorContrasena("");
              }}
              placeholder="Ingresa la contraseña para eliminar..."
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-300 bg-[#F8F9FA] text-sm font-black tracking-widest text-slate-900 focus:bg-white focus:border-red-600 focus:outline-none"
            />
            {errorContrasena && (
              <p className="text-xs font-bold text-red-700 mt-1.5">
                {errorContrasena}
              </p>
            )}
          </div>

          {/* Botones */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-black shadow-md transition"
            >
              <Trash2 className="w-4 h-4" />
              Confirmar y Eliminar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
