"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Building2,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  HardHat,
  Package,
  Search,
  Truck,
  UserCheck,
  X,
  AlertTriangle,
  History,
} from "lucide-react";
import {
  CategoriaMaterial,
  MetodoPago,
  MovimientoInventarioItem,
  ProductoItem,
  TipoMovimientoInventario,
  UnidadMedida,
} from "@/types/pos";
import {
  calcularEquivalenciaStockUnidad,
  formatearCantidadStock,
  IconoUnidadMedida,
  obtenerUnidadesProducto,
} from "@/components/IconoUnidadMedida";
import { formatearMoneda } from "@/lib/storage";

interface MovimientoInventarioModalProps {
  abierto: boolean;
  tipo: TipoMovimientoInventario;
  productos: ProductoItem[];
  movimientosRecientes: MovimientoInventarioItem[];
  onClose: () => void;
  onRegistrarMovimiento: (movimiento: MovimientoInventarioItem) => void;
}

const CATEGORIAS_RAPIDAS: {
  id: "TODOS" | CategoriaMaterial;
  etiqueta: string;
}[] = [
  { id: "TODOS", etiqueta: "Todos" },
  { id: "POLVOS", etiqueta: "Polvos" },
  { id: "ACEROS", etiqueta: "Aceros" },
  { id: "CEMENTOS", etiqueta: "Cementos" },
  { id: "PLOMERIA", etiqueta: "Plomería" },
  { id: "FERRETERIA", etiqueta: "Ferretería" },
];

