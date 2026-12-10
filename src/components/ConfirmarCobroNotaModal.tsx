"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  FileText,
  MapPin,
  Package,
  Truck,
  User,
  X,
} from "lucide-react";
import {
  DetalleNotaItem,
  EstatusEntrega,
  EstatusPago,
  MetodoPago,
} from "@/types/pos";
import { formatearMoneda } from "@/lib/storage";

interface ConfirmarCobroNotaModalProps {
  abierto: boolean;
  folio: string;
  nombreCliente: string;
  direccionEntrega: string;
  metodoPago: MetodoPago;
  estatusPago: EstatusPago;
  estatusEntrega: EstatusEntrega;
  detalles: DetalleNotaItem[];
  total: number;
  onCerrar: () => void;
  onConfirmar: () => void;
}

export function ConfirmarCobroNotaModal({
  abierto,
  folio,
  nombreCliente,
  direccionEntrega,
  metodoPago,
  estatusPago,
  estatusEntrega,
  detalles,
  total,
  onCerrar,
  onConfirmar,
}: ConfirmarCobroNotaModalProps) {
  const [efectivoRecibido, setEfectivoRecibido] = useState("");
  const botonConfirmarRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!abierto) {
      setEfectivoRecibido("");
      return;
    }
    const timer = setTimeout(() => {
      botonConfirmarRef.current?.focus();
    }, 30);
    return () => clearTimeout(timer);
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const handleModalKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCerrar();
      } else if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        onConfirmar();
      }
    };
    window.addEventListener("keydown", handleModalKey);
    return () => window.removeEventListener("keydown", handleModalKey);
  }, [abierto, onCerrar, onConfirmar]);

  if (!abierto) return null;

  const montoRecibidoNum = parseFloat(efectivoRecibido || "0");
  const mostrarCalculadoraEfectivo =
    metodoPago === "EFECTIVO" && estatusPago === "PAGADO";
  const cambio =
    !isNaN(montoRecibidoNum) && montoRecibidoNum >= total
      ? Number((montoRecibidoNum - total).toFixed(2))
      : null;

  return (
    <div className="fixed inset-0 z-[75] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border-2 border-slate-300 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Cabecera */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-green-600/25 border border-green-500/40 text-green-300 shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-green-300 block">
                CONFIRMACIÓN RÁPIDA DE VENTA
              </span>
              <h2 className="text-base font-black leading-tight truncate">
                Confirmar Cobro • {folio}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onCerrar}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white shrink-0 transition"
            title="Volver a editar (Esc)"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Resumen rápido */}
        <div className="p-5 space-y-3.5">
          <div className="bg-[#F8F9FA] border border-slate-300 rounded-xl p-3 space-y-1.5 text-xs">
            <div className="flex items-start gap-2">
              <User className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[10px] font-extrabold uppercase text-slate-500 block">
                  Cliente
                </span>
                <p className="font-black text-slate-900 truncate">
                  {nombreCliente}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[10px] font-extrabold uppercase text-slate-500 block">
                  Entrega en Obra / Patio
                </span>
                <p className="font-semibold text-slate-800 truncate">
                  {direccionEntrega}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-200">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-300 font-bold text-[11px] text-slate-800">
                <CreditCard className="w-3 h-3 text-slate-600" />
                {metodoPago}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-bold text-[11px] ${
                  estatusPago === "PAGADO"
                    ? "bg-green-100 border-green-400 text-green-900"
                    : estatusPago === "EN_REVISION"
                    ? "bg-amber-100 border-amber-400 text-amber-950"
                    : "bg-slate-200 border-slate-300 text-slate-900"
                }`}
              >
                <FileText className="w-3 h-3" />
                {estatusPago.replace("_", " ")}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-300 font-bold text-[11px] text-slate-800">
                <Truck className="w-3 h-3 text-blue-700" />
                {estatusEntrega.replace("_", " ")}
              </span>
            </div>
          </div>

          {/* Lista compacta de materiales */}
          <div className="border border-slate-300 rounded-xl overflow-hidden">
            <div className="bg-slate-100 px-3 py-1.5 border-b border-slate-200 flex items-center justify-between text-[11px] font-extrabold uppercase text-slate-600">
              <span className="flex items-center gap-1">
                <Package className="w-3.5 h-3.5 text-slate-600" />
                Materiales ({detalles.length})
              </span>
              <span>Importe</span>
            </div>
            <div className="max-h-32 overflow-y-auto divide-y divide-slate-200 text-xs bg-white">
              {detalles.map((d) => (
                <div
                  key={d.id}
                  className="px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">
                      {d.cantidad} {d.unidadEtiqueta} × {d.nombreProducto}
                    </p>
                  </div>
                  <span className="font-black text-slate-900 shrink-0">
                    {formatearMoneda(d.subtotal)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Total y calculadora rápida de cambio en efectivo */}
          <div className="bg-slate-900 text-white rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-300 block">
                  Total a Cobrar
                </span>
                <span className="text-[11px] text-emerald-300">
                  Descuenta inventario al confirmar
                </span>
              </div>
              <span className="text-3xl font-black tracking-tight text-white">
                {formatearMoneda(total)}
              </span>
            </div>

            {mostrarCalculadoraEfectivo && (
              <div className="pt-2.5 border-t border-slate-700 grid grid-cols-2 gap-2 items-center">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-300 mb-1">
                    Recibido en efectivo (Opc.)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={efectivoRecibido}
                    onChange={(e) => setEfectivoRecibido(e.target.value)}
                    placeholder={total.toFixed(2)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-600 text-white font-mono text-xs font-black focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div className="text-right">
                  <span className="block text-[10px] font-bold uppercase text-slate-400">
                    Cambio a entregar
                  </span>
                  <span className="text-lg font-black text-amber-300">
                    {cambio !== null ? formatearMoneda(cambio) : "—"}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Botones de acción */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onCerrar}
              className="py-2.5 px-3 rounded-xl border-2 border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-extrabold transition"
            >
              Cancelar (Esc)
            </button>
            <button
              ref={botonConfirmarRef}
              type="button"
              onClick={onConfirmar}
              className="py-2.5 px-3 rounded-xl bg-green-700 hover:bg-green-800 text-white text-xs font-black shadow-md transition flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              Confirmar y Emitir (Enter)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
