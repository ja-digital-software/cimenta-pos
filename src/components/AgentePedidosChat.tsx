"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  Send,
  X,
  Sparkles,
  ShoppingCart,
  HelpCircle,
  ShieldAlert,
  CheckCircle2,
  BookOpen,
  User,
  MapPin,
  ChevronLeft,
  ChevronRight,
  PlusCircle,
} from "lucide-react";
import {
  ClienteItem,
  DetalleNotaItem,
  EstatusPago,
  MarcaPersonalizadaItem,
  MetodoPago,
  MovimientoCajaItem,
  MovimientoInventarioItem,
  NotaRemisionItem,
  ProductoItem,
} from "@/types/pos";
import { formatearMoneda } from "@/lib/storage";
import { APP_CONFIG, EmpresaClienteConfig } from "@/config/app.config";
import type {
  AccionSistemaAgente,
  ContextoUltimoPedidoChat,
  EstadoActivoAppChat,
  ItemPedidoDetectado,
  RespuestaAgenteCimenta,
} from "@/app/api/agente-pedidos/route";

interface MensajeChat {
  id: string;
  emisor: "USUARIO" | "AGENTE";
  texto: string;
  fecha: string;
  datosRespuesta?: RespuestaAgenteCimenta;
  aplicadoEnNota?: boolean;
}

interface AgentePedidosChatProps {
  productos: ProductoItem[];
  clientes: ClienteItem[];
  notas?: NotaRemisionItem[];
  movimientosInventario?: MovimientoInventarioItem[];
  movimientosCaja?: MovimientoCajaItem[];
  marcasPersonalizadas?: MarcaPersonalizadaItem[];
  configEmpresa?: EmpresaClienteConfig;
  estadoActivoApp?: {
    vistaActiva: string;
    siguienteFolio: string;
    modoCotizacion: boolean;
    clienteSeleccionadoNombre: string;
    direccionEntregaObra: string;
    metodoPagoActual: MetodoPago;
    estatusPagoActual: EstatusPago;
    carrito: DetalleNotaItem[];
  };
  onAplicarPedidoEnPos: (payload: {
    items: ItemPedidoDetectado[];
    clienteId?: string | null;
    direccionEntrega?: string | null;
    metodoPagoSugerido?: MetodoPago | null;
  }) => void;
  onEjecutarAccionSistema?: (accion: AccionSistemaAgente) => void;
}

const CHIPS_RAPIDOS: {
  categoria: "MANUAL" | "PEDIDO";
  etiqueta: string;
  prompt: string;
}[] = [
  {
    categoria: "PEDIDO",
    etiqueta: "0.5 m² arena y 1.5 Ton varilla",
    prompt: "0.5 m² de arena y 1.5 Ton de varilla para Constructora del Valle",
  },
  {
    categoria: "PEDIDO",
    etiqueta: "10 bultos cemento y 5 kg clavo",
    prompt: "10 bultos de cemento Tolteca y 5 kg de clavo",
  },
  {
    categoria: "MANUAL",
    etiqueta: "Precios y existencias",
    prompt: "qué precios y existencias tienes en inventario",
  },
  {
    categoria: "MANUAL",
    etiqueta: "Atajos de teclado",
    prompt: "cuáles son los atajos de teclado",
  },
  {
    categoria: "MANUAL",
    etiqueta: "Cómo hacer el corte",
    prompt: "cómo funciona el corte de caja y los ingresos y egresos",
  },
];

