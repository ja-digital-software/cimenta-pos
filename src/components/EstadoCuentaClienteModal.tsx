"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  Printer,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  User,
  Hash,
  MapPin,
  Phone,
  FileText,
  Eye,
  Copy,
  Check,
  HandCoins,
  History,
  PlusCircle,
  Banknote,
  Trash2,
  GitMerge,
  Lock,
} from "lucide-react";
import {
  AbonoItem,
  ClienteItem,
  EstatusPago,
  MetodoPago,
  NotaRemisionItem,
} from "@/types/pos";
import { formatearMoneda } from "@/lib/storage";
import {
  DEFAULT_EMPRESA_CONFIG,
  EmpresaClienteConfig,
} from "@/config/app.config";
import {
  calcularEstadoCreditoCliente,
  esCotizacionNota,
  obtenerAbonadoNota,
  obtenerSaldoNota,
} from "@/lib/credito";
import { AlertaCreditoExcedidoModal } from "@/components/AlertaCreditoExcedidoModal";

interface EstadoCuentaClienteModalProps {
  abierto: boolean;
  notaInicial: NotaRemisionItem | null;
  clienteInicial?: ClienteItem | null;
  notas: NotaRemisionItem[];
  clientes: ClienteItem[];
  configEmpresa?: EmpresaClienteConfig;
  onClose: () => void;
  onSeleccionarNota: (nota: NotaRemisionItem) => void;
  onCambiarEstatusPago: (notaId: string, nuevoEstatus: EstatusPago) => void;
  onRegistrarAbono: (
    notaId: string,
    montoAbono: number,
    metodoPago: MetodoPago,
    referencia: string,
    observaciones: string
  ) => void;
  onSolicitarEditarPrecioNota?: (nota: NotaRemisionItem) => void;
  onSolicitarMergeNotasCliente?: (
    nombreCliente?: string,
    notaInicial?: NotaRemisionItem
  ) => void;
  onSolicitarEliminarNota?: (nota: NotaRemisionItem) => void;
  onSolicitarEliminarAbono?: (abono: AbonoItem) => void;
}

