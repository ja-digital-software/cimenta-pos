"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  ShieldAlert,
  X,
} from "lucide-react";
import { ClienteItem } from "@/types/pos";
import { EstadoCreditoCliente } from "@/lib/credito";
import { formatearMoneda } from "@/lib/storage";

interface AlertaCreditoExcedidoModalProps {
  abierto: boolean;
  modo: "ESTADO_CUENTA" | "NUEVA_NOTA";
  cliente: ClienteItem | null;
  estadoCredito: EstadoCreditoCliente;
  montoNuevaNota?: number;
  nuevaNotaEsPagada?: boolean;
  onCerrar: () => void;
  onConfirmarEmision?: () => void;
  onAbrirEstadoCuenta?: () => void;
}

export function AlertaCreditoExcedidoModal({
  abierto,
  modo,
  cliente,
  estadoCredito,
  montoNuevaNota = 0,
  nuevaNotaEsPagada = false,
  onCerrar,
  onConfirmarEmision,
  onAbrirEstadoCuenta,
}: AlertaCreditoExcedidoModalProps) {
  if (!abierto || !cliente) return null;

  const esNuevaNota = modo === "NUEVA_NOTA";
  const excedenteMostrar = esNuevaNota
    ? Math.max(estadoCredito.excedenteConNuevaNota, estadoCredito.excedenteActual)
    : estadoCredito.excedenteActual;

  return (
    <div className="fixed inset-0 z-[75] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 print:hidden">
      <div className="bg-white border-2 border-red-600 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Cabecera Roja de Alerta */}
        <div className="bg-red-700 text-white px-5 py-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-red-900/80 border border-red-400/50 text-amber-300 shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-black uppercase tracking-widest text-red-100 block">
                Control de Crédito de Clientes
              </span>
              <h3 className="text-base font-black">
                {esNuevaNota
                  ? "Alerta: Límite de Crédito Sobrepasado"
                  : "Alerta en Estado de Cuenta: Crédito Excedido"}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onCerrar}
            className="p-1.5 rounded-lg bg-red-800 hover:bg-red-900 text-red-100 hover:text-white shrink-0 transition"
            title="Cerrar alerta"
            aria-label="Cerrar alerta"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cuerpo de Detalles Financieros */}
        <div className="p-5 space-y-4 bg-[#F8F9FA]">
          <div className="bg-red-50 border border-red-300 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-red-950">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-black text-red-900">
                {cliente.codigoCliente} — {cliente.nombre}
              </p>
              <p className="leading-relaxed">
                {esNuevaNota
                  ? nuevaNotaEsPagada
                    ? "Este cliente ya presenta un saldo pendiente vencido superior a su límite de crédito autorizado aunque esta nota se registre pagada."
                    : "Al registrar esta nueva nota, el saldo acumulado del cliente supera su monto máximo de crédito autorizado."
                  : "El saldo pendiente acumulado en las notas de este cliente supera actualmente su límite de crédito autorizado."}
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-300 rounded-xl p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600 font-semibold">
                Límite de Crédito Autorizado:
              </span>
              <span className="font-black text-slate-900">
                {formatearMoneda(estadoCredito.limiteCredito)}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-600 font-semibold">
                Saldo Pendiente Actual en Notas:
              </span>
              <span className="font-black text-slate-900">
                {formatearMoneda(estadoCredito.saldoPendienteActual)}
              </span>
            </div>

            {esNuevaNota && montoNuevaNota > 0 && !nuevaNotaEsPagada && (
              <>
                <div className="flex justify-between text-blue-800">
                  <span className="font-semibold">
                    Importe de esta Nueva Nota:
                  </span>
                  <span className="font-black">
                    +{formatearMoneda(montoNuevaNota)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2">
                  <span className="font-extrabold text-slate-800">
                    Nuevo Saldo Total Proyectado:
                  </span>
                  <span className="font-black text-red-700 text-sm">
                    {formatearMoneda(estadoCredito.saldoProyectado)}
                  </span>
                </div>
              </>
            )}

            <div className="flex justify-between border-t border-red-200 pt-2 bg-red-50/70 -mx-4 -mb-4 px-4 py-2.5 rounded-b-xl">
              <span className="font-black text-red-900 uppercase">
                Excedente sobre el Límite:
              </span>
              <span className="font-black text-red-700 text-sm">
                +{formatearMoneda(excedenteMostrar)}
              </span>
            </div>
          </div>

          {/* Botones de Acción */}
          {esNuevaNota ? (
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onCerrar}
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-extrabold transition"
              >
                Cancelar y Revisar Nota
              </button>

              {onAbrirEstadoCuenta && (
                <button
                  type="button"
                  onClick={onAbrirEstadoCuenta}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Ver Estado de Cuenta
                </button>
              )}

              {onConfirmarEmision && (
                <button
                  type="button"
                  onClick={onConfirmarEmision}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-black shadow-md transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Autorizar y Emitir Nota
                </button>
              )}
            </div>
          ) : (
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onCerrar}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black shadow-md transition"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Entendido, Revisar Estado de Cuenta
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
