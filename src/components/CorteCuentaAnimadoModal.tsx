"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calculator,
  Calendar,
  CheckCircle2,
  Printer,
  RotateCcw,
  X,
} from "lucide-react";
import { formatearMoneda } from "@/lib/storage";

export interface PartidaCorteDetalle {
  id: string;
  folio: string;
  concepto: string;
  responsable: string;
  metodo: string;
  fechaIso: string;
  monto: number;
}

interface CorteCuentaAnimadoModalProps {
  abierto: boolean;
  etiquetaPeriodo: string;
  subtituloPeriodo: string;
  ingresosVentasEfectivo: number;
  ingresosVentasTransferencia: number;
  ingresosCajaManuales: number;
  egresosCajaManuales: number;
  egresosPagosInventario: number;
  partidasIngresos: PartidaCorteDetalle[];
  partidasEgresos: PartidaCorteDetalle[];
  onClose: () => void;
}

type FaseAnimacionCorte = "INGRESOS" | "EGRESOS" | "RESTA" | "COMPLETADO";

export function CorteCuentaAnimadoModal({
  abierto,
  etiquetaPeriodo,
  subtituloPeriodo,
  ingresosVentasEfectivo,
  ingresosVentasTransferencia,
  ingresosCajaManuales,
  egresosCajaManuales,
  egresosPagosInventario,
  partidasIngresos,
  partidasEgresos,
  onClose,
}: CorteCuentaAnimadoModalProps) {
  const totalIngresos = Number(
    (
      ingresosVentasEfectivo +
      ingresosVentasTransferencia +
      ingresosCajaManuales
    ).toFixed(2)
  );
  const totalEgresos = Number(
    (egresosCajaManuales + egresosPagosInventario).toFixed(2)
  );
  const totalNeto = Number((totalIngresos - totalEgresos).toFixed(2));

  const [fase, setFase] = useState<FaseAnimacionCorte>("INGRESOS");
  const [ingresosAnim, setIngresosAnim] = useState<number>(0);
  const [egresosAnim, setEgresosAnim] = useState<number>(0);
  const [totalAnim, setTotalAnim] = useState<number>(0);
  const [cicloAnimacion, setCicloAnimacion] = useState<number>(0);
  const [montado, setMontado] = useState(false);

  useEffect(() => {
    setMontado(true);
  }, []);

  useEffect(() => {
    if (!abierto) return;

    let cancelado = false;
    let rafId = 0;

    setFase("INGRESOS");
    setIngresosAnim(0);
    setEgresosAnim(0);
    setTotalAnim(0);

    const animarNumero = (
      desde: number,
      hasta: number,
      duracionMs: number,
      onUpdate: (val: number) => void
    ): Promise<void> => {
      return new Promise((resolve) => {
        const inicio = performance.now();
        const step = (ahora: number) => {
          if (cancelado) return;
          const t = Math.min(1, (ahora - inicio) / duracionMs);
          // Ease-out cubic para efecto fluido de conteo de dinero
          const ease = 1 - Math.pow(1 - t, 3);
          const actual = desde + (hasta - desde) * ease;
          onUpdate(Number(actual.toFixed(2)));
          if (t < 1) {
            rafId = requestAnimationFrame(step);
          } else {
            onUpdate(hasta);
            resolve();
          }
        };
        rafId = requestAnimationFrame(step);
      });
    };

    const esperar = (ms: number) =>
      new Promise<void>((res) => setTimeout(res, ms));

    const ejecutarSecuencia = async () => {
      // 1. Conteo animado de Ingresos
      setFase("INGRESOS");
      await animarNumero(0, totalIngresos, 950, setIngresosAnim);
      if (cancelado) return;
      await esperar(260);
      if (cancelado) return;

      // 2. Conteo animado de Egresos
      setFase("EGRESOS");
      await animarNumero(0, totalEgresos, 900, setEgresosAnim);
      if (cancelado) return;
      await esperar(280);
      if (cancelado) return;

      // 3. Resta animada (Ingresos - Egresos = Total del Corte)
      setFase("RESTA");
      await animarNumero(totalIngresos, totalNeto, 950, setTotalAnim);
      if (cancelado) return;
      setFase("COMPLETADO");
    };

    ejecutarSecuencia();

    return () => {
      cancelado = true;
      cancelAnimationFrame(rafId);
    };
  }, [abierto, totalIngresos, totalEgresos, totalNeto, cicloAnimacion]);

  if (!abierto || !montado) return null;

  const handleImprimirCorte = () => {
    setFase("COMPLETADO");
    setIngresosAnim(totalIngresos);
    setEgresosAnim(totalEgresos);
    setTotalAnim(totalNeto);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
  };

  return createPortal(
    <div className="fixed inset-0 z-[65] bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 print:static print:bg-white print:p-0 print:block">
      {/* Modal en Blanco con animación paso a paso de Ingresos, Egresos y Resta */}
      <div className="bg-white border-2 border-slate-300 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden print:max-w-none print:max-h-none print:border-0 print:shadow-none print:rounded-none print:block print:overflow-visible">
        {/* Cabecera en blanco limpio con botón X en la esquina superior derecha */}
        <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-slate-900 text-white shrink-0 print:hidden">
              <Calculator className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-blue-100 border border-blue-300 text-blue-900 text-[10px] font-black uppercase tracking-wider">
                  Corte de Cuenta • {etiquetaPeriodo}
                </span>
                <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {subtituloPeriodo}
                </span>
              </div>
              <h2 className="text-lg font-black text-slate-900 mt-0.5">
                Cálculo de Corte ({etiquetaPeriodo})
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-950 shrink-0 transition print:hidden"
            title="Cerrar"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cuerpo en blanco con animación de los 3 pasos */}
        <div className="flex-1 overflow-y-auto p-6 bg-white space-y-6 print:overflow-visible print:p-4">
          {/* Indicador de progreso de las 3 fases (solo pantalla) */}
          <div className="grid grid-cols-3 gap-2 text-center text-xs font-extrabold print:hidden">
            <div
              className={`py-2 px-3 rounded-xl border-2 transition ${
                fase === "INGRESOS"
                  ? "border-emerald-600 bg-emerald-50 text-emerald-900 shadow-xs"
                  : "border-emerald-200 bg-emerald-50/40 text-emerald-800"
              }`}
            >
              1. Cuenta de Ingresos
            </div>
            <div
              className={`py-2 px-3 rounded-xl border-2 transition ${
                fase === "EGRESOS"
                  ? "border-red-600 bg-red-50 text-red-900 shadow-xs"
                  : fase === "INGRESOS"
                  ? "border-slate-200 bg-slate-50 text-slate-400"
                  : "border-red-200 bg-red-50/40 text-red-800"
              }`}
            >
              2. Cuenta de Egresos
            </div>
            <div
              className={`py-2 px-3 rounded-xl border-2 transition ${
                fase === "RESTA" || fase === "COMPLETADO"
                  ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                  : "border-slate-200 bg-slate-50 text-slate-400"
              }`}
            >
              3. Resta y Total Neto
            </div>
          </div>

          {/* Tarjetas animadas: 1. Ingresos | 2. Egresos | 3. Total (Ingresos - Egresos) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch print:grid-cols-3">
            {/* PASO 1: INGRESOS */}
            <div
              className={`rounded-2xl border-2 p-5 transition-all flex flex-col justify-between ${
                fase === "INGRESOS"
                  ? "border-emerald-600 bg-emerald-50/50 ring-4 ring-emerald-500/15 scale-[1.01]"
                  : "border-emerald-300 bg-white"
              } print:opacity-100 print:scale-100 print:ring-0`}
            >
              <div>
                <div className="flex items-center justify-between text-emerald-800 mb-2">
                  <span className="text-xs font-black uppercase tracking-wider">
                    1. Total Ingresos
                  </span>
                  <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800 print:hidden">
                    <ArrowDownLeft className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-2xl sm:text-3xl font-black font-mono text-emerald-700 tracking-tight">
                  <span className="print:hidden">
                    +{formatearMoneda(ingresosAnim)}
                  </span>
                  <span className="hidden print:inline">
                    +{formatearMoneda(totalIngresos)}
                  </span>
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-emerald-100 space-y-1 text-[11px] text-slate-600">
                <div className="flex justify-between">
                  <span>Ventas / Abonos Efectivo:</span>
                  <strong className="text-slate-900">
                    {formatearMoneda(ingresosVentasEfectivo)}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Transferencias Validadas:</span>
                  <strong className="text-slate-900">
                    {formatearMoneda(ingresosVentasTransferencia)}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Otros Ingresos Registrados:</span>
                  <strong className="text-slate-900">
                    {formatearMoneda(ingresosCajaManuales)}
                  </strong>
                </div>
              </div>
            </div>

            {/* PASO 2: EGRESOS */}
            <div
              className={`rounded-2xl border-2 p-5 transition-all flex flex-col justify-between ${
                fase === "EGRESOS"
                  ? "border-red-600 bg-red-50/50 ring-4 ring-red-500/15 scale-[1.01]"
                  : fase === "INGRESOS"
                  ? "border-slate-200 bg-slate-50/60 opacity-60"
                  : "border-red-300 bg-white"
              } print:opacity-100 print:scale-100 print:ring-0 print:border-red-300 print:bg-white`}
            >
              <div>
                <div className="flex items-center justify-between text-red-700 mb-2">
                  <span className="text-xs font-black uppercase tracking-wider">
                    2. Total Egresos
                  </span>
                  <div className="p-1.5 rounded-lg bg-red-100 text-red-700 print:hidden">
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-2xl sm:text-3xl font-black font-mono text-red-600 tracking-tight">
                  <span className="print:hidden">
                    -{formatearMoneda(egresosAnim)}
                  </span>
                  <span className="hidden print:inline">
                    -{formatearMoneda(totalEgresos)}
                  </span>
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-red-100 space-y-1 text-[11px] text-slate-600">
                <div className="flex justify-between">
                  <span>Egresos / Pagos en Caja:</span>
                  <strong className="text-slate-900">
                    {formatearMoneda(egresosCajaManuales)}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Pagos Entrada Material:</span>
                  <strong className="text-slate-900">
                    {formatearMoneda(egresosPagosInventario)}
                  </strong>
                </div>
              </div>
            </div>

            {/* PASO 3: RESTA Y RESULTADO TOTAL */}
            <div
              className={`rounded-2xl border-2 p-5 transition-all flex flex-col justify-between ${
                fase === "RESTA" || fase === "COMPLETADO"
                  ? "border-slate-900 bg-white ring-4 ring-slate-900/10 scale-[1.01]"
                  : "border-slate-200 bg-slate-50/60 opacity-50"
              } print:opacity-100 print:scale-100 print:ring-0 print:border-slate-900 print:bg-white`}
            >
              <div>
                <div className="flex items-center justify-between text-slate-900 mb-2">
                  <span className="text-xs font-black uppercase tracking-wider">
                    3. Resultado del Corte
                  </span>
                  <CheckCircle2
                    className={`w-5 h-5 print:hidden ${
                      fase === "COMPLETADO"
                        ? "text-emerald-600"
                        : "text-slate-400"
                    }`}
                  />
                </div>
                <p
                  className={`text-2xl sm:text-3xl font-black font-mono tracking-tight ${
                    totalNeto >= 0 ? "text-slate-900" : "text-red-700"
                  }`}
                >
                  <span className="print:hidden">
                    {fase === "INGRESOS" || fase === "EGRESOS"
                      ? formatearMoneda(0)
                      : formatearMoneda(totalAnim)}
                  </span>
                  <span className="hidden print:inline">
                    {formatearMoneda(totalNeto)}
                  </span>
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-200 space-y-1 text-[11px]">
                <div className="font-mono font-bold text-slate-700 flex items-center justify-between">
                  <span>Operación:</span>
                  <span>
                    {formatearMoneda(totalIngresos)} −{" "}
                    {formatearMoneda(totalEgresos)}
                  </span>
                </div>
                <p className="text-slate-500 font-semibold">
                  Corte correspondiente a:{" "}
                  <strong className="text-slate-900">{etiquetaPeriodo}</strong>
                </p>
              </div>
            </div>
          </div>

          {/* Ecuación visual clara de la resta */}
          <div className="rounded-2xl border border-slate-200 bg-[#F8F9FA] p-4 flex flex-wrap items-center justify-center gap-3 sm:gap-6 text-center">
            <div>
              <span className="text-[10px] font-extrabold uppercase text-emerald-700 block">
                Ingresos ({etiquetaPeriodo})
              </span>
              <span className="text-base sm:text-lg font-black font-mono text-emerald-800">
                <span className="print:hidden">
                  {formatearMoneda(ingresosAnim)}
                </span>
                <span className="hidden print:inline">
                  {formatearMoneda(totalIngresos)}
                </span>
              </span>
            </div>

            <span className="text-xl font-black text-slate-400">−</span>

            <div>
              <span className="text-[10px] font-extrabold uppercase text-red-700 block">
                Egresos ({etiquetaPeriodo})
              </span>
              <span className="text-base sm:text-lg font-black font-mono text-red-700">
                <span className="print:hidden">
                  {formatearMoneda(egresosAnim)}
                </span>
                <span className="hidden print:inline">
                  {formatearMoneda(totalEgresos)}
                </span>
              </span>
            </div>

            <span className="text-xl font-black text-slate-400">=</span>

            <div className="px-4 py-1.5 rounded-xl bg-white border-2 border-slate-900 shadow-2xs">
              <span className="text-[10px] font-extrabold uppercase text-slate-600 block">
                Total Neto del Corte
              </span>
              <span
                className={`text-lg sm:text-xl font-black font-mono ${
                  totalNeto >= 0 ? "text-slate-900" : "text-red-700"
                }`}
              >
                <span className="print:hidden">
                  {fase === "INGRESOS" || fase === "EGRESOS"
                    ? "..."
                    : formatearMoneda(totalAnim)}
                </span>
                <span className="hidden print:inline">
                  {formatearMoneda(totalNeto)}
                </span>
              </span>
            </div>
          </div>

          {/* Desglose de movimientos que integran este corte */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print:grid-cols-2">
            <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
              <h3 className="text-xs font-black uppercase text-emerald-800 flex items-center justify-between">
                <span>Detalle de Ingresos ({partidasIngresos.length})</span>
                <span>+{formatearMoneda(totalIngresos)}</span>
              </h3>
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 text-xs print:max-h-none print:overflow-visible">
                {partidasIngresos.length === 0 ? (
                  <p className="py-4 text-center text-slate-400 font-semibold">
                    Sin ingresos registrados en este periodo.
                  </p>
                ) : (
                  partidasIngresos.map((p) => (
                    <div
                      key={p.id}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">
                          <span className="font-mono text-[10px] text-slate-500 mr-1.5">
                            {p.folio}
                          </span>
                          {p.concepto}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {p.responsable} • {p.metodo}
                        </p>
                      </div>
                      <span className="font-black text-emerald-700 shrink-0">
                        +{formatearMoneda(p.monto)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
              <h3 className="text-xs font-black uppercase text-red-700 flex items-center justify-between">
                <span>Detalle de Egresos ({partidasEgresos.length})</span>
                <span>-{formatearMoneda(totalEgresos)}</span>
              </h3>
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 text-xs print:max-h-none print:overflow-visible">
                {partidasEgresos.length === 0 ? (
                  <p className="py-4 text-center text-slate-400 font-semibold">
                    Sin egresos registrados en este periodo.
                  </p>
                ) : (
                  partidasEgresos.map((p) => (
                    <div
                      key={p.id}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">
                          <span className="font-mono text-[10px] text-slate-500 mr-1.5">
                            {p.folio}
                          </span>
                          {p.concepto}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {p.responsable} • {p.metodo}
                        </p>
                      </div>
                      <span className="font-black text-red-600 shrink-0">
                        -{formatearMoneda(p.monto)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Pie fijo (oculto al imprimir) */}
        <div className="shrink-0 bg-[#F8F9FA] border-t border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-2 print:hidden">
          <button
            type="button"
            onClick={() => setCicloAnimacion((c) => c + 1)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Repetir Conteo Animado
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={handleImprimirCorte}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-800 transition"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir Corte
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-black transition"
            >
              Cerrar Corte
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
