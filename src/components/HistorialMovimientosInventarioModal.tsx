"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Building2,
  Calendar,
  ClipboardList,
  DollarSign,
  HardHat,
  History,
  Package,
  Search,
  UserCheck,
  X,
} from "lucide-react";
import {
  MovimientoInventarioItem,
  TipoMovimientoInventario,
} from "@/types/pos";
import { formatearCantidadStock } from "@/components/IconoUnidadMedida";
import { formatearMoneda } from "@/lib/storage";

interface HistorialMovimientosInventarioModalProps {
  abierto: boolean;
  movimientos: MovimientoInventarioItem[];
  onClose: () => void;
  onAbrirNuevoMovimiento?: (tipo: TipoMovimientoInventario) => void;
}

export function HistorialMovimientosInventarioModal({
  abierto,
  movimientos,
  onClose,
  onAbrirNuevoMovimiento,
}: HistorialMovimientosInventarioModalProps) {
  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<
    "TODOS" | "ENTRADA" | "SALIDA" | "CON_PAGO"
  >("TODOS");
  const [soloHoy, setSoloHoy] = useState(false);

  const hoyPrefijo = new Date().toISOString().slice(0, 10);

  const movimientosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return movimientos.filter((m) => {
      if (soloHoy && !m.fechaIso.startsWith(hoyPrefijo)) {
        return false;
      }
      if (filtroTipo === "ENTRADA" && m.tipo !== "ENTRADA") return false;
      if (filtroTipo === "SALIDA" && m.tipo !== "SALIDA") return false;
      if (filtroTipo === "CON_PAGO" && !m.seRealizoPago) return false;

      if (!q) return true;
      return (
        m.folioMovimiento.toLowerCase().includes(q) ||
        m.nombreProducto.toLowerCase().includes(q) ||
        m.codigoProducto.toLowerCase().includes(q) ||
        m.empresaProveedor.toLowerCase().includes(q) ||
        m.nombreQuienRecibio.toLowerCase().includes(q) ||
        m.nombreQuienDescargo.toLowerCase().includes(q) ||
        (m.observaciones || "").toLowerCase().includes(q) ||
        (m.referenciaPago || "").toLowerCase().includes(q)
      );
    });
  }, [movimientos, busqueda, filtroTipo, soloHoy, hoyPrefijo]);

  const resumen = useMemo(() => {
    let entradas = 0;
    let salidas = 0;
    let pagosCount = 0;
    let totalPagosMxn = 0;

    for (const m of movimientosFiltrados) {
      if (m.tipo === "ENTRADA") entradas += 1;
      else salidas += 1;

      if (m.seRealizoPago && m.montoPago && m.montoPago > 0) {
        pagosCount += 1;
        totalPagosMxn += m.montoPago;
      }
    }

    return {
      total: movimientosFiltrados.length,
      entradas,
      salidas,
      pagosCount,
      totalPagosMxn,
    };
  }, [movimientosFiltrados]);

  if (!abierto) return null;

  const formatearFechaHora = (iso: string): string => {
    try {
      return new Intl.DateTimeFormat("es-MX", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white border border-slate-300 rounded-xl shadow-2xl w-full max-w-7xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabecera con botón X en la esquina superior derecha */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 rounded-xl bg-blue-600 text-white shrink-0">
                <History className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-black uppercase tracking-widest text-blue-300 block">
                  HISTORIAL Y CONTROL DE PATIO / BODEGA
                </span>
                <h2 className="text-base sm:text-lg font-black truncate">
                  Movimientos de Inventario — Entradas y Salidas ({movimientos.length})
                </h2>
                <p className="text-xs text-slate-300 truncate">
                  Registro de proveedores, cantidades, quién recibió, quién
                  descargó, observaciones y pagos para Corte de Caja
                </p>
              </div>
            </div>

            {onAbrirNuevoMovimiento && (
              <div className="flex flex-wrap items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAbrirNuevoMovimiento("ENTRADA");
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-black transition"
                >
                  <ArrowDownToLine className="w-4 h-4" />
                  + Nueva Entrada
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAbrirNuevoMovimiento("SALIDA");
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition"
                >
                  <ArrowUpFromLine className="w-4 h-4" />
                  + Nueva Salida
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white shrink-0 transition"
            title="Cerrar"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Barra de Resumen y Filtros */}
        <div className="p-4 sm:p-5 bg-[#F8F9FA] border-b border-slate-300 space-y-3.5 shrink-0">
          {/* Tarjetas de resumen rápido */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-white border border-slate-300 rounded-xl p-3">
              <span className="text-[10px] font-extrabold uppercase text-slate-500 block">
                Movimientos Mostrados
              </span>
              <span className="text-lg font-black text-slate-900">
                {resumen.total}
              </span>
            </div>

            <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3">
              <span className="text-[10px] font-extrabold uppercase text-emerald-800 block">
                Entradas de Material
              </span>
              <span className="text-lg font-black text-emerald-900">
                {resumen.entradas}
              </span>
            </div>

            <div className="bg-amber-50 border border-amber-300 rounded-xl p-3">
              <span className="text-[10px] font-extrabold uppercase text-amber-800 block">
                Salidas de Material
              </span>
              <span className="text-lg font-black text-amber-900">
                {resumen.salidas}
              </span>
            </div>

            <div className="bg-blue-50 border border-blue-300 rounded-xl p-3">
              <span className="text-[10px] font-extrabold uppercase text-blue-800 block">
                Pagos Registrados ({resumen.pagosCount})
              </span>
              <span className="text-lg font-black text-blue-950">
                {formatearMoneda(resumen.totalPagosMxn)}
              </span>
            </div>
          </div>

          {/* Buscador y Filtros */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por folio, material, proveedor, quién recibió, quién descargó u observaciones..."
                className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
              />
              {busqueda && (
                <button
                  type="button"
                  onClick={() => setBusqueda("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "TODOS", etiqueta: "Todos" },
                  { id: "ENTRADA", etiqueta: "Solo Entradas" },
                  { id: "SALIDA", etiqueta: "Solo Salidas" },
                  { id: "CON_PAGO", etiqueta: "Con Pago (Corte)" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFiltroTipo(tab.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition ${
                    filtroTipo === tab.id
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                  }`}
                >
                  {tab.etiqueta}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setSoloHoy((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold border transition ${
                  soloHoy
                    ? "bg-blue-700 text-white border-blue-800"
                    : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                Solo Hoy
              </button>
            </div>
          </div>
        </div>

        {/* Lista / Tabla de Movimientos */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 bg-white">
          {movimientosFiltrados.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2 border-2 border-dashed border-slate-200 rounded-xl bg-[#F8F9FA]">
              <History className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-black text-slate-800">
                {movimientos.length === 0
                  ? "Aún no se han registrado entradas ni salidas de material"
                  : "No hay movimientos que coincidan con el filtro actual"}
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Usa los botones de &ldquo;Entrada de Material&rdquo; o
                &ldquo;Salida de Material&rdquo; para registrar cada movimiento
                con proveedor, personal y observaciones.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {movimientosFiltrados.map((m) => {
                const esEntrada = m.tipo === "ENTRADA";
                return (
                  <div
                    key={m.id}
                    className={`rounded-xl border-2 p-3.5 transition ${
                      esEntrada
                        ? "border-emerald-200 bg-emerald-50/30 hover:bg-emerald-50/60"
                        : "border-amber-200 bg-amber-50/30 hover:bg-amber-50/60"
                    }`}
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                      {/* 1. Folio, Tipo y Fecha */}
                      <div className="lg:col-span-3 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                              esEntrada
                                ? "bg-emerald-700 text-white"
                                : "bg-amber-500 text-slate-950"
                            }`}
                          >
                            {esEntrada ? (
                              <ArrowDownToLine className="w-3 h-3" />
                            ) : (
                              <ArrowUpFromLine className="w-3 h-3" />
                            )}
                            {esEntrada ? "Entrada" : "Salida"}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white border border-slate-300 font-mono text-[11px] font-black text-slate-800">
                            {m.folioMovimiento}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 font-semibold flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          {formatearFechaHora(m.fechaIso)}
                        </p>
                      </div>

                      {/* 2. Material, Cantidad y Stock */}
                      <div className="lg:col-span-3 space-y-1">
                        <div className="flex items-center gap-1.5">
                          <Package className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 text-slate-700">
                            {m.codigoProducto}
                          </span>
                          <p className="text-xs font-black text-slate-900 truncate">
                            {m.nombreProducto}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={`font-black ${
                              esEntrada ? "text-emerald-800" : "text-amber-900"
                            }`}
                          >
                            {esEntrada ? "+" : "-"}
                            {formatearCantidadStock(m.cantidad)}{" "}
                            {m.unidadEtiqueta}
                          </span>
                          <span className="text-[11px] text-slate-500 font-semibold">
                            (Stock: {formatearCantidadStock(m.stockAnterior)} →{" "}
                            <strong className="text-slate-900">
                              {formatearCantidadStock(m.stockResultante)}{" "}
                              {m.unidadPrincipalEtiqueta}
                            </strong>
                            )
                          </span>
                        </div>
                      </div>

                      {/* 3. Empresa / Proveedor, Quién Recibió y Quién Descargó */}
                      <div className="lg:col-span-4 space-y-1 text-xs">
                        <p className="font-bold text-slate-900 flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                          <span className="text-slate-500 font-semibold">
                            {esEntrada ? "Proveedor:" : "Destino/Empresa:"}
                          </span>{" "}
                          <span className="truncate">{m.empresaProveedor}</span>
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-700">
                          <span className="inline-flex items-center gap-1">
                            <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                            <strong>Recibió:</strong> {m.nombreQuienRecibio}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <HardHat className="w-3.5 h-3.5 text-amber-600" />
                            <strong>Descargó:</strong> {m.nombreQuienDescargo}
                          </span>
                        </div>
                        {m.observaciones && (
                          <p className="text-[11px] text-slate-600 bg-white/90 border border-slate-200 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5 mt-1">
                            <ClipboardList className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                            <span>{m.observaciones}</span>
                          </p>
                        )}
                      </div>

                      {/* 4. Estado de Pago para Corte de Caja */}
                      <div className="lg:col-span-2 lg:text-right">
                        {m.seRealizoPago && m.montoPago ? (
                          <div className="inline-flex flex-col lg:items-end bg-blue-50 border border-blue-300 rounded-xl px-3 py-2 text-xs">
                            <span className="text-[10px] font-black uppercase text-blue-800 flex items-center gap-1">
                              <DollarSign className="w-3 h-3" />
                              Pago (Corte de Caja)
                            </span>
                            <span className="text-sm font-black text-blue-950">
                              {formatearMoneda(m.montoPago)}
                            </span>
                            <span className="text-[10px] font-bold text-blue-800">
                              {m.metodoPago || "EFECTIVO"}
                              {m.referenciaPago ? ` • ${m.referenciaPago}` : ""}
                            </span>
                          </div>
                        ) : (
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-500">
                            Sin pago registrado
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pie fijo */}
        <div className="shrink-0 bg-[#F8F9FA] border-t border-slate-200 px-6 py-3 flex items-center justify-between">
          <span className="text-[11px] text-slate-500 font-semibold">
            Los movimientos con pago quedan disponibles para el Corte de Caja
            de su fecha correspondiente.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-800"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
