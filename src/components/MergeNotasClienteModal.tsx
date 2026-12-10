"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  FileText,
  GitMerge,
  Layers,
  Star,
  User,
  X,
} from "lucide-react";
import {
  AbonoItem,
  ArchivoAdjuntoItem,
  ClienteItem,
  DetalleNotaItem,
  EstatusPago,
  NotaRemisionItem,
} from "@/types/pos";
import { formatearMoneda } from "@/lib/storage";
import {
  esCotizacionNota,
  obtenerAbonadoNota,
  obtenerSaldoNota,
} from "@/lib/credito";

interface MergeNotasClienteModalProps {
  abierto: boolean;
  notas: NotaRemisionItem[];
  clientes: ClienteItem[];
  notaInicial?: NotaRemisionItem | null;
  nombreClienteInicial?: string;
  onClose: () => void;
  onConfirmarMerge: (payload: {
    notaPrincipalActualizada: NotaRemisionItem;
    notasAbsorbidasIds: string[];
    foliosAbsorbidos: string[];
  }) => void;
}

export function MergeNotasClienteModal({
  abierto,
  notas,
  clientes,
  notaInicial,
  nombreClienteInicial,
  onClose,
  onConfirmarMerge,
}: MergeNotasClienteModalProps) {
  const [clienteKeySeleccionado, setClienteKeySeleccionado] =
    useState<string>("");
  const [notasSeleccionadasIds, setNotasSeleccionadasIds] = useState<string[]>(
    []
  );
  const [notaPrincipalId, setNotaPrincipalId] = useState<string>("");
  const [agruparPartidasIguales, setAgruparPartidasIguales] =
    useState<boolean>(true);

  const notasReales = useMemo(
    () => notas.filter((n) => !esCotizacionNota(n)),
    [notas]
  );

  // Agrupar clientes que tienen notas registradas
  const gruposClientesConNotas = useMemo(() => {
    const mapa = new Map<
      string,
      {
        key: string;
        nombreCliente: string;
        codigoCliente?: string;
        notas: NotaRemisionItem[];
      }
    >();

    for (const n of notasReales) {
      const key = n.nombreCliente.trim().toLowerCase();
      if (!key) continue;
      const existente = mapa.get(key);
      if (existente) {
        existente.notas.push(n);
      } else {
        const cliMatch = clientes.find(
          (c) =>
            (n.clienteId && c.id === n.clienteId) ||
            c.nombre.trim().toLowerCase() === key
        );
        mapa.set(key, {
          key,
          nombreCliente: cliMatch?.nombre || n.nombreCliente,
          codigoCliente: cliMatch?.codigoCliente,
          notas: [n],
        });
      }
    }

    return Array.from(mapa.values()).sort((a, b) => {
      if (b.notas.length !== a.notas.length) {
        return b.notas.length - a.notas.length;
      }
      return a.nombreCliente.localeCompare(b.nombreCliente);
    });
  }, [notasReales, clientes]);

  // Inicializar selección cuando se abre el modal
  useEffect(() => {
    if (!abierto) return;

    const targetNombre = (
      notaInicial?.nombreCliente ||
      nombreClienteInicial ||
      ""
    )
      .trim()
      .toLowerCase();

    const grupoInicial =
      gruposClientesConNotas.find((g) => g.key === targetNombre) ||
      gruposClientesConNotas.find((g) => g.notas.length >= 2) ||
      gruposClientesConNotas[0] ||
      null;

    if (grupoInicial) {
      setClienteKeySeleccionado(grupoInicial.key);
      const idsGrupo = grupoInicial.notas.map((n) => n.id);
      if (notaInicial && idsGrupo.includes(notaInicial.id)) {
        const otras = idsGrupo.filter((id) => id !== notaInicial.id);
        const preseleccion =
          otras.length > 0 ? [notaInicial.id, otras[0]] : [notaInicial.id];
        setNotasSeleccionadasIds(preseleccion);
        setNotaPrincipalId(notaInicial.id);
      } else if (idsGrupo.length >= 2) {
        setNotasSeleccionadasIds(idsGrupo);
        setNotaPrincipalId(idsGrupo[0]);
      } else {
        setNotasSeleccionadasIds(idsGrupo);
        setNotaPrincipalId(idsGrupo[0] || "");
      }
    } else {
      setClienteKeySeleccionado("");
      setNotasSeleccionadasIds([]);
      setNotaPrincipalId("");
    }
  }, [
    abierto,
    notaInicial?.id,
    nombreClienteInicial,
    gruposClientesConNotas.length,
  ]);

  const grupoActivo = useMemo(
    () =>
      gruposClientesConNotas.find((g) => g.key === clienteKeySeleccionado) ||
      gruposClientesConNotas[0] ||
      null,
    [gruposClientesConNotas, clienteKeySeleccionado]
  );

  const notasDelCliente = grupoActivo?.notas || [];

  const notasElegidas = useMemo(() => {
    const elegidas = notasDelCliente.filter((n) =>
      notasSeleccionadasIds.includes(n.id)
    );
    // Colocar la nota principal primero
    return [...elegidas].sort((a, b) => {
      if (a.id === notaPrincipalId) return -1;
      if (b.id === notaPrincipalId) return 1;
      return 0;
    });
  }, [notasDelCliente, notasSeleccionadasIds, notaPrincipalId]);

  const vistaPreviaMerge = useMemo(() => {
    if (notasElegidas.length < 2) return null;

    const notaPrincipal =
      notasElegidas.find((n) => n.id === notaPrincipalId) || notasElegidas[0];
    const notasSecundarias = notasElegidas.filter(
      (n) => n.id !== notaPrincipal.id
    );

    // 1. Combinar partidas
    const detallesCombinados: DetalleNotaItem[] = [];
    if (agruparPartidasIguales) {
      const mapaPartidas = new Map<string, DetalleNotaItem>();
      for (const n of notasElegidas) {
        for (const det of n.detalles) {
          const clave = `${det.productoId || det.codigoProducto}__${
            det.unidadEtiqueta
          }__${det.precioUnitario}`;
          const prev = mapaPartidas.get(clave);
          if (!prev) {
            mapaPartidas.set(clave, {
              ...det,
              id: `det-mrg-${mapaPartidas.size + 1}-${Date.now()}`,
            });
          } else {
            const nuevaCant = Number((prev.cantidad + det.cantidad).toFixed(3));
            const nuevoSub = Number((prev.subtotal + det.subtotal).toFixed(2));
            const nuevoDescBase =
              typeof prev.descuentoStockEnUnidadBase === "number" ||
              typeof det.descuentoStockEnUnidadBase === "number"
                ? Number(
                    (
                      (prev.descuentoStockEnUnidadBase || prev.cantidad) +
                      (det.descuentoStockEnUnidadBase || det.cantidad)
                    ).toFixed(3)
                  )
                : undefined;

            mapaPartidas.set(clave, {
              ...prev,
              cantidad: nuevaCant,
              subtotal: nuevoSub,
              ...(nuevoDescBase !== undefined
                ? { descuentoStockEnUnidadBase: nuevoDescBase }
                : {}),
            });
          }
        }
      }
      detallesCombinados.push(...Array.from(mapaPartidas.values()));
    } else {
      let idx = 1;
      for (const n of notasElegidas) {
        for (const det of n.detalles) {
          detallesCombinados.push({
            ...det,
            id: `det-mrg-${idx++}-${Date.now()}`,
          });
        }
      }
    }

    // 2. Calcular nuevo total, monto pagado y abonos consolidados
    const nuevoTotal = Number(
      detallesCombinados.reduce((acc, d) => acc + d.subtotal, 0).toFixed(2)
    );

    let sumaPagado = 0;
    const abonosConsolidados: AbonoItem[] = [];

    for (const n of notasElegidas) {
      const abonadoNota = obtenerAbonadoNota(n);
      sumaPagado += abonadoNota;

      if (n.abonos && n.abonos.length > 0) {
        for (const ab of n.abonos) {
          abonosConsolidados.push({
            ...ab,
            notaRemisionId: notaPrincipal.id,
            folioNota: notaPrincipal.folio,
          });
        }
      } else if (abonadoNota > 0) {
        abonosConsolidados.push({
          id: `abo-mrg-${n.id}`,
          folioAbono: `PAG-${n.folio.replace(/^NR-?/i, "")}`,
          notaRemisionId: notaPrincipal.id,
          folioNota: notaPrincipal.folio,
          nombreCliente: notaPrincipal.nombreCliente,
          monto: abonadoNota,
          metodoPago: n.metodoPago,
          referencia: `PAGO DE ${n.folio}`,
          observaciones: `Pago registrado originalmente en ${n.folio} (integrado por Merge)`,
          operadorCajero: n.operadorCajero,
          fechaAbono: n.fechaValidacionPago || n.fechaEmision,
        });
      }
    }

    const nuevoMontoPagado = Number(Math.min(nuevoTotal, sumaPagado).toFixed(2));
    const nuevoSaldoRestante = Number(
      Math.max(0, nuevoTotal - nuevoMontoPagado).toFixed(2)
    );

    let nuevoEstatusPago: EstatusPago = "PENDIENTE";
    if (nuevoMontoPagado >= nuevoTotal && nuevoTotal > 0) {
      nuevoEstatusPago = "PAGADO";
    } else if (notasElegidas.some((n) => n.estatusPago === "EN_REVISION")) {
      nuevoEstatusPago = "EN_REVISION";
    } else {
      nuevoEstatusPago = "PENDIENTE";
    }

    // 3. Unificar archivos adjuntos (evidencias fotográficas y comprobantes SPEI)
    const mapaAdjuntos = new Map<string, ArchivoAdjuntoItem>();
    for (const n of notasElegidas) {
      for (const adj of n.archivosAdjuntos || []) {
        mapaAdjuntos.set(adj.id, {
          ...adj,
          notaRemisionId: notaPrincipal.id,
        });
      }
    }

    const foliosAbsorbidos = notasSecundarias.map((n) => n.folio);
    const leyendaMerge = `[Merge de notas: ${[
      notaPrincipal.folio,
      ...foliosAbsorbidos,
    ].join(" + ")}]`;
    const observacionesPrevias = notasElegidas
      .map((n) => n.observaciones?.trim())
      .filter(Boolean)
      .join(" | ");
    const observacionesFinales = observacionesPrevias
      ? `${observacionesPrevias} • ${leyendaMerge}`
      : leyendaMerge;

    const notaPrincipalActualizada: NotaRemisionItem = {
      ...notaPrincipal,
      subtotal: nuevoTotal,
      total: nuevoTotal,
      montoPagado: nuevoMontoPagado,
      estatusPago: nuevoEstatusPago,
      observaciones: observacionesFinales,
      detalles: detallesCombinados,
      archivosAdjuntos: Array.from(mapaAdjuntos.values()),
      abonos:
        nuevoEstatusPago === "PAGADO" && abonosConsolidados.length <= 1
          ? notaPrincipal.abonos
          : abonosConsolidados,
    };

    return {
      notaPrincipal,
      notasSecundarias,
      notaPrincipalActualizada,
      notasAbsorbidasIds: notasSecundarias.map((n) => n.id),
      foliosAbsorbidos,
      nuevoTotal,
      nuevoMontoPagado,
      nuevoSaldoRestante,
      nuevoEstatusPago,
      detallesCombinados,
    };
  }, [notasElegidas, notaPrincipalId, agruparPartidasIguales]);

  if (!abierto) return null;

  const handleToggleNota = (id: string) => {
    setNotasSeleccionadasIds((prev) => {
      const existe = prev.includes(id);
      const siguiente = existe ? prev.filter((x) => x !== id) : [...prev, id];
      if (!siguiente.includes(notaPrincipalId)) {
        setNotaPrincipalId(siguiente[0] || "");
      }
      return siguiente;
    });
  };

  const handleCambiarCliente = (nuevaKey: string) => {
    setClienteKeySeleccionado(nuevaKey);
    const grupo = gruposClientesConNotas.find((g) => g.key === nuevaKey);
    if (grupo) {
      const ids = grupo.notas.map((n) => n.id);
      setNotasSeleccionadasIds(ids);
      setNotaPrincipalId(ids[0] || "");
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white border-2 border-indigo-600 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabecera con X en la esquina superior derecha */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-indigo-600 text-white shrink-0">
              <GitMerge className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-300 block">
                UNIFICACIÓN DE CUENTAS Y PARTIDAS POR CLIENTE
              </span>
              <h3 className="text-base font-black leading-tight truncate">
                Fusionar Notas de Remisión de un Cliente (Merge)
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white shrink-0 transition"
            title="Cerrar (Esc)"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cuerpo principal con scroll */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8F9FA]">
          {/* Paso 1: Elegir Cliente y Opciones */}
          <div className="bg-white border border-slate-300 rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center shadow-2xs">
            <div className="md:col-span-6">
              <label className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-slate-700 mb-1.5">
                <User className="w-3.5 h-3.5 text-indigo-700" />
                1. Selecciona el Cliente cuyas notas deseas unir
              </label>
              <select
                value={grupoActivo?.key || ""}
                onChange={(e) => handleCambiarCliente(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-300 bg-white text-xs font-black text-slate-900 focus:border-indigo-600 focus:outline-none"
              >
                {gruposClientesConNotas.map((g) => (
                  <option key={g.key} value={g.key}>
                    {g.codigoCliente ? `${g.codigoCliente} • ` : ""}
                    {g.nombreCliente} ({g.notas.length} nota
                    {g.notas.length === 1 ? "" : "s"})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-6 flex flex-col justify-between gap-2">
              <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 cursor-pointer select-none text-xs">
                <input
                  type="checkbox"
                  checked={agruparPartidasIguales}
                  onChange={(e) => setAgruparPartidasIguales(e.target.checked)}
                  className="mt-0.5 rounded border-slate-400 text-indigo-700 focus:ring-indigo-600"
                />
                <div>
                  <span className="font-extrabold text-slate-900 block">
                    Sumar cantidades de materiales idénticos
                  </span>
                  <span className="text-[11px] text-slate-600">
                    Si dos notas tienen el mismo material, unidad y precio, se
                    unen en un solo renglón.
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* Paso 2: Selección de Notas del Cliente y vista previa */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Columna izquierda: Notas disponibles del cliente */}
            <div className="lg:col-span-7 bg-white border border-slate-300 rounded-xl overflow-hidden shadow-2xs">
              <div className="px-4 py-3 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-indigo-400" />
                  2. Marca 2 o más notas para fusionar ({notasSeleccionadasIds.length}{" "}
                  seleccionadas)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const todos = notasDelCliente.map((n) => n.id);
                      setNotasSeleccionadasIds(todos);
                      if (!notaPrincipalId && todos[0]) {
                        setNotaPrincipalId(todos[0]);
                      }
                    }}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200"
                  >
                    Seleccionar Todas
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotasSeleccionadasIds([])}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-300"
                  >
                    Limpiar
                  </button>
                </div>
              </div>

              {notasDelCliente.length < 2 ? (
                <div className="p-8 text-center text-xs text-slate-600">
                  <p className="font-bold text-slate-800">
                    Este cliente solo tiene {notasDelCliente.length} nota
                    registrada.
                  </p>
                  <p className="mt-1">
                    Se requieren al menos 2 notas de remisión del mismo cliente
                    para realizar un Merge.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 max-h-[420px] overflow-y-auto">
                  {notasDelCliente.map((n) => {
                    const seleccionada = notasSeleccionadasIds.includes(n.id);
                    const esPrincipal = notaPrincipalId === n.id && seleccionada;
                    const abonado = obtenerAbonadoNota(n);
                    const saldo = obtenerSaldoNota(n);

                    return (
                      <div
                        key={n.id}
                        className={`p-3.5 transition flex items-start justify-between gap-3 ${
                          esPrincipal
                            ? "bg-indigo-50/90"
                            : seleccionada
                            ? "bg-blue-50/40"
                            : "hover:bg-slate-50"
                        }`}
                      >
                        <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={seleccionada}
                            onChange={() => handleToggleNota(n.id)}
                            className="mt-1 w-4 h-4 rounded border-slate-400 text-indigo-700 focus:ring-indigo-600"
                          />
                          <div className="min-w-0 flex-1 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-black text-sm text-slate-900">
                                {n.folio}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  n.estatusPago === "PAGADO"
                                    ? "bg-green-100 text-green-800 border border-green-300"
                                    : n.estatusPago === "EN_REVISION"
                                    ? "bg-amber-100 text-amber-900 border border-amber-300"
                                    : "bg-slate-200 text-slate-800"
                                }`}
                              >
                                {n.estatusPago} ({n.metodoPago})
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {new Date(n.fechaEmision).toLocaleDateString(
                                  "es-MX",
                                  {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                  }
                                )}
                              </span>
                            </div>

                            <p className="text-[11px] text-slate-600 mt-1">
                              {n.detalles
                                .map(
                                  (d) =>
                                    `${d.cantidad} ${d.unidadEtiqueta} ${d.nombreProducto}`
                                )
                                .join(" • ")}
                            </p>

                            <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px]">
                              <span className="font-black text-slate-900">
                                Total: {formatearMoneda(n.total)}
                              </span>
                              <span className="font-bold text-green-800">
                                Abonado: {formatearMoneda(abonado)}
                              </span>
                              {saldo > 0 && (
                                <span className="font-bold text-red-700">
                                  Saldo: {formatearMoneda(saldo)}
                                </span>
                              )}
                            </div>
                          </div>
                        </label>

                        {seleccionada && (
                          <button
                            type="button"
                            onClick={() => setNotaPrincipalId(n.id)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black shrink-0 inline-flex items-center gap-1 border transition ${
                              esPrincipal
                                ? "bg-indigo-700 text-white border-indigo-700 shadow-2xs"
                                : "bg-white hover:bg-indigo-50 text-slate-700 border-slate-300"
                            }`}
                            title="Elige qué folio conservará todas las partidas unificadas"
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${
                                esPrincipal ? "text-amber-300 fill-amber-300" : ""
                              }`}
                            />
                            {esPrincipal ? "Folio Principal" : "Usar como Principal"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Columna derecha: Vista Previa de la Nota Resultante */}
            <div className="lg:col-span-5 bg-white border-2 border-indigo-600 rounded-xl overflow-hidden shadow-2xs">
              <div className="px-4 py-3 bg-indigo-700 text-white flex items-center justify-between">
                <span className="text-xs font-black flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-amber-300" />
                  3. Resultado de la Nota Unificada
                </span>
                {vistaPreviaMerge && (
                  <span className="px-2 py-0.5 rounded bg-indigo-900 text-amber-300 font-mono text-xs font-black">
                    {vistaPreviaMerge.notaPrincipal.folio}
                  </span>
                )}
              </div>

              {!vistaPreviaMerge ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Selecciona al menos <strong>2 notas</strong> en la lista de la
                  izquierda para previsualizar la nota fusionada.
                </div>
              ) : (
                <div className="p-4 space-y-3 text-xs">
                  <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 space-y-1">
                    <p className="font-bold text-indigo-950">
                      Se conservará el folio{" "}
                      <strong className="font-mono text-indigo-800">
                        {vistaPreviaMerge.notaPrincipal.folio}
                      </strong>
                    </p>
                    <p className="text-[11px] text-indigo-800">
                      Se absorberán y unificarán en ella:{" "}
                      <strong>
                        {vistaPreviaMerge.foliosAbsorbidos.join(", ")}
                      </strong>
                    </p>
                  </div>

                  <div>
                    <span className="text-[10px] font-extrabold uppercase text-slate-500 block mb-1">
                      Partidas Unificadas (
                      {vistaPreviaMerge.detallesCombinados.length}):
                    </span>
                    <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-2.5 max-h-48 overflow-y-auto divide-y divide-slate-200/70">
                      {vistaPreviaMerge.detallesCombinados.map((d) => (
                        <div
                          key={d.id}
                          className="py-1.5 flex items-center justify-between gap-2"
                        >
                          <span className="font-semibold text-slate-800">
                            <strong>
                              {d.cantidad} {d.unidadEtiqueta}
                            </strong>{" "}
                            • {d.nombreProducto}
                          </span>
                          <span className="font-black text-slate-900 shrink-0">
                            {formatearMoneda(d.subtotal)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-slate-900 text-white rounded-xl p-3.5 space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300">
                        Nuevo Total Acumulado:
                      </span>
                      <span className="font-black text-base text-white">
                        {formatearMoneda(vistaPreviaMerge.nuevoTotal)}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300">
                        Total Pagado / Abonado:
                      </span>
                      <span className="font-bold text-emerald-400">
                        {formatearMoneda(vistaPreviaMerge.nuevoMontoPagado)}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs border-t border-slate-700 pt-1.5">
                      <span className="text-amber-300 font-bold">
                        Saldo Pendiente Resultante:
                      </span>
                      <span className="font-black text-amber-300">
                        {formatearMoneda(vistaPreviaMerge.nuevoSaldoRestante)} (
                        {vistaPreviaMerge.nuevoEstatusPago})
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Barra inferior de confirmación */}
        <div className="px-5 py-3.5 bg-white border-t border-slate-300 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!vistaPreviaMerge}
            onClick={() => {
              if (!vistaPreviaMerge) return;
              onConfirmarMerge({
                notaPrincipalActualizada:
                  vistaPreviaMerge.notaPrincipalActualizada,
                notasAbsorbidasIds: vistaPreviaMerge.notasAbsorbidasIds,
                foliosAbsorbidos: vistaPreviaMerge.foliosAbsorbidos,
              });
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 disabled:bg-slate-300 text-white text-xs font-black shadow-md transition"
          >
            <CheckCircle2 className="w-4 h-4" />
            Confirmar Merge en Folio{" "}
            {vistaPreviaMerge ? vistaPreviaMerge.notaPrincipal.folio : ""}
          </button>
        </div>
      </div>
    </div>
  );
}
