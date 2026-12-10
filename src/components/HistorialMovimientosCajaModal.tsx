"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  Calendar,
  ClipboardList,
  CreditCard,
  History,
  Package,
  Search,
  UserCheck,
  X,
} from "lucide-react";
import {
  MovimientoCajaItem,
  MovimientoInventarioItem,
  TipoMovimientoCaja,
} from "@/types/pos";
import { formatearMoneda } from "@/lib/storage";

interface HistorialMovimientosCajaModalProps {
  abierto: boolean;
  movimientosCaja: MovimientoCajaItem[];
  movimientosInventario: MovimientoInventarioItem[];
  onClose: () => void;
  onAbrirNuevoMovimientoCaja?: (tipo: TipoMovimientoCaja) => void;
}

interface RegistroUnificadoCaja {
  id: string;
  folio: string;
  tipo: "INGRESO" | "EGRESO";
  origen: "CAJA_DIRECTO" | "PAGO_INVENTARIO";
  fechaIso: string;
  personaEmpresa: string;
  nombreQuienEntrego: string;
  monto: number;
  metodoPago: string;
  referencia?: string;
  observaciones?: string;
  detalleMaterial?: string;
}

export function HistorialMovimientosCajaModal({
  abierto,
  movimientosCaja,
  movimientosInventario,
  onClose,
  onAbrirNuevoMovimientoCaja,
}: HistorialMovimientosCajaModalProps) {
  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<"TODOS" | "INGRESO" | "EGRESO">(
    "TODOS"
  );
  const [soloHoy, setSoloHoy] = useState(true);

  const hoyPrefijo = useMemo(() => {
    const d = new Date();
    const anio = d.getFullYear();
    const mes = String(d.getMonth() + 1).padStart(2, "0");
    const dia = String(d.getDate()).padStart(2, "0");
    return `${anio}-${mes}-${dia}`;
  }, []);

  const obtenerFechaLocalPrefijo = (iso: string): string => {
    const f = new Date(iso);
    if (isNaN(f.getTime())) return iso.slice(0, 10);
    const anio = f.getFullYear();
    const mes = String(f.getMonth() + 1).padStart(2, "0");
    const dia = String(f.getDate()).padStart(2, "0");
    return `${anio}-${mes}-${dia}`;
  };

  // Unificar movimientos directos de caja + pagos registrados en entradas/salidas de inventario
  const registrosUnificados = useMemo<RegistroUnificadoCaja[]>(() => {
    const directos: RegistroUnificadoCaja[] = movimientosCaja.map((m) => ({
      id: m.id,
      folio: m.folioMovimiento,
      tipo: m.tipo,
      origen: "CAJA_DIRECTO",
      fechaIso: m.fechaIso,
      personaEmpresa: m.personaEmpresa,
      nombreQuienEntrego: m.nombreQuienEntrego,
      monto: m.monto,
      metodoPago: m.metodoPago,
      referencia: m.referencia,
      observaciones: m.observaciones,
    }));

    const deInventario: RegistroUnificadoCaja[] = movimientosInventario
      .filter((m) => m.seRealizoPago && m.montoPago && m.montoPago > 0)
      .map((m) => ({
        id: `inv-pago-${m.id}`,
        folio: m.folioMovimiento,
        // Entrada de material pagada a proveedor = Egreso de dinero; Salida de material con pago = Ingreso
        tipo: m.tipo === "ENTRADA" ? "EGRESO" : "INGRESO",
        origen: "PAGO_INVENTARIO",
        fechaIso: m.fechaIso,
        personaEmpresa: m.empresaProveedor,
        nombreQuienEntrego: `${m.nombreQuienRecibio} (Descargó: ${m.nombreQuienDescargo})`,
        monto: m.montoPago || 0,
        metodoPago: m.metodoPago || "EFECTIVO",
        referencia: m.referenciaPago,
        observaciones: m.observaciones,
        detalleMaterial: `${m.cantidad} ${m.unidadEtiqueta} de ${m.nombreProducto} (${m.codigoProducto})`,
      }));

    return [...directos, ...deInventario].sort(
      (a, b) => new Date(b.fechaIso).getTime() - new Date(a.fechaIso).getTime()
    );
  }, [movimientosCaja, movimientosInventario]);

  const registrosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return registrosUnificados.filter((r) => {
      if (soloHoy && obtenerFechaLocalPrefijo(r.fechaIso) !== hoyPrefijo) {
        return false;
      }
      if (filtroTipo !== "TODOS" && r.tipo !== filtroTipo) {
        return false;
      }
      if (!q) return true;
      return (
        r.folio.toLowerCase().includes(q) ||
        r.personaEmpresa.toLowerCase().includes(q) ||
        r.nombreQuienEntrego.toLowerCase().includes(q) ||
        r.metodoPago.toLowerCase().includes(q) ||
        (r.referencia || "").toLowerCase().includes(q) ||
        (r.observaciones || "").toLowerCase().includes(q) ||
        (r.detalleMaterial || "").toLowerCase().includes(q)
      );
    });
  }, [registrosUnificados, busqueda, filtroTipo, soloHoy, hoyPrefijo]);

  const resumen = useMemo(() => {
    let totalIngresos = 0;
    let totalEgresos = 0;
    let countIngresos = 0;
    let countEgresos = 0;

    for (const r of registrosFiltrados) {
      if (r.tipo === "INGRESO") {
        totalIngresos += r.monto;
        countIngresos += 1;
      } else {
        totalEgresos += r.monto;
        countEgresos += 1;
      }
    }

    return {
      totalIngresos,
      totalEgresos,
      countIngresos,
      countEgresos,
      balance: totalIngresos - totalEgresos,
    };
  }, [registrosFiltrados]);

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
      <div className="bg-white border border-slate-300 rounded-xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabecera con la X fija en la esquina superior derecha */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 rounded-xl bg-blue-600 text-white shrink-0">
                <History className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-black uppercase tracking-widest text-blue-300 block">
                  BITÁCORA DE FLUJO DE EFECTIVO Y PAGOS
                </span>
                <h2 className="text-base sm:text-lg font-black truncate">
                  Movimientos de Ingresos y Egresos ({registrosUnificados.length})
                </h2>
                <p className="text-xs text-slate-300 truncate">
                  Incluye ingresos/egresos directos de caja y pagos registrados
                  en entradas o salidas de material
                </p>
              </div>
            </div>

            {onAbrirNuevoMovimientoCaja && (
              <div className="flex flex-wrap items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAbrirNuevoMovimientoCaja("INGRESO");
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-black transition"
                >
                  <ArrowDownLeft className="w-4 h-4" />
                  + Nuevo Ingreso
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAbrirNuevoMovimientoCaja("EGRESO");
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-black transition"
                >
                  <ArrowUpRight className="w-4 h-4" />
                  + Nuevo Egreso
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

        {/* Resumen y Filtros */}
        <div className="p-4 sm:p-5 bg-[#F8F9FA] border-b border-slate-300 space-y-3.5 shrink-0">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3">
              <span className="text-[10px] font-extrabold uppercase text-emerald-800 block">
                Ingresos Registrados ({resumen.countIngresos})
              </span>
              <span className="text-lg font-black text-emerald-900">
                +{formatearMoneda(resumen.totalIngresos)}
              </span>
            </div>

            <div className="bg-red-50 border border-red-300 rounded-xl p-3">
              <span className="text-[10px] font-extrabold uppercase text-red-800 block">
                Egresos Registrados ({resumen.countEgresos})
              </span>
              <span className="text-lg font-black text-red-900">
                -{formatearMoneda(resumen.totalEgresos)}
              </span>
            </div>

            <div className="bg-white border border-slate-300 rounded-xl p-3">
              <span className="text-[10px] font-extrabold uppercase text-slate-500 block">
                Balance de Movimientos
              </span>
              <span
                className={`text-lg font-black ${
                  resumen.balance >= 0 ? "text-slate-900" : "text-red-700"
                }`}
              >
                {formatearMoneda(resumen.balance)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por persona/empresa, quién entregó, folio, método u observaciones..."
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
                  { id: "INGRESO", etiqueta: "Solo Ingresos" },
                  { id: "EGRESO", etiqueta: "Solo Egresos" },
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
                {soloHoy ? "Viendo: Día (Hoy)" : "Viendo: Todo el Historial"}
              </button>
            </div>
          </div>
        </div>

        {/* Lista de Movimientos */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 bg-white">
          {registrosFiltrados.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2 border-2 border-dashed border-slate-200 rounded-xl bg-[#F8F9FA]">
              <History className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-black text-slate-800">
                No hay movimientos de ingresos o egresos en este filtro
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Registra un ingreso con el botón verde &ldquo;Ingreso&rdquo; o
                un pago/gasto con el botón rojo &ldquo;Egreso&rdquo;.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {registrosFiltrados.map((r) => {
                const esIngreso = r.tipo === "INGRESO";
                return (
                  <div
                    key={r.id}
                    className={`rounded-xl border-2 p-3.5 transition ${
                      esIngreso
                        ? "border-emerald-200 bg-emerald-50/35"
                        : "border-red-200 bg-red-50/35"
                    }`}
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                      <div className="lg:col-span-3 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                              esIngreso
                                ? "bg-emerald-700 text-white"
                                : "bg-red-600 text-white"
                            }`}
                          >
                            {esIngreso ? (
                              <ArrowDownLeft className="w-3 h-3" />
                            ) : (
                              <ArrowUpRight className="w-3 h-3" />
                            )}
                            {esIngreso ? "Ingreso" : "Egreso"}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white border border-slate-300 font-mono text-[11px] font-black text-slate-800">
                            {r.folio}
                          </span>
                          {r.origen === "PAGO_INVENTARIO" && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-100 text-blue-900 text-[10px] font-black">
                              <Package className="w-3 h-3" />
                              Inventario
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 font-semibold flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          {formatearFechaHora(r.fechaIso)}
                        </p>
                      </div>

                      <div className="lg:col-span-6 space-y-1 text-xs">
                        <p className="font-black text-slate-900 flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                          <span className="text-slate-500 font-semibold">
                            {esIngreso ? "Recibido de:" : "Pagado a:"}
                          </span>{" "}
                          <span>{r.personaEmpresa}</span>
                        </p>
                        <p className="text-[11px] text-slate-700 flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          <strong>Entregó el dinero:</strong>{" "}
                          {r.nombreQuienEntrego}
                        </p>
                        {r.detalleMaterial && (
                          <p className="text-[11px] font-bold text-blue-900">
                            Material: {r.detalleMaterial}
                          </p>
                        )}
                        {r.observaciones && (
                          <p className="text-[11px] text-slate-600 bg-white/90 border border-slate-200 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5 mt-1">
                            <ClipboardList className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                            <span>{r.observaciones}</span>
                          </p>
                        )}
                      </div>

                      <div className="lg:col-span-3 lg:text-right space-y-1">
                        <p
                          className={`text-base font-black ${
                            esIngreso ? "text-emerald-800" : "text-red-700"
                          }`}
                        >
                          {esIngreso ? "+" : "-"}
                          {formatearMoneda(r.monto)}
                        </p>
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white border border-slate-300 text-[11px] font-bold text-slate-700">
                          <CreditCard className="w-3 h-3 text-slate-500" />
                          {r.metodoPago}
                          {r.referencia ? ` • ${r.referencia}` : ""}
                        </div>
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
            Todos estos movimientos se suman y restan automáticamente al hacer
            el Corte de Cuenta.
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