export function AgentePedidosChat({
  productos,
  clientes,
  notas = [],
  movimientosInventario = [],
  movimientosCaja = [],
  marcasPersonalizadas = [],
  configEmpresa,
  estadoActivoApp,
  onAplicarPedidoEnPos,
  onEjecutarAccionSistema,
}: AgentePedidosChatProps) {
  const [abierto, setAbierto] = useState(false);
  const [inputMensaje, setInputMensaje] = useState("");
  const [cargando, setCargando] = useState(false);

  const [mensajes, setMensajes] = useState<MensajeChat[]>([
    {
      id: "msg-bienvenida",
      emisor: "AGENTE",
      texto:
        `¡Hola! Escríbeme como en un chat normal, sin formalidades ni comandos especiales:\n` +
        `• **Para armar un pedido:** *"10 de cemento y medio metro de arena"*, *"15 piezas de varilla para Soto"* o *"2 carretillas de grava"*.\n` +
        `• **Para precios o stock:** *"a cómo está la varilla"*, *"cuánto cemento queda"* o *"lista de precios"*.\n` +
        `• **Para dudas del sistema:** *"atajos de teclado"*, *"cómo hago el corte"* o *"entradas de material"*.`,
      fecha: new Date().toLocaleTimeString("es-MX", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      datosRespuesta: {
        tipo: "MANUAL",
        respuesta: "",
        items: [],
        clienteId: null,
        nombreCliente: null,
        direccionEntrega: null,
        metodoPagoSugerido: null,
        totalEstimado: 0,
      },
    },
  ]);

  const contenedorMensajesRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (abierto) {
      setTimeout(() => {
        contenedorMensajesRef.current?.scrollTo({
          top: contenedorMensajesRef.current.scrollHeight,
          behavior: "smooth",
        });
        inputRef.current?.focus();
      }, 80);
    }
  }, [abierto, mensajes]);

  const enviarConsulta = async (textoAEnviar: string) => {
    const limpio = textoAEnviar.trim();
    if (!limpio || cargando) return;

    const horaActual = new Date().toLocaleTimeString("es-MX", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const nuevoMsgUsuario: MensajeChat = {
      id: `usr-${Date.now()}`,
      emisor: "USUARIO",
      texto: limpio,
      fecha: horaActual,
    };

    setMensajes((prev) => [...prev, nuevoMsgUsuario]);
    setInputMensaje("");
    setCargando(true);

    // Localizar el último pedido activo en la conversación para permitir continuarlo (ej. "y una tonelada de varilla")
    const ultimoMsgConPedido = [...mensajes]
      .reverse()
      .find(
        (m) =>
          m.emisor === "AGENTE" &&
          m.datosRespuesta?.tipo === "PEDIDO" &&
          m.datosRespuesta.items.length > 0 &&
          !m.aplicadoEnNota
      );

    const ultimoPedido: ContextoUltimoPedidoChat | null =
      ultimoMsgConPedido?.datosRespuesta
        ? {
            items: ultimoMsgConPedido.datosRespuesta.items,
            clienteId: ultimoMsgConPedido.datosRespuesta.clienteId,
            nombreCliente: ultimoMsgConPedido.datosRespuesta.nombreCliente,
            direccionEntrega:
              ultimoMsgConPedido.datosRespuesta.direccionEntrega,
            metodoPagoSugerido:
              ultimoMsgConPedido.datosRespuesta.metodoPagoSugerido,
          }
        : null;

    try {
      const estadoAppPayload: EstadoActivoAppChat | undefined = estadoActivoApp
        ? {
            vistaActiva: estadoActivoApp.vistaActiva,
            siguienteFolio: estadoActivoApp.siguienteFolio,
            modoCotizacion: estadoActivoApp.modoCotizacion,
            clienteSeleccionadoNombre:
              estadoActivoApp.clienteSeleccionadoNombre,
            direccionEntregaObra: estadoActivoApp.direccionEntregaObra,
            metodoPagoActual: estadoActivoApp.metodoPagoActual,
            estatusPagoActual: estadoActivoApp.estatusPagoActual,
            carrito: estadoActivoApp.carrito.map((c) => ({
              codigoProducto: c.codigoProducto,
              nombreProducto: c.nombreProducto,
              cantidad: c.cantidad,
              unidadEtiqueta: c.unidadEtiqueta,
              precioUnitario: c.precioUnitario,
              subtotal: c.subtotal,
            })),
          }
        : undefined;

      const res = await fetch("/api/agente-pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mensaje: limpio,
          productos,
          clientes,
          notas,
          movimientosInventario,
          movimientosCaja,
          marcasPersonalizadas,
          configEmpresa,
          estadoActivoApp: estadoAppPayload,
          ultimoPedido,
        }),
      });

      const data = (await res.json()) as RespuestaAgenteCimenta;

      if (
        data.accionSistema &&
        data.ejecutarAccionAutomaticamente &&
        onEjecutarAccionSistema
      ) {
        onEjecutarAccionSistema(data.accionSistema);
      }

      const nuevoMsgAgente: MensajeChat = {
        id: `agt-${Date.now()}`,
        emisor: "AGENTE",
        texto: data.respuesta,
        fecha: new Date().toLocaleTimeString("es-MX", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        datosRespuesta: data,
        aplicadoEnNota: false,
      };

      setMensajes((prev) => [...prev, nuevoMsgAgente]);
    } catch {
      setMensajes((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          emisor: "AGENTE",
          texto:
            "Ocurrió un error al procesar tu solicitud en Cimenta. Intenta nuevamente.",
          fecha: horaActual,
        },
      ]);
    } finally {
      setCargando(false);
    }
  };

  const handleAplicarPedido = (msgId: string, datos: RespuestaAgenteCimenta) => {
    if (!datos.items || datos.items.length === 0) return;
    onAplicarPedidoEnPos({
      items: datos.items,
      clienteId: datos.clienteId,
      direccionEntrega: datos.direccionEntrega,
      metodoPagoSugerido: datos.metodoPagoSugerido,
    });

    setMensajes((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, aplicadoEnNota: true } : m))
    );
  };

  return (
    <>
      {/* =================================================================== */}
      {/* PESTAÑA / BURBUJA LATERAL ACOPLADA AL BORDE DERECHO DE LA PANTALLA  */}
      {/* Permanece oculta en el borde y se desliza hacia afuera con el cursor */}
      {/* =================================================================== */}
      {!abierto && (
        <div className="fixed right-0 bottom-8 z-40 print:hidden">
          <button
            type="button"
            onClick={() => setAbierto(true)}
            className="group flex items-center gap-2.5 bg-slate-900 hover:bg-slate-800 text-white border-2 border-r-0 border-emerald-500/80 rounded-l-full shadow-2xl py-2 pl-2.5 pr-4 translate-x-[calc(100%-54px)] hover:translate-x-0 transition-transform duration-300 ease-out"
            title={`Desplegar Copiloto ${APP_CONFIG.nombreSoftware}`}
          >
            {/* Ícono circular visible en la orilla lateral */}
            <div className="relative flex items-center justify-center w-10 h-10 rounded-full bg-green-700 text-white shrink-0 shadow-xs">
              <img
                src={APP_CONFIG.logoUrl || "/icon-192.svg"}
                alt={APP_CONFIG.nombreSoftware}
                className="w-6 h-6 rounded-md object-contain"
              />
              <span className="absolute -bottom-0.5 -left-0.5 w-4 h-4 rounded-full bg-slate-900 border border-emerald-400 flex items-center justify-center">
                <ChevronLeft className="w-2.5 h-2.5 text-emerald-400 group-hover:hidden" />
                <Bot className="w-2.5 h-2.5 text-emerald-400 hidden group-hover:block" />
              </span>
            </div>

            {/* Texto que se descubre al deslizarse desde el borde lateral */}
            <div className="text-left whitespace-nowrap leading-tight pr-1">
              <span className="block text-xs font-black">
                Copiloto {APP_CONFIG.nombreSoftware}
              </span>
              <span className="block text-[10px] font-semibold text-emerald-300">
                Pedidos IA y Manual de Uso
              </span>
            </div>
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* PANEL LATERAL DESLIZABLE DESDE EL BORDE DERECHO                     */}
      {/* =================================================================== */}
      {abierto && (
        <div className="fixed top-16 right-0 bottom-0 z-40 w-full sm:w-[420px] bg-white border-l-2 border-slate-300 shadow-2xl flex flex-col overflow-hidden print:hidden">
          {/* Cabecera del Panel Lateral */}
          <div className="bg-slate-900 text-white px-4 py-3.5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-green-700 text-white shadow-xs shrink-0">
                <img
                  src={APP_CONFIG.logoUrl || "/icon-192.svg"}
                  alt={APP_CONFIG.nombreSoftware}
                  className="w-5 h-5 rounded-xs object-contain"
                />
                <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-slate-900 border border-emerald-400 flex items-center justify-center">
                  <Bot className="w-2.5 h-2.5 text-emerald-400" />
                </span>
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-black tracking-tight">
                    Copiloto {APP_CONFIG.nombreSoftware} IA
                  </h3>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700 text-[9px] font-extrabold uppercase">
                    Pedidos + Manual
                  </span>
                </div>
                <p className="text-[11px] text-slate-300">
                  Escribe con libertad para armar pedidos o consultar dudas
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setAbierto(false)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-xs font-bold transition"
              title="Ocultar en el borde lateral"
            >
              <span>Ocultar</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Chips Rápidos de Ayuda (Manual) y Ejemplos de Pedido */}
          <div className="bg-[#F8F9FA] border-b border-slate-200 px-3.5 py-2.5 shrink-0">
            <p className="text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-600" />
              Ejemplos rápidos:
            </p>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {CHIPS_RAPIDOS.map((chip, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => enviarConsulta(chip.prompt)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 transition ${
                    chip.categoria === "MANUAL"
                      ? "bg-blue-50 hover:bg-blue-100 text-blue-900 border-blue-300"
                      : "bg-green-50 hover:bg-green-100 text-green-900 border-green-300"
                  }`}
                >
                  {chip.categoria === "MANUAL" ? (
                    <HelpCircle className="w-3 h-3 text-blue-700" />
                  ) : (
                    <ShoppingCart className="w-3 h-3 text-green-700" />
                  )}
                  {chip.etiqueta}
                </button>
              ))}
            </div>
          </div>

          {/* Historial de Mensajes */}
          <div
            ref={contenedorMensajesRef}
            className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8F9FA]"
          >
            {mensajes.map((msg) => {
              const esUsuario = msg.emisor === "USUARIO";
              const tipo = msg.datosRespuesta?.tipo;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    esUsuario ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs ${
                      esUsuario
                        ? "bg-slate-900 text-white rounded-br-xs font-semibold"
                        : tipo === "FUERA_DE_CONTEXTO"
                        ? "bg-amber-50 border-2 border-amber-400 text-amber-950 rounded-bl-xs"
                        : tipo === "PEDIDO"
                        ? "bg-white border-2 border-green-700 text-slate-900 rounded-bl-xs"
                        : "bg-white border border-slate-300 text-slate-900 rounded-bl-xs"
                    }`}
                  >
                    {/* Etiqueta semántica según el tipo de respuesta */}
                    {!esUsuario && tipo && (
                      <div className="mb-1.5 flex items-center gap-1.5">
                        {tipo === "PEDIDO" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-100 text-green-800 font-black text-[10px] uppercase">
                            <ShoppingCart className="w-3 h-3" />
                            Pedido Detectado
                          </span>
                        )}
                        {tipo === "MANUAL" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-black text-[10px] uppercase">
                            <BookOpen className="w-3 h-3" />
                            Asistente Cimenta
                          </span>
                        )}
                        {tipo === "FUERA_DE_CONTEXTO" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 font-black text-[10px] uppercase">
                            <ShieldAlert className="w-3 h-3" />
                            Blindaje de Contexto
                          </span>
                        )}
                      </div>
                    )}

                    {/* Texto formateado con saltos de línea */}
                    <div className="whitespace-pre-line">{msg.texto}</div>

                    {/* Tarjeta interactiva cuando el agente detecta un PEDIDO */}
                    {!esUsuario &&
                      msg.datosRespuesta?.tipo === "PEDIDO" &&
                      msg.datosRespuesta.items.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-slate-200 space-y-2">
                          <div className="bg-[#F8F9FA] rounded-xl p-2.5 border border-slate-200 space-y-1">
                            {msg.datosRespuesta.items.map((item, i) => (
                              <div
                                key={i}
                                className="flex items-center justify-between text-[11px]"
                              >
                                <span className="font-bold text-slate-800">
                                  {item.cantidad} {item.unidadEtiqueta} •{" "}
                                  {item.nombreProducto}
                                </span>
                                <span className="font-black text-slate-900">
                                  {formatearMoneda(item.subtotal)}
                                </span>
                              </div>
                            ))}

                            {msg.datosRespuesta.nombreCliente && (
                              <p className="text-[11px] text-slate-600 pt-1 border-t border-slate-200 flex items-center gap-1">
                                <User className="w-3 h-3 text-blue-700" />
                                Cliente:{" "}
                                <strong>
                                  {msg.datosRespuesta.nombreCliente}
                                </strong>
                              </p>
                            )}
                            {msg.datosRespuesta.direccionEntrega && (
                              <p className="text-[11px] text-slate-600 flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-blue-700" />
                                Obra:{" "}
                                <span className="truncate">
                                  {msg.datosRespuesta.direccionEntrega}
                                </span>
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              handleAplicarPedido(msg.id, msg.datosRespuesta!)
                            }
                            className={`w-full py-2 px-3 rounded-xl font-black text-xs transition flex items-center justify-center gap-1.5 shadow-2xs ${
                              msg.aplicadoEnNota
                                ? "bg-emerald-100 text-emerald-900 border border-emerald-400"
                                : "bg-green-700 hover:bg-green-800 text-white"
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            {msg.aplicadoEnNota
                              ? "Pedido Cargado en la Nota Actual"
                              : "Cargar Pedido a la Nota de Remisión"}
                          </button>
                        </div>
                      )}

                    {/* Botón interactivo de acción rápida del sistema (ej. Dar de Alta Nuevo Producto, Dar de Alta Nuevo Cliente, Entrada de Material) */}
                    {!esUsuario &&
                      msg.datosRespuesta?.accionSistema &&
                      onEjecutarAccionSistema && (
                        <div className="mt-2.5 pt-2 border-t border-slate-200">
                          <button
                            type="button"
                            onClick={() =>
                              onEjecutarAccionSistema(
                                msg.datosRespuesta!.accionSistema!
                              )
                            }
                            className="w-full py-2 px-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-black text-xs transition flex items-center justify-center gap-1.5 shadow-2xs"
                          >
                            <PlusCircle className="w-4 h-4" />
                            <span>
                              {msg.datosRespuesta.etiquetaAccionSistema ||
                                "Abrir Ventana en Cimenta"}
                            </span>
                          </button>
                        </div>
                      )}
                  </div>

                  <span className="text-[10px] text-slate-400 mt-0.5 px-1">
                    {msg.fecha}
                  </span>
                </div>
              );
            })}

            {cargando && (
              <div className="flex items-center gap-2 text-xs font-bold text-slate-500 bg-white border border-slate-200 rounded-xl px-3 py-2 w-fit">
                <Sparkles className="w-3.5 h-3.5 text-green-700 animate-spin" />
                Analizando en Cimenta...
              </div>
            )}
          </div>

          {/* Barra Inferior de Entrada (Solo Chat Escrito) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              enviarConsulta(inputMensaje);
            }}
            className="p-3 bg-white border-t border-slate-300 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputMensaje}
              onChange={(e) => setInputMensaje(e.target.value)}
              placeholder="Escribe libremente, ej: '10 de cemento y medio metro de arena'..."
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-[#F8F9FA] text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-700"
            />

            <button
              type="submit"
              disabled={!inputMensaje.trim() || cargando}
              className="px-3.5 py-2.5 rounded-xl bg-green-700 hover:bg-green-800 disabled:bg-slate-300 text-white text-xs font-black transition shrink-0 inline-flex items-center gap-1.5"
              title="Enviar mensaje"
            >
              <Send className="w-4 h-4" />
              <span>Enviar</span>
            </button>
          </form>
        </div>
      )}
    </>
  );
}