export function MovimientoInventarioModal({
  abierto,
  tipo,
  productos,
  movimientosRecientes,
  onClose,
  onRegistrarMovimiento,
}: MovimientoInventarioModalProps) {
  const esEntrada = tipo === "ENTRADA";

  const [busquedaMaterial, setBusquedaMaterial] = useState("");
  const [categoriaFiltro, setCategoriaFiltro] = useState<
    "TODOS" | CategoriaMaterial
  >("TODOS");
  const [productoSeleccionadoId, setProductoSeleccionadoId] =
    useState<string>("");
  const [unidadSeleccionada, setUnidadSeleccionada] =
    useState<UnidadMedida>("M2");
  const [cantidad, setCantidad] = useState<string>("1");
  const [empresaProveedor, setEmpresaProveedor] = useState<string>("");
  const [nombreQuienRecibio, setNombreQuienRecibio] = useState<string>("");
  const [nombreQuienDescargo, setNombreQuienDescargo] = useState<string>("");
  const [observaciones, setObservaciones] = useState<string>("");

  const [seRealizoPago, setSeRealizoPago] = useState<boolean>(false);
  const [montoPago, setMontoPago] = useState<string>("");
  const [metodoPago, setMetodoPago] = useState<MetodoPago>("EFECTIVO");
  const [referenciaPago, setReferenciaPago] = useState<string>("");
  const [errorForm, setErrorForm] = useState<string>("");

  const inputProveedorRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (abierto) {
      setErrorForm("");
      if (!productoSeleccionadoId && productos.length > 0) {
        const primero = productos[0];
        setProductoSeleccionadoId(primero.id);
        setUnidadSeleccionada(primero.unidadMedida);
      }
      setTimeout(() => inputProveedorRef.current?.focus(), 50);
    }
  }, [abierto, productos, productoSeleccionadoId]);

  const productoSeleccionado = useMemo(
    () => productos.find((p) => p.id === productoSeleccionadoId) || null,
    [productos, productoSeleccionadoId]
  );

  useEffect(() => {
    if (productoSeleccionado) {
      const unidades = obtenerUnidadesProducto(productoSeleccionado);
      const existeUnidad = unidades.some(
        (u) => u.unidadMedida === unidadSeleccionada
      );
      if (!existeUnidad) {
        setUnidadSeleccionada(productoSeleccionado.unidadMedida);
      }
    }
  }, [productoSeleccionado, unidadSeleccionada]);

  const productosFiltrados = useMemo(() => {
    const q = busquedaMaterial.trim().toLowerCase();
    return productos.filter((p) => {
      if (categoriaFiltro !== "TODOS" && p.categoria !== categoriaFiltro) {
        return false;
      }
      if (!q) return true;
      return (
        p.nombre.toLowerCase().includes(q) ||
        p.codigo.toLowerCase().includes(q) ||
        p.categoria.toLowerCase().includes(q) ||
        (p.ubicacionPatio || "").toLowerCase().includes(q)
      );
    });
  }, [productos, busquedaMaterial, categoriaFiltro]);

  if (!abierto) return null;

  const unidadesDisponibles = productoSeleccionado
    ? obtenerUnidadesProducto(productoSeleccionado)
    : [];

  const configUnidadActiva =
    unidadesDisponibles.find((u) => u.unidadMedida === unidadSeleccionada) ||
    unidadesDisponibles[0] ||
    null;

  const cantidadNum = Number(cantidad || 0);
  const cantidadValida = !isNaN(cantidadNum) && cantidadNum > 0;

  const equivalencia =
    productoSeleccionado && configUnidadActiva && cantidadValida
      ? calcularEquivalenciaStockUnidad(
          productoSeleccionado,
          configUnidadActiva,
          cantidadNum
        )
      : null;

  const deltaEnPrincipal = equivalencia
    ? Number(equivalencia.descuentoEnStockPrincipal.toFixed(4))
    : cantidadValida
    ? cantidadNum
    : 0;

  const stockAnterior = productoSeleccionado
    ? productoSeleccionado.stockActual
    : 0;

  const stockResultante = productoSeleccionado
    ? esEntrada
      ? Number((stockAnterior + deltaEnPrincipal).toFixed(3))
      : Number(Math.max(0, stockAnterior - deltaEnPrincipal).toFixed(3))
    : 0;

  const excedeStockDisponible =
    !esEntrada &&
    productoSeleccionado !== null &&
    cantidadValida &&
    deltaEnPrincipal > stockAnterior;

  const generarSiguienteFolio = (): string => {
    const prefijo = esEntrada ? "ENT-" : "SAL-";
    const delMismoTipo = movimientosRecientes.filter((m) => m.tipo === tipo);
    const maxNum = delMismoTipo.reduce((max, m) => {
      const match = m.folioMovimiento.match(/\d+/);
      const val = match ? parseInt(match[0], 10) : 0;
      return val > max ? val : max;
    }, 0);
    return `${prefijo}${String(maxNum + 1).padStart(4, "0")}`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorForm("");

    if (!productoSeleccionado) {
      setErrorForm("Selecciona un material de la lista de la izquierda.");
      return;
    }

    if (!empresaProveedor.trim()) {
      setErrorForm(
        esEntrada
          ? "Indica quién o qué empresa, proveedor o distribuidor entregó el material."
          : "Indica a quién o qué empresa, proveedor, obra o destinatario sale el material."
      );
      return;
    }

    if (!cantidadValida) {
      setErrorForm("Ingresa una cantidad válida mayor a 0.");
      return;
    }

    if (!nombreQuienRecibio.trim()) {
      setErrorForm("Ingresa el nombre de quien recibió el material.");
      return;
    }

    if (!nombreQuienDescargo.trim()) {
      setErrorForm("Ingresa el nombre de quien descargó el material.");
      return;
    }

    const montoPagoNum = Number(montoPago || 0);
    if (seRealizoPago && (isNaN(montoPagoNum) || montoPagoNum <= 0)) {
      setErrorForm(
        "Ingresa un monto de pago válido mayor a $0.00 para registrarlo en el Corte de Caja."
      );
      return;
    }

    const nuevoMovimiento: MovimientoInventarioItem = {
      id: `mov-inv-${Date.now()}`,
      folioMovimiento: generarSiguienteFolio(),
      tipo,
      fechaIso: new Date().toISOString(),
      productoId: productoSeleccionado.id,
      codigoProducto: productoSeleccionado.codigo,
      nombreProducto: productoSeleccionado.nombre,
      unidadMedida:
        configUnidadActiva?.unidadMedida || productoSeleccionado.unidadMedida,
      unidadEtiqueta:
        configUnidadActiva?.unidadEtiqueta ||
        productoSeleccionado.unidadEtiqueta,
      cantidad: cantidadNum,
      cantidadEnUnidadPrincipal: deltaEnPrincipal,
      unidadPrincipalEtiqueta: productoSeleccionado.unidadEtiqueta,
      stockAnterior,
      stockResultante,
      empresaProveedor: empresaProveedor.trim(),
      nombreQuienRecibio: nombreQuienRecibio.trim(),
      nombreQuienDescargo: nombreQuienDescargo.trim(),
      observaciones: observaciones.trim() || undefined,
      seRealizoPago,
      montoPago: seRealizoPago ? Number(montoPagoNum.toFixed(2)) : undefined,
      metodoPago: seRealizoPago ? metodoPago : undefined,
      referenciaPago:
        seRealizoPago && referenciaPago.trim()
          ? referenciaPago.trim()
          : undefined,
    };

    onRegistrarMovimiento(nuevoMovimiento);

    // Limpiar campos del movimiento tras guardar
    setCantidad("1");
    setEmpresaProveedor("");
    setNombreQuienRecibio("");
    setNombreQuienDescargo("");
    setObservaciones("");
    setSeRealizoPago(false);
    setMontoPago("");
    setMetodoPago("EFECTIVO");
    setReferenciaPago("");
    onClose();
  };

  const hoyPrefijo = new Date().toISOString().slice(0, 10);
  const movimientosHoy = movimientosRecientes
    .filter((m) => m.fechaIso.startsWith(hoyPrefijo))
    .slice(0, 6);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white border border-slate-300 rounded-xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabecera con la X fija en la esquina superior derecha */}
        <div
          className={`${
            esEntrada ? "bg-slate-900" : "bg-slate-900"
          } text-white px-6 py-4 flex items-start justify-between gap-3 shrink-0`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`p-2.5 rounded-xl shrink-0 ${
                esEntrada
                  ? "bg-emerald-600 text-white"
                  : "bg-amber-500 text-slate-950"
              }`}
            >
              {esEntrada ? (
                <ArrowDownToLine className="w-5 h-5" />
              ) : (
                <ArrowUpFromLine className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                    esEntrada
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                      : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                  }`}
                >
                  {esEntrada
                    ? "Bitácora de Recepción en Patio / Bodega"
                    : "Bitácora de Salida / Despacho de Patio"}
                </span>
                <span className="font-mono text-xs font-bold text-slate-300">
                  Folio: {generarSiguienteFolio()}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-black mt-0.5">
                {esEntrada
                  ? "Registrar Entrada de Material al Inventario"
                  : "Registrar Salida de Material del Inventario"}
              </h2>
              <p className="text-xs text-slate-300">
                {esEntrada
                  ? "Selecciona el material recibido, proveedor/distribuidor, quién recibió y descargó, observaciones y pago para Corte de Caja"
                  : "Selecciona el material que sale, empresa/proveedor o destino, quién recibió y descargó, observaciones y pago para Corte de Caja"}
              </p>
            </div>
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

        {/* Cuerpo dividido horizontalmente: Izquierda lista de materiales | Derecha formulario */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 min-h-0 flex flex-col overflow-hidden"
        >
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 overflow-y-auto md:overflow-hidden">
            {/* ============================================================= */}
            {/* COLUMNA IZQUIERDA: SELECCIÓN DE MATERIAL DEL INVENTARIO       */}
            {/* ============================================================= */}
            <div className="md:col-span-5 p-5 flex flex-col min-h-0 border-b md:border-b-0 md:border-r border-slate-300 bg-white">
              <div className="shrink-0 space-y-2.5 mb-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold uppercase text-slate-800 flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-blue-700" />
                    1. Seleccionar Material ({productosFiltrados.length})
                  </h3>
                  <span className="text-[11px] font-semibold text-slate-500">
                    Clic para elegir
                  </span>
                </div>

                {/* Buscador de material */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={busquedaMaterial}
                    onChange={(e) => setBusquedaMaterial(e.target.value)}
                    placeholder="Buscar material por nombre o código..."
                    className="w-full pl-8 pr-7 py-2 rounded-lg border border-slate-300 bg-[#F8F9FA] text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-700"
                  />
                  {busquedaMaterial && (
                    <button
                      type="button"
                      onClick={() => setBusquedaMaterial("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Chips rápidos de categoría */}
                <div className="flex flex-wrap gap-1">
                  {CATEGORIAS_RAPIDAS.map((cat) => {
                    const activa = categoriaFiltro === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategoriaFiltro(cat.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold border transition ${
                          activa
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200"
                        }`}
                      >
                        {cat.etiqueta}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Lista desplazable de materiales */}
              <div className="flex-1 min-h-0 divide-y divide-slate-200 border border-slate-300 rounded-xl max-h-72 md:max-h-none overflow-y-auto">
                {productosFiltrados.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500 font-semibold">
                    No se encontraron materiales con ese filtro.
                  </div>
                ) : (
                  productosFiltrados.map((p) => {
                    const seleccionado = p.id === productoSeleccionadoId;
                    const bajo = p.stockActual <= p.stockMinimo;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setProductoSeleccionadoId(p.id);
                          setUnidadSeleccionada(p.unidadMedida);
                        }}
                        className={`w-full p-3 text-left transition flex items-start justify-between gap-2.5 ${
                          seleccionado
                            ? esEntrada
                              ? "bg-emerald-50/90 border-l-4 border-l-emerald-600"
                              : "bg-amber-50/90 border-l-4 border-l-amber-600"
                            : "hover:bg-slate-50"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 font-mono text-[10px] font-bold text-slate-700">
                              {p.codigo}
                            </span>
                            <span className="text-[10px] font-extrabold uppercase text-slate-500">
                              {p.categoria}
                            </span>
                            {bajo && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[10px] font-black">
                                <AlertTriangle className="w-2.5 h-2.5" />
                                Stock Bajo
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-black text-slate-900 mt-1 truncate">
                            {p.nombre}
                          </p>
                          {p.ubicacionPatio && (
                            <p className="text-[11px] text-slate-500 truncate">
                              {p.ubicacionPatio}
                            </p>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-[10px] font-bold uppercase text-slate-400 block">
                            Existencia
                          </span>
                          <span
                            className={`text-xs font-black ${
                              bajo ? "text-amber-800" : "text-slate-900"
                            }`}
                          >
                            {formatearCantidadStock(p.stockActual)}{" "}
                            {p.unidadEtiqueta}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Resumen compacto de últimos movimientos registrados hoy */}
              {movimientosHoy.length > 0 && (
                <div className="shrink-0 mt-3 pt-3 border-t border-slate-200">
                  <p className="text-[11px] font-extrabold uppercase text-slate-600 flex items-center gap-1 mb-1.5">
                    <History className="w-3.5 h-3.5 text-blue-700" />
                    Movimientos registrados hoy ({movimientosHoy.length})
                  </p>
                  <div className="max-h-24 overflow-y-auto space-y-1 pr-1">
                    {movimientosHoy.map((m) => (
                      <div
                        key={m.id}
                        className="px-2.5 py-1.5 rounded-lg bg-[#F8F9FA] border border-slate-200 text-[11px] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 truncate">
                          <span
                            className={`font-black mr-1.5 ${
                              m.tipo === "ENTRADA"
                                ? "text-emerald-700"
                                : "text-amber-700"
                            }`}
                          >
                            {m.tipo === "ENTRADA" ? "+ENTRADA" : "-SALIDA"}
                          </span>
                          <span className="font-bold text-slate-900">
                            {m.cantidad} {m.unidadEtiqueta}
                          </span>{" "}
                          <span className="text-slate-600">
                            • {m.nombreProducto} ({m.empresaProveedor})
                          </span>
                        </div>
                        {m.seRealizoPago && m.montoPago && (
                          <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-900 font-black text-[10px] shrink-0">
                            Pago: {formatearMoneda(m.montoPago)}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* ============================================================= */}
            {/* COLUMNA DERECHA: FORMULARIO DE ENTRADA / SALIDA Y PAGO        */}
            {/* ============================================================= */}
            <div className="md:col-span-7 p-5 sm:p-6 bg-[#F8F9FA] md:overflow-y-auto space-y-4">
              {/* Tarjeta del Material Seleccionado y Vista Previa de Stock */}
              {productoSeleccionado ? (
                <div
                  className={`p-3.5 rounded-xl border-2 bg-white flex flex-wrap items-center justify-between gap-3 ${
                    esEntrada ? "border-emerald-600" : "border-amber-500"
                  }`}
                >
                  <div className="min-w-0">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                      Material Seleccionado
                    </span>
                    <p className="text-sm font-black text-slate-900">
                      {productoSeleccionado.codigo} —{" "}
                      {productoSeleccionado.nombre}
                    </p>
                    <p className="text-xs text-slate-500">
                      Ubicación:{" "}
                      {productoSeleccionado.ubicacionPatio || "Patio General"}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 bg-slate-100 px-3.5 py-2 rounded-xl border border-slate-300 text-xs">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-500 block">
                        Stock Actual
                      </span>
                      <span className="font-black text-slate-900">
                        {formatearCantidadStock(stockAnterior)}{" "}
                        {productoSeleccionado.unidadEtiqueta}
                      </span>
                    </div>
                    <span className="text-slate-400 font-black">→</span>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-500 block">
                        Stock Resultante
                      </span>
                      <span
                        className={`font-black ${
                          esEntrada ? "text-emerald-700" : "text-amber-700"
                        }`}
                      >
                        {formatearCantidadStock(stockResultante)}{" "}
                        {productoSeleccionado.unidadEtiqueta}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-xs font-bold text-amber-900">
                  Selecciona un material en la lista de la izquierda para
                  registrar el movimiento.
                </div>
              )}

              {/* Datos de Proveedor / Empresa y Cantidad */}
              <div className="bg-white border border-slate-300 rounded-xl p-4 space-y-3.5">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-blue-700" />
                    {esEntrada
                      ? "Empresa, Proveedor o Distribuidor que Entregó el Material *"
                      : "Empresa, Proveedor, Obra o Destinatario a donde Sale el Material *"}
                  </label>
                  <input
                    ref={inputProveedorRef}
                    type="text"
                    required
                    value={empresaProveedor}
                    onChange={(e) => setEmpresaProveedor(e.target.value)}
                    placeholder={
                      esEntrada
                        ? "Ej. Cementos Moctezuma S.A. / Distribuidora de Aceros del Centro / Agregados San Pedro"
                        : "Ej. Devolución a Proveedor / Traslado a Bodega Sur / Obra Constructora Torres"
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>

                {/* Unidad y Cantidad */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                      Presentación / Unidad
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {unidadesDisponibles.map((u) => {
                        const activa = u.unidadMedida === unidadSeleccionada;
                        return (
                          <button
                            key={u.unidadMedida}
                            type="button"
                            onClick={() =>
                              setUnidadSeleccionada(u.unidadMedida)
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-extrabold transition ${
                              activa
                                ? "bg-slate-900 text-white border-slate-900"
                                : "bg-[#F8F9FA] text-slate-800 border-slate-300 hover:bg-slate-100"
                            }`}
                          >
                            <IconoUnidadMedida
                              unidad={u.unidadMedida}
                              className="w-3.5 h-3.5"
                            />
                            {u.unidadEtiqueta}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="sm:col-span-7">
                    <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                      {esEntrada
                        ? `Cantidad que Entra (${
                            configUnidadActiva?.unidadEtiqueta || "Unidades"
                          }) *`
                        : `Cantidad que Sale (${
                            configUnidadActiva?.unidadEtiqueta || "Unidades"
                          }) *`}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        required
                        min="0.01"
                        step="any"
                        value={cantidad}
                        onChange={(e) => setCantidad(e.target.value)}
                        placeholder="Ej. 10"
                        className="w-28 px-3.5 py-2 rounded-lg border-2 border-blue-600 bg-white text-sm font-black text-slate-900 focus:outline-none"
                      />
                      {[1, 5, 10, 50].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() =>
                            setCantidad(
                              String(
                                Number((Number(cantidad || 0) + val).toFixed(2))
                              )
                            )
                          }
                          className="px-2.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-extrabold text-slate-800 transition"
                        >
                          +{val}
                        </button>
                      ))}
                    </div>
                    {productoSeleccionado &&
                      configUnidadActiva &&
                      configUnidadActiva.unidadMedida !==
                        productoSeleccionado.unidadMedida &&
                      cantidadValida && (
                        <p className="text-[11px] font-bold text-blue-800 mt-1">
                          Equivale a{" "}
                          {formatearCantidadStock(deltaEnPrincipal)}{" "}
                          {productoSeleccionado.unidadEtiqueta} en inventario
                          principal.
                        </p>
                      )}
                    {excedeStockDisponible && (
                      <p className="text-[11px] font-bold text-amber-800 mt-1">
                        Nota: La cantidad supera el stock actual (
                        {formatearCantidadStock(stockAnterior)}{" "}
                        {productoSeleccionado?.unidadEtiqueta}); el stock
                        quedará en 0.
                      </p>
                    )}
                  </div>
                </div>

                {/* Nombres de quien recibió y quien descargó */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1 flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                      Nombre de quien Recibió el Material *
                    </label>
                    <input
                      type="text"
                      required
                      value={nombreQuienRecibio}
                      onChange={(e) => setNombreQuienRecibio(e.target.value)}
                      placeholder={
                        esEntrada
                          ? "Ej. Ing. Carlos Mendoza (Encargado de Patio)"
                          : "Ej. Mtro. Luis Gómez / Chofer de unidad"
                      }
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1 flex items-center gap-1">
                      <HardHat className="w-3.5 h-3.5 text-amber-600" />
                      Nombre de quien Descargó el Material *
                    </label>
                    <input
                      type="text"
                      required
                      value={nombreQuienDescargo}
                      onChange={(e) => setNombreQuienDescargo(e.target.value)}
                      placeholder={
                        esEntrada
                          ? "Ej. Pedro Sánchez y cuadrilla de patio"
                          : "Ej. Operador Miguel Ángel / Maniobrista"
                      }
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
                    />
                  </div>
                </div>

                {/* Recuadro de Detalles y Observaciones */}
                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1 flex items-center gap-1">
                    <ClipboardList className="w-3.5 h-3.5 text-slate-600" />
                    Detalles y Observaciones de la{" "}
                    {esEntrada ? "Entrada" : "Salida"} de Material
                  </label>
                  <textarea
                    rows={2}
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                    placeholder={
                      esEntrada
                        ? "Ej. Remisión de proveedor #8420, placas del camión, estado de los bultos o condiciones de entrega..."
                        : "Ej. Motivo de la salida de material, folio de orden, unidad en que se cargó o comentarios adicionales..."
                    }
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>

              {/* =========================================================== */}
              {/* REGISTRO DE PAGO PARA EL CORTE DE CAJA DEL DÍA              */}
              {/* =========================================================== */}
              <div
                className={`rounded-xl border-2 p-4 transition space-y-3 ${
                  seRealizoPago
                    ? "bg-blue-50/80 border-blue-600"
                    : "bg-white border-slate-300"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={seRealizoPago}
                      onChange={(e) => setSeRealizoPago(e.target.checked)}
                      className="w-4 h-4 accent-blue-700 rounded"
                    />
                    <div>
                      <span className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                        <DollarSign className="w-4 h-4 text-blue-700" />
                        ¿Se realizó algún pago en esta{" "}
                        {esEntrada ? "entrada" : "salida"} de material?
                      </span>
                      <span className="text-[11px] text-slate-600 block">
                        Activa esta opción para dejar registrado el pago para el{" "}
                        <strong>Corte de Caja de hoy</strong>.
                      </span>
                    </div>
                  </label>

                  {seRealizoPago && (
                    <span className="px-2.5 py-1 rounded-full bg-blue-700 text-white text-[10px] font-black uppercase">
                      Incluir en Corte del Día
                    </span>
                  )}
                </div>

                {seRealizoPago && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-blue-200">
                    <div>
                      <label className="block text-[10px] font-extrabold uppercase text-blue-950 mb-1">
                        Monto del Pago (MXN) *
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-slate-500">
                          $
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          required={seRealizoPago}
                          value={montoPago}
                          onChange={(e) => setMontoPago(e.target.value)}
                          placeholder="0.00"
                          className="w-full pl-7 pr-3 py-2 rounded-lg border-2 border-blue-600 bg-white text-xs font-black text-slate-900"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-extrabold uppercase text-blue-950 mb-1">
                        Método de Pago
                      </label>
                      <select
                        value={metodoPago}
                        onChange={(e) =>
                          setMetodoPago(e.target.value as MetodoPago)
                        }
                        className="w-full px-3 py-2 rounded-lg border border-blue-300 bg-white text-xs font-bold text-slate-900"
                      >
                        <option value="EFECTIVO">Efectivo (Caja)</option>
                        <option value="TRANSFERENCIA">Transferencia</option>
                        <option value="TARJETA">Tarjeta</option>
                        <option value="CREDITO">Crédito Proveedor</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-extrabold uppercase text-blue-950 mb-1">
                        Folio / Referencia (Opcional)
                      </label>
                      <input
                        type="text"
                        value={referenciaPago}
                        onChange={(e) => setReferenciaPago(e.target.value)}
                        placeholder="Ej. Factura F-921 / Vale #14"
                        className="w-full px-3 py-2 rounded-lg border border-blue-300 bg-white text-xs font-semibold text-slate-900"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Barra inferior fija con validación y botones */}
          <div className="shrink-0 bg-white border-t border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
            {errorForm ? (
              <div className="flex-1 min-w-[220px] px-3 py-2 rounded-xl bg-red-50 border border-red-300 text-xs font-bold text-red-800">
                {errorForm}
              </div>
            ) : (
              <div className="text-[11px] text-slate-500 font-semibold flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-slate-500" />
                El inventario se actualizará de inmediato y podrás deshacer con{" "}
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 font-mono text-[10px] font-bold text-slate-700">
                  Shift + Supr
                </kbd>
              </div>
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-xs font-black transition shadow-2xs ${
                  esEntrada
                    ? "bg-emerald-700 hover:bg-emerald-800 text-white"
                    : "bg-amber-500 hover:bg-amber-600 text-slate-950"
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                {esEntrada
                  ? "Confirmar Entrada de Material"
                  : "Confirmar Salida de Material"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
