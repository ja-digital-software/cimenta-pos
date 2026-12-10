"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  UserPlus,
  X,
  Phone,
  MapPin,
  Building2,
  Trash2,
  CheckCircle2,
  Search,
  AlertTriangle,
  Eye,
} from "lucide-react";
import { ClienteItem, NotaRemisionItem } from "@/types/pos";
import { formatearMoneda } from "@/lib/storage";
import { calcularEstadoCreditoCliente } from "@/lib/credito";
import { ClienteDetalleModal } from "@/components/ClienteDetalleModal";

interface ClienteModalProps {
  abierto: boolean;
  clientes: ClienteItem[];
  notas: NotaRemisionItem[];
  onClose: () => void;
  onAgregarCliente: (nuevoCliente: ClienteItem) => void;
  onActualizarCliente: (clienteActualizado: ClienteItem) => void;
  onEliminarCliente: (clienteId: string) => void;
  onSeleccionarClienteEnPos: (clienteId: string) => void;
  onAbrirEstadoCuentaCliente?: (cliente: ClienteItem) => void;
}

export function ClienteModal({
  abierto,
  clientes,
  notas,
  onClose,
  onAgregarCliente,
  onActualizarCliente,
  onEliminarCliente,
  onSeleccionarClienteEnPos,
  onAbrirEstadoCuentaCliente,
}: ClienteModalProps) {
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [rfc, setRfc] = useState("");
  const [direccionObraDefault, setDireccionObraDefault] = useState("");
  const [contactoObra, setContactoObra] = useState("");
  const [limiteCredito, setLimiteCredito] = useState("50000");
  const [busquedaDirectorio, setBusquedaDirectorio] = useState("");
  const [clienteDetalleId, setClienteDetalleId] = useState<string | null>(null);
  const inputNombreClienteRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!abierto) {
      setClienteDetalleId(null);
    } else {
      setTimeout(() => inputNombreClienteRef.current?.focus(), 40);
    }
  }, [abierto]);

  if (!abierto) return null;

  const clienteDetalleSeleccionado =
    clientes.find((c) => c.id === clienteDetalleId) || null;

  const clientesFiltrados = clientes.filter((c) => {
    const q = busquedaDirectorio.trim().toLowerCase();
    if (!q) return true;
    return (
      c.nombre.toLowerCase().includes(q) ||
      c.codigoCliente.toLowerCase().includes(q) ||
      (c.telefono || "").toLowerCase().includes(q) ||
      (c.rfc || "").toLowerCase().includes(q) ||
      (c.direccionObraDefault || "").toLowerCase().includes(q) ||
      (c.contactoObra || "").toLowerCase().includes(q)
    );
  });

  const siguienteCodigo = () => {
    const maxNum = clientes.reduce((max, c) => {
      const m = c.codigoCliente.match(/\d+/);
      const val = m ? parseInt(m[0], 10) : 0;
      return val > max ? val : max;
    }, 3);
    return `CLI-${String(maxNum + 1).padStart(3, "0")}`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;

    const nuevo: ClienteItem = {
      id: `cli-${Date.now()}`,
      codigoCliente: siguienteCodigo(),
      nombre: nombre.trim(),
      telefono: telefono.trim() || undefined,
      rfc: rfc.trim().toUpperCase() || undefined,
      direccionObraDefault:
        direccionObraDefault.trim() || "Entrega en Patio / Mostrador",
      contactoObra: contactoObra.trim() || nombre.trim(),
      limiteCredito: Number(limiteCredito || 0),
      saldoPendiente: 0,
    };

    onAgregarCliente(nuevo);
    setNombre("");
    setTelefono("");
    setRfc("");
    setDireccionObraDefault("");
    setContactoObra("");
    setLimiteCredito("50000");
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white border border-slate-300 rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Cabecera */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-green-700 text-white shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-black">
                Directorio y Alta de Clientes / Constructoras
              </h2>
              <p className="text-xs text-slate-300">
                Registra nuevos clientes con su dirección de entrega en obra
                predeterminada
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

        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 overflow-y-auto md:overflow-hidden">
          {/* Izquierda: Listado de Clientes Registrados */}
          <div className="p-5 sm:p-6 flex flex-col min-h-0 border-b md:border-b-0 md:border-r border-slate-300 bg-white">
            <div className="shrink-0 space-y-2.5 mb-3">
              <div>
                <h3 className="text-xs font-extrabold uppercase text-slate-700 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-blue-700" />
                  Clientes Registrados ({clientesFiltrados.length} de{" "}
                  {clientes.length})
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Haz clic en cualquier cliente de la lista para abrir su ficha
                  completa y editar sus datos o límite de crédito.
                </p>
              </div>

              <div className="relative w-full">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={busquedaDirectorio}
                  onChange={(e) => setBusquedaDirectorio(e.target.value)}
                  placeholder="Buscar por nombre, código, tel..."
                  className="w-full pl-8 pr-7 py-2 rounded-lg border border-slate-300 bg-[#F8F9FA] text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-700"
                />
                {busquedaDirectorio && (
                  <button
                    type="button"
                    onClick={() => setBusquedaDirectorio("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 min-h-0 divide-y divide-slate-200 border border-slate-300 rounded-xl max-h-72 md:max-h-none overflow-y-auto">
              {clientesFiltrados.length === 0 ? (
                <div className="p-5 text-center text-xs text-slate-500 font-semibold">
                  No se encontraron clientes con &ldquo;{busquedaDirectorio}&rdquo;.
                </div>
              ) : (
                clientesFiltrados.map((c) => {
                  const credito = calcularEstadoCreditoCliente(c, notas);
                  return (
                    <div
                      key={c.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setClienteDetalleId(c.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setClienteDetalleId(c.id);
                        }
                      }}
                      className={`p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs cursor-pointer transition ${
                        credito.excedeActual
                          ? "bg-red-50/60 hover:bg-red-50"
                          : "hover:bg-blue-50/60"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 font-mono text-[10px] font-bold text-slate-700">
                            {c.codigoCliente}
                          </span>
                          <p className="font-black text-slate-900 truncate">
                            {c.nombre}
                          </p>
                          {credito.excedeActual && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black uppercase">
                              <AlertTriangle className="w-3 h-3" />
                              Crédito Excedido
                            </span>
                          )}
                        </div>
                        <p className="text-slate-600 flex items-center gap-1 mt-0.5 truncate">
                          <MapPin className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                          {c.direccionObraDefault || "Entrega en Patio"}
                        </p>
                        <p className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                          {c.telefono && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3 h-3" /> {c.telefono}
                            </span>
                          )}
                          {c.limiteCredito > 0 && (
                            <span
                              className={`font-bold ${
                                credito.excedeActual
                                  ? "text-red-700"
                                  : "text-slate-600"
                              }`}
                            >
                              Crédito: {formatearMoneda(c.limiteCredito)}
                              {credito.saldoPendienteActual > 0
                                ? ` • Saldo: ${formatearMoneda(
                                    credito.saldoPendienteActual
                                  )}`
                                : ""}
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setClienteDetalleId(c.id);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold text-[11px]"
                          title="Ver ficha completa y editar cliente"
                        >
                          <Eye className="w-3.5 h-3.5 text-blue-700" />
                          Ficha
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSeleccionarClienteEnPos(c.id);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-bold text-[11px]"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Usar en Nota
                        </button>

                        {c.id !== "cli-mostrador" && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEliminarCliente(c.id);
                            }}
                            className="p-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700"
                            title="Eliminar cliente"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Derecha: Formulario de Nuevo Cliente */}
          <form
            onSubmit={handleSubmit}
            className="p-5 sm:p-6 bg-[#F8F9FA] flex flex-col justify-between gap-4 overflow-y-auto"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase text-slate-700">
                  Registrar Nuevo Cliente ({siguienteCodigo()})
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Nombre Completo / Constructora / Maestro de Obra *
                  </label>
                  <input
                    ref={inputNombreClienteRef}
                    type="text"
                    required
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej. Constructora Torres del Sur S.A. de C.V. / Mtro. Ricardo Soto"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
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
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    RFC (Opcional)
                  </label>
                  <input
                    type="text"
                    value={rfc}
                    onChange={(e) => setRfc(e.target.value.toUpperCase())}
                    placeholder="Ej. CTS210514AB9"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 uppercase focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Dirección de Entrega en Obra Predeterminada *
                  </label>
                  <input
                    type="text"
                    required
                    value={direccionObraDefault}
                    onChange={(e) => setDireccionObraDefault(e.target.value)}
                    placeholder="Ej. Av. Tecnológico #402, Lote 12, Col. Las Águilas"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Encargado / Residente que Recibe en Obra
                  </label>
                  <input
                    type="text"
                    value={contactoObra}
                    onChange={(e) => setContactoObra(e.target.value)}
                    placeholder="Ej. Arq. Daniela Ríos"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Límite de Crédito Autorizado (MXN)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={limiteCredito}
                    onChange={(e) => setLimiteCredito(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Cerrar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-green-700 hover:bg-green-800 text-white text-xs font-black transition shadow-2xs"
              >
                <UserPlus className="w-4 h-4" />
                Guardar y Seleccionar Cliente
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Modal de Ficha Detallada y Edición Directa del Cliente */}
      <ClienteDetalleModal
        cliente={clienteDetalleSeleccionado}
        notas={notas}
        onClose={() => setClienteDetalleId(null)}
        onActualizarCliente={onActualizarCliente}
        onSeleccionarClienteEnPos={(id) => {
          onSeleccionarClienteEnPos(id);
          setClienteDetalleId(null);
          onClose();
        }}
        onAbrirEstadoCuentaCliente={
          onAbrirEstadoCuentaCliente
            ? (cli) => {
                setClienteDetalleId(null);
                onClose();
                onAbrirEstadoCuentaCliente(cli);
              }
            : undefined
        }
      />
    </div>
  );
}

