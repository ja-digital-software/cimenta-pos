"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  DollarSign,
  UserCheck,
  X,
} from "lucide-react";
import {
  MetodoPago,
  MovimientoCajaItem,
  TipoMovimientoCaja,
} from "@/types/pos";
import { formatearMoneda } from "@/lib/storage";

interface MovimientoCajaModalProps {
  abierto: boolean;
  tipo: TipoMovimientoCaja;
  movimientosExistentes: MovimientoCajaItem[];
  onClose: () => void;
  onRegistrarMovimientoCaja: (movimiento: MovimientoCajaItem) => void;
}

export function MovimientoCajaModal({
  abierto,
  tipo,
  movimientosExistentes,
  onClose,
  onRegistrarMovimientoCaja,
}: MovimientoCajaModalProps) {
  const esIngreso = tipo === "INGRESO";

  const [personaEmpresa, setPersonaEmpresa] = useState("");
  const [nombreQuienEntrego, setNombreQuienEntrego] = useState("");
  const [monto, setMonto] = useState("");
  const [metodoPago, setMetodoPago] = useState<MetodoPago>("EFECTIVO");
  const [referencia, setReferencia] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [errorForm, setErrorForm] = useState("");

  const inputPersonaRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (abierto) {
      setErrorForm("");
      setTimeout(() => inputPersonaRef.current?.focus(), 50);
    }
  }, [abierto, tipo]);

  if (!abierto) return null;

  const generarSiguienteFolio = (): string => {
    const prefijo = esIngreso ? "ING-" : "EGR-";
    const delTipo = movimientosExistentes.filter((m) => m.tipo === tipo);
    const maxNum = delTipo.reduce((max, m) => {
      const match = m.folioMovimiento.match(/\d+/);
      const val = match ? parseInt(match[0], 10) : 0;
      return val > max ? val : max;
    }, 0);
    return `${prefijo}${String(maxNum + 1).padStart(4, "0")}`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorForm("");

    if (!personaEmpresa.trim()) {
      setErrorForm(
        esIngreso
          ? "Indica de quién o qué empresa se recibió el dinero."
          : "Indica a quién o qué empresa/proveedor se le pagó el dinero."
      );
      return;
    }

    const montoNum = Number(monto || 0);
    if (isNaN(montoNum) || montoNum <= 0) {
      setErrorForm("Ingresa un monto válido mayor a $0.00.");
      return;
    }

    if (!nombreQuienEntrego.trim()) {
      setErrorForm("Ingresa el nombre de quien entregó el dinero.");
      return;
    }

    const nuevo: MovimientoCajaItem = {
      id: `mov-caja-${Date.now()}`,
      folioMovimiento: generarSiguienteFolio(),
      tipo,
      fechaIso: new Date().toISOString(),
      personaEmpresa: personaEmpresa.trim(),
      nombreQuienEntrego: nombreQuienEntrego.trim(),
      monto: Number(montoNum.toFixed(2)),
      metodoPago,
      referencia: referencia.trim() || undefined,
      observaciones: observaciones.trim() || undefined,
    };

    onRegistrarMovimientoCaja(nuevo);

    setPersonaEmpresa("");
    setNombreQuienEntrego("");
    setMonto("");
    setMetodoPago("EFECTIVO");
    setReferencia("");
    setObservaciones("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white border border-slate-300 rounded-xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabecera con la X en la esquina superior derecha */}
        <div
          className={`${
            esIngreso ? "bg-emerald-800" : "bg-red-700"
          } text-white px-6 py-4 flex items-start justify-between gap-3 shrink-0`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`p-2.5 rounded-xl shrink-0 ${
                esIngreso
                  ? "bg-emerald-600 text-white"
                  : "bg-red-900/80 text-white"
              }`}
            >
              {esIngreso ? (
                <ArrowDownLeft className="w-5 h-5" />
              ) : (
                <ArrowUpRight className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-black/25 text-white text-[10px] font-black uppercase tracking-wider">
                  {esIngreso
                    ? "Movimiento de Ingreso a Caja"
                    : "Movimiento de Egreso / Gasto de Caja"}
                </span>
                <span className="font-mono text-xs font-bold text-white/90">
                  Folio: {generarSiguienteFolio()}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-black mt-0.5">
                {esIngreso
                  ? "Registrar Nuevo Ingreso de Dinero"
                  : "Registrar Nuevo Egreso / Pago"}
              </h2>
              <p className="text-xs text-white/85">
                {esIngreso
                  ? "Acredita de quién se recibió dinero, quién lo entregó, monto, método y observaciones para el Corte"
                  : "Acredita a quién se le pagó, quién entregó el dinero, monto, método y observaciones para el Corte"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg text-white shrink-0 transition ${
              esIngreso
                ? "bg-emerald-900/60 hover:bg-emerald-950"
                : "bg-red-800 hover:bg-red-950"
            }`}
            title="Cerrar"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulario */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-6 bg-[#F8F9FA] space-y-4"
        >
          <div className="bg-white border border-slate-300 rounded-xl p-4 space-y-4">
            {/* A quién se le pagó o de quién se recibió dinero */}
            <div>
              <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-blue-700" />
                {esIngreso
                  ? "¿De quién se recibió el dinero? (Cliente, Empresa o Concepto) *"
                  : "¿A quién se le pagó? (Proveedor, Destinatario, Empresa o Concepto) *"}
              </label>
              <input
                ref={inputPersonaRef}
                type="text"
                required
                value={personaEmpresa}
                onChange={(e) => setPersonaEmpresa(e.target.value)}
                placeholder={
                  esIngreso
                    ? "Ej. Ingreso de fondo de caja / Pago de flete Arq. Soto / Venta extraordinaria"
                    : "Ej. Pago de diésel unidad 3 / Cementos Moctezuma / Viáticos chofer"
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
              />
            </div>

            {/* Monto y Método de Pago */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1 flex items-center gap-1">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-700" />
                  Monto en Pesos (MXN) *
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-black text-slate-500">
                    $
                  </span>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={monto}
                    onChange={(e) => setMonto(e.target.value)}
                    placeholder="0.00"
                    className={`w-full pl-8 pr-3.5 py-2.5 rounded-lg border-2 bg-white text-sm font-black text-slate-900 focus:outline-none ${
                      esIngreso ? "border-emerald-600" : "border-red-600"
                    }`}
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[100, 500, 1000, 5000].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() =>
                        setMonto(
                          String(
                            Number((Number(monto || 0) + val).toFixed(2))
                          )
                        )
                      }
                      className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 border border-slate-300 text-[11px] font-extrabold text-slate-800 transition"
                    >
                      +{formatearMoneda(val)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1 flex items-center gap-1">
                  <CreditCard className="w-3.5 h-3.5 text-blue-700" />
                  Método de Pago *
                </label>
                <select
                  value={metodoPago}
                  onChange={(e) =>
                    setMetodoPago(e.target.value as MetodoPago)
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-[#F8F9FA] text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
                >
                  <option value="EFECTIVO">Efectivo (Caja)</option>
                  <option value="TRANSFERENCIA">Transferencia SPEI</option>
                  <option value="TARJETA">Tarjeta</option>
                  <option value="CREDITO">Crédito / Por Pagar</option>
                </select>

                <label className="block text-[10px] font-extrabold uppercase text-slate-600 mt-2.5 mb-1">
                  Folio / Referencia o Comprobante (Opcional)
                </label>
                <input
                  type="text"
                  value={referencia}
                  onChange={(e) => setReferencia(e.target.value)}
                  placeholder="Ej. Vale #105 / Fol. SPEI 8821"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
                />
              </div>
            </div>

            {/* Nombre de quien entregó el dinero */}
            <div>
              <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                Nombre de quien Entregó el Dinero *
              </label>
              <input
                type="text"
                required
                value={nombreQuienEntrego}
                onChange={(e) => setNombreQuienEntrego(e.target.value)}
                placeholder={
                  esIngreso
                    ? "Ej. Mtro. Ricardo Soto / Chofer Juan Pérez"
                    : "Ej. Cajero Roberto Méndez / Administración"
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
              />
            </div>

            {/* Recuadro de Detalles y Observaciones */}
            <div>
              <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1 flex items-center gap-1.5">
                <ClipboardList className="w-3.5 h-3.5 text-slate-600" />
                Detalles y Observaciones
              </label>
              <textarea
                rows={3}
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                placeholder={
                  esIngreso
                    ? "Escribe aquí el concepto detallado, motivo del ingreso o notas adicionales para el corte..."
                    : "Escribe aquí el concepto detallado del pago o gasto, número de factura o notas para el corte..."
                }
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          {errorForm && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-xs font-bold text-red-800">
              {errorForm}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-white text-xs font-black transition shadow-2xs ${
                esIngreso
                  ? "bg-emerald-700 hover:bg-emerald-800"
                  : "bg-red-600 hover:bg-red-700"
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {esIngreso ? "Guardar Ingreso" : "Guardar Egreso"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
