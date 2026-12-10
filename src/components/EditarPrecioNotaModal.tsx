"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  DollarSign,
  Lock,
  Pencil,
  RotateCcw,
  ShieldAlert,
  X,
} from "lucide-react";
import { DetalleNotaItem, EstatusPago, NotaRemisionItem } from "@/types/pos";
import { formatearMoneda } from "@/lib/storage";
import { CONTRASENA_AUTORIZACION_POS } from "@/components/ConfirmarEliminacionModal";
import { esCotizacionNota, obtenerAbonadoNota } from "@/lib/credito";

interface EditarPrecioNotaModalProps {
  nota: NotaRemisionItem | null;
  onClose: () => void;
  onGuardarPreciosNota: (payload: {
    notaId: string;
    detallesActualizados: DetalleNotaItem[];
    nuevoTotal: number;
    nuevoMontoPagado: number;
    nuevoEstatusPago: EstatusPago;
    observacionesActualizadas?: string;
  }) => void;
}

export function EditarPrecioNotaModal({
  nota,
  onClose,
  onGuardarPreciosNota,
}: EditarPrecioNotaModalProps) {
  const [preciosUnitariosInput, setPreciosUnitariosInput] = useState<
    Record<string, string>
  >({});
  const [subtotalesInput, setSubtotalesInput] = useState<
    Record<string, string>
  >({});
  const [totalDirectoInput, setTotalDirectoInput] = useState<string>("");
  const [motivoAjuste, setMotivoAjuste] = useState<string>("");
  const [contrasena, setContrasena] = useState<string>("");
  const [errorContrasena, setErrorContrasena] = useState<string>("");
  const inputContrasenaRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (nota) {
      const mapaPrecios: Record<string, string> = {};
      const mapaSubs: Record<string, string> = {};
      for (const det of nota.detalles) {
        mapaPrecios[det.id] = String(Number(det.precioUnitario.toFixed(2)));
        mapaSubs[det.id] = String(Number(det.subtotal.toFixed(2)));
      }
      setPreciosUnitariosInput(mapaPrecios);
      setSubtotalesInput(mapaSubs);
      setTotalDirectoInput(String(Number(nota.total.toFixed(2))));
      setMotivoAjuste("");
      setContrasena("");
      setErrorContrasena("");
    }
  }, [nota]);

  const detallesCalculados = useMemo<DetalleNotaItem[]>(() => {
    if (!nota) return [];
    return nota.detalles.map((det) => {
      const rawPrecio = parseFloat(preciosUnitariosInput[det.id] ?? "");
      const precioValido =
        !isNaN(rawPrecio) && rawPrecio >= 0 ? rawPrecio : det.precioUnitario;
      const rawSub = parseFloat(subtotalesInput[det.id] ?? "");
      const subtotalValido =
        !isNaN(rawSub) && rawSub >= 0
          ? Number(rawSub.toFixed(2))
          : Number((det.cantidad * precioValido).toFixed(2));
      return {
        ...det,
        precioUnitario: Number(precioValido.toFixed(2)),
        subtotal: subtotalValido,
      };
    });
  }, [nota, preciosUnitariosInput, subtotalesInput]);

  const nuevoTotalCalculado = useMemo(() => {
    return Number(
      detallesCalculados
        .reduce((acc, det) => acc + det.subtotal, 0)
        .toFixed(2)
    );
  }, [detallesCalculados]);

  if (!nota) return null;

  const esCotizacion = esCotizacionNota(nota);
  const diferenciaTotal = Number((nuevoTotalCalculado - nota.total).toFixed(2));
  const abonadoPrevio = obtenerAbonadoNota(nota);
  const tieneAbonosFraccionados = (nota.abonos || []).length > 0;

  const handleCambiarPrecioUnitario = (det: DetalleNotaItem, valor: string) => {
    setPreciosUnitariosInput((prev) => ({ ...prev, [det.id]: valor }));
    const num = parseFloat(valor);
    if (!isNaN(num) && num >= 0) {
      const nuevoSub = Number((det.cantidad * num).toFixed(2));
      setSubtotalesInput((prev) => {
        const next = { ...prev, [det.id]: String(nuevoSub) };
        const sumaTotal = nota.detalles.reduce((acc, d) => {
          const s =
            d.id === det.id ? nuevoSub : parseFloat(next[d.id] || "0") || 0;
          return acc + s;
        }, 0);
        setTotalDirectoInput(String(Number(sumaTotal.toFixed(2))));
        return next;
      });
    }
  };

  const handleCambiarSubtotalPartida = (
    det: DetalleNotaItem,
    valor: string
  ) => {
    setSubtotalesInput((prev) => {
      const next = { ...prev, [det.id]: valor };
      const num = parseFloat(valor);
      if (!isNaN(num) && num >= 0 && det.cantidad > 0) {
        const nuevoUnit = Number((num / det.cantidad).toFixed(2));
        setPreciosUnitariosInput((pPrev) => ({
          ...pPrev,
          [det.id]: String(nuevoUnit),
        }));
      }
      const sumaTotal = nota.detalles.reduce((acc, d) => {
        const s = parseFloat(next[d.id] || "0") || 0;
        return acc + s;
      }, 0);
      setTotalDirectoInput(String(Number(sumaTotal.toFixed(2))));
      return next;
    });
  };

  const handleAplicarTotalGlobal = () => {
    const numTotal = parseFloat(totalDirectoInput);
    if (isNaN(numTotal) || numTotal < 0 || nota.detalles.length === 0) return;

    const totalActualBase =
      nuevoTotalCalculado > 0 ? nuevoTotalCalculado : nota.total;

    const nuevosPrecios: Record<string, string> = {};
    const nuevosSubs: Record<string, string> = {};
    let acumulado = 0;

    nota.detalles.forEach((det, idx) => {
      const esUltimo = idx === nota.detalles.length - 1;
      const subActual =
        parseFloat(subtotalesInput[det.id] || String(det.subtotal)) || 0;
      const proporcion =
        totalActualBase > 0
          ? subActual / totalActualBase
          : 1 / nota.detalles.length;

      const nuevoSub = esUltimo
        ? Number(Math.max(0, numTotal - acumulado).toFixed(2))
        : Number((numTotal * proporcion).toFixed(2));

      acumulado = Number((acumulado + nuevoSub).toFixed(2));
      const nuevoUnit =
        det.cantidad > 0
          ? Number((nuevoSub / det.cantidad).toFixed(2))
          : nuevoSub;

      nuevosPrecios[det.id] = String(nuevoUnit);
      nuevosSubs[det.id] = String(nuevoSub);
    });

    setPreciosUnitariosInput(nuevosPrecios);
    setSubtotalesInput(nuevosSubs);
  };

  const handleRestaurarPreciosOriginales = () => {
    const mapaPrecios: Record<string, string> = {};
    const mapaSubs: Record<string, string> = {};
    for (const det of nota.detalles) {
      mapaPrecios[det.id] = String(Number(det.precioUnitario.toFixed(2)));
      mapaSubs[det.id] = String(Number(det.subtotal.toFixed(2)));
    }
    setPreciosUnitariosInput(mapaPrecios);
    setSubtotalesInput(mapaSubs);
    setTotalDirectoInput(String(Number(nota.total.toFixed(2))));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (contrasena.trim() !== CONTRASENA_AUTORIZACION_POS) {
      setErrorContrasena(
        "Contraseña incorrecta. Ingresa la misma clave de autorización que se utiliza para eliminar una nota."
      );
      inputContrasenaRef.current?.focus();
      inputContrasenaRef.current?.select();
      return;
    }

    if (nuevoTotalCalculado <= 0) {
      setErrorContrasena("El nuevo total de la nota debe ser mayor a $0.00.");
      return;
    }

    // Calcular nuevo montoPagado y estatusPago
    let nuevoMontoPagado = abonadoPrevio;
    let nuevoEstatusPago: EstatusPago = nota.estatusPago;

    if (esCotizacion) {
      nuevoMontoPagado = 0;
      nuevoEstatusPago = "PENDIENTE";
    } else if (nota.estatusPago === "PAGADO" && !tieneAbonosFraccionados) {
      // Nota pagada de contado en una sola exhibición: ajustar el monto pagado al nuevo total
      nuevoMontoPagado = nuevoTotalCalculado;
      nuevoEstatusPago = "PAGADO";
    } else {
      // Nota a crédito o con abonos parciales: comparar lo abonado contra el nuevo total
      if (abonadoPrevio >= nuevoTotalCalculado) {
        nuevoMontoPagado = nuevoTotalCalculado;
        nuevoEstatusPago = "PAGADO";
      } else {
        nuevoMontoPagado = abonadoPrevio;
        nuevoEstatusPago =
          nota.estatusPago === "EN_REVISION" ? "EN_REVISION" : "PENDIENTE";
      }
    }

    const notaTextoMotivo = motivoAjuste.trim()
      ? `[Precio editado (${formatearMoneda(nota.total)} → ${formatearMoneda(
          nuevoTotalCalculado
        )}): ${motivoAjuste.trim()}]`
      : `[Precio editado (${formatearMoneda(nota.total)} → ${formatearMoneda(
          nuevoTotalCalculado
        )})]`;

    const observacionesActualizadas = nota.observaciones
      ? `${nota.observaciones} • ${notaTextoMotivo}`
      : notaTextoMotivo;

    onGuardarPreciosNota({
      notaId: nota.id,
      detallesActualizados: detallesCalculados,
      nuevoTotal: nuevoTotalCalculado,
      nuevoMontoPagado,
      nuevoEstatusPago,
      observacionesActualizadas,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[85] bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white border-2 border-amber-500 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabecera con X en la esquina superior derecha */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-amber-500 text-slate-950 shrink-0">
              <Pencil className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-400 block">
                EDICIÓN PROTEGIDA CON CONTRASEÑA DE AUTORIZACIÓN
              </span>
              <h3 className="text-base font-black leading-tight truncate">
                Editar Precios de {esCotizacion ? "Cotización" : "Nota"}{" "}
                {nota.folio} • {nota.nombreCliente}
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

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8F9FA]"
        >
          {/* Tarjeta de comparación de importes en tiempo real */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white border border-slate-300 rounded-xl p-3">
              <span className="text-[10px] font-extrabold uppercase text-slate-500 block">
                Total Original
              </span>
              <p className="text-lg font-black text-slate-800 mt-0.5">
                {formatearMoneda(nota.total)}
              </p>
            </div>

            <div className="bg-amber-50 border-2 border-amber-400 rounded-xl p-3">
              <span className="text-[10px] font-extrabold uppercase text-amber-900 block">
                Nuevo Total Calculado
              </span>
              <p className="text-lg font-black text-slate-950 mt-0.5">
                {formatearMoneda(nuevoTotalCalculado)}
              </p>
            </div>

            <div className="bg-white border border-slate-300 rounded-xl p-3 flex flex-col justify-between">
              <span className="text-[10px] font-extrabold uppercase text-slate-500 block">
                Diferencia / Ajuste
              </span>
              <p
                className={`text-base font-black mt-0.5 ${
                  diferenciaTotal < 0
                    ? "text-emerald-700"
                    : diferenciaTotal > 0
                    ? "text-blue-700"
                    : "text-slate-600"
                }`}
              >
                {diferenciaTotal > 0 ? "+" : ""}
                {formatearMoneda(diferenciaTotal)}
              </p>
            </div>
          </div>

          {/* Tabla editable de precios por partida */}
          <div className="bg-white border border-slate-300 rounded-xl overflow-hidden shadow-2xs">
            <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-300 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase text-slate-800">
                Partidas de la Nota ({nota.detalles.length}) — Modifica el
                Precio Unitario o el Subtotal
              </span>
              <button
                type="button"
                onClick={handleRestaurarPreciosOriginales}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-200 border border-slate-300 text-[11px] font-bold text-slate-700 transition"
              >
                <RotateCcw className="w-3 h-3" />
                Restaurar Precios Originales
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8F9FA] border-b border-slate-200 text-slate-600 uppercase font-extrabold">
                    <th className="py-2.5 px-3">Cant. / Unidad</th>
                    <th className="py-2.5 px-3">Material</th>
                    <th className="py-2.5 px-3 text-right">Precio Original</th>
                    <th className="py-2.5 px-3 text-right w-40">
                      Nuevo Precio Unit. ($)
                    </th>
                    <th className="py-2.5 px-3 text-right w-40">
                      Nuevo Subtotal ($)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {nota.detalles.map((det) => (
                    <tr key={det.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-black text-slate-900 whitespace-nowrap">
                        {det.cantidad} {det.unidadEtiqueta}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-bold text-slate-900">
                          {det.nombreProducto}
                        </p>
                        <span className="text-[10px] font-mono text-slate-500">
                          {det.codigoProducto}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-500 font-semibold">
                        {formatearMoneda(det.precioUnitario)} c/u
                        <span className="block text-[10px] text-slate-400">
                          Sub: {formatearMoneda(det.subtotal)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="relative">
                          <DollarSign className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={preciosUnitariosInput[det.id] ?? ""}
                            onChange={(e) =>
                              handleCambiarPrecioUnitario(det, e.target.value)
                            }
                            className="w-full pl-7 pr-2.5 py-1.5 rounded-lg border-2 border-slate-300 focus:border-blue-700 bg-white text-right font-black text-slate-900 focus:outline-none"
                          />
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="relative">
                          <DollarSign className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={subtotalesInput[det.id] ?? ""}
                            onChange={(e) =>
                              handleCambiarSubtotalPartida(det, e.target.value)
                            }
                            className="w-full pl-7 pr-2.5 py-1.5 rounded-lg border-2 border-amber-400 focus:border-amber-600 bg-amber-50/40 text-right font-black text-slate-900 focus:outline-none"
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Ajuste rápido de Total Global de la Nota */}
            <div className="px-4 py-3 bg-[#F8F9FA] border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-600">
                <strong className="text-slate-800">
                  ¿Deseas fijar un Total General cerrado para toda la nota?
                </strong>
                <span className="block text-[11px]">
                  Escribe el importe total deseado y presiona{" "}
                  <strong>Distribuir en Partidas</strong>.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative w-36">
                  <DollarSign className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={totalDirectoInput}
                    onChange={(e) => setTotalDirectoInput(e.target.value)}
                    className="w-full pl-7 pr-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-right text-xs font-black text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAplicarTotalGlobal}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
                >
                  Distribuir en Partidas
                </button>
              </div>
            </div>
          </div>

          {/* Motivo u observación opcional */}
          <div className="bg-white border border-slate-300 rounded-xl p-3.5">
            <label className="block text-xs font-extrabold uppercase text-slate-700 mb-1">
              Motivo del Ajuste de Precio (Opcional)
            </label>
            <input
              type="text"
              value={motivoAjuste}
              onChange={(e) => setMotivoAjuste(e.target.value)}
              placeholder="Ej. Precio especial de mayoreo autorizado por gerencia / ajuste en obra..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-[#F8F9FA] text-xs font-semibold text-slate-900 focus:bg-white focus:border-blue-700 focus:outline-none"
            />
          </div>

          {/* Contraseña de Autorización (La misma que para eliminar nota: 563078) */}
          <div className="bg-red-50/70 border-2 border-red-300 rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-700 shrink-0" />
              <label className="text-xs font-black uppercase text-red-900 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-red-700" />
                Contraseña de Autorización (Misma clave de eliminación) *
              </label>
            </div>
            <input
              ref={inputContrasenaRef}
              type="password"
              required
              value={contrasena}
              onChange={(e) => {
                setContrasena(e.target.value);
                if (errorContrasena) setErrorContrasena("");
              }}
              placeholder="Ingresa la contraseña de autorización..."
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-red-300 bg-white text-sm font-black tracking-widest text-slate-900 focus:border-red-600 focus:outline-none"
            />
            {errorContrasena && (
              <p className="text-xs font-bold text-red-700">
                {errorContrasena}
              </p>
            )}
          </div>

          {/* Botones de acción */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-300">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-green-700 hover:bg-green-800 text-white text-xs font-black shadow-md transition"
            >
              <CheckCircle2 className="w-4 h-4" />
              Autorizar y Guardar Nuevo Precio
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
