"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  User,
  Building2,
  Phone,
  Mail,
  MapPin,
  FileText,
  Pencil,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  FileSpreadsheet,
  CreditCard,
  Save,
  RotateCcw,
} from "lucide-react";
import { ClienteItem, NotaRemisionItem } from "@/types/pos";
import { formatearMoneda } from "@/lib/storage";
import {
  calcularEstadoCreditoCliente,
  notaPerteneceACliente,
  obtenerSaldoNota,
} from "@/lib/credito";

interface ClienteDetalleModalProps {
  cliente: ClienteItem | null;
  notas: NotaRemisionItem[];
  onClose: () => void;
  onActualizarCliente: (clienteActualizado: ClienteItem) => void;
  onSeleccionarClienteEnPos: (clienteId: string) => void;
  onAbrirEstadoCuentaCliente?: (cliente: ClienteItem) => void;
}

export function ClienteDetalleModal({
  cliente,
  notas,
  onClose,
  onActualizarCliente,
  onSeleccionarClienteEnPos,
  onAbrirEstadoCuentaCliente,
}: ClienteDetalleModalProps) {
  const [editando, setEditando] = useState(false);
  const [nombre, setNombre] = useState("");
  const [rfc, setRfc] = useState("");
  const [telefono, setTelefono] = useState("");
  const [email, setEmail] = useState("");
  const [direccionObraDefault, setDireccionObraDefault] = useState("");
  const [contactoObra, setContactoObra] = useState("");
  const [limiteCredito, setLimiteCredito] = useState("0");
  const [errorEdicion, setErrorEdicion] = useState("");
  const [guardadoReciente, setGuardadoReciente] = useState(false);

  useEffect(() => {
    if (cliente) {
      setEditando(false);
      setNombre(cliente.nombre || "");
      setRfc(cliente.rfc || "");
      setTelefono(cliente.telefono || "");
      setEmail(cliente.email || "");
      setDireccionObraDefault(cliente.direccionObraDefault || "");
      setContactoObra(cliente.contactoObra || "");
      setLimiteCredito(String(cliente.limiteCredito ?? 0));
      setErrorEdicion("");
      setGuardadoReciente(false);
    }
  }, [cliente]);

  const estadoCredito = useMemo(
    () => calcularEstadoCreditoCliente(cliente, notas),
    [cliente, notas]
  );

  const notasCliente = useMemo(() => {
    if (!cliente) return [];
    return notas
      .filter((n) => notaPerteneceACliente(n, cliente))
      .sort(
        (a, b) =>
          new Date(b.fechaEmision).getTime() -
          new Date(a.fechaEmision).getTime()
      );
  }, [cliente, notas]);

  if (!cliente) return null;

  const esMostrador = cliente.id === "cli-mostrador";
  const barraPorcentaje = Math.min(100, Math.max(0, estadoCredito.porcentajeUso));

  const handleGuardarEdicion = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorEdicion("");

    if (!nombre.trim()) {
      setErrorEdicion("El nombre o razón social del cliente es obligatorio.");
      return;
    }

    const limiteNum = Number(limiteCredito);
    if (isNaN(limiteNum) || limiteNum < 0) {
      setErrorEdicion("El límite de crédito debe ser una cantidad mayor o igual a 0.");
      return;
    }

    const actualizado: ClienteItem = {
      ...cliente,
      nombre: nombre.trim(),
      rfc: rfc.trim().toUpperCase() || undefined,
      telefono: telefono.trim() || undefined,
      email: email.trim() || undefined,
      direccionObraDefault:
        direccionObraDefault.trim() || "Entrega en Patio / Mostrador",
      contactoObra: contactoObra.trim() || undefined,
      limiteCredito: Number(limiteNum.toFixed(2)),
      saldoPendiente: estadoCredito.saldoPendienteActual,
    };

    onActualizarCliente(actualizado);
    setEditando(false);
    setGuardadoReciente(true);
    setTimeout(() => setGuardadoReciente(false), 3000);
  };

  const handleCancelarEdicion = () => {
    setNombre(cliente.nombre || "");
    setRfc(cliente.rfc || "");
    setTelefono(cliente.telefono || "");
    setEmail(cliente.email || "");
    setDireccionObraDefault(cliente.direccionObraDefault || "");
    setContactoObra(cliente.contactoObra || "");
    setLimiteCredito(String(cliente.limiteCredito ?? 0));
    setErrorEdicion("");
    setEditando(false);
  };

  return (
    <div className="fixed inset-0 z-[55] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white border border-slate-300 rounded-xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabecera de la Ficha del Cliente */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-blue-700 text-white flex items-center justify-center font-black text-base shrink-0">
              {esMostrador ? (
                <User className="w-5 h-5" />
              ) : (
                cliente.nombre.trim().slice(0, 2).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[10px] font-bold text-amber-400">
                  {cliente.codigoCliente}
                </span>
                {estadoCredito.excedeActual ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black uppercase animate-pulse">
                    <AlertTriangle className="w-3 h-3" />
                    Crédito Excedido
                  </span>
                ) : estadoCredito.tieneLimite ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-900/90 border border-emerald-600 text-emerald-200 text-[10px] font-bold">
                    <ShieldCheck className="w-3 h-3 text-emerald-400" />
                    Crédito al Corriente
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[10px] font-bold">
                    Contado / Sin Límite Asignado
                  </span>
                )}
              </div>
              <h3 className="text-base sm:text-lg font-black text-white truncate mt-1">
                {cliente.nombre}
              </h3>
              <p className="text-xs text-slate-300 truncate">
                Ficha completa del cliente •{" "}
                {editando ? "Modo Edición" : "Consulta y Control de Crédito"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 shrink-0"
            title="Cerrar ficha"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenido con Scroll */}
        <div className="flex-1 overflow-y-auto p-5 bg-[#F8F9FA] space-y-4">
          {guardadoReciente && (
            <div className="p-3 rounded-xl bg-green-100 border border-green-400 text-green-950 text-xs font-extrabold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-700 shrink-0" />
              Datos del cliente actualizados correctamente.
            </div>
          )}

          {/* ALERTA DE CRÉDITO EXCEDIDO EN FICHA */}
          {estadoCredito.excedeActual && (
            <div className="p-3.5 rounded-xl bg-red-50 border-2 border-red-500 text-red-950 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="text-xs space-y-0.5">
                <p className="font-black uppercase text-red-800">
                  Alerta: Límite de Crédito Excedido
                </p>
                <p className="font-semibold">
                  El saldo pendiente actual (
                  <strong>
                    {formatearMoneda(estadoCredito.saldoPendienteActual)}
                  </strong>
                  ) supera su límite autorizado de{" "}
                  <strong>{formatearMoneda(estadoCredito.limiteCredito)}</strong>{" "}
                  por un excedente de{" "}
                  <strong className="text-red-700 underline">
                    {formatearMoneda(estadoCredito.excedenteActual)}
                  </strong>
                  .
                </p>
              </div>
            </div>
          )}

          {/* Resumen de Crédito y Saldos en Tiempo Real */}
          <div className="bg-white border border-slate-300 rounded-xl p-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-blue-700" />
                Línea de Crédito y Saldo en Notas
              </span>
              <span className="text-[11px] font-bold text-slate-500">
                {estadoCredito.cantidadNotas} nota(s) •{" "}
                {estadoCredito.cantidadNotasConSaldo} con saldo pendiente
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="bg-[#F8F9FA] border border-slate-300 rounded-lg p-3">
                <span className="text-[10px] font-extrabold uppercase text-slate-500 block">
                  Límite Autorizado
                </span>
                <p className="text-base font-black text-slate-900 mt-0.5">
                  {formatearMoneda(estadoCredito.limiteCredito)}
                </p>
              </div>

              <div
                className={`border rounded-lg p-3 ${
                  estadoCredito.excedeActual
                    ? "bg-red-50 border-red-400"
                    : estadoCredito.saldoPendienteActual > 0
                    ? "bg-amber-50 border-amber-300"
                    : "bg-[#F8F9FA] border-slate-300"
                }`}
              >
                <span className="text-[10px] font-extrabold uppercase text-slate-600 block">
                  Saldo Pendiente Real
                </span>
                <p
                  className={`text-base font-black mt-0.5 ${
                    estadoCredito.excedeActual
                      ? "text-red-800"
                      : "text-slate-900"
                  }`}
                >
                  {formatearMoneda(estadoCredito.saldoPendienteActual)}
                </p>
              </div>

              <div
                className={`border rounded-lg p-3 ${
                  estadoCredito.excedeActual
                    ? "bg-red-700 text-white border-red-800"
                    : "bg-emerald-50 border-emerald-300 text-emerald-950"
                }`}
              >
                <span
                  className={`text-[10px] font-extrabold uppercase block ${
                    estadoCredito.excedeActual
                      ? "text-red-100"
                      : "text-emerald-700"
                  }`}
                >
                  {estadoCredito.excedeActual
                    ? "Excedente sobre Límite"
                    : "Crédito Disponible"}
                </span>
                <p className="text-base font-black mt-0.5">
                  {estadoCredito.tieneLimite
                    ? estadoCredito.excedeActual
                      ? `-${formatearMoneda(estadoCredito.excedenteActual)}`
                      : formatearMoneda(estadoCredito.creditoDisponible)
                    : "Sin límite"}
                </p>
              </div>
            </div>

            {estadoCredito.tieneLimite && (
              <div>
                <div className="flex justify-between text-[11px] font-bold text-slate-600 mb-1">
                  <span>Uso de la línea de crédito</span>
                  <span
                    className={
                      estadoCredito.excedeActual
                        ? "text-red-700 font-black"
                        : estadoCredito.porcentajeUso >= 80
                        ? "text-amber-700"
                        : "text-emerald-700"
                    }
                  >
                    {estadoCredito.porcentajeUso}% utilizado
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      estadoCredito.excedeActual
                        ? "bg-red-600"
                        : estadoCredito.porcentajeUso >= 80
                        ? "bg-amber-500"
                        : "bg-emerald-600"
                    }`}
                    style={{ width: `${barraPorcentaje}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {editando ? (
            /* ============================================================= */
            /* FORMULARIO DE EDICIÓN DIRECTA DESDE LA FICHA                  */
            /* ============================================================= */
            <form
              onSubmit={handleGuardarEdicion}
              className="bg-white border-2 border-blue-600 rounded-xl p-4 space-y-3.5 shadow-2xs"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-xs font-black uppercase text-blue-800 flex items-center gap-1.5">
                  <Pencil className="w-3.5 h-3.5" />
                  Editando Información del Cliente ({cliente.codigoCliente})
                </span>
              </div>

              {errorEdicion && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-300 text-xs font-bold text-red-800">
                  {errorEdicion}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Nombre Completo / Razón Social *
                  </label>
                  <input
                    type="text"
                    required
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Teléfono de Contacto
                  </label>
                  <input
                    type="text"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    placeholder="Ej. 55 4321 9087"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    RFC
                  </label>
                  <input
                    type="text"
                    value={rfc}
                    onChange={(e) => setRfc(e.target.value.toUpperCase())}
                    placeholder="Ej. CRV180412MN2"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono font-bold text-slate-900 uppercase focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Correo Electrónico
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="compras@empresa.com"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Encargado / Residente de Obra
                  </label>
                  <input
                    type="text"
                    value={contactoObra}
                    onChange={(e) => setContactoObra(e.target.value)}
                    placeholder="Ej. Ing. Carlos Méndez"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Dirección de Entrega en Obra Predeterminada
                  </label>
                  <input
                    type="text"
                    value={direccionObraDefault}
                    onChange={(e) => setDireccionObraDefault(e.target.value)}
                    placeholder="Calle, Número, Lote/Manzana o 'Entrega en Patio'"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Límite de Crédito Autorizado (MXN)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    value={limiteCredito}
                    onChange={(e) => setLimiteCredito(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border-2 border-slate-300 text-sm font-black text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Usa 0 si este cliente solo compra de contado sin línea de
                    crédito.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={handleCancelarEdicion}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-green-700 hover:bg-green-800 text-white text-xs font-black shadow-2xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  Guardar Cambios del Cliente
                </button>
              </div>
            </form>
          ) : (
            /* ============================================================= */
            /* FICHA DETALLADA (SOLO LECTURA CON ACCESO A EDICIÓN)           */
            /* ============================================================= */
            <div className="bg-white border border-slate-300 rounded-xl p-4 space-y-3 shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-blue-700" />
                  Detalles del Cliente
                </span>

                <button
                  type="button"
                  onClick={() => setEditando(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-300 text-blue-900 text-xs font-extrabold transition"
                >
                  <Pencil className="w-3.5 h-3.5 text-blue-700" />
                  Editar Datos y Crédito
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-[#F8F9FA] rounded-lg p-2.5 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">
                    Teléfono
                  </span>
                  <p className="font-bold text-slate-900 flex items-center gap-1.5 mt-0.5">
                    <Phone className="w-3.5 h-3.5 text-green-700 shrink-0" />
                    {cliente.telefono || "No registrado"}
                  </p>
                </div>

                <div className="bg-[#F8F9FA] rounded-lg p-2.5 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">
                    RFC
                  </span>
                  <p className="font-mono font-bold text-slate-900 mt-0.5">
                    {cliente.rfc || "Sin RFC registrado"}
                  </p>
                </div>

                <div className="bg-[#F8F9FA] rounded-lg p-2.5 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">
                    Correo Electrónico
                  </span>
                  <p className="font-bold text-slate-900 flex items-center gap-1.5 mt-0.5 truncate">
                    <Mail className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                    {cliente.email || "No registrado"}
                  </p>
                </div>

                <div className="bg-[#F8F9FA] rounded-lg p-2.5 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">
                    Residente / Encargado de Obra
                  </span>
                  <p className="font-bold text-slate-900 flex items-center gap-1.5 mt-0.5">
                    <User className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                    {cliente.contactoObra || "No especificado"}
                  </p>
                </div>

                <div className="sm:col-span-2 bg-[#F8F9FA] rounded-lg p-2.5 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">
                    Dirección de Entrega en Obra Predeterminada
                  </span>
                  <p className="font-bold text-slate-900 flex items-start gap-1.5 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" />
                    <span>
                      {cliente.direccionObraDefault ||
                        "Entrega en Patio / Mostrador"}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Historial rápido de notas recientes del cliente */}
          <div className="bg-white border border-slate-300 rounded-xl p-4 space-y-2.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-slate-600" />
                Últimas Notas de Remisión ({notasCliente.length})
              </span>
              {onAbrirEstadoCuentaCliente && (
                <button
                  type="button"
                  onClick={() => onAbrirEstadoCuentaCliente(cliente)}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-700 hover:underline"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Abrir Estado de Cuenta Completo →
                </button>
              )}
            </div>

            {notasCliente.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-2">
                Este cliente aún no tiene notas de remisión registradas.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                {notasCliente.slice(0, 4).map((n) => {
                  const restante = obtenerSaldoNota(n);
                  return (
                    <div
                      key={n.id}
                      className="px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-slate-50"
                    >
                      <div>
                        <span className="font-black text-slate-900">
                          {n.folio}
                        </span>
                        <span className="text-slate-500 ml-2">
                          {new Date(n.fechaEmision).toLocaleDateString(
                            "es-MX",
                            { dateStyle: "short" }
                          )}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            n.estatusPago === "PAGADO"
                              ? "bg-green-100 text-green-800"
                              : n.estatusPago === "EN_REVISION"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-slate-200 text-slate-800"
                          }`}
                        >
                          {n.estatusPago.replace("_", " ")}
                        </span>
                        <div className="text-right">
                          <span className="font-black text-slate-900 block">
                            {formatearMoneda(n.total)}
                          </span>
                          {restante > 0 && (
                            <span className="text-[10px] font-bold text-red-700 block">
                              Resta {formatearMoneda(restante)}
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
        </div>

        {/* Pie con acciones principales */}
        <div className="bg-white border-t border-slate-300 px-5 py-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold"
          >
            Volver al Directorio
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {onAbrirEstadoCuentaCliente && (
              <button
                type="button"
                onClick={() => onAbrirEstadoCuentaCliente(cliente)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition shadow-2xs"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Estado de Cuenta
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onSeleccionarClienteEnPos(cliente.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-black transition shadow-2xs"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Usar en Nota Actual
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