export function EstadoCuentaClienteModal({
  abierto,
  notaInicial,
  clienteInicial,
  notas,
  clientes,
  configEmpresa,
  onClose,
  onSeleccionarNota,
  onCambiarEstatusPago,
  onRegistrarAbono,
  onSolicitarEditarPrecioNota,
  onSolicitarMergeNotasCliente,
  onSolicitarEliminarNota,
  onSolicitarEliminarAbono,
}: EstadoCuentaClienteModalProps) {
  const empresaActual = configEmpresa || DEFAULT_EMPRESA_CONFIG;
  const [modoFiltro, setModoFiltro] = useState<"CLIENTE" | "REFERENCIA">(
    "CLIENTE"
  );
  const [clienteFiltro, setClienteFiltro] = useState<string>("");
  const [busquedaReferencia, setBusquedaReferencia] = useState<string>("");
  const [copiadoRef, setCopiadoRef] = useState(false);

  // Pestaña activa dentro del Estado de Cuenta: "NOTAS" o "ABONOS"
  const [pestanaActiva, setPestanaActiva] = useState<"NOTAS" | "ABONOS">(
    "NOTAS"
  );
  const [filtroFolioAbonos, setFiltroFolioAbonos] = useState<string>("TODOS");

  // Estado para el sub-modal de Registrar Abono a una Nota / Cuenta
  const [notaParaAbonarId, setNotaParaAbonarId] = useState<string | null>(null);
  const [montoAbonoInput, setMontoAbonoInput] = useState<string>("");
  const [metodoAbono, setMetodoAbono] = useState<MetodoPago>("EFECTIVO");
  const [referenciaAbono, setReferenciaAbono] = useState<string>("");
  const [observacionesAbono, setObservacionesAbono] = useState<string>("");
  const [alertaCreditoVisible, setAlertaCreditoVisible] = useState(false);

  useEffect(() => {
    setClienteFiltro("");
    setBusquedaReferencia("");
    setModoFiltro("CLIENTE");
    setNotaParaAbonarId(null);
    setFiltroFolioAbonos("TODOS");
  }, [abierto, notaInicial?.id, clienteInicial?.id]);

  // Sincronizar con el cliente de la nota o ficha desde la cual se abrió el Estado de Cuenta
  const nombreClienteActivo =
    clienteFiltro || clienteInicial?.nombre || notaInicial?.nombreCliente || "";

  const clienteObj = useMemo(() => {
    if (clienteFiltro) {
      return (
        clientes.find(
          (c) => c.nombre.toLowerCase() === clienteFiltro.toLowerCase()
        ) || null
      );
    }
    if (clienteInicial) {
      return (
        clientes.find((c) => c.id === clienteInicial.id) || clienteInicial
      );
    }
    return (
      clientes.find(
        (c) =>
          (notaInicial?.clienteId && c.id === notaInicial.clienteId) ||
          c.nombre.toLowerCase() === nombreClienteActivo.toLowerCase()
      ) || null
    );
  }, [clientes, clienteFiltro, clienteInicial, notaInicial, nombreClienteActivo]);

  // Excluir cotizaciones no confirmadas de todo el módulo de Estado de Cuenta
  const notasConfirmadas = useMemo(
    () => notas.filter((n) => !esCotizacionNota(n)),
    [notas]
  );

  const estadoCreditoCliente = useMemo(
    () => calcularEstadoCreditoCliente(clienteObj, notasConfirmadas),
    [clienteObj, notasConfirmadas]
  );

  // Al revisar el estado de cuenta de un cliente que supera su límite de crédito, hacer saltar alerta
  useEffect(() => {
    if (abierto && estadoCreditoCliente.excedeActual) {
      setAlertaCreditoVisible(true);
    } else {
      setAlertaCreditoVisible(false);
    }
  }, [abierto, clienteObj?.id, estadoCreditoCliente.excedeActual]);

  // Generar un Número de Referencia Único de Estado de Cuenta para el cliente
  const numeroReferenciaEstadoCuenta = useMemo(() => {
    const codCli = clienteObj?.codigoCliente?.replace("-", "") || "GRAL";
    const folioBase = notaInicial?.folio?.replace("-", "") || "NR000";
    return `REF-${codCli}-${folioBase}`;
  }, [clienteObj, notaInicial]);

  // Filtrar notas confirmadas por Cliente o por Número de Referencia (Folio, SPEI, QR, Obra, Ref Cuenta)
  const notasEstadoCuenta = useMemo(() => {
    if (modoFiltro === "REFERENCIA" && busquedaReferencia.trim()) {
      const q = busquedaReferencia.toLowerCase().trim();
      const directas = notasConfirmadas.filter((n) => {
        const cli = clientes.find(
          (c) =>
            c.id === n.clienteId ||
            c.nombre.toLowerCase() === n.nombreCliente.toLowerCase()
        );
        const codCli = cli?.codigoCliente?.replace("-", "") || "GRAL";
        const refCuenta = `REF-${codCli}-${n.folio.replace("-", "")}`;
        const coincideRefCuenta =
          refCuenta.toLowerCase().includes(q) ||
          `ref-${codCli.toLowerCase()}`.includes(q);
        const coincideFolio = n.folio.toLowerCase().includes(q);
        const coincideQr = n.codigoQrToken.toLowerCase().includes(q);
        const coincideCliente = n.nombreCliente.toLowerCase().includes(q);
        const coincideObra =
          n.direccionEntregaObra.toLowerCase().includes(q) ||
          (n.referenciaObra && n.referenciaObra.toLowerCase().includes(q));
        const coincideSpei = n.archivosAdjuntos.some(
          (a) =>
            (a.referenciaBancaria &&
              a.referenciaBancaria.toLowerCase().includes(q)) ||
            (a.descripcion && a.descripcion.toLowerCase().includes(q))
        );
        const coincideAbonoRef = (n.abonos || []).some(
          (ab) =>
            (ab.referencia && ab.referencia.toLowerCase().includes(q)) ||
            ab.folioAbono.toLowerCase().includes(q)
        );
        return (
          coincideRefCuenta ||
          coincideFolio ||
          coincideQr ||
          coincideCliente ||
          coincideObra ||
          coincideSpei ||
          coincideAbonoRef
        );
      });

      if (directas.length === 0) return [];
      const clientesEncontrados = new Set(
        directas.map((n) => n.nombreCliente.toLowerCase())
      );
      return notasConfirmadas.filter((n) =>
        clientesEncontrados.has(n.nombreCliente.toLowerCase())
      );
    }

    if (!nombreClienteActivo) return notasConfirmadas;
    return notasConfirmadas.filter(
      (n) =>
        n.nombreCliente.toLowerCase() === nombreClienteActivo.toLowerCase() ||
        (clienteObj?.id && n.clienteId === clienteObj.id) ||
        (!clienteFiltro &&
          notaInicial?.clienteId &&
          n.clienteId === notaInicial.clienteId &&
          n.nombreCliente === notaInicial.nombreCliente)
    );
  }, [
    notasConfirmadas,
    clientes,
    modoFiltro,
    busquedaReferencia,
    nombreClienteActivo,
    clienteObj,
    clienteFiltro,
    notaInicial,
  ]);

  // Totales del Estado de Cuenta incluyendo Abonos parciales
  const resumen = useMemo(() => {
    let totalCargos = 0;
    let totalAbonadoYValidado = 0;
    let totalEnRevision = 0;
    let saldoPendiente = 0;

    for (const n of notasEstadoCuenta) {
      totalCargos += n.total;
      const abonado = obtenerAbonadoNota(n);
      const restante = obtenerSaldoNota(n);
      totalAbonadoYValidado += abonado;

      if (n.estatusPago === "EN_REVISION") {
        totalEnRevision += restante;
      } else {
        saldoPendiente += restante;
      }
    }

    return {
      totalCargos,
      totalAbonadoYValidado,
      totalEnRevision,
      saldoPendiente,
      saldoPorLiquidar: saldoPendiente + totalEnRevision,
    };
  }, [notasEstadoCuenta]);

  // Lista consolidada de todos los abonos hechos a esta cuenta
  const historialAbonosCuenta = useMemo(() => {
    const lista: AbonoItem[] = [];
    for (const n of notasEstadoCuenta) {
      if (n.abonos && n.abonos.length > 0) {
        lista.push(...n.abonos);
      } else if (n.estatusPago === "PAGADO") {
        // Si la nota fue pagada de contado sin abono fraccionado, mostrar el registro de liquidación
        lista.push({
          id: `liq-${n.id}`,
          folioAbono: `LIQ-${n.folio.replace("NR-", "")}`,
          notaRemisionId: n.id,
          folioNota: n.folio,
          nombreCliente: n.nombreCliente,
          monto: n.total,
          metodoPago: n.metodoPago,
          referencia: "PAGO TOTAL DE NOTA",
          observaciones: "Liquidación completa de nota de remisión",
          operadorCajero: n.operadorCajero,
          fechaAbono: n.fechaValidacionPago || n.fechaEmision,
        });
      }
    }
    return lista.sort(
      (a, b) =>
        new Date(b.fechaAbono).getTime() - new Date(a.fechaAbono).getTime()
    );
  }, [notasEstadoCuenta]);

  const abonosFiltradosVista = useMemo(() => {
    if (filtroFolioAbonos === "TODOS") return historialAbonosCuenta;
    return historialAbonosCuenta.filter(
      (a) => a.folioNota === filtroFolioAbonos
    );
  }, [historialAbonosCuenta, filtroFolioAbonos]);

  const notaSeleccionadaParaAbono = useMemo(() => {
    if (!notaParaAbonarId) return null;
    return notas.find((n) => n.id === notaParaAbonarId) || null;
  }, [notas, notaParaAbonarId]);

  if (!abierto) return null;

  const abrirFormularioAbono = (notaObjetivo?: NotaRemisionItem) => {
    const candidata =
      notaObjetivo ||
      notasEstadoCuenta.find((n) => obtenerSaldoNota(n) > 0) ||
      notasEstadoCuenta[0];
    if (!candidata) return;

    const saldoRestante = obtenerSaldoNota(candidata);
    setNotaParaAbonarId(candidata.id);
    setMontoAbonoInput(
      saldoRestante > 0 ? String(Number((saldoRestante / 2).toFixed(2))) : "500"
    );
    setMetodoAbono("EFECTIVO");
    setReferenciaAbono("");
    setObservacionesAbono("");
  };

  const handleConfirmarAbono = (e: React.FormEvent) => {
    e.preventDefault();
    if (!notaSeleccionadaParaAbono) return;
    const monto = parseFloat(montoAbonoInput);
    if (isNaN(monto) || monto <= 0) return;

    onRegistrarAbono(
      notaSeleccionadaParaAbono.id,
      monto,
      metodoAbono,
      referenciaAbono.trim() || `ABONO-${Date.now().toString().slice(-5)}`,
      observacionesAbono.trim() ||
        `Abono a cuenta aplicado a nota ${notaSeleccionadaParaAbono.folio}`
    );

    setNotaParaAbonarId(null);
    setMontoAbonoInput("");
    setReferenciaAbono("");
    setObservacionesAbono("");
  };

  const handleCopiarReferencia = (texto: string) => {
    navigator.clipboard?.writeText(texto).catch(() => {});
    setCopiadoRef(true);
    setTimeout(() => setCopiadoRef(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-[60] bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-3 print:static print:bg-white print:p-0">
      {/* Modal Ampliado (max-w-[96vw] 2xl:max-w-[1460px] h-[95vh]) para visualizar la lista de notas completa */}
      <div className="bg-white border border-slate-300 rounded-xl shadow-2xl w-full max-w-[96vw] 2xl:max-w-[1460px] h-[95vh] max-h-[95vh] flex flex-col overflow-hidden print:max-h-none print:h-auto print:border-0 print:shadow-none print:block">
        {/* =============================================================== */}
        {/* BARRA SUPERIOR FIJA                                             */}
        {/* =============================================================== */}
        <div className="bg-slate-900 text-white px-5 py-3 flex items-start justify-between gap-3 shrink-0 print:hidden">
          <div className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="px-2.5 py-1 rounded bg-blue-600 text-xs font-black uppercase tracking-wider shrink-0">
                Estado de Cuenta
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-black leading-tight truncate">
                  {nombreClienteActivo || "Consulta por Cliente / Referencia"}
                </h2>
                <p className="text-xs text-slate-300 truncate">
                  Referencia de Cuenta:{" "}
                  <strong className="text-amber-400 font-mono">
                    {numeroReferenciaEstadoCuenta}
                  </strong>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 ml-auto">
              {/* Botón Principal para Registrar Abono a la Cuenta */}
              <button
                type="button"
                onClick={() => abrirFormularioAbono()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition shadow-2xs"
              >
                <HandCoins className="w-4 h-4" />
                + Abonar a Cuenta
              </button>

              {onSolicitarMergeNotasCliente && (
                <button
                  type="button"
                  onClick={() =>
                    onSolicitarMergeNotasCliente(
                      nombreClienteActivo,
                      notasEstadoCuenta[0] || notaInicial || undefined
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black transition shadow-2xs"
                  title="Fusionar 2 o más notas de este cliente en una sola nota (Merge)"
                >
                  <GitMerge className="w-4 h-4" />
                  Fusionar Notas (Merge)
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  handleCopiarReferencia(numeroReferenciaEstadoCuenta)
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 transition"
                title="Copiar Número de Referencia"
              >
                {copiadoRef ? (
                  <>
                    <Check className="w-4 h-4 text-green-400" />
                    Ref. Copiada
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-amber-400" />
                    Ref: {numeroReferenciaEstadoCuenta}
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-green-700 hover:bg-green-800 text-white text-xs font-bold transition"
              >
                <Printer className="w-4 h-4" />
                Imprimir / Exportar PDF
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white shrink-0 transition"
            title="Cerrar (Esc)"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* =============================================================== */}
        {/* BARRA DE PESTAÑAS (Notas vs Historial de Abonos) Y FILTROS      */}
        {/* =============================================================== */}
        <div className="bg-[#F8F9FA] border-b border-slate-300 px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0 print:hidden">
          {/* Pestañas: 1. Notas de Remisión | 2. Detalles de Abonos */}
          <div className="flex items-center gap-2">
            <div className="bg-slate-200 p-1 rounded-xl flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPestanaActiva("NOTAS")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-black transition ${
                  pestanaActiva === "NOTAS"
                    ? "bg-slate-900 text-white shadow-2xs"
                    : "text-slate-700 hover:text-slate-900"
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                Notas de Remisión ({notasEstadoCuenta.length})
              </button>

              <button
                type="button"
                onClick={() => {
                  setPestanaActiva("ABONOS");
                  setFiltroFolioAbonos("TODOS");
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-black transition ${
                  pestanaActiva === "ABONOS"
                    ? "bg-blue-700 text-white shadow-2xs"
                    : "text-slate-700 hover:text-slate-900"
                }`}
              >
                <History className="w-3.5 h-3.5" />
                Detalles de Abonos Realizados ({historialAbonosCuenta.length})
              </button>
            </div>

            {/* Selector Cliente vs Referencia */}
            <div className="hidden lg:flex items-center gap-1 ml-2">
              <button
                type="button"
                onClick={() => setModoFiltro("CLIENTE")}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                  modoFiltro === "CLIENTE"
                    ? "bg-white text-slate-900 border-slate-400 shadow-2xs"
                    : "bg-transparent text-slate-600 border-transparent hover:bg-slate-200/60"
                }`}
              >
                <User className="w-3.5 h-3.5" />
                Por Cliente
              </button>
              <button
                type="button"
                onClick={() => setModoFiltro("REFERENCIA")}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                  modoFiltro === "REFERENCIA"
                    ? "bg-white text-slate-900 border-slate-400 shadow-2xs"
                    : "bg-transparent text-slate-600 border-transparent hover:bg-slate-200/60"
                }`}
              >
                <Hash className="w-3.5 h-3.5" />
                Por Referencia / SPEI
              </button>
            </div>
          </div>

          {/* Buscador derecho */}
          <div className="flex-1 min-w-[240px] max-w-md">
            {modoFiltro === "CLIENTE" ? (
              <select
                value={nombreClienteActivo}
                onChange={(e) => setClienteFiltro(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
              >
                {Array.from(
                  new Set([
                    ...clientes.map((c) => c.nombre),
                    ...notasConfirmadas.map((n) => n.nombreCliente),
                  ])
                ).map((nom) => (
                  <option key={nom} value={nom}>
                    Cliente: {nom}
                  </option>
                ))}
              </select>
            ) : (
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={busquedaReferencia}
                  onChange={(e) => setBusquedaReferencia(e.target.value)}
                  placeholder="Buscar por Ref. SPEI, Folio (NR-1042), Folio Abono (AB-001)..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
                />
              </div>
            )}
          </div>
        </div>

        {/* =============================================================== */}
        {/* CUERPO PRINCIPAL CON SCROLL AMPLIO                              */}
        {/* =============================================================== */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-[#F8F9FA] print:overflow-visible print:bg-white">
          <div className="bg-white border border-slate-300 rounded-xl p-5 shadow-2xs space-y-4">
            {/* Alerta Permanente cuando el cliente sobrepasa su Límite de Crédito */}
            {estadoCreditoCliente.excedeActual && (
              <div className="p-3.5 rounded-xl bg-red-50 border-2 border-red-500 text-red-950 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-xs">
                  <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-black uppercase text-red-800">
                      Alerta: Límite de Crédito Excedido
                    </p>
                    <p className="font-semibold">
                      Saldo pendiente actual (
                      <strong>
                        {formatearMoneda(
                          estadoCreditoCliente.saldoPendienteActual
                        )}
                      </strong>
                      ) rebasa el límite autorizado de{" "}
                      <strong>
                        {formatearMoneda(estadoCreditoCliente.limiteCredito)}
                      </strong>{" "}
                      por{" "}
                      <strong className="text-red-700 underline">
                        {formatearMoneda(estadoCreditoCliente.excedenteActual)}
                      </strong>
                      .
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-red-600 text-white text-[11px] font-black uppercase">
                  Excedido +{formatearMoneda(estadoCreditoCliente.excedenteActual)}
                </span>
              </div>
            )}

            {/* Encabezado Compacto + Tarjetas de Resumen en una sola franja */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-center border-b border-slate-200 pb-4">
              <div className="xl:col-span-5">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-blue-700 block">
                  {empresaActual.nombreEmpresa} • ESTADO DE CUENTA Y CONTROL DE
                  ABONOS
                </span>
                <h3 className="text-lg font-black text-slate-900 leading-snug">
                  {nombreClienteActivo}
                </h3>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 mt-1">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                    {clienteObj?.direccionObraDefault ||
                      notaInicial?.direccionEntregaObra ||
                      "Entrega en Patio / Mostrador"}
                  </span>
                  {clienteObj?.telefono && (
                    <span className="flex items-center gap-1">
                      <Phone className="w-3 h-3 text-slate-500" />
                      {clienteObj.telefono}
                    </span>
                  )}
                </div>
                {estadoCreditoCliente.tieneLimite && (
                  <p className="text-[11px] font-bold text-slate-700 mt-1.5">
                    Límite autorizado:{" "}
                    <strong>
                      {formatearMoneda(estadoCreditoCliente.limiteCredito)}
                    </strong>{" "}
                    •{" "}
                    {estadoCreditoCliente.excedeActual ? (
                      <span className="text-red-700 font-black">
                        Excedente:{" "}
                        {formatearMoneda(estadoCreditoCliente.excedenteActual)}
                      </span>
                    ) : (
                      <span className="text-emerald-700 font-extrabold">
                        Disponible:{" "}
                        {formatearMoneda(
                          estadoCreditoCliente.creditoDisponible
                        )}
                      </span>
                    )}
                  </p>
                )}
              </div>

              {/* 4 Indicadores Financieros Compactos */}
              <div className="xl:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bg-[#F8F9FA] border border-slate-300 rounded-xl px-3 py-2.5">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 block">
                    Total en Notas ({notasEstadoCuenta.length})
                  </span>
                  <p className="text-base font-black text-slate-900 mt-0.5">
                    {formatearMoneda(resumen.totalCargos)}
                  </p>
                </div>

                <div className="bg-green-50 border border-green-300 rounded-xl px-3 py-2.5">
                  <span className="text-[10px] font-extrabold uppercase text-green-800 block">
                    Total Abonado / Pagado
                  </span>
                  <p className="text-base font-black text-green-900 mt-0.5">
                    {formatearMoneda(resumen.totalAbonadoYValidado)}
                  </p>
                </div>

                <div className="bg-amber-50 border border-amber-300 rounded-xl px-3 py-2.5">
                  <span className="text-[10px] font-extrabold uppercase text-amber-900 block">
                    En Revisión SPEI
                  </span>
                  <p className="text-base font-black text-amber-950 mt-0.5">
                    {formatearMoneda(resumen.totalEnRevision)}
                  </p>
                </div>

                <div className="bg-slate-900 text-white rounded-xl px-3 py-2.5">
                  <span className="text-[10px] font-extrabold uppercase text-amber-400 block">
                    Saldo Restante
                  </span>
                  <p className="text-base font-black text-white mt-0.5">
                    {formatearMoneda(resumen.saldoPorLiquidar)}
                  </p>
                </div>
              </div>
            </div>

            {/* =========================================================== */}
            {/* SUB-FORMULARIO INTERACTIVO PARA REGISTRAR ABONO             */}
            {/* =========================================================== */}
            {notaSeleccionadaParaAbono && (
              <form
                onSubmit={handleConfirmarAbono}
                className="bg-amber-50/90 border-2 border-amber-500 rounded-xl p-4 space-y-3 print:hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-amber-500 text-slate-950">
                      <HandCoins className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-slate-900">
                        Registrar Abono a Cuenta • Nota{" "}
                        {notaSeleccionadaParaAbono.folio}
                      </h4>
                      <p className="text-xs text-slate-700">
                        Importe Nota:{" "}
                        <strong>
                          {formatearMoneda(notaSeleccionadaParaAbono.total)}
                        </strong>{" "}
                        • Abonado:{" "}
                        <strong className="text-green-800">
                          {formatearMoneda(
                            obtenerAbonadoNota(notaSeleccionadaParaAbono)
                          )}
                        </strong>{" "}
                        • Saldo Restante:{" "}
                        <strong className="text-red-700">
                          {formatearMoneda(
                            obtenerSaldoNota(notaSeleccionadaParaAbono)
                          )}
                        </strong>
                      </p>
                    </div>
                  </div>

                  {/* Botones rápidos de monto de abono */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-bold text-slate-700">
                      Abono rápido:
                    </span>
                    {[0.25, 0.5, 1].map((frac) => {
                      const rest = obtenerSaldoNota(notaSeleccionadaParaAbono);
                      const sugerido = Number((rest * frac).toFixed(2));
                      if (sugerido <= 0) return null;
                      return (
                        <button
                          key={frac}
                          type="button"
                          onClick={() => setMontoAbonoInput(String(sugerido))}
                          className="px-2.5 py-1 rounded-md bg-white hover:bg-amber-100 border border-amber-400 font-bold text-slate-900"
                        >
                          {frac === 1
                            ? `Liquidar Restante (${formatearMoneda(sugerido)})`
                            : `${frac * 100}% (${formatearMoneda(sugerido)})`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                      Nota a Aplicar Abono
                    </label>
                    <select
                      value={notaSeleccionadaParaAbono.id}
                      onChange={(e) => {
                        const encontrada = notasEstadoCuenta.find(
                          (n) => n.id === e.target.value
                        );
                        if (encontrada) abrirFormularioAbono(encontrada);
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900"
                    >
                      {notasEstadoCuenta.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.folio} (Saldo: {formatearMoneda(obtenerSaldoNota(n))}
                          )
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                      Monto a Abonar (MXN) *
                    </label>
                    <input
                      type="number"
                      required
                      step="0.01"
                      min="1"
                      max={Math.max(
                        1,
                        obtenerSaldoNota(notaSeleccionadaParaAbono)
                      )}
                      value={montoAbonoInput}
                      onChange={(e) => setMontoAbonoInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border-2 border-amber-500 bg-white text-sm font-black text-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                      Método de Pago
                    </label>
                    <select
                      value={metodoAbono}
                      onChange={(e) =>
                        setMetodoAbono(e.target.value as MetodoPago)
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900"
                    >
                      <option value="EFECTIVO">Efectivo en Caja</option>
                      <option value="TRANSFERENCIA">Transferencia SPEI</option>
                      <option value="TARJETA">Tarjeta Débito / Crédito</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                      Referencia / Folio Recibo
                    </label>
                    <input
                      type="text"
                      value={referenciaAbono}
                      onChange={(e) => setReferenciaAbono(e.target.value)}
                      placeholder="Ej. SPEI-8821 o Recibo #12"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                      Observación del Abono
                    </label>
                    <input
                      type="text"
                      value={observacionesAbono}
                      onChange={(e) => setObservacionesAbono(e.target.value)}
                      placeholder="Ej. Entregó Mtro. Jorge en patio"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setNotaParaAbonarId(null)}
                    className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-green-700 hover:bg-green-800 text-white text-xs font-black transition shadow-xs"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Confirmar y Guardar Abono
                  </button>
                </div>
              </form>
            )}

            {/* =========================================================== */}
            {/* PESTAÑA 1: TABLA COMPLETA DE NOTAS DE REMISIÓN Y SALDOS      */}
            {/* =========================================================== */}
            {pestanaActiva === "NOTAS" && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-blue-700" />
                    Relación Completa de Notas de Remisión ({notasEstadoCuenta.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => setPestanaActiva("ABONOS")}
                    className="text-xs font-bold text-blue-700 hover:underline flex items-center gap-1 print:hidden"
                  >
                    <History className="w-3.5 h-3.5" />
                    Ver historial detallado de los {historialAbonosCuenta.length}{" "}
                    abonos →
                  </button>
                </div>

                <div className="overflow-x-auto border border-slate-300 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F8F9FA] border-b border-slate-300 text-slate-600 uppercase font-extrabold">
                        <th className="py-2.5 px-3">Folio / Fecha</th>
                        <th className="py-2.5 px-3">
                          Núm. Referencia / SPEI / Obra
                        </th>
                        <th className="py-2.5 px-3">Materiales Suministrados</th>
                        <th className="py-2.5 px-3">Estatus Pago</th>
                        <th className="py-2.5 px-3 text-right">Importe Nota</th>
                        <th className="py-2.5 px-3 text-right">Abonado</th>
                        <th className="py-2.5 px-3 text-right">
                          Saldo Restante
                        </th>
                        <th className="py-2.5 px-3 text-right print:hidden">
                          Acciones (Abonar / Liquidar / Ver)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {notasEstadoCuenta.map((n) => {
                        const esNotaActual = notaInicial?.id === n.id;
                        const refBancaria =
                          n.archivosAdjuntos.find((a) => a.referenciaBancaria)
                            ?.referenciaBancaria || null;
                        const abonadoNota = obtenerAbonadoNota(n);
                        const saldoNota = obtenerSaldoNota(n);
                        const numAbonos = (n.abonos || []).length;

                        return (
                          <tr
                            key={n.id}
                            className={
                              esNotaActual
                                ? "bg-blue-50/60"
                                : "hover:bg-slate-50"
                            }
                          >
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-1.5">
                                <span className="font-black text-slate-900 text-sm">
                                  {n.folio}
                                </span>
                                {esNotaActual && (
                                  <span className="px-1.5 py-0.5 rounded bg-blue-700 text-white text-[9px] font-bold uppercase">
                                    Actual
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-slate-500 block">
                                {new Date(n.fechaEmision).toLocaleDateString(
                                  "es-MX",
                                  {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                  }
                                )}
                              </span>
                            </td>

                            <td className="py-3 px-3">
                              <p className="font-mono font-bold text-slate-800 text-[11px]">
                                Ref QR: {n.codigoQrToken}
                              </p>
                              {refBancaria && (
                                <span className="inline-block mt-0.5 px-2 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-950 font-mono font-bold text-[10px]">
                                  SPEI: {refBancaria}
                                </span>
                              )}
                              <p className="text-[11px] text-slate-500 truncate max-w-[240px] mt-0.5">
                                {n.direccionEntregaObra}
                              </p>
                            </td>

                            <td className="py-3 px-3">
                              <div className="space-y-0.5">
                                {n.detalles.map((d) => (
                                  <p key={d.id} className="text-slate-800">
                                    <strong>
                                      {d.cantidad} {d.unidadEtiqueta}
                                    </strong>{" "}
                                    — {d.nombreProducto}
                                  </p>
                                ))}
                              </div>
                            </td>

                            <td className="py-3 px-3">
                              {saldoNota === 0 || n.estatusPago === "PAGADO" ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-100 text-green-800 border border-green-300 font-bold text-[10px]">
                                  <CheckCircle2 className="w-3 h-3" />
                                  PAGADO
                                </span>
                              ) : n.estatusPago === "EN_REVISION" ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 border border-amber-400 font-bold text-[10px]">
                                  <AlertTriangle className="w-3 h-3" />
                                  EN REVISIÓN
                                </span>
                              ) : abonadoNota > 0 ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-100 text-blue-900 border border-blue-300 font-bold text-[10px]">
                                  <HandCoins className="w-3 h-3" />
                                  CON ABONO ({numAbonos})
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 font-bold text-[10px]">
                                  <Clock className="w-3 h-3" />
                                  PENDIENTE
                                </span>
                              )}
                            </td>

                            <td className="py-3 px-3 text-right font-bold text-slate-900">
                              {formatearMoneda(n.total)}
                            </td>

                            <td className="py-3 px-3 text-right font-bold text-green-800">
                              {formatearMoneda(abonadoNota)}
                              {numAbonos > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFiltroFolioAbonos(n.folio);
                                    setPestanaActiva("ABONOS");
                                  }}
                                  className="block ml-auto text-[10px] text-blue-700 hover:underline print:hidden"
                                >
                                  Ver {numAbonos} abono(s)
                                </button>
                              )}
                            </td>

                            <td className="py-3 px-3 text-right font-black">
                              <span
                                className={
                                  saldoNota > 0
                                    ? "text-red-700"
                                    : "text-green-700"
                                }
                              >
                                {formatearMoneda(saldoNota)}
                              </span>
                            </td>

                            <td className="py-3 px-3 text-right print:hidden">
                              <div className="inline-flex flex-wrap items-center justify-end gap-1">
                                {saldoNota > 0 && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => abrirFormularioAbono(n)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] transition"
                                      title="Registrar un abono parcial a esta nota"
                                    >
                                      <PlusCircle className="w-3.5 h-3.5" />
                                      Abonar
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        onRegistrarAbono(
                                          n.id,
                                          saldoNota,
                                          n.metodoPago || "EFECTIVO",
                                          `LIQ-${n.folio}`,
                                          `Liquidación total del saldo restante de ${n.folio}`
                                        )
                                      }
                                      className="px-2.5 py-1.5 rounded-lg bg-green-700 hover:bg-green-800 text-white font-bold text-[11px] transition"
                                      title="Liquidar el 100% del saldo restante"
                                    >
                                      Liquidar
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSeleccionarNota(n);
                                    onClose();
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-bold text-[11px] transition"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  Nota
                                </button>
                                {onSolicitarEditarPrecioNota && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onSolicitarEditarPrecioNota(n)
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-[11px] transition"
                                    title="Editar precio de esta nota (Requiere contraseña)"
                                  >
                                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                                    Editar Precio
                                  </button>
                                )}
                                {onSolicitarEliminarNota && (
                                  <button
                                    type="button"
                                    onClick={() => onSolicitarEliminarNota(n)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-[11px] transition"
                                    title="Eliminar Nota de Remisión (Requiere contraseña)"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Eliminar
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* =========================================================== */}
            {/* PESTAÑA 2: DETALLES E HISTORIAL DE ABONOS REALIZADOS        */}
            {/* =========================================================== */}
            {pestanaActiva === "ABONOS" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <History className="w-4 h-4 text-blue-700" />
                      Historial Detallado de Abonos y Pagos Recibidos (
                      {abonosFiltradosVista.length})
                    </h4>

                    {filtroFolioAbonos !== "TODOS" && (
                      <button
                        type="button"
                        onClick={() => setFiltroFolioAbonos("TODOS")}
                        className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-900 text-[11px] font-bold"
                      >
                        Mostrando solo {filtroFolioAbonos} ✕ (Ver todos)
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={filtroFolioAbonos}
                      onChange={(e) => setFiltroFolioAbonos(e.target.value)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                    >
                      <option value="TODOS">Todas las notas del cliente</option>
                      {notasEstadoCuenta.map((n) => (
                        <option key={n.id} value={n.folio}>
                          Filtrar por Nota {n.folio}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => abrirFormularioAbono()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      + Nuevo Abono
                    </button>
                  </div>
                </div>

                {abonosFiltradosVista.length === 0 ? (
                  <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center bg-[#F8F9FA]">
                    <Banknote className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                    <p className="text-xs font-bold text-slate-700">
                      Aún no se han registrado abonos para este filtro
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Haz clic en <strong>+ Abonar a Cuenta</strong> para
                      registrar un pago parcial o anticipo.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-slate-300 rounded-xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F8F9FA] border-b border-slate-300 text-slate-600 uppercase font-extrabold">
                          <th className="py-2.5 px-3">Folio Abono</th>
                          <th className="py-2.5 px-3">Fecha y Hora</th>
                          <th className="py-2.5 px-3">Nota Aplicada</th>
                          <th className="py-2.5 px-3">Método de Pago</th>
                          <th className="py-2.5 px-3">Referencia / Recibo</th>
                          <th className="py-2.5 px-3">
                            Concepto / Observaciones
                          </th>
                          <th className="py-2.5 px-3">Recibido Por</th>
                          <th className="py-2.5 px-3 text-right">
                            Monto Abonado
                          </th>
                          {onSolicitarEliminarAbono && (
                            <th className="py-2.5 px-3 text-right print:hidden">
                              Acciones
                            </th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {abonosFiltradosVista.map((ab) => (
                          <tr key={ab.id} className="hover:bg-slate-50">
                            <td className="py-3 px-3 font-mono font-black text-blue-800">
                              {ab.folioAbono}
                            </td>
                            <td className="py-3 px-3 text-slate-700">
                              {new Date(ab.fechaAbono).toLocaleString("es-MX", {
                                dateStyle: "medium",
                                timeStyle: "short",
                              })}
                            </td>
                            <td className="py-3 px-3">
                              <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-bold text-[11px]">
                                {ab.folioNota}
                              </span>
                            </td>
                            <td className="py-3 px-3 font-bold text-slate-800">
                              {ab.metodoPago}
                            </td>
                            <td className="py-3 px-3 font-mono text-slate-700">
                              {ab.referencia || "—"}
                            </td>
                            <td className="py-3 px-3 text-slate-600">
                              {ab.observaciones || "Abono a cuenta"}
                            </td>
                            <td className="py-3 px-3 text-slate-600">
                              {ab.operadorCajero}
                            </td>
                            <td className="py-3 px-3 text-right font-black text-sm text-green-700">
                              +{formatearMoneda(ab.monto)}
                            </td>
                            {onSolicitarEliminarAbono && (
                              <td className="py-3 px-3 text-right print:hidden">
                                <button
                                  type="button"
                                  onClick={() => onSolicitarEliminarAbono(ab)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-[11px] transition"
                                  title="Eliminar este abono de pago (Requiere contraseña)"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Eliminar Abono
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Pie Bancario con Referencia para Liquidación */}
            <div className="bg-[#F8F9FA] border border-slate-300 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="space-y-0.5">
                <p className="font-black text-slate-900 uppercase">
                  Datos para Abono o Liquidación por Transferencia SPEI
                </p>
                <p className="text-slate-700 mt-0.5">
                  Banco: <strong>{empresaActual.bancoNombre}</strong>
                  {empresaActual.bancoTitular ? (
                    <>
                      {" "}
                      • Titular:{" "}
                      <strong>{empresaActual.bancoTitular}</strong>
                    </>
                  ) : null}
                  {empresaActual.bancoCuenta ? (
                    <>
                      {" "}
                      • Cuenta:{" "}
                      <strong className="font-mono">
                        {empresaActual.bancoCuenta}
                      </strong>
                    </>
                  ) : null}
                  {empresaActual.bancoClabe ? (
                    <>
                      {" "}
                      • CLABE:{" "}
                      <strong className="font-mono">
                        {empresaActual.bancoClabe}
                      </strong>
                    </>
                  ) : null}{" "}
                  • Concepto / Referencia:{" "}
                  <strong className="font-mono text-blue-800">
                    {numeroReferenciaEstadoCuenta}
                  </strong>
                </p>
                {empresaActual.bancoInstrucciones && (
                  <p className="text-[11px] text-slate-500">
                    {empresaActual.bancoInstrucciones}
                  </p>
                )}
              </div>
              <div className="text-right">
                <span className="text-slate-500 block">
                  Saldo Pendiente por Liquidar:
                </span>
                <span className="text-lg font-black text-slate-900">
                  {formatearMoneda(resumen.saldoPorLiquidar)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Alerta Emergente al revisar Estado de Cuenta con Límite de Crédito Excedido */}
      <AlertaCreditoExcedidoModal
        abierto={alertaCreditoVisible}
        modo="ESTADO_CUENTA"
        cliente={clienteObj}
        estadoCredito={estadoCreditoCliente}
        onCerrar={() => setAlertaCreditoVisible(false)}
      />
    </div>
  );
}
