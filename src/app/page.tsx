"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Search,
  ShoppingCart,
  CheckCircle2,
  AlertTriangle,
  Camera,
  FileText,
  Package,
  BarChart3,
  Plus,
  Minus,
  Trash2,
  MapPin,
  User,
  UserPlus,
  PackagePlus,
  Truck,
  Keyboard,
  QrCode,
  ShieldCheck,
  XCircle,
  Eye,
  Pencil,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  Settings,
  FileSpreadsheet,
  RotateCcw,
  Moon,
  Landmark,
  Calendar,
  Smartphone,
  ArrowDownToLine,
  ArrowUpFromLine,
  History,
  Menu,
  X,
} from "lucide-react";
import {
  AbonoItem,
  ArchivoAdjuntoItem,
  CategoriaMaterial,
  ClienteItem,
  DetalleNotaItem,
  EstatusEntrega,
  EstatusPago,
  MarcaPersonalizadaItem,
  MetodoPago,
  MovimientoCajaItem,
  MovimientoInventarioItem,
  NotaRemisionItem,
  ProductoItem,
  TipoMovimientoInventario,
  UnidadMedida,
  UnidadVentaProducto,
} from "@/types/pos";
import {
  calcularEquivalenciaStockUnidad,
  calcularPrecioUnidadConDescuento,
  formatearCantidadStock,
  IconoUnidadMedida,
  obtenerUnidadesProducto,
} from "@/components/IconoUnidadMedida";
import {
  CLIENTES_INICIALES,
  guardarClientesLocal,
  guardarMarcasLocal,
  guardarMovimientosCajaLocal,
  guardarMovimientosInventarioLocal,
  guardarNotasLocal,
  guardarProductosLocal,
  obtenerClientesLocal,
  obtenerMarcasLocal,
  obtenerMovimientosCajaLocal,
  obtenerMovimientosInventarioLocal,
  obtenerNotasLocal,
  obtenerProductosLocal,
  STORAGE_KEYS,
} from "@/lib/mock-data";
import { formatearMoneda } from "@/lib/storage";
import {
  normalizarFactorZoom,
  obtenerZoomNotaLocal,
  ZOOM_DEFAULT,
  ZOOM_NOTA_BROADCAST_CHANNEL,
  ZOOM_NOTA_CHANGE_EVENT,
  ZOOM_NOTA_STORAGE_KEY,
} from "@/lib/zoom";
import { TicketNotaModal } from "@/components/TicketNotaModal";
import { EvidenciaFotograficaModal } from "@/components/EvidenciaFotograficaModal";
import { CorteCajaPanel } from "@/components/CorteCajaPanel";
import { ClienteModal } from "@/components/ClienteModal";
import { ProductoModal } from "@/components/ProductoModal";
import { MarcaPersonalizadaModal } from "@/components/MarcaPersonalizadaModal";
import { VisorEvidenciaLightbox } from "@/components/VisorEvidenciaLightbox";
import { EstadoCuentaClienteModal } from "@/components/EstadoCuentaClienteModal";
import { AgentePedidosChat } from "@/components/AgentePedidosChat";
import { ConfiguracionModal } from "@/components/ConfiguracionModal";
import { ListaPreciosModal } from "@/components/ListaPreciosModal";
import {
  ConfirmarEliminacionModal,
  SolicitudEliminacion,
} from "@/components/ConfirmarEliminacionModal";
import { FinalizarDiaModal } from "@/components/FinalizarDiaModal";
import { AlertaCreditoExcedidoModal } from "@/components/AlertaCreditoExcedidoModal";
import { ConfirmarCobroNotaModal } from "@/components/ConfirmarCobroNotaModal";
import { EnlaceMovilModal } from "@/components/EnlaceMovilModal";
import { MovimientoInventarioModal } from "@/components/MovimientoInventarioModal";
import { HistorialMovimientosInventarioModal } from "@/components/HistorialMovimientosInventarioModal";
import { EditarPrecioNotaModal } from "@/components/EditarPrecioNotaModal";
import { MergeNotasClienteModal } from "@/components/MergeNotasClienteModal";
import {
  calcularEstadoCreditoCliente,
  esCotizacionNota,
  EstadoCreditoCliente,
} from "@/lib/credito";
import {
  APP_CONFIG,
  DEFAULT_EMPRESA_CONFIG,
  EmpresaClienteConfig,
  guardarConfigEmpresaLocal,
  obtenerConfigEmpresaLocal,
} from "@/config/app.config";

type VistaModulo = "POS" | "INVENTARIO" | "CORTES";

type AccionUndo =
  | {
      tipo: "CARRITO_NOTA";
      descripcion: string;
      agruparClave?: string;
      timestamp: number;
      snapshot: {
        carrito: DetalleNotaItem[];
        clienteIdSeleccionado: string;
        direccionEntregaObra: string;
        referenciaObra: string;
        estatusEntregaActual: EstatusEntrega;
        estatusPagoActual: EstatusPago;
        metodoPagoActual: MetodoPago;
        observacionesNota: string;
        modoCotizacion: boolean;
        nombreClienteCotizacion: string;
        fechaExpiracionCotizacion: string;
      };
    }
  | {
      tipo: "PRODUCTOS";
      descripcion: string;
      productosPrevios: ProductoItem[];
      recursoSinc?:
        | { accion: "AJUSTAR_STOCK"; productoId: string; nuevoStock: number }
        | { accion: "ELIMINAR_CREADO"; productoId: string }
        | { accion: "RESTAURAR_PRODUCTO"; producto: ProductoItem }
        | { accion: "RECREAR_PRODUCTO"; producto: ProductoItem };
    }
  | {
      tipo: "CLIENTES";
      descripcion: string;
      clientesPrevios: ClienteItem[];
      clienteIdPrevio: string;
      direccionPrevia: string;
      referenciaPrevia: string;
      recursoSinc?:
        | { accion: "ELIMINAR_CREADO"; clienteId: string }
        | { accion: "RESTAURAR_CLIENTE"; cliente: ClienteItem }
        | { accion: "RECREAR_CLIENTE"; cliente: ClienteItem };
    }
  | {
      tipo: "MARCAS";
      descripcion: string;
      marcasPrevias: MarcaPersonalizadaItem[];
      marcaIdPrevia: string | null;
    };

const CATEGORIAS_FILTRO: {
  id: "TODOS" | CategoriaMaterial;
  etiqueta: string;
  ejemplo: string;
}[] = [
  { id: "TODOS", etiqueta: "Todos", ejemplo: "Catálogo completo" },
  { id: "POLVOS", etiqueta: "Polvos", ejemplo: "Arena, Grava (m²)" },
  { id: "ACEROS", etiqueta: "Aceros", ejemplo: "Varilla, Alambre (Ton/kg)" },
  { id: "CEMENTOS", etiqueta: "Cementos", ejemplo: "Cemento, Mortero, Cal" },
  { id: "PLOMERIA", etiqueta: "Plomería", ejemplo: "Tubería PVC, Tinacos" },
  { id: "FERRETERIA", etiqueta: "Ferretería", ejemplo: "Clavo, Carretillas" },
];

export default function PuntoDeVentaPage() {
  // Estado principal sincronizado con Prisma API + LocalStorage + BroadcastChannel
  const [productos, setProductos] = useState<ProductoItem[]>([]);
  const [clientes, setClientes] = useState<ClienteItem[]>(CLIENTES_INICIALES);
  const [notas, setNotas] = useState<NotaRemisionItem[]>([]);
  const [movimientosInventario, setMovimientosInventario] = useState<
    MovimientoInventarioItem[]
  >([]);
  const [movimientosCaja, setMovimientosCaja] = useState<MovimientoCajaItem[]>(
    []
  );
  const [tipoModalMovimientoInv, setTipoModalMovimientoInv] =
    useState<TipoMovimientoInventario | null>(null);
  const [
    modalHistorialMovimientosAbierto,
    setModalHistorialMovimientosAbierto,
  ] = useState(false);
  const [vistaActiva, setVistaActiva] = useState<VistaModulo>("POS");

  // Filtros del buscador izquierdo y control de despliegue del catálogo
  const [busqueda, setBusqueda] = useState("");
  const [categoriaActiva, setCategoriaActiva] = useState<
    "TODOS" | CategoriaMaterial
  >("TODOS");
  const [catalogoDesplegado, setCatalogoDesplegado] = useState(false);

  // Estado del Carrito / Nota de Remisión actual (Inicia 100% limpio al abrir la app)
  const [carrito, setCarrito] = useState<DetalleNotaItem[]>([]);

  const [clienteIdSeleccionado, setClienteIdSeleccionado] =
    useState<string>("");
  const [busquedaClienteNota, setBusquedaClienteNota] = useState<string>("");
  const [mostrarSugerenciasCliente, setMostrarSugerenciasCliente] =
    useState<boolean>(false);
  const [direccionEntregaObra, setDireccionEntregaObra] = useState<string>("");
  const [referenciaObra, setReferenciaObra] = useState<string>("");
  const [estatusEntregaActual, setEstatusEntregaActual] =
    useState<EstatusEntrega>("EN_PATIO");
  const [estatusPagoActual, setEstatusPagoActual] =
    useState<EstatusPago>("PAGADO");
  const [metodoPagoActual, setMetodoPagoActual] =
    useState<MetodoPago>("EFECTIVO");
  const [observacionesNota, setObservacionesNota] = useState<string>("");
  const [numeroFolioManual, setNumeroFolioManual] = useState<string>("");
  const [modoCotizacion, setModoCotizacion] = useState<boolean>(false);
  const [nombreClienteCotizacion, setNombreClienteCotizacion] =
    useState<string>("");
  const [fechaExpiracionCotizacion, setFechaExpiracionCotizacion] =
    useState<string>("");

  // Configuración general de la empresa cliente (Materialista y Folio NR inicial)
  const [configEmpresa, setConfigEmpresa] = useState<EmpresaClienteConfig>(
    DEFAULT_EMPRESA_CONFIG
  );
  const [modalConfigAbierto, setModalConfigAbierto] = useState(false);
  const [menuLateralAbierto, setMenuLateralAbierto] = useState(false);
  const [zoomNotaPanel, setZoomNotaPanel] = useState<number>(ZOOM_DEFAULT);

  useEffect(() => {
    setZoomNotaPanel(obtenerZoomNotaLocal());

    const syncZoomNota = () => setZoomNotaPanel(obtenerZoomNotaLocal());
    const handleStorage = (e: StorageEvent) => {
      if (e.key === ZOOM_NOTA_STORAGE_KEY) {
        setZoomNotaPanel(normalizarFactorZoom(e.newValue));
      }
    };

    window.addEventListener(ZOOM_NOTA_CHANGE_EVENT, syncZoomNota);
    window.addEventListener("storage", handleStorage);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        channel = new BroadcastChannel(ZOOM_NOTA_BROADCAST_CHANNEL);
        channel.onmessage = (event) => {
          const z = event?.data?.zoom;
          if (typeof z === "number") {
            setZoomNotaPanel(normalizarFactorZoom(z));
          }
        };
      } catch {
        channel = null;
      }
    }

    return () => {
      window.removeEventListener(ZOOM_NOTA_CHANGE_EVENT, syncZoomNota);
      window.removeEventListener("storage", handleStorage);
      if (channel) channel.close();
    };
  }, []);
  const [modalListaPreciosAbierto, setModalListaPreciosAbierto] =
    useState(false);
  const [solicitudEliminacion, setSolicitudEliminacion] =
    useState<SolicitudEliminacion | null>(null);
  const [modalFinalizarDiaAbierto, setModalFinalizarDiaAbierto] =
    useState(false);
  const [modalConfirmarCobroAbierto, setModalConfirmarCobroAbierto] =
    useState(false);
  const [modalEnlaceMovilAbierto, setModalEnlaceMovilAbierto] = useState(false);
  const [tunelNgrokActivo, setTunelNgrokActivo] = useState(false);
  const [cambiandoTunelNgrok, setCambiandoTunelNgrok] = useState(false);
  const [errorTunelNgrok, setErrorTunelNgrok] = useState<string | null>(null);
  const [unidadCatalogoActiva, setUnidadCatalogoActiva] = useState<
    Record<string, UnidadMedida | null>
  >({});

  // Modales de Desglose / Impresión / QR, Respaldo Fotográfico, Clientes, Productos y Visor
  const [notaDetalleActiva, setNotaDetalleActiva] =
    useState<NotaRemisionItem | null>(null);
  const [notaEditarPrecioActiva, setNotaEditarPrecioActiva] =
    useState<NotaRemisionItem | null>(null);
  const [modalMergeNotasContexto, setModalMergeNotasContexto] = useState<{
    abierto: boolean;
    notaInicial?: NotaRemisionItem | null;
    nombreCliente?: string;
  }>({ abierto: false });
  const [notaEvidenciaActiva, setNotaEvidenciaActiva] =
    useState<NotaRemisionItem | null>(null);
  const [modalClientesAbierto, setModalClientesAbierto] = useState(false);
  const [modalProductoAbierto, setModalProductoAbierto] = useState(false);
  const [productoEditarActivo, setProductoEditarActivo] =
    useState<ProductoItem | null>(null);
  const [marcasPersonalizadas, setMarcasPersonalizadas] = useState<
    MarcaPersonalizadaItem[]
  >([]);
  const [modalMarcaAbierto, setModalMarcaAbierto] = useState(false);
  const [marcaEditarActiva, setMarcaEditarActiva] =
    useState<MarcaPersonalizadaItem | null>(null);
  const [busquedaInventario, setBusquedaInventario] = useState("");
  const [modoFiltroInventario, setModoFiltroInventario] = useState<
    "TODOS" | "NOMBRE" | "CODIGO"
  >("TODOS");
  const [categoriaInventarioFiltro, setCategoriaInventarioFiltro] = useState<
    "TODOS" | CategoriaMaterial
  >("TODOS");
  const [marcaInventarioFiltroId, setMarcaInventarioFiltroId] = useState<
    string | null
  >(null);
  const [soloAlertasStockInventario, setSoloAlertasStockInventario] =
    useState(false);
  const [listaInventarioDesplegada, setListaInventarioDesplegada] =
    useState(false);
  const [notaEstadoCuentaActiva, setNotaEstadoCuentaActiva] =
    useState<NotaRemisionItem | null>(null);
  const [clienteEstadoCuentaActivo, setClienteEstadoCuentaActivo] =
    useState<ClienteItem | null>(null);
  const [alertaCreditoNuevaNota, setAlertaCreditoNuevaNota] = useState<{
    cliente: ClienteItem;
    estadoCredito: EstadoCreditoCliente;
    montoNota: number;
    nuevaNotaEsPagada: boolean;
  } | null>(null);
  const [visorAdjuntoActivo, setVisorAdjuntoActivo] = useState<{
    adjunto: ArchivoAdjuntoItem;
    folioNota?: string;
  } | null>(null);

  const [mensajeOperacion, setMensajeOperacion] = useState<{
    tipo: "VERDE" | "AMBAR" | "AZUL";
    texto: string;
  } | null>(null);

  const inputBusquedaRef = useRef<HTMLInputElement>(null);
  const inputFechaExpiracionRef = useRef<HTMLInputElement>(null);
  const historialUndoRef = useRef<AccionUndo[]>([]);

  const apilarAccionUndo = (accion: AccionUndo) => {
    const pila = historialUndoRef.current;
    if (
      accion.tipo === "CARRITO_NOTA" &&
      accion.agruparClave &&
      pila.length > 0
    ) {
      const tope = pila[pila.length - 1];
      if (
        tope.tipo === "CARRITO_NOTA" &&
        tope.agruparClave === accion.agruparClave &&
        accion.timestamp - tope.timestamp < 900
      ) {
        return;
      }
    }
    historialUndoRef.current = [...pila.slice(-29), accion];
  };

  const registrarUndoCarrito = (descripcion: string, agruparClave?: string) => {
    apilarAccionUndo({
      tipo: "CARRITO_NOTA",
      descripcion,
      agruparClave,
      timestamp: Date.now(),
      snapshot: {
        carrito: carrito.map((item) => ({ ...item })),
        clienteIdSeleccionado,
        direccionEntregaObra,
        referenciaObra,
        estatusEntregaActual,
        estatusPagoActual,
        metodoPagoActual,
        observacionesNota,
        modoCotizacion,
        nombreClienteCotizacion,
        fechaExpiracionCotizacion,
      },
    });
  };

  const registrarUndoProductos = (
    descripcion: string,
    recursoSinc?: Extract<AccionUndo, { tipo: "PRODUCTOS" }>["recursoSinc"]
  ) => {
    apilarAccionUndo({
      tipo: "PRODUCTOS",
      descripcion,
      productosPrevios: productos.map((p) => ({ ...p })),
      recursoSinc,
    });
  };

  const registrarUndoClientes = (
    descripcion: string,
    recursoSinc?: Extract<AccionUndo, { tipo: "CLIENTES" }>["recursoSinc"]
  ) => {
    apilarAccionUndo({
      tipo: "CLIENTES",
      descripcion,
      clientesPrevios: clientes.map((c) => ({ ...c })),
      clienteIdPrevio: clienteIdSeleccionado,
      direccionPrevia: direccionEntregaObra,
      referenciaPrevia: referenciaObra,
      recursoSinc,
    });
  };

  const registrarUndoMarcas = (descripcion: string) => {
    apilarAccionUndo({
      tipo: "MARCAS",
      descripcion,
      marcasPrevias: marcasPersonalizadas.map((m) => ({ ...m })),
      marcaIdPrevia: marcaInventarioFiltroId,
    });
  };

  const handleDeshacerUltimoCambio = () => {
    const ultima = historialUndoRef.current.pop();
    if (!ultima) {
      mostrarBanner(
        "AZUL",
        "No hay cambios recientes por deshacer (Shift + Supr)."
      );
      return;
    }

    if (ultima.tipo === "CARRITO_NOTA") {
      const s = ultima.snapshot;
      setCarrito(s.carrito);
      setClienteIdSeleccionado(s.clienteIdSeleccionado);
      setDireccionEntregaObra(s.direccionEntregaObra);
      setReferenciaObra(s.referenciaObra);
      setEstatusEntregaActual(s.estatusEntregaActual);
      setEstatusPagoActual(s.estatusPagoActual);
      setMetodoPagoActual(s.metodoPagoActual);
      setObservacionesNota(s.observacionesNota);
      setModoCotizacion(s.modoCotizacion);
      setNombreClienteCotizacion(s.nombreClienteCotizacion);
      setFechaExpiracionCotizacion(s.fechaExpiracionCotizacion);
    } else if (ultima.tipo === "PRODUCTOS") {
      setProductos(ultima.productosPrevios);
      guardarProductosLocal(ultima.productosPrevios);
      const sinc = ultima.recursoSinc;
      if (sinc?.accion === "AJUSTAR_STOCK") {
        fetch("/api/productos", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productoId: sinc.productoId,
            nuevoStock: sinc.nuevoStock,
          }),
        }).catch(() => {});
      } else if (sinc?.accion === "ELIMINAR_CREADO") {
        fetch(`/api/productos?id=${encodeURIComponent(sinc.productoId)}`, {
          method: "DELETE",
        }).catch(() => {});
      } else if (sinc?.accion === "RESTAURAR_PRODUCTO") {
        fetch("/api/productos", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productoId: sinc.producto.id,
            ...sinc.producto,
          }),
        }).catch(() => {});
      } else if (sinc?.accion === "RECREAR_PRODUCTO") {
        fetch("/api/productos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(sinc.producto),
        }).catch(() => {});
      }
    } else if (ultima.tipo === "CLIENTES") {
      setClientes(ultima.clientesPrevios);
      guardarClientesLocal(ultima.clientesPrevios);
      setClienteIdSeleccionado(ultima.clienteIdPrevio);
      setDireccionEntregaObra(ultima.direccionPrevia);
      setReferenciaObra(ultima.referenciaPrevia);
      const sinc = ultima.recursoSinc;
      if (sinc?.accion === "ELIMINAR_CREADO") {
        fetch(`/api/clientes?id=${encodeURIComponent(sinc.clienteId)}`, {
          method: "DELETE",
        }).catch(() => {});
      } else if (sinc?.accion === "RESTAURAR_CLIENTE") {
        fetch("/api/clientes", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(sinc.cliente),
        }).catch(() => {});
      } else if (sinc?.accion === "RECREAR_CLIENTE") {
        fetch("/api/clientes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(sinc.cliente),
        }).catch(() => {});
      }
    } else if (ultima.tipo === "MARCAS") {
      setMarcasPersonalizadas(ultima.marcasPrevias);
      guardarMarcasLocal(ultima.marcasPrevias);
      setMarcaInventarioFiltroId(ultima.marcaIdPrevia);
      fetch("/api/marcas", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marcas: ultima.marcasPrevias }),
      }).catch(() => {});
    }

    mostrarBanner("AMBAR", `Deshecho (Shift + Supr): ${ultima.descripcion}`);
  };

  // Carga inicial e intercomunicación en tiempo real con SQLite y /comprobantes
  useEffect(() => {
    const teniaProductosLocal =
      typeof window !== "undefined" &&
      Boolean(window.localStorage.getItem(STORAGE_KEYS.PRODUCTOS));
    const teniaClientesLocal =
      typeof window !== "undefined" &&
      Boolean(window.localStorage.getItem(STORAGE_KEYS.CLIENTES));
    const teniaNotasLocal =
      typeof window !== "undefined" &&
      Boolean(window.localStorage.getItem(STORAGE_KEYS.NOTAS));

    setProductos(obtenerProductosLocal());
    setClientes(obtenerClientesLocal());
    setNotas(obtenerNotasLocal());
    setConfigEmpresa(obtenerConfigEmpresaLocal());
    setMarcasPersonalizadas(obtenerMarcasLocal());
    setMovimientosInventario(obtenerMovimientosInventarioLocal());
    setMovimientosCaja(obtenerMovimientosCajaLocal());

    // Hidratar desde SQLite en tiempo real (fundamental tras actualizar o instalar en otra PC productiva)
    fetch("/api/productos", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!d?.ok || d?.modoLocal || !Array.isArray(d.productos)) return;
        const srvProds = d.productos as ProductoItem[];
        if (!teniaProductosLocal && srvProds.length > 0) {
          setProductos(srvProds);
          guardarProductosLocal(srvProds);
        } else if (srvProds.length > 0) {
          const locales = obtenerProductosLocal();
          const idsYCodigosLocales = new Set(
            locales.flatMap((p) => [p.id, p.codigo.toUpperCase()])
          );
          const faltantes = srvProds.filter(
            (sp) =>
              !idsYCodigosLocales.has(sp.id) &&
              !idsYCodigosLocales.has(sp.codigo.toUpperCase())
          );
          if (faltantes.length > 0) {
            const combinados = [...faltantes, ...locales];
            setProductos(combinados);
            guardarProductosLocal(combinados);
          }
        }
      })
      .catch(() => {});

    fetch("/api/clientes", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!d?.ok || d?.modoLocal || !Array.isArray(d.clientes)) return;
        const srvClientes = d.clientes as ClienteItem[];
        const mostrador =
          srvClientes.find((c) => c.id === "cli-mostrador") ||
          CLIENTES_INICIALES[0];
        const otrosSrv = srvClientes.filter((c) => c.id !== "cli-mostrador");
        const listaSrvCompleta = [mostrador, ...otrosSrv];

        if (!teniaClientesLocal) {
          setClientes(listaSrvCompleta);
          guardarClientesLocal(listaSrvCompleta);
        } else {
          const locales = obtenerClientesLocal();
          const idsLocales = new Set(
            locales.flatMap((c) => [c.id, c.codigoCliente.toUpperCase()])
          );
          const faltantes = otrosSrv.filter(
            (sc) =>
              !idsLocales.has(sc.id) &&
              !idsLocales.has(sc.codigoCliente.toUpperCase())
          );
          if (faltantes.length > 0) {
            const combinados = [...locales, ...faltantes];
            setClientes(combinados);
            guardarClientesLocal(combinados);
          }
        }
      })
      .catch(() => {});

    fetch("/api/marcas")
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && Array.isArray(d.marcas) && d.marcas.length > 0) {
          setMarcasPersonalizadas(d.marcas);
          guardarMarcasLocal(d.marcas);
        }
      })
      .catch(() => {});

    fetch("/api/configuracion")
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && d.config) {
          setConfigEmpresa(d.config);
          guardarConfigEmpresaLocal(d.config);
        }
      })
      .catch(() => {});

    // Consultar estado inicial del túnel ngrok (inicia apagado por defecto para ahorrar 1 GB/mes)
    if (
      typeof window !== "undefined" &&
      window.cimentaDesktop?.obtenerInfoEntorno
    ) {
      window.cimentaDesktop
        .obtenerInfoEntorno()
        .then((info) => {
          if (typeof info?.ngrokActivo === "boolean") {
            setTunelNgrokActivo(info.ngrokActivo);
          }
          if (info?.ngrokError) {
            setErrorTunelNgrok(info.ngrokError);
          }
        })
        .catch(() => {});
    }
    fetch("/api/sistema/tunel")
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && d.activo) {
          setTunelNgrokActivo(true);
        }
      })
      .catch(() => {});

    const handleSync = () => {
      const ntsActualizadas = obtenerNotasLocal();
      setNotas(ntsActualizadas);
      setProductos(obtenerProductosLocal());
      setClientes(obtenerClientesLocal());
      setConfigEmpresa(obtenerConfigEmpresaLocal());
      setMarcasPersonalizadas(obtenerMarcasLocal());
      setMovimientosInventario(obtenerMovimientosInventarioLocal());
      setMovimientosCaja(obtenerMovimientosCajaLocal());

      const recienSubida = ntsActualizadas.find(
        (n) =>
          !esCotizacionNota(n) &&
          n.estatusPago === "EN_REVISION" &&
          !n.alertaRevisionVista
      );
      if (recienSubida) {
        mostrarBanner(
          "AMBAR",
          `¡NUEVO COMPROBANTE RECIBIDO! El cliente subió comprobante para el folio ${recienSubida.folio}. Estatus cambiado a "En Revisión".`
        );
      }
    };

    window.addEventListener("storage", handleSync);
    let bc: BroadcastChannel | null = null;
    if ("BroadcastChannel" in window) {
      bc = new BroadcastChannel(STORAGE_KEYS.CHANNEL);
      bc.onmessage = handleSync;
    }

    let cancelado = false;
    let sincronizacionInicialNotasLista = teniaNotasLocal;
    const sincronizarDesdeServidorRemoto = async () => {
      if (
        cancelado ||
        (typeof document !== "undefined" &&
          document.visibilityState === "hidden")
      ) {
        return;
      }

      try {
        const res = await fetch("/api/notas", { cache: "no-store" });
        const data = await res.json().catch(() => null);
        if (
          cancelado ||
          !data?.ok ||
          data?.modoLocal ||
          !Array.isArray(data.notas)
        ) {
          return;
        }

        const servidorNotas = data.notas as NotaRemisionItem[];
        if (!sincronizacionInicialNotasLista) {
          sincronizacionInicialNotasLista = true;
          guardarNotasLocal(servidorNotas);
          setNotas(servidorNotas);
          return;
        }

        const actuales = obtenerNotasLocal();
        let huboCambios = false;
        let folioNuevoComprobante: string | null = null;
        let folioNuevaEvidencia: string | null = null;

        const actualizadas = actuales.map((localNota) => {
          const srvNota = servidorNotas.find(
            (s) =>
              s.id === localNota.id ||
              s.folio.toUpperCase() === localNota.folio.toUpperCase()
          );
          if (!srvNota) return localNota;

          const idsLocales = new Set(
            (localNota.archivosAdjuntos || []).map((a) => a.id)
          );
          const srvAdjuntos = srvNota.archivosAdjuntos || [];
          const nuevosAdjuntos = srvAdjuntos.filter(
            (a) => !idsLocales.has(a.id)
          );
          const cambioRevision =
            srvNota.estatusPago === "EN_REVISION" &&
            localNota.estatusPago !== "EN_REVISION";

          if (nuevosAdjuntos.length === 0 && !cambioRevision) {
            return localNota;
          }

          huboCambios = true;
          const primerNuevo = nuevosAdjuntos[0];
          if (
            primerNuevo?.tipoArchivo === "COMPROBANTE_TRANSFERENCIA" ||
            cambioRevision
          ) {
            if (!srvNota.alertaRevisionVista) {
              folioNuevoComprobante = localNota.folio;
            }
          } else if (primerNuevo) {
            folioNuevaEvidencia = localNota.folio;
          }

          return {
            ...localNota,
            archivosAdjuntos: [
              ...nuevosAdjuntos,
              ...(localNota.archivosAdjuntos || []),
            ],
            estatusPago: cambioRevision
              ? "EN_REVISION"
              : localNota.estatusPago,
            metodoPago: cambioRevision
              ? "TRANSFERENCIA"
              : localNota.metodoPago,
            alertaRevisionVista: cambioRevision
              ? Boolean(srvNota.alertaRevisionVista)
              : localNota.alertaRevisionVista,
          };
        });

        if (huboCambios && !cancelado) {
          guardarNotasLocal(actualizadas);
          setNotas(actualizadas);

          if (folioNuevoComprobante) {
            mostrarBanner(
              "AMBAR",
              `¡NUEVO COMPROBANTE RECIBIDO! Subieron un comprobante móvil para el folio ${folioNuevoComprobante}. Estatus cambiado a "En Revisión".`
            );
          } else if (folioNuevaEvidencia) {
            mostrarBanner(
              "AZUL",
              `¡EVIDENCIA MÓVIL RECIBIDA! El operador adjuntó una fotografía al folio ${folioNuevaEvidencia}.`
            );
          }
        }
      } catch {
        // Ignorar errores transitorios de red en polling
      }
    };

    sincronizarDesdeServidorRemoto();
    const intervaloSync = setInterval(sincronizarDesdeServidorRemoto, 8000);

    return () => {
      cancelado = true;
      clearInterval(intervaloSync);
      window.removeEventListener("storage", handleSync);
      bc?.close();
    };
  }, []);

  const mostrarBanner = (
    tipo: "VERDE" | "AMBAR" | "AZUL",
    texto: string
  ) => {
    setMensajeOperacion({ tipo, texto });
    setTimeout(() => {
      setMensajeOperacion((prev) => (prev?.texto === texto ? null : prev));
    }, 6500);
  };

  const handleGuardarConfigEmpresa = (nuevaConfig: EmpresaClienteConfig) => {
    setConfigEmpresa(nuevaConfig);
    guardarConfigEmpresaLocal(nuevaConfig);
    setNumeroFolioManual("");

    fetch("/api/configuracion", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(nuevaConfig),
    }).catch(() => {});

    mostrarBanner(
      "VERDE",
      `Configuración de "${nuevaConfig.nombreEmpresa}" guardada. Folio consecutivo configurado en NR-${nuevaConfig.folioInicialNota}.`
    );
  };

  // Encender o apagar bajo demanda el túnel ngrok para cuidar el límite de 1 GB/mes
  const handleCambiarEstadoTunelNgrok = async (encender: boolean) => {
    if (cambiandoTunelNgrok) return;
    setCambiandoTunelNgrok(true);
    setErrorTunelNgrok(null);

    try {
      let resultado: {
        ok?: boolean;
        activo?: boolean;
        url?: string | null;
        error?: string | null;
      } | null = null;

      if (
        typeof window !== "undefined" &&
        typeof window.cimentaDesktop?.cambiarEstadoTunel === "function"
      ) {
        resultado = await window.cimentaDesktop.cambiarEstadoTunel(encender);
        if (!encender) {
          fetch("/api/sistema/tunel", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ encender: false }),
          }).catch(() => {});
        }
      } else {
        const res = await fetch("/api/sistema/tunel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ encender }),
        });
        resultado = await res.json().catch(() => null);
      }

      const quedoActivo = Boolean(resultado?.activo);
      setTunelNgrokActivo(quedoActivo);
      setErrorTunelNgrok(resultado?.error || null);

      if (encender && quedoActivo) {
        mostrarBanner(
          "VERDE",
          "Portal Móvil Ngrok ENCENDIDO: los celulares ya pueden subir comprobantes y fotos de evidencia."
        );
      } else if (!encender && !quedoActivo) {
        mostrarBanner(
          "AZUL",
          "Portal Móvil Ngrok APAGADO: ahorro de datos activo (0 consumo del límite gratuito de 1 GB/mes)."
        );
      } else if (resultado?.error) {
        mostrarBanner(
          "AMBAR",
          `No se pudo activar el túnel ngrok: ${resultado.error}`
        );
      }
    } catch (err: any) {
      setErrorTunelNgrok(err?.message || "Error al cambiar estado del túnel");
    } finally {
      setCambiandoTunelNgrok(false);
    }
  };

  // Limpiar filtros activos de Inventario (reutilizado por botón y tecla Esc)
  const hayFiltrosInventario =
    busquedaInventario !== "" ||
    modoFiltroInventario !== "TODOS" ||
    categoriaInventarioFiltro !== "TODOS" ||
    marcaInventarioFiltroId !== null ||
    soloAlertasStockInventario;

  const limpiarFiltrosInventario = () => {
    setBusquedaInventario("");
    setModoFiltroInventario("TODOS");
    setCategoriaInventarioFiltro("TODOS");
    setMarcaInventarioFiltroId(null);
    setSoloAlertasStockInventario(false);
  };

  // Atajos de teclado de escritorio:
  // F1 (Catálogo), F2 (Buscar), F3 (Nuevo Cliente), F4 (Nuevo Producto),
  // F5 (Cobrar/Emitir), F6 (Punto de Venta), F7 (Inventario), F8 (Estado de Cuenta y Corte),
  // Shift+Supr (Deshacer último cambio), Esc (Cerrar modal o Limpiar filtros)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && (e.key === "Delete" || e.key === "Del")) {
        e.preventDefault();
        handleDeshacerUltimoCambio();
        return;
      }

      if (e.key === "F1") {
        e.preventDefault();
        if (
          modalConfigAbierto ||
          modalClientesAbierto ||
          modalProductoAbierto ||
          modalFinalizarDiaAbierto ||
          modalListaPreciosAbierto ||
          modalEnlaceMovilAbierto ||
          modalConfirmarCobroAbierto
        ) {
          return;
        }
        if (vistaActiva !== "POS") {
          setVistaActiva("POS");
          setCatalogoDesplegado(true);
        } else {
          setCatalogoDesplegado((prev) => !prev);
        }
      } else if (e.key === "F2") {
        e.preventDefault();
        setVistaActiva("POS");
        setCatalogoDesplegado(true);
        inputBusquedaRef.current?.focus();
        inputBusquedaRef.current?.select();
      } else if (e.key === "F3") {
        e.preventDefault();
        setMenuLateralAbierto(false);
        setModalConfigAbierto(false);
        setModalListaPreciosAbierto(false);
        setModalEnlaceMovilAbierto(false);
        setModalProductoAbierto(false);
        setModalFinalizarDiaAbierto(false);
        setModalMarcaAbierto(false);
        setModalConfirmarCobroAbierto(false);
        setModalClientesAbierto(true);
      } else if (e.key === "F4") {
        e.preventDefault();
        setMenuLateralAbierto(false);
        setModalConfigAbierto(false);
        setModalListaPreciosAbierto(false);
        setModalEnlaceMovilAbierto(false);
        setModalClientesAbierto(false);
        setModalFinalizarDiaAbierto(false);
        setModalMarcaAbierto(false);
        setModalConfirmarCobroAbierto(false);
        setProductoEditarActivo(null);
        setModalProductoAbierto(true);
      } else if (e.key === "F5") {
        e.preventDefault();
        if (modalConfirmarCobroAbierto) {
          setModalConfirmarCobroAbierto(false);
          ejecutarEmisionNotaRemision();
          return;
        }
        if (carrito.length > 0) {
          handleEmitirNotaRemision();
        }
      } else if (e.key === "F6") {
        e.preventDefault();
        setVistaActiva("POS");
      } else if (e.key === "F7") {
        e.preventDefault();
        setVistaActiva("INVENTARIO");
      } else if (e.key === "F8") {
        e.preventDefault();
        setVistaActiva("CORTES");
      } else if (e.key === "Escape") {
        if (e.defaultPrevented) return;

        if (solicitudEliminacion) {
          setSolicitudEliminacion(null);
          return;
        }
        if (alertaCreditoNuevaNota) {
          setAlertaCreditoNuevaNota(null);
          return;
        }
        if (modalConfirmarCobroAbierto) {
          setModalConfirmarCobroAbierto(false);
          return;
        }
        if (visorAdjuntoActivo) {
          setVisorAdjuntoActivo(null);
          return;
        }
        if (modalEnlaceMovilAbierto) {
          setModalEnlaceMovilAbierto(false);
          return;
        }
        if (notaEstadoCuentaActiva || clienteEstadoCuentaActivo) {
          setNotaEstadoCuentaActiva(null);
          setClienteEstadoCuentaActivo(null);
          return;
        }
        if (notaEditarPrecioActiva) {
          setNotaEditarPrecioActiva(null);
          return;
        }
        if (modalMergeNotasContexto.abierto) {
          setModalMergeNotasContexto({ abierto: false });
          return;
        }
        if (modalConfigAbierto) {
          setModalConfigAbierto(false);
          return;
        }
        if (modalListaPreciosAbierto) {
          setModalListaPreciosAbierto(false);
          return;
        }
        if (modalClientesAbierto) {
          setModalClientesAbierto(false);
          return;
        }
        if (modalProductoAbierto) {
          setModalProductoAbierto(false);
          setProductoEditarActivo(null);
          return;
        }
        if (modalMarcaAbierto) {
          setModalMarcaAbierto(false);
          setMarcaEditarActiva(null);
          return;
        }
        if (tipoModalMovimientoInv !== null) {
          setTipoModalMovimientoInv(null);
          return;
        }
        if (modalHistorialMovimientosAbierto) {
          setModalHistorialMovimientosAbierto(false);
          return;
        }
        if (notaEvidenciaActiva) {
          setNotaEvidenciaActiva(null);
          return;
        }
        if (notaDetalleActiva) {
          setNotaDetalleActiva(null);
          return;
        }
        if (menuLateralAbierto) {
          setMenuLateralAbierto(false);
          return;
        }

        if (document.body.querySelector(".fixed.inset-0")) {
          return;
        }

        if (vistaActiva === "INVENTARIO") {
          if (hayFiltrosInventario) {
            e.preventDefault();
            limpiarFiltrosInventario();
            if (document.activeElement instanceof HTMLElement) {
              document.activeElement.blur();
            }
          }
          return;
        }

        if (vistaActiva === "CORTES") {
          return;
        }

        if (busqueda) {
          setBusqueda("");
          return;
        }
        if (carrito.length > 0) {
          handleCancelarNotaActual();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  // Cambiar cliente autocompleta dirección de entrega en obra y despliega catálogo
  const handleSeleccionarCliente = (id: string) => {
    if (id !== clienteIdSeleccionado) {
      const cliNombre = clientes.find((c) => c.id === id)?.nombre;
      registrarUndoCarrito(
        cliNombre
          ? `Selección de cliente (${cliNombre})`
          : "Limpiar cliente seleccionado"
      );
    }
    setClienteIdSeleccionado(id);
    setMostrarSugerenciasCliente(false);
    if (!id) {
      setDireccionEntregaObra("");
      setReferenciaObra("");
      return;
    }

    setCatalogoDesplegado(true);
    const cli = clientes.find((c) => c.id === id);
    if (cli) {
      setDireccionEntregaObra(
        cli.direccionObraDefault || "Entrega en Patio / Mostrador"
      );
      setReferenciaObra(
        cli.contactoObra ? `Recibe: ${cli.contactoObra}` : ""
      );

      const creditoCli = calcularEstadoCreditoCliente(cli, notas);
      if (creditoCli.excedeActual) {
        mostrarBanner(
          "AMBAR",
          `ALERTA DE CRÉDITO: ${cli.nombre} ya excede su límite autorizado (${formatearMoneda(
            creditoCli.saldoPendienteActual
          )} / límite ${formatearMoneda(creditoCli.limiteCredito)}).`
        );
      }
    }
  };

  // Filtrado instantáneo de clientes para el buscador de la Nota de Remisión
  const clientesFiltradosNota = useMemo(() => {
    const q = busquedaClienteNota.toLowerCase().trim();
    if (!q) return clientes;
    return clientes.filter(
      (c) =>
        c.nombre.toLowerCase().includes(q) ||
        c.codigoCliente.toLowerCase().includes(q) ||
        (c.telefono && c.telefono.toLowerCase().includes(q)) ||
        (c.rfc && c.rfc.toLowerCase().includes(q)) ||
        (c.direccionObraDefault &&
          c.direccionObraDefault.toLowerCase().includes(q)) ||
        (c.contactoObra && c.contactoObra.toLowerCase().includes(q))
    );
  }, [clientes, busquedaClienteNota]);

  // Alta, edición y baja de Clientes
  const handleAgregarCliente = (nuevoCliente: ClienteItem) => {
    registrarUndoClientes(`Alta de cliente "${nuevoCliente.nombre}"`, {
      accion: "ELIMINAR_CREADO",
      clienteId: nuevoCliente.id,
    });
    const actualizados = [...clientes, nuevoCliente];
    setClientes(actualizados);
    guardarClientesLocal(actualizados);
    setClienteIdSeleccionado(nuevoCliente.id);
    setDireccionEntregaObra(
      nuevoCliente.direccionObraDefault || "Entrega en Patio / Mostrador"
    );
    setReferenciaObra(
      nuevoCliente.contactoObra ? `Recibe: ${nuevoCliente.contactoObra}` : ""
    );

    fetch("/api/clientes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(nuevoCliente),
    }).catch(() => {});

    mostrarBanner(
      "VERDE",
      `Cliente "${nuevoCliente.nombre}" (${nuevoCliente.codigoCliente}) registrado y seleccionado.`
    );
  };

  const handleActualizarCliente = (clienteActualizado: ClienteItem) => {
    const cliPrevio = clientes.find((c) => c.id === clienteActualizado.id);
    if (cliPrevio) {
      registrarUndoClientes(`Editar cliente "${cliPrevio.nombre}"`, {
        accion: "RESTAURAR_CLIENTE",
        cliente: { ...cliPrevio },
      });
    }
    const actualizados = clientes.map((c) =>
      c.id === clienteActualizado.id ? clienteActualizado : c
    );
    setClientes(actualizados);
    guardarClientesLocal(actualizados);

    if (clienteIdSeleccionado === clienteActualizado.id) {
      setDireccionEntregaObra(
        clienteActualizado.direccionObraDefault || "Entrega en Patio / Mostrador"
      );
      setReferenciaObra(
        clienteActualizado.contactoObra
          ? `Recibe: ${clienteActualizado.contactoObra}`
          : ""
      );
    }

    fetch("/api/clientes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(clienteActualizado),
    }).catch(() => {});

    mostrarBanner(
      "VERDE",
      `Ficha de "${clienteActualizado.nombre}" actualizada (Límite de crédito: ${formatearMoneda(
        clienteActualizado.limiteCredito
      )}).`
    );
  };

  const handleEliminarCliente = (clienteId: string) => {
    if (clienteId === "cli-mostrador") return;
    const cliEliminado = clientes.find((c) => c.id === clienteId);
    if (cliEliminado) {
      registrarUndoClientes(`Eliminar cliente "${cliEliminado.nombre}"`, {
        accion: "RECREAR_CLIENTE",
        cliente: { ...cliEliminado },
      });
    }
    const actualizados = clientes.filter((c) => c.id !== clienteId);
    setClientes(actualizados);
    guardarClientesLocal(actualizados);
    if (clienteIdSeleccionado === clienteId) {
      setClienteIdSeleccionado("");
      setDireccionEntregaObra("");
      setReferenciaObra("");
    }

    fetch(`/api/clientes?id=${encodeURIComponent(clienteId)}`, {
      method: "DELETE",
    }).catch(() => {});

    mostrarBanner("AZUL", "Cliente eliminado del directorio.");
  };

  // Alta, edición y baja de Productos del Inventario
  const handleAgregarProducto = (nuevoProducto: ProductoItem) => {
    registrarUndoProductos(`Agregar producto "${nuevoProducto.nombre}"`, {
      accion: "ELIMINAR_CREADO",
      productoId: nuevoProducto.id,
    });
    const actualizados = [nuevoProducto, ...productos];
    setProductos(actualizados);
    guardarProductosLocal(actualizados);

    fetch("/api/productos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(nuevoProducto),
    }).catch(() => {});

    mostrarBanner(
      "VERDE",
      `Material "${nuevoProducto.nombre}" (${nuevoProducto.codigo}) agregado al inventario.`
    );
  };

  const handleActualizarProducto = (productoEditado: ProductoItem) => {
    const prodPrevio = productos.find((p) => p.id === productoEditado.id);
    if (prodPrevio) {
      registrarUndoProductos(`Editar producto "${prodPrevio.nombre}"`, {
        accion: "RESTAURAR_PRODUCTO",
        producto: { ...prodPrevio },
      });
    }
    const actualizados = productos.map((p) =>
      p.id === productoEditado.id ? productoEditado : p
    );
    setProductos(actualizados);
    guardarProductosLocal(actualizados);

    // Actualizar también si el producto está en el carrito actual
    const unidadesEditadas = obtenerUnidadesProducto(productoEditado);
    setCarrito((prev) =>
      prev.map((item) => {
        if (item.productoId !== productoEditado.id) return item;
        const uMatch =
          unidadesEditadas.find(
            (u) => u.unidadMedida === item.unidadMedida
          ) || unidadesEditadas[0];
        const calc = calcularPrecioUnidadConDescuento(uMatch, item.cantidad);
        const equiv = calcularEquivalenciaStockUnidad(
          productoEditado,
          uMatch,
          item.cantidad
        );
        return {
          ...item,
          codigoProducto: productoEditado.codigo,
          nombreProducto: productoEditado.nombre,
          categoria: productoEditado.categoria,
          unidadMedida: uMatch.unidadMedida,
          unidadEtiqueta: uMatch.unidadEtiqueta,
          precioBaseUnitario: uMatch.precioUnitario,
          precioUnitario: calc.precioUnitarioEfectivo,
          descuentoUnidadCompletaAplicado: calc.aplicaDescuentoEnCantidad,
          tipoDescuentoUnidad: uMatch.tipoDescuento,
          valorDescuentoUnidad: uMatch.valorDescuento,
          cantidadMinimaDescuento: uMatch.cantidadMinimaDescuento,
          precioMayoreoPorUnidad: uMatch.precioMayoreoPorUnidad,
          ahorroDescuentoTotal: calc.ahorroTotal,
          descuentoStockEnUnidadBase: equiv.descuentoEnStockPrincipal,
          subtotal: calc.subtotal,
          permiteDecimales: uMatch.permiteDecimales,
          pasoIncremento: uMatch.pasoIncremento,
        };
      })
    );

    fetch("/api/productos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productoId: productoEditado.id,
        ...productoEditado,
      }),
    }).catch(() => {});

    setProductoEditarActivo(null);
    mostrarBanner(
      "AZUL",
      `Material "${productoEditado.nombre}" (${productoEditado.codigo}) actualizado exitosamente.`
    );
  };

  const handleEliminarProducto = (producto: ProductoItem) => {
    registrarUndoProductos(`Eliminar producto "${producto.nombre}"`, {
      accion: "RECREAR_PRODUCTO",
      producto: { ...producto },
    });
    const actualizados = productos.filter((p) => p.id !== producto.id);
    setProductos(actualizados);
    guardarProductosLocal(actualizados);
    setCarrito((prev) => prev.filter((item) => item.productoId !== producto.id));

    fetch(`/api/productos?id=${encodeURIComponent(producto.id)}`, {
      method: "DELETE",
    }).catch(() => {});

    mostrarBanner(
      "AZUL",
      `Material "${producto.nombre}" (${producto.codigo}) eliminado del inventario.`
    );
  };

  // Guardar o actualizar un recuadro de marca personalizada en Inventario
  const handleGuardarMarcaPersonalizada = (marca: MarcaPersonalizadaItem) => {
    registrarUndoMarcas(`Guardar marca "${marca.nombre}"`);
    const existe = marcasPersonalizadas.some((m) => m.id === marca.id);
    const actualizadas = existe
      ? marcasPersonalizadas.map((m) => (m.id === marca.id ? marca : m))
      : [...marcasPersonalizadas, marca];

    setMarcasPersonalizadas(actualizadas);
    guardarMarcasLocal(actualizadas);
    setMarcaEditarActiva(null);

    fetch("/api/marcas", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ marcas: actualizadas }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && Array.isArray(d.marcas)) {
          setMarcasPersonalizadas(d.marcas);
          guardarMarcasLocal(d.marcas);
        }
      })
      .catch(() => {});

    mostrarBanner(
      "VERDE",
      `Marca personalizada "${marca.nombre}" guardada (filtra productos con "${marca.palabraClave}").`
    );
  };

  const handleEliminarMarcaPersonalizada = (marcaId: string) => {
    registrarUndoMarcas("Eliminar recuadro de marca");
    const actualizadas = marcasPersonalizadas.filter((m) => m.id !== marcaId);
    setMarcasPersonalizadas(actualizadas);
    guardarMarcasLocal(actualizadas);
    if (marcaInventarioFiltroId === marcaId) {
      setMarcaInventarioFiltroId(null);
    }

    fetch("/api/marcas", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ marcas: actualizadas }),
    }).catch(() => {});

    mostrarBanner("AZUL", "Recuadro de marca eliminado del inventario.");
  };

  // Normalizador sin acentos para coincidencias de marcas y búsqueda en Inventario
  const normalizarTextoInv = (txt: string) =>
    String(txt || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();

  const marcaActivaInventarioObj = useMemo(
    () =>
      marcasPersonalizadas.find((m) => m.id === marcaInventarioFiltroId) ||
      null,
    [marcasPersonalizadas, marcaInventarioFiltroId]
  );

  // Productos filtrados para el Módulo de Inventario (por categoría, código, nombre y marca personalizada)
  const productosInventarioFiltrados = useMemo(() => {
    const q = normalizarTextoInv(busquedaInventario);
    const palabraMarca = marcaActivaInventarioObj
      ? normalizarTextoInv(
          marcaActivaInventarioObj.palabraClave ||
            marcaActivaInventarioObj.nombre
        )
      : "";

    return productos.filter((p) => {
      const coincideCat =
        categoriaInventarioFiltro === "TODOS" ||
        p.categoria === categoriaInventarioFiltro;
      const coincideStock =
        !soloAlertasStockInventario || p.stockActual <= p.stockMinimo;

      const nombreNorm = normalizarTextoInv(p.nombre);
      const codigoNorm = normalizarTextoInv(p.codigo);
      const catNorm = normalizarTextoInv(p.categoria);

      const coincideMarca = !palabraMarca || nombreNorm.includes(palabraMarca);

      let coincideBusqueda = true;
      if (q) {
        if (modoFiltroInventario === "NOMBRE") {
          coincideBusqueda = nombreNorm.includes(q);
        } else if (modoFiltroInventario === "CODIGO") {
          coincideBusqueda = codigoNorm.includes(q);
        } else {
          coincideBusqueda =
            nombreNorm.includes(q) ||
            codigoNorm.includes(q) ||
            catNorm.includes(q);
        }
      }

      return coincideCat && coincideStock && coincideMarca && coincideBusqueda;
    });
  }, [
    productos,
    busquedaInventario,
    modoFiltroInventario,
    categoriaInventarioFiltro,
    marcaActivaInventarioObj,
    soloAlertasStockInventario,
  ]);

  // Productos filtrados para panel izquierdo
  const productosFiltrados = useMemo(() => {
    const q = busqueda.toLowerCase().trim();
    return productos.filter((p) => {
      const coincideCat =
        categoriaActiva === "TODOS" || p.categoria === categoriaActiva;
      const coincideTexto =
        !q ||
        p.nombre.toLowerCase().includes(q) ||
        p.codigo.toLowerCase().includes(q) ||
        p.categoria.toLowerCase().includes(q);
      return coincideCat && coincideTexto;
    });
  }, [productos, busqueda, categoriaActiva]);

  // Alertas activas
  const productosEnAlertaStock = useMemo(
    () => productos.filter((p) => p.stockActual <= p.stockMinimo),
    [productos]
  );

  const notasConfirmadas = useMemo(
    () => notas.filter((n) => !esCotizacionNota(n)),
    [notas]
  );

  const notasEnRevision = useMemo(
    () => notasConfirmadas.filter((n) => n.estatusPago === "EN_REVISION"),
    [notasConfirmadas]
  );

  // Agregar o sumar cantidad según la unidad seleccionada (con soporte decimal/entero y descuento por unidad completa)
  const agregarAlCarrito = (
    producto: ProductoItem,
    cantidadAgregar?: number,
    unidadConfig?: UnidadVentaProducto
  ) => {
    const unidadElegida = unidadConfig || obtenerUnidadesProducto(producto)[0];
    const delta =
      typeof cantidadAgregar === "number"
        ? cantidadAgregar
        : unidadElegida.permiteDecimales
        ? unidadElegida.pasoIncremento
        : 1;

    registrarUndoCarrito(
      `Agregar ${delta} ${unidadElegida.unidadEtiqueta} de ${producto.nombre}`
    );

    setCarrito((prev) => {
      const index = prev.findIndex(
        (i) =>
          i.productoId === producto.id &&
          (i.unidadMedida || producto.unidadMedida) ===
            unidadElegida.unidadMedida &&
          i.unidadEtiqueta === unidadElegida.unidadEtiqueta
      );
      if (index >= 0) {
        const copia = [...prev];
        const nuevaCant = Number((copia[index].cantidad + delta).toFixed(3));
        const calculo = calcularPrecioUnidadConDescuento(
          unidadElegida,
          nuevaCant
        );
        const equiv = calcularEquivalenciaStockUnidad(
          producto,
          unidadElegida,
          nuevaCant
        );
        copia[index] = {
          ...copia[index],
          cantidad: nuevaCant,
          precioBaseUnitario: unidadElegida.precioUnitario,
          precioUnitario: calculo.precioUnitarioEfectivo,
          descuentoUnidadCompletaAplicado: calculo.aplicaDescuentoEnCantidad,
          tipoDescuentoUnidad: unidadElegida.tipoDescuento,
          valorDescuentoUnidad: unidadElegida.valorDescuento,
          cantidadMinimaDescuento: unidadElegida.cantidadMinimaDescuento,
          precioMayoreoPorUnidad: unidadElegida.precioMayoreoPorUnidad,
          ahorroDescuentoTotal: calculo.ahorroTotal,
          descuentoStockEnUnidadBase: equiv.descuentoEnStockPrincipal,
          subtotal: calculo.subtotal,
        };
        return copia;
      }

      const cantInicial =
        typeof cantidadAgregar === "number" ? cantidadAgregar : 1;
      const calculoInicial = calcularPrecioUnidadConDescuento(
        unidadElegida,
        cantInicial
      );
      const equivInicial = calcularEquivalenciaStockUnidad(
        producto,
        unidadElegida,
        cantInicial
      );
      return [
        ...prev,
        {
          id: `det-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productoId: producto.id,
          codigoProducto: producto.codigo,
          nombreProducto: producto.nombre,
          categoria: producto.categoria,
          cantidad: cantInicial,
          unidadMedida: unidadElegida.unidadMedida,
          unidadEtiqueta: unidadElegida.unidadEtiqueta,
          precioBaseUnitario: unidadElegida.precioUnitario,
          precioUnitario: calculoInicial.precioUnitarioEfectivo,
          descuentoUnidadCompletaAplicado:
            calculoInicial.aplicaDescuentoEnCantidad,
          tipoDescuentoUnidad: unidadElegida.tipoDescuento,
          valorDescuentoUnidad: unidadElegida.valorDescuento,
          cantidadMinimaDescuento: unidadElegida.cantidadMinimaDescuento,
          precioMayoreoPorUnidad: unidadElegida.precioMayoreoPorUnidad,
          ahorroDescuentoTotal: calculoInicial.ahorroTotal,
          descuentoStockEnUnidadBase: equivInicial.descuentoEnStockPrincipal,
          subtotal: calculoInicial.subtotal,
          permiteDecimales: unidadElegida.permiteDecimales,
          pasoIncremento: unidadElegida.pasoIncremento,
        },
      ];
    });
  };

  // Actualizar cantidad decimal o entera directamente en el carrito recalculando descuento por unidad completa o volumen de piezas
  const actualizarCantidadCarrito = (detalleId: string, valorTexto: string) => {
    const num = parseFloat(valorTexto);
    if (isNaN(num) || num < 0) return;

    registrarUndoCarrito("Editar cantidad en nota", `cant-${detalleId}`);

    setCarrito((prev) =>
      prev.map((item) => {
        if (item.id !== detalleId) return item;
        const cantidadFinal = item.permiteDecimales
          ? Number(num.toFixed(3))
          : Math.max(1, Math.round(num));
        const calculo = calcularPrecioUnidadConDescuento(
          {
            precioUnitario: item.precioBaseUnitario ?? item.precioUnitario,
            aplicaDescuentoUnidadCompleta:
              Number(item.valorDescuentoUnidad || 0) > 0 ||
              Number(item.precioMayoreoPorUnidad || 0) > 0,
            tipoDescuento: item.tipoDescuentoUnidad,
            valorDescuento: item.valorDescuentoUnidad,
            cantidadMinimaDescuento: item.cantidadMinimaDescuento,
            precioMayoreoPorUnidad: item.precioMayoreoPorUnidad,
          },
          cantidadFinal
        );
        const prodRef = productos.find((p) => p.id === item.productoId);
        let descuentoBase = cantidadFinal;
        if (prodRef) {
          const uMatch =
            obtenerUnidadesProducto(prodRef).find(
              (u) => u.unidadMedida === item.unidadMedida
            ) || obtenerUnidadesProducto(prodRef)[0];
          descuentoBase = calcularEquivalenciaStockUnidad(
            prodRef,
            uMatch,
            cantidadFinal
          ).descuentoEnStockPrincipal;
        }
        return {
          ...item,
          cantidad: cantidadFinal,
          precioUnitario: calculo.precioUnitarioEfectivo,
          descuentoUnidadCompletaAplicado: calculo.aplicaDescuentoEnCantidad,
          ahorroDescuentoTotal: calculo.ahorroTotal,
          descuentoStockEnUnidadBase: descuentoBase,
          subtotal: calculo.subtotal,
        };
      })
    );
  };

  const incrementarDecrementarItem = (detalleId: string, factor: 1 | -1) => {
    registrarUndoCarrito("Ajustar cantidad en nota");
    setCarrito((prev) =>
      prev
        .map((item) => {
          if (item.id !== detalleId) return item;
          const paso = item.pasoIncremento || (item.permiteDecimales ? 0.5 : 1);
          const nuevaCantidad = Number(
            (item.cantidad + factor * paso).toFixed(3)
          );
          if (nuevaCantidad <= 0) return null;
          const calculo = calcularPrecioUnidadConDescuento(
            {
              precioUnitario: item.precioBaseUnitario ?? item.precioUnitario,
              aplicaDescuentoUnidadCompleta:
                Number(item.valorDescuentoUnidad || 0) > 0 ||
                Number(item.precioMayoreoPorUnidad || 0) > 0,
              tipoDescuento: item.tipoDescuentoUnidad,
              valorDescuento: item.valorDescuentoUnidad,
              cantidadMinimaDescuento: item.cantidadMinimaDescuento,
              precioMayoreoPorUnidad: item.precioMayoreoPorUnidad,
            },
            nuevaCantidad
          );
          const prodRef = productos.find((p) => p.id === item.productoId);
          let descuentoBase = nuevaCantidad;
          if (prodRef) {
            const uMatch =
              obtenerUnidadesProducto(prodRef).find(
                (u) => u.unidadMedida === item.unidadMedida
              ) || obtenerUnidadesProducto(prodRef)[0];
            descuentoBase = calcularEquivalenciaStockUnidad(
              prodRef,
              uMatch,
              nuevaCantidad
            ).descuentoEnStockPrincipal;
          }
          return {
            ...item,
            cantidad: nuevaCantidad,
            precioUnitario: calculo.precioUnitarioEfectivo,
            descuentoUnidadCompletaAplicado: calculo.aplicaDescuentoEnCantidad,
            ahorroDescuentoTotal: calculo.ahorroTotal,
            descuentoStockEnUnidadBase: descuentoBase,
            subtotal: calculo.subtotal,
          };
        })
        .filter(Boolean) as DetalleNotaItem[]
    );
  };

  const eliminarDelCarrito = (detalleId: string) => {
    const item = carrito.find((i) => i.id === detalleId);
    registrarUndoCarrito(
      item ? `Quitar "${item.nombreProducto}" de la nota` : "Quitar partida"
    );
    setCarrito((prev) => prev.filter((i) => i.id !== detalleId));
  };

  const limpiarFormularioNotaActual = () => {
    setAlertaCreditoNuevaNota(null);
    setModalConfirmarCobroAbierto(false);
    setCarrito([]);
    setClienteIdSeleccionado("");
    setBusquedaClienteNota("");
    setMostrarSugerenciasCliente(false);
    setDireccionEntregaObra("");
    setReferenciaObra("");
    setEstatusEntregaActual("EN_PATIO");
    setEstatusPagoActual("PAGADO");
    setMetodoPagoActual("EFECTIVO");
    setObservacionesNota("");
    setBusqueda("");
    setNumeroFolioManual("");
    setNombreClienteCotizacion("");
    setFechaExpiracionCotizacion("");
    setModoCotizacion(false);
    setCatalogoDesplegado(false);
    setUnidadCatalogoActiva({});
  };

  const handleCancelarNotaActual = () => {
    registrarUndoCarrito("Limpiar documento en curso");
    limpiarFormularioNotaActual();
    mostrarBanner("AZUL", "Documento en curso limpiado (Atajo Esc).");
  };

  const hoyIsoLocal = useMemo(() => {
    const f = new Date();
    const y = f.getFullYear();
    const m = String(f.getMonth() + 1).padStart(2, "0");
    const d = String(f.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }, []);

  const totalNotaActual = useMemo(
    () =>
      Number(
        carrito.reduce((acc, item) => acc + item.subtotal, 0).toFixed(2)
      ),
    [carrito]
  );

  const numeroFolioSugerido = useMemo(() => {
    const baseConfig =
      typeof configEmpresa.folioInicialNota === "number" &&
      configEmpresa.folioInicialNota >= 1
        ? configEmpresa.folioInicialNota
        : 1043;
    return String(baseConfig);
  }, [configEmpresa.folioInicialNota]);

  const numeroFolioCotizacionSugerido = useMemo(() => {
    let maxNum = 1000;
    for (const n of notas) {
      if (!esCotizacionNota(n)) continue;
      const soloNum = parseInt(
        n.folio.replace(/^COT-?/i, "").replace(/\D/g, ""),
        10
      );
      if (!isNaN(soloNum) && soloNum > maxNum) {
        maxNum = soloNum;
      }
    }
    return String(maxNum + 1);
  }, [notas]);

  const prefijoFolioActual = modoCotizacion ? "COT-" : "NR-";
  const numeroFolioBaseActivo = modoCotizacion
    ? numeroFolioCotizacionSugerido
    : numeroFolioSugerido;

  const numeroFolioActual =
    numeroFolioManual.trim() !== ""
      ? numeroFolioManual.trim()
      : numeroFolioBaseActivo;

  const siguienteFolio = `${prefijoFolioActual}${numeroFolioActual}`;

  const clienteSeleccionadoObj = useMemo(
    () => clientes.find((c) => c.id === clienteIdSeleccionado) || null,
    [clientes, clienteIdSeleccionado]
  );

  const estadoCreditoClienteActual = useMemo(
    () =>
      calcularEstadoCreditoCliente(
        clienteSeleccionadoObj || clientes[0] || CLIENTES_INICIALES[0],
        notas,
        estatusPagoActual === "PAGADO" ? 0 : totalNotaActual
      ),
    [clienteSeleccionadoObj, clientes, notas, estatusPagoActual, totalNotaActual]
  );

  // Ejecución efectiva de emisión de Nota de Remisión o Cotización
  const ejecutarEmisionNotaRemision = async () => {
    if (carrito.length === 0) return;

    if (modoCotizacion && !fechaExpiracionCotizacion.trim()) {
      mostrarBanner(
        "AMBAR",
        "La Fecha de Expiración es obligatoria para emitir una cotización."
      );
      inputFechaExpiracionRef.current?.focus();
      return;
    }

    const numeroLimpio =
      numeroFolioActual.replace(/^(NR|COT)-?/i, "").trim() ||
      numeroFolioBaseActivo;
    const folioElegido = `${prefijoFolioActual}${numeroLimpio}`.toUpperCase();

    const existeDuplicado = notas.some(
      (n) => n.folio.toUpperCase() === folioElegido
    );
    if (existeDuplicado) {
      mostrarBanner(
        "AMBAR",
        `El folio ${folioElegido} ya está registrado. Edita el número de folio arriba para continuar.`
      );
      return;
    }

    const clienteObj =
      clienteSeleccionadoObj || clientes[0] || CLIENTES_INICIALES[0];

    if (modoCotizacion) {
      const nombreFinalCot =
        nombreClienteCotizacion.trim() ||
        (clienteObj.id !== "cli-mostrador"
          ? clienteObj.nombre
          : "Público en General (Cotización)");
      const direccionFinalCot =
        direccionEntregaObra.trim() || "Por definir (Cotización)";
      const fechaExpDate = new Date(`${fechaExpiracionCotizacion}T12:00:00`);
      const fechaExpIso = !isNaN(fechaExpDate.getTime())
        ? fechaExpDate.toISOString()
        : new Date().toISOString();

      const nuevaCotizacion: NotaRemisionItem = {
        id: `cot-${Date.now()}`,
        folio: folioElegido,
        codigoQrToken: `cot-${folioElegido.toLowerCase()}-${Date.now()
          .toString(36)
          .slice(-4)}`,
        clienteId:
          nombreClienteCotizacion.trim() === "" &&
          clienteObj.id !== "cli-mostrador"
            ? clienteObj.id
            : undefined,
        nombreCliente: nombreFinalCot,
        telefonoCliente:
          nombreClienteCotizacion.trim() === "" ? clienteObj.telefono : undefined,
        direccionEntregaObra: direccionFinalCot,
        referenciaObra: referenciaObra.trim(),
        choferAsignado: "Cotización sin entrega programada",
        estatusEntrega: "EN_PATIO",
        estatusPago: "PENDIENTE",
        metodoPago: "EFECTIVO",
        subtotal: totalNotaActual,
        impuestos: 0,
        descuento: 0,
        total: totalNotaActual,
        montoPagado: 0,
        observaciones: observacionesNota.trim(),
        operadorCajero: "Operador Caja 01",
        inventarioDescontado: false,
        esCotizacion: true,
        fechaExpiracion: fechaExpIso,
        alertaRevisionVista: true,
        fechaEmision: new Date().toISOString(),
        detalles: carrito,
        archivosAdjuntos: [],
      };

      // Guardar cotización SIN descontar inventario ni avanzar folio NR-
      const nuevasNotas = [nuevaCotizacion, ...notas];
      setNotas(nuevasNotas);
      guardarNotasLocal(nuevasNotas);

      fetch("/api/notas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nuevaCotizacion),
      }).catch(() => {});

      limpiarFormularioNotaActual();
      setNotaDetalleActiva(nuevaCotizacion);
      mostrarBanner(
        "VERDE",
        `Cotización ${nuevaCotizacion.folio} generada (válida hasta ${fechaExpiracionCotizacion}). No descuenta inventario ni asegura entrega.`
      );
      return;
    }

    const nuevaNota: NotaRemisionItem = {
      id: `nota-${Date.now()}`,
      folio: folioElegido,
      codigoQrToken: `qr-${folioElegido.toLowerCase()}-${Date.now()
        .toString(36)
        .slice(-4)}`,
      clienteId: clienteObj.id,
      nombreCliente: clienteObj.nombre,
      telefonoCliente: clienteObj.telefono,
      direccionEntregaObra:
        direccionEntregaObra.trim() || "Entrega en Patio / Mostrador",
      referenciaObra: referenciaObra.trim(),
      choferAsignado:
        estatusEntregaActual === "EN_PATIO"
          ? "Despacho en Patio"
          : "Unidad Volteo / Plataforma en Turno",
      estatusEntrega: estatusEntregaActual,
      estatusPago: estatusPagoActual,
      metodoPago: metodoPagoActual,
      subtotal: totalNotaActual,
      impuestos: 0,
      descuento: 0,
      total: totalNotaActual,
      montoPagado: estatusPagoActual === "PAGADO" ? totalNotaActual : 0,
      observaciones: observacionesNota.trim(),
      operadorCajero: "Operador Caja 01",
      inventarioDescontado: true,
      esCotizacion: false,
      alertaRevisionVista: estatusPagoActual !== "EN_REVISION",
      fechaEmision: new Date().toISOString(),
      detalles: carrito,
      archivosAdjuntos: [],
    };

    // 1. Descuento automático de inventario convirtiendo cada unidad vendida a la unidad base del producto
    //    (Ej. 75 Piezas de varilla con 150 pzas/Ton descuenta 0.5 Ton de las 20 Ton -> quedan 19.5 Ton = 2,925 Pzas)
    const productosActualizados = productos.map((prod) => {
      const lineasProd = carrito.filter((c) => c.productoId === prod.id);
      if (lineasProd.length === 0) return prod;

      const unidadesProd = obtenerUnidadesProducto(prod);
      const totalDescontarEnBase = lineasProd.reduce((acc, linea) => {
        if (
          typeof linea.descuentoStockEnUnidadBase === "number" &&
          linea.descuentoStockEnUnidadBase > 0
        ) {
          return acc + linea.descuentoStockEnUnidadBase;
        }
        const uMatch =
          unidadesProd.find(
            (u) => u.unidadMedida === (linea.unidadMedida || prod.unidadMedida)
          ) || unidadesProd[0];
        const eq = calcularEquivalenciaStockUnidad(
          prod,
          uMatch,
          linea.cantidad
        );
        return acc + eq.descuentoEnStockPrincipal;
      }, 0);

      const nuevoStock = Number(
        Math.max(0, prod.stockActual - totalDescontarEnBase).toFixed(3)
      );
      return {
        ...prod,
        stockActual: nuevoStock,
      };
    });

    const nuevasNotas = [nuevaNota, ...notas];
    setProductos(productosActualizados);
    setNotas(nuevasNotas);
    guardarProductosLocal(productosActualizados);
    guardarNotasLocal(nuevasNotas);

    // Avanzar consecutivo en la configuración de la empresa
    const numEmitido = parseInt(
      folioElegido.replace(/^NR-?/i, "").replace(/\D/g, ""),
      10
    );
    if (!isNaN(numEmitido) && numEmitido >= 1) {
      const configSiguiente: EmpresaClienteConfig = {
        ...configEmpresa,
        folioInicialNota: numEmitido + 1,
      };
      setConfigEmpresa(configSiguiente);
      guardarConfigEmpresaLocal(configSiguiente);
      fetch("/api/configuracion", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(configSiguiente),
      }).catch(() => {});
    }

    // Sincronización con API Prisma en segundo plano
    fetch("/api/notas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(nuevaNota),
    }).catch(() => {});

    limpiarFormularioNotaActual();
    setNotaDetalleActiva(nuevaNota);
    mostrarBanner(
      "VERDE",
      `Nota ${nuevaNota.folio} emitida por ${formatearMoneda(
        nuevaNota.total
      )}. Inventario descontado automáticamente.`
    );
  };

  // Emitir Nota de Remisión (o Cotización) validando fecha de expiración / límite de crédito
  const handleEmitirNotaRemision = async () => {
    if (carrito.length === 0) return;

    if (modoCotizacion) {
      await ejecutarEmisionNotaRemision();
      return;
    }

    const folioElegido = `NR-${
      numeroFolioActual.replace(/^NR-?/i, "").trim() || numeroFolioSugerido
    }`.toUpperCase();

    const existeDuplicado = notas.some(
      (n) => n.folio.toUpperCase() === folioElegido
    );
    if (existeDuplicado) {
      mostrarBanner(
        "AMBAR",
        `El folio ${folioElegido} ya está registrado en otra nota. Edita el número de folio arriba para continuar.`
      );
      return;
    }

    const clienteObj =
      clienteSeleccionadoObj || clientes[0] || CLIENTES_INICIALES[0];
    const nuevaNotaEsPagada = estatusPagoActual === "PAGADO";
    const estadoCredito = calcularEstadoCreditoCliente(
      clienteObj,
      notas,
      nuevaNotaEsPagada ? 0 : totalNotaActual
    );

    if (
      estadoCredito.tieneLimite &&
      (estadoCredito.excedeActual ||
        (!nuevaNotaEsPagada && estadoCredito.excedeConNuevaNota))
    ) {
      setAlertaCreditoNuevaNota({
        cliente: clienteObj,
        estadoCredito,
        montoNota: totalNotaActual,
        nuevaNotaEsPagada,
      });
      return;
    }

    // Abrir ventana rápida de confirmación antes de ejecutar el cobro y emitir la nota
    setModalConfirmarCobroAbierto(true);
  };

  // Editar el folio NR- o COT- de un documento ya emitido
  const handleActualizarFolioNota = (notaId: string, nuevoFolio: string) => {
    const notaObjetivo = notas.find((n) => n.id === notaId);
    const prefijo =
      notaObjetivo && esCotizacionNota(notaObjetivo) ? "COT-" : "NR-";
    const limpio = `${prefijo}${nuevoFolio
      .replace(/^(NR|COT)-?/i, "")
      .trim()}`.toUpperCase();
    const duplicado = notas.some(
      (n) => n.id !== notaId && n.folio.toUpperCase() === limpio
    );
    if (duplicado) {
      mostrarBanner(
        "AMBAR",
        `No se pudo cambiar: ya existe otro registro con el folio ${limpio}.`
      );
      return;
    }

    const actualizadas = notas.map((n) => {
      if (n.id !== notaId) return n;
      const editada: NotaRemisionItem = { ...n, folio: limpio };
      if (notaDetalleActiva?.id === notaId) setNotaDetalleActiva(editada);
      if (notaEstadoCuentaActiva?.id === notaId)
        setNotaEstadoCuentaActiva(editada);
      return editada;
    });

    setNotas(actualizadas);
    guardarNotasLocal(actualizadas);

    fetch("/api/notas", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notaId, nuevoFolio: limpio }),
    }).catch(() => {});

    mostrarBanner("VERDE", `Folio de la nota actualizado a ${limpio}.`);
  };

  // Guardar la edición de precios de una nota ya creada (Autorizado con contraseña 563078)
  const handleGuardarPreciosNota = ({
    notaId,
    detallesActualizados,
    nuevoTotal,
    nuevoMontoPagado,
    nuevoEstatusPago,
    observacionesActualizadas,
  }: {
    notaId: string;
    detallesActualizados: DetalleNotaItem[];
    nuevoTotal: number;
    nuevoMontoPagado: number;
    nuevoEstatusPago: EstatusPago;
    observacionesActualizadas?: string;
  }) => {
    let folioNotaEditada = "";
    const actualizadas = notas.map((n) => {
      if (n.id !== notaId) return n;
      folioNotaEditada = n.folio;
      const editada: NotaRemisionItem = {
        ...n,
        detalles: detallesActualizados,
        subtotal: nuevoTotal,
        total: nuevoTotal,
        montoPagado: nuevoMontoPagado,
        estatusPago: nuevoEstatusPago,
        ...(observacionesActualizadas
          ? { observaciones: observacionesActualizadas }
          : {}),
      };
      if (notaDetalleActiva?.id === notaId) {
        setNotaDetalleActiva(editada);
      }
      if (notaEstadoCuentaActiva?.id === notaId) {
        setNotaEstadoCuentaActiva(editada);
      }
      return editada;
    });

    setNotas(actualizadas);
    guardarNotasLocal(actualizadas);

    fetch("/api/notas", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        notaId,
        detalles: detallesActualizados,
        subtotal: nuevoTotal,
        total: nuevoTotal,
        montoPagado: nuevoMontoPagado,
        estatusPago: nuevoEstatusPago,
        observaciones: observacionesActualizadas,
      }),
    }).catch(() => {});

    mostrarBanner(
      "VERDE",
      `Precios de la nota ${folioNotaEditada} actualizados a ${formatearMoneda(
        nuevoTotal
      )}.`
    );
  };

  // Ejecutar Merge (Unificación) de 2 o más notas de un cliente en una sola nota principal
  const handleConfirmarMergeNotas = ({
    notaPrincipalActualizada,
    notasAbsorbidasIds,
    foliosAbsorbidos,
  }: {
    notaPrincipalActualizada: NotaRemisionItem;
    notasAbsorbidasIds: string[];
    foliosAbsorbidos: string[];
  }) => {
    const setAbsorbidas = new Set(notasAbsorbidasIds);
    const actualizadas = notas
      .filter((n) => !setAbsorbidas.has(n.id))
      .map((n) =>
        n.id === notaPrincipalActualizada.id ? notaPrincipalActualizada : n
      );

    setNotas(actualizadas);
    guardarNotasLocal(actualizadas);

    if (
      notaDetalleActiva &&
      (notaDetalleActiva.id === notaPrincipalActualizada.id ||
        setAbsorbidas.has(notaDetalleActiva.id))
    ) {
      setNotaDetalleActiva(notaPrincipalActualizada);
    }

    if (
      notaEstadoCuentaActiva &&
      (notaEstadoCuentaActiva.id === notaPrincipalActualizada.id ||
        setAbsorbidas.has(notaEstadoCuentaActiva.id))
    ) {
      setNotaEstadoCuentaActiva(notaPrincipalActualizada);
    }

    fetch("/api/notas", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        notaId: notaPrincipalActualizada.id,
        detalles: notaPrincipalActualizada.detalles,
        subtotal: notaPrincipalActualizada.subtotal,
        total: notaPrincipalActualizada.total,
        montoPagado: notaPrincipalActualizada.montoPagado,
        estatusPago: notaPrincipalActualizada.estatusPago,
        observaciones: notaPrincipalActualizada.observaciones,
        notasAbsorbidasIds,
      }),
    }).catch(() => {});

    mostrarBanner(
      "VERDE",
      `Merge completado: ${foliosAbsorbidos.join(", ")} se unificaron en ${
        notaPrincipalActualizada.folio
      } (Nuevo total: ${formatearMoneda(notaPrincipalActualizada.total)}).`
    );
  };

  // Cambiar estatus de pago
  const handleCambiarEstatusPago = (
    notaId: string,
    nuevoEstatus: EstatusPago
  ) => {
    const actualizadas = notas.map((n) => {
      if (n.id !== notaId) return n;
      const editada: NotaRemisionItem = {
        ...n,
        estatusPago: nuevoEstatus,
        montoPagado: nuevoEstatus === "PAGADO" ? n.total : n.montoPagado,
        alertaRevisionVista: true,
        fechaValidacionPago:
          nuevoEstatus === "PAGADO"
            ? new Date().toISOString()
            : n.fechaValidacionPago,
      };
      if (notaDetalleActiva?.id === notaId) {
        setNotaDetalleActiva(editada);
      }
      if (notaEstadoCuentaActiva?.id === notaId) {
        setNotaEstadoCuentaActiva(editada);
      }
      return editada;
    });

    setNotas(actualizadas);
    guardarNotasLocal(actualizadas);

    fetch("/api/notas", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        notaId,
        estatusPago: nuevoEstatus,
        alertaRevisionVista: true,
      }),
    }).catch(() => {});

    mostrarBanner(
      nuevoEstatus === "PAGADO" ? "VERDE" : "AMBAR",
      `Estatus de pago actualizado a ${nuevoEstatus.replace("_", " ")}.`
    );
  };

  // Registrar un Abono parcial o liquidación a una Nota de Remisión
  const handleRegistrarAbono = (
    notaId: string,
    montoAbono: number,
    metodoPago: MetodoPago,
    referencia: string,
    observaciones: string
  ) => {
    const totalAbonosPrevios = notas.reduce(
      (acc, n) => acc + (n.abonos?.length || 0),
      1
    );
    const folioAbono = `AB-${String(totalAbonosPrevios + 1).padStart(3, "0")}`;

    let nuevoMontoPagadoBD = 0;
    let nuevoEstatusBD: EstatusPago = "PENDIENTE";

    const actualizadas = notas.map((n) => {
      if (n.id !== notaId) return n;

      const abonadoPrevio =
        n.estatusPago === "PAGADO"
          ? n.total
          : Math.max(
              n.montoPagado || 0,
              (n.abonos || []).reduce((acc, a) => acc + a.monto, 0)
            );
      const nuevoMontoPagado = Number(
        Math.min(n.total, abonadoPrevio + montoAbono).toFixed(2)
      );
      const quedaLiquidada = nuevoMontoPagado >= n.total;
      const estatusResultante: EstatusPago = quedaLiquidada
        ? "PAGADO"
        : n.estatusPago;

      nuevoMontoPagadoBD = nuevoMontoPagado;
      nuevoEstatusBD = estatusResultante;

      const nuevoAbono: AbonoItem = {
        id: `abo-${Date.now()}`,
        folioAbono,
        notaRemisionId: n.id,
        folioNota: n.folio,
        nombreCliente: n.nombreCliente,
        monto: Number(montoAbono.toFixed(2)),
        metodoPago,
        referencia,
        observaciones,
        operadorCajero: "Operador Caja 01",
        fechaAbono: new Date().toISOString(),
      };

      const editada: NotaRemisionItem = {
        ...n,
        montoPagado: nuevoMontoPagado,
        estatusPago: estatusResultante,
        abonos: [nuevoAbono, ...(n.abonos || [])],
        ...(quedaLiquidada
          ? {
              fechaValidacionPago: new Date().toISOString(),
              alertaRevisionVista: true,
            }
          : {}),
      };

      if (notaDetalleActiva?.id === notaId) {
        setNotaDetalleActiva(editada);
      }
      if (notaEstadoCuentaActiva?.id === notaId) {
        setNotaEstadoCuentaActiva(editada);
      }
      return editada;
    });

    setNotas(actualizadas);
    guardarNotasLocal(actualizadas);

    fetch("/api/notas", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        notaId,
        montoPagado: nuevoMontoPagadoBD,
        estatusPago: nuevoEstatusBD,
      }),
    }).catch(() => {});

    mostrarBanner(
      "VERDE",
      `Abono ${folioAbono} por ${formatearMoneda(
        montoAbono
      )} registrado exitosamente.`
    );
  };

  // Solicitar eliminación de una Nota de Remisión o Cotización (Abre modal con contraseña 563078)
  const handleSolicitarEliminarNota = (nota: NotaRemisionItem) => {
    const esCot = esCotizacionNota(nota);
    setSolicitudEliminacion({
      tipo: "NOTA",
      titulo: esCot
        ? `Cotización ${nota.folio}`
        : `Nota de Remisión ${nota.folio}`,
      subtitulo: `Cliente: ${nota.nombreCliente} (${nota.direccionEntregaObra})`,
      detalleImporte: formatearMoneda(nota.total),
      notaId: nota.id,
      esCotizacion: esCot,
    });
  };

  // Solicitar eliminación de un Abono de Pago (Abre modal con contraseña 563078)
  const handleSolicitarEliminarAbono = (abono: AbonoItem) => {
    setSolicitudEliminacion({
      tipo: "ABONO",
      titulo: `Abono de Pago ${abono.folioAbono} (Aplicado a ${abono.folioNota})`,
      subtitulo: `Cliente: ${abono.nombreCliente} • Método: ${abono.metodoPago}`,
      detalleImporte: formatearMoneda(abono.monto),
      notaId: abono.notaRemisionId,
      abonoId: abono.id,
    });
  };

  // Ejecutar eliminación tras validar la contraseña de seguridad
  const handleConfirmarEliminacion = (
    solicitud: SolicitudEliminacion,
    devolverStock: boolean
  ) => {
    if (solicitud.tipo === "NOTA") {
      const notaObjetivo = notas.find((n) => n.id === solicitud.notaId);
      if (!notaObjetivo) return;

      const esCotEliminada = esCotizacionNota(notaObjetivo);

      // 1. Devolver stock al inventario si la casilla está marcada y no es cotización
      if (
        !esCotEliminada &&
        devolverStock &&
        notaObjetivo.inventarioDescontado
      ) {
        const prodsReintegrados = productos.map((prod) => {
          const lineasProd = notaObjetivo.detalles.filter(
            (d) => d.productoId === prod.id
          );
          if (lineasProd.length === 0) return prod;
          const unidadesProd = obtenerUnidadesProducto(prod);
          const totalReintegrarEnBase = lineasProd.reduce((acc, linea) => {
            if (
              typeof linea.descuentoStockEnUnidadBase === "number" &&
              linea.descuentoStockEnUnidadBase > 0
            ) {
              return acc + linea.descuentoStockEnUnidadBase;
            }
            const uMatch =
              unidadesProd.find(
                (u) =>
                  u.unidadMedida === linea.unidadMedida ||
                  u.unidadEtiqueta === linea.unidadEtiqueta
              ) || unidadesProd[0];
            const eq = calcularEquivalenciaStockUnidad(
              prod,
              uMatch,
              linea.cantidad
            );
            return acc + eq.descuentoEnStockPrincipal;
          }, 0);
          return {
            ...prod,
            stockActual: Number(
              (prod.stockActual + totalReintegrarEnBase).toFixed(3)
            ),
          };
        });
        setProductos(prodsReintegrados);
        guardarProductosLocal(prodsReintegrados);
      }

      // 2. Eliminar la nota del listado local y cerrar si estaba abierta
      const notasRestantes = notas.filter((n) => n.id !== solicitud.notaId);
      setNotas(notasRestantes);
      guardarNotasLocal(notasRestantes);

      if (notaDetalleActiva?.id === solicitud.notaId) {
        setNotaDetalleActiva(null);
      }
      if (notaEvidenciaActiva?.id === solicitud.notaId) {
        setNotaEvidenciaActiva(null);
      }
      if (notaEstadoCuentaActiva?.id === solicitud.notaId) {
        const otraDelMismoCliente =
          notasRestantes.find(
            (n) => n.nombreCliente === notaObjetivo.nombreCliente
          ) || null;
        setNotaEstadoCuentaActiva(otraDelMismoCliente);
      }

      fetch(
        `/api/notas?id=${encodeURIComponent(
          solicitud.notaId
        )}&devolverStock=${devolverStock}`,
        { method: "DELETE" }
      ).catch(() => {});

      mostrarBanner(
        "AZUL",
        esCotEliminada
          ? `Cotización ${notaObjetivo.folio} eliminada correctamente.`
          : `Nota ${notaObjetivo.folio} eliminada correctamente${
              devolverStock ? " (materiales reintegrados al inventario)" : ""
            }.`
      );
      return;
    }

    // Caso 2: Eliminar un Abono de Pago
    if (solicitud.tipo === "ABONO") {
      let nuevoMontoBD = 0;
      let nuevoEstatusBD: EstatusPago = "PENDIENTE";

      const actualizadas = notas.map((n) => {
        if (n.id !== solicitud.notaId) return n;

        const abonosPrevios = n.abonos || [];
        const abonosRestantes = abonosPrevios.filter(
          (a) => a.id !== solicitud.abonoId
        );
        const sumaRestante = Number(
          abonosRestantes.reduce((acc, a) => acc + a.monto, 0).toFixed(2)
        );
        const quedaLiquidada = sumaRestante >= n.total;
        const estatusResultante: EstatusPago = quedaLiquidada
          ? "PAGADO"
          : "PENDIENTE";

        nuevoMontoBD = sumaRestante;
        nuevoEstatusBD = estatusResultante;

        const editada: NotaRemisionItem = {
          ...n,
          abonos: abonosRestantes,
          montoPagado: sumaRestante,
          estatusPago: estatusResultante,
        };

        if (notaDetalleActiva?.id === n.id) {
          setNotaDetalleActiva(editada);
        }
        if (notaEstadoCuentaActiva?.id === n.id) {
          setNotaEstadoCuentaActiva(editada);
        }
        return editada;
      });

      setNotas(actualizadas);
      guardarNotasLocal(actualizadas);

      fetch("/api/notas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notaId: solicitud.notaId,
          montoPagado: nuevoMontoBD,
          estatusPago: nuevoEstatusBD,
        }),
      }).catch(() => {});

      mostrarBanner(
        "AZUL",
        `${solicitud.titulo} eliminado. Saldo de la nota actualizado.`
      );
    }
  };

  // Cambiar estatus de entrega (En patio, En ruta, Entregado)
  const handleCambiarEstatusEntrega = (
    notaId: string,
    nuevoEstatus: EstatusEntrega
  ) => {
    const actualizadas = notas.map((n) => {
      if (n.id !== notaId) return n;
      const editada: NotaRemisionItem = {
        ...n,
        estatusEntrega: nuevoEstatus,
        fechaEntrega:
          nuevoEstatus === "ENTREGADO"
            ? new Date().toISOString()
            : n.fechaEntrega,
      };
      if (notaDetalleActiva?.id === notaId) {
        setNotaDetalleActiva(editada);
      }
      return editada;
    });

    setNotas(actualizadas);
    guardarNotasLocal(actualizadas);

    fetch("/api/notas", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notaId, estatusEntrega: nuevoEstatus }),
    }).catch(() => {});

    mostrarBanner(
      "AZUL",
      `Estatus de entrega en obra cambiado a ${nuevoEstatus.replace("_", " ")}.`
    );
  };

  // Guardar evidencia fotográfica comprimida en la nota
  const handleGuardarEvidencia = (
    notaId: string,
    nuevoAdjunto: ArchivoAdjuntoItem
  ) => {
    const actualizadas = notas.map((n) => {
      if (n.id !== notaId) return n;
      const editada: NotaRemisionItem = {
        ...n,
        archivosAdjuntos: [nuevoAdjunto, ...n.archivosAdjuntos],
      };
      if (notaEvidenciaActiva?.id === notaId) {
        setNotaEvidenciaActiva(editada);
      }
      if (notaDetalleActiva?.id === notaId) {
        setNotaDetalleActiva(editada);
      }
      return editada;
    });

    setNotas(actualizadas);
    guardarNotasLocal(actualizadas);

    fetch("/api/notas", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notaId, nuevoAdjunto }),
    }).catch(() => {});

    mostrarBanner(
      "AZUL",
      `Fotografía de respaldo comprimida y anexada. Haz clic en "Ver Imagen" para visualizarla.`
    );
  };

  // Ajustar stock (tanto aumentar como disminuir) en el módulo de inventarios
  const handleAjustarStock = (productoId: string, delta: number) => {
    const prodPrevio = productos.find((p) => p.id === productoId);
    if (prodPrevio) {
      registrarUndoProductos(
        `Ajustar stock de "${prodPrevio.nombre}" (${
          delta > 0 ? `+${delta}` : delta
        } ${prodPrevio.unidadEtiqueta})`,
        {
          accion: "AJUSTAR_STOCK",
          productoId,
          nuevoStock: prodPrevio.stockActual,
        }
      );
    }
    let nuevoValorCalculado = 0;
    const actualizados = productos.map((p) => {
      if (p.id !== productoId) return p;
      const nuevo = Number(Math.max(0, p.stockActual + delta).toFixed(3));
      nuevoValorCalculado = nuevo;
      return { ...p, stockActual: nuevo };
    });
    setProductos(actualizados);
    guardarProductosLocal(actualizados);

    fetch("/api/productos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productoId,
        nuevoStock: nuevoValorCalculado,
      }),
    }).catch(() => {});
  };

  // Registrar Entrada o Salida formal de material con bitácora y pago opcional para Corte de Caja
  const handleRegistrarMovimientoInventario = (
    movimiento: MovimientoInventarioItem
  ) => {
    const prodPrevio = productos.find((p) => p.id === movimiento.productoId);
    if (prodPrevio) {
      registrarUndoProductos(
        `${
          movimiento.tipo === "ENTRADA" ? "Entrada" : "Salida"
        } de material "${prodPrevio.nombre}" (${
          movimiento.tipo === "ENTRADA" ? "+" : "-"
        }${movimiento.cantidad} ${movimiento.unidadEtiqueta})`,
        {
          accion: "AJUSTAR_STOCK",
          productoId: movimiento.productoId,
          nuevoStock: prodPrevio.stockActual,
        }
      );
    }

    const actualizados = productos.map((p) => {
      if (p.id !== movimiento.productoId) return p;
      return { ...p, stockActual: movimiento.stockResultante };
    });
    setProductos(actualizados);
    guardarProductosLocal(actualizados);

    const nuevosMovimientos = [movimiento, ...movimientosInventario];
    setMovimientosInventario(nuevosMovimientos);
    guardarMovimientosInventarioLocal(nuevosMovimientos);

    fetch("/api/productos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productoId: movimiento.productoId,
        nuevoStock: movimiento.stockResultante,
      }),
    }).catch(() => {});

    const leyendaPago =
      movimiento.seRealizoPago && movimiento.montoPago
        ? ` • Pago de ${formatearMoneda(
            movimiento.montoPago
          )} registrado para el Corte de Caja de hoy.`
        : "";

    mostrarBanner(
      movimiento.tipo === "ENTRADA" ? "VERDE" : "AMBAR",
      `${
        movimiento.tipo === "ENTRADA"
          ? "Entrada registrada"
          : "Salida registrada"
      } (${movimiento.folioMovimiento}): ${
        movimiento.tipo === "ENTRADA" ? "+" : "-"
      }${movimiento.cantidad} ${movimiento.unidadEtiqueta} de "${
        movimiento.nombreProducto
      }" (${movimiento.empresaProveedor})${leyendaPago}`
    );
  };

  // Registrar Ingreso o Egreso de dinero en el módulo de Estado de Cuenta y Corte
  const handleRegistrarMovimientoCaja = (movimiento: MovimientoCajaItem) => {
    const actualizados = [movimiento, ...movimientosCaja];
    setMovimientosCaja(actualizados);
    guardarMovimientosCajaLocal(actualizados);

    mostrarBanner(
      movimiento.tipo === "INGRESO" ? "VERDE" : "AMBAR",
      `${
        movimiento.tipo === "INGRESO"
          ? "Ingreso registrado"
          : "Egreso registrado"
      } (${movimiento.folioMovimiento}): ${
        movimiento.tipo === "INGRESO" ? "+" : "-"
      }${formatearMoneda(movimiento.monto)} (${movimiento.metodoPago}) • ${
        movimiento.personaEmpresa
      } (Entregó: ${movimiento.nombreQuienEntrego})`
    );
  };

  return (
    <div className="h-screen overflow-hidden flex flex-col bg-[#F8F9FA] text-slate-900 print:h-auto print:min-h-0 print:overflow-visible print:bg-white">
      {/* =================================================================== */}
      {/* BARRA SUPERIOR COMPACTA (Menú 3 líneas + Módulos + Configuración)   */}
      {/* =================================================================== */}
      <header className="shrink-0 bg-slate-900 text-white border-b border-slate-800 px-3 py-1.5 z-30 print:hidden">
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          {/* Botón 3 líneas + Identidad compacta */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMenuLateralAbierto((prev) => !prev)}
              className="relative inline-flex items-center justify-center p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white transition shrink-0"
              title="Abrir menú lateral de herramientas"
              aria-label="Abrir menú lateral"
              aria-expanded={menuLateralAbierto}
            >
              <Menu className="w-4 h-4" />
              {tunelNgrokActivo && (
                <span
                  title="Enlace Móvil encendido"
                  className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-slate-900 shadow-[0_0_6px_rgba(52,211,153,0.95)]"
                />
              )}
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <img
                src={APP_CONFIG.logoUrl || "/icon-192.svg"}
                alt={APP_CONFIG.nombreSoftware}
                className="w-7 h-7 rounded-lg shadow-xs shrink-0"
              />
              <h1 className="text-sm font-black tracking-tight text-white shrink-0">
                {APP_CONFIG.nombreSoftware}
              </h1>
              <span className="px-1.5 py-0.5 rounded bg-emerald-950/90 text-emerald-300 text-[10px] font-extrabold uppercase border border-emerald-700/70 shrink-0">
                v{APP_CONFIG.versionCorta}
              </span>
              <span className="hidden lg:inline-block text-[11px] font-bold text-slate-300 border-l border-slate-700 pl-2 truncate">
                {configEmpresa.nombreEmpresa}
              </span>
            </div>
          </div>

          {/* Pestañas de Módulos + Botón Engrane de Configuración General */}
          <nav className="flex items-center gap-1 bg-slate-800 p-1 rounded-xl border border-slate-700 shrink-0">
            <button
              type="button"
              onClick={() => setVistaActiva("POS")}
              title="Ir a Punto de Venta (Atajo F6)"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                vistaActiva === "POS"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <ShoppingCart className="w-3.5 h-3.5 text-green-600" />
              <span>Punto de Venta</span>
            </button>

            <button
              type="button"
              onClick={() => setVistaActiva("INVENTARIO")}
              title="Ir a Inventario (Atajo F7)"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                vistaActiva === "INVENTARIO"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Package className="w-3.5 h-3.5 text-amber-500" />
              <span>Inventario</span>
              {productosEnAlertaStock.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black leading-none">
                  {productosEnAlertaStock.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setVistaActiva("CORTES")}
              title="Ir a Estado de Cuenta y Corte (Atajo F8)"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                vistaActiva === "CORTES"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 text-blue-500" />
              <span>Estado de Cuenta y Corte</span>
            </button>

            {/* Botón Engrane de Configuración General a un lado de los menús principales */}
            <button
              type="button"
              onClick={() => setModalConfigAbierto(true)}
              className="inline-flex items-center justify-center p-1.5 rounded-lg bg-slate-900 hover:bg-slate-700 text-amber-400 border border-slate-600 transition"
              title="Configuración General de la Empresa y Folios NR"
              aria-label="Configuración General de la Empresa y Folios NR"
            >
              <Settings className="w-4 h-4 text-amber-400" />
            </button>
          </nav>
        </div>
      </header>

      {/* =================================================================== */}
      {/* MENÚ LATERAL DESPLEGABLE (Clientes, Producto, Enlace, Portal, Día)  */}
      {/* =================================================================== */}
      {menuLateralAbierto && (
        <div className="fixed inset-0 z-50 flex print:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMenuLateralAbierto(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Menú lateral de herramientas"
            className="relative z-10 w-72 max-w-[85vw] h-full bg-slate-900 text-white border-r border-slate-700 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-950/60">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={APP_CONFIG.logoUrl || "/icon-192.svg"}
                  alt={APP_CONFIG.nombreSoftware}
                  className="w-8 h-8 rounded-lg shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-black tracking-wide text-white truncate">
                    {APP_CONFIG.nombreSoftware}
                  </p>
                  <p className="text-[10px] font-semibold text-slate-400 truncate">
                    Menú de Herramientas
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMenuLateralAbierto(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                title="Cerrar menú (Esc)"
                aria-label="Cerrar menú lateral"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              <p className="px-2 pt-1 text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
                Operaciones y Accesos
              </p>

              <button
                type="button"
                onClick={() => {
                  setMenuLateralAbierto(false);
                  setModalClientesAbierto(true);
                }}
                title="Crear nuevo cliente o ver directorio (Atajo F3)"
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-white transition text-left"
              >
                <span className="flex items-center gap-2.5">
                  <UserPlus className="w-4 h-4 text-green-400 shrink-0" />
                  <span>Clientes</span>
                </span>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-[10px] font-mono text-slate-300">
                  F3
                </kbd>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuLateralAbierto(false);
                  setProductoEditarActivo(null);
                  setModalProductoAbierto(true);
                }}
                title="Crear nuevo producto en inventario (Atajo F4)"
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-white transition text-left"
              >
                <span className="flex items-center gap-2.5">
                  <PackagePlus className="w-4 h-4 text-blue-400 shrink-0" />
                  <span>Producto</span>
                </span>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-[10px] font-mono text-slate-300">
                  F4
                </kbd>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuLateralAbierto(false);
                  setModalEnlaceMovilAbierto(true);
                }}
                title={
                  tunelNgrokActivo
                    ? "Portal móvil ENCENDIDO — Clic para ver QR o apagar túnel ngrok"
                    : "Portal móvil APAGADO (ahorrando 1 GB/mes) — Clic para encender o ver QR"
                }
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-100 transition text-left"
              >
                <span className="flex items-center gap-2.5">
                  <Smartphone className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>Enlace Móvil</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold text-slate-300">
                  <span>{tunelNgrokActivo ? "ON" : "OFF"}</span>
                  <span
                    className={`w-2.5 h-2.5 rounded-full transition ${
                      tunelNgrokActivo
                        ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)] animate-pulse"
                        : "bg-slate-500"
                    }`}
                  />
                </span>
              </button>

              <Link
                href="/comprobantes"
                onClick={() => setMenuLateralAbierto(false)}
                title="Abrir vista del Portal de Comprobantes (/comprobantes)"
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition shadow-2xs"
              >
                <span className="flex items-center gap-2.5">
                  <QrCode className="w-4 h-4 shrink-0" />
                  <span>Portal</span>
                </span>
                <span className="text-[10px] font-extrabold opacity-80">
                  Comprobantes →
                </span>
              </Link>

              <div className="pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setMenuLateralAbierto(false);
                    setModalFinalizarDiaAbierto(true);
                  }}
                  title="Revisar sistema, guardar base de datos, apagar servidor y cerrar jornada"
                  className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-600/70 text-emerald-200 hover:text-white text-xs font-black transition shadow-2xs text-left"
                >
                  <span className="flex items-center gap-2.5">
                    <Moon className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Finalizar el día</span>
                  </span>
                </button>
              </div>
            </div>

            <div className="p-3 border-t border-slate-800 bg-slate-950/50 space-y-2">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400">
                <Keyboard className="w-3.5 h-3.5 shrink-0" />
                <span>Atajos rápidos</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-[10px] text-slate-300">
                <span className="px-2 py-1 rounded bg-slate-800 border border-slate-700 text-center">
                  <strong className="text-blue-300">F1</strong> Catálogo
                </span>
                <span className="px-2 py-1 rounded bg-slate-800 border border-slate-700 text-center">
                  <strong className="text-slate-200">F2</strong> Buscar
                </span>
                <span className="px-2 py-1 rounded bg-slate-800 border border-slate-700 text-center">
                  <strong className="text-emerald-300">F5</strong> Cobrar
                </span>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* =================================================================== */}
      {/* BANNERS DE ALERTA SEMÁNTICA (Pagos en Revisión Ámbar / Confirmación) */}
      {/* =================================================================== */}
      {notasEnRevision.length > 0 && (
        <div className="shrink-0 bg-amber-100 border-b-2 border-amber-500 px-3 py-2 print:hidden">
          <div className="w-full flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-amber-950 text-xs font-bold">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-500 text-slate-950 font-black">
                {notasEnRevision.length}
              </span>
              <span>
                ALERTA AL OPERADOR: Hay{" "}
                <strong>
                  {notasEnRevision.length} comprobante(s) de transferencia
                </strong>{" "}
                en estatus <span className="underline">EN REVISIÓN</span>:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {notasEnRevision.map((nr) => (
                  <button
                    key={nr.id}
                    type="button"
                    onClick={() => setNotaDetalleActiva(nr)}
                    className="px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs transition"
                  >
                    Revisar {nr.folio} ({formatearMoneda(nr.total)})
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setNotaDetalleActiva(notasEnRevision[0])}
              className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-950 hover:underline"
            >
              <ShieldCheck className="w-4 h-4" />
              Validar comprobante ahora →
            </button>
          </div>
        </div>
      )}

      {mensajeOperacion && (
        <div
          className={`shrink-0 px-3 py-2 border-b text-xs font-bold print:hidden ${
            mensajeOperacion.tipo === "VERDE"
              ? "bg-green-700 text-white border-green-800"
              : mensajeOperacion.tipo === "AMBAR"
              ? "bg-amber-500 text-slate-950 border-amber-600"
              : "bg-blue-700 text-white border-blue-800"
          }`}
        >
          <div className="w-full flex items-center justify-between">
            <span>{mensajeOperacion.texto}</span>
            <button
              type="button"
              onClick={() => setMensajeOperacion(null)}
              className="underline text-[11px] opacity-90"
            >
              Ocultar
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* CONTENIDO PRINCIPAL POR MÓDULO (Scroll contenido entre header/pie) */}
      {/* =================================================================== */}
      <main
        className={`flex-1 min-h-0 w-full px-2.5 sm:px-3 py-2 ${
          vistaActiva === "POS"
            ? "overflow-y-auto lg:overflow-hidden flex flex-col"
            : "overflow-y-auto"
        } print:overflow-visible print:hidden`}
      >
        {vistaActiva === "POS" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:flex-1 lg:min-h-0 lg:h-full items-start lg:items-stretch">
            {/* =============================================================== */}
            {/* IZQUIERDA (7 cols): BUSCADOR RÁPIDO Y CATÁLOGO DE MATERIALES    */}
            {/* =============================================================== */}
            <section className="lg:col-span-7 flex flex-col gap-2.5 lg:h-full lg:min-h-0">
              {/* Buscador Rápido (F2) + Categorías en píldoras + Control de Catálogo */}
              <div className="shrink-0 bg-white border border-slate-300 rounded-xl p-3 shadow-2xs space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      ref={inputBusquedaRef}
                      type="text"
                      value={busqueda}
                      onFocus={() => {
                        if (busqueda.trim().length > 0) {
                          setCatalogoDesplegado(true);
                        }
                      }}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBusqueda(val);
                        if (val.trim().length > 0) {
                          setCatalogoDesplegado(true);
                        }
                      }}
                      placeholder="Buscar material por nombre o código (Ej. Arena m², Varilla 3/8)... [F2]"
                      className="w-full pl-9 pr-16 py-2 rounded-xl border-2 border-slate-300 bg-[#F8F9FA] text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-500 focus:bg-white focus:border-blue-700 focus:outline-none"
                    />
                    {busqueda ? (
                      <button
                        type="button"
                        onClick={() => setBusqueda("")}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 hover:text-slate-800"
                      >
                        Limpiar
                      </button>
                    ) : (
                      <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-mono text-[11px] font-bold">
                        F2
                      </kbd>
                    )}
                  </div>

                  {/* Botón rápido para agregar producto */}
                  <button
                    type="button"
                    onClick={() => {
                      setProductoEditarActivo(null);
                      setModalProductoAbierto(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold transition shrink-0"
                  >
                    <PackagePlus className="w-4 h-4 text-green-400" />
                    Nuevo Material
                  </button>

                  {/* Botón para sacar Lista de Precios (PDF / Imagen) */}
                  <button
                    type="button"
                    onClick={() => setModalListaPreciosAbierto(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-extrabold transition shadow-2xs shrink-0"
                    title="Ver y exportar Lista de Precios en PDF o Imagen"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-white" />
                    Lista de Precios
                  </button>
                </div>

                {/* Filtros rápidos de Categoría con contador + Desplegar/Contraer */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CATEGORIAS_FILTRO.map((cat) => {
                      const activo =
                        categoriaActiva === cat.id && catalogoDesplegado;
                      const conteo =
                        cat.id === "TODOS"
                          ? productos.length
                          : productos.filter((p) => p.categoria === cat.id)
                              .length;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setCategoriaActiva(cat.id);
                            setCatalogoDesplegado(true);
                          }}
                          title={cat.ejemplo}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-extrabold transition ${
                            activo
                              ? "bg-slate-900 text-white border-slate-900 shadow-2xs"
                              : "bg-[#F8F9FA] text-slate-800 border-slate-300 hover:bg-slate-200/70"
                          }`}
                        >
                          <span>{cat.etiqueta}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                              activo
                                ? "bg-slate-700 text-amber-300"
                                : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {conteo}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setCatalogoDesplegado((prev) => !prev)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border font-black text-[11px] transition shrink-0 ${
                      catalogoDesplegado
                        ? "bg-slate-900 text-white border-slate-900 hover:bg-slate-800"
                        : "bg-blue-700 hover:bg-blue-800 text-white border-blue-700 shadow-2xs"
                    }`}
                  >
                    <LayoutGrid
                      className={`w-3.5 h-3.5 ${
                        catalogoDesplegado ? "text-green-400" : "text-white"
                      }`}
                    />
                    <span>
                      {catalogoDesplegado
                        ? `Contraer (${productosFiltrados.length})`
                        : `Desplegar Catálogo (${productosFiltrados.length})`}
                    </span>
                    <kbd className="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold bg-slate-800 text-amber-300 border border-slate-600">
                      F1
                    </kbd>
                    {catalogoDesplegado ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Estado contraído limpio para mantener simetría cuando no se ha desplegado */}
              {!catalogoDesplegado && (
                <div className="lg:flex-1 lg:min-h-0 flex items-center justify-center border-2 border-dashed border-slate-300 rounded-xl bg-white/75 p-6 text-center">
                  <div className="max-w-md space-y-2.5">
                    <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center mx-auto">
                      <LayoutGrid className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-slate-900">
                        Catálogo de Materiales ({productos.length} registrados)
                      </h3>
                      <p className="text-xs text-slate-600 mt-1">
                        Elige una categoría arriba, presiona <strong>F1</strong>{" "}
                        o busca con <strong>F2</strong> para ver precios por
                        unidad, existencias y agregar directo a la nota.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCatalogoDesplegado(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-black transition shadow-sm"
                    >
                      <LayoutGrid className="w-4 h-4" />
                      Desplegar Catálogo Completo
                    </button>
                  </div>
                </div>
              )}

              {/* Rediseño completo de tarjetas del catálogo al desplegar */}
              {catalogoDesplegado && (
                <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
                  {productosFiltrados.length === 0 ? (
                    <div className="border-2 border-dashed border-slate-300 rounded-xl bg-white p-8 text-center space-y-2.5">
                      <Search className="w-7 h-7 text-slate-400 mx-auto" />
                      <p className="text-sm font-black text-slate-800">
                        No hay materiales que coincidan con tu búsqueda
                      </p>
                      <p className="text-xs text-slate-500">
                        Prueba otro nombre, código SKU o vuelve a mostrar todas
                        las categorías.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setBusqueda("");
                          setCategoriaActiva("TODOS");
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Mostrar todo el catálogo
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-2.5 pb-1">
                      {productosFiltrados.map((prod) => {
                        const enAlerta = prod.stockActual <= prod.stockMinimo;
                        const itemEnCarrito = carrito.find(
                          (c) => c.productoId === prod.id
                        );
                        const unidadesProd = obtenerUnidadesProducto(prod);
                        const unidadActivaId =
                          unidadCatalogoActiva[prod.id] || null;
                        const unidadSeleccionada = unidadesProd.find(
                          (u) => u.unidadMedida === unidadActivaId
                        );
                        const unidadPrincipal: UnidadVentaProducto =
                          unidadesProd[0] || {
                            unidadMedida: prod.unidadMedida,
                            unidadEtiqueta: prod.unidadEtiqueta,
                            precioUnitario: prod.precioUnitario,
                            permiteDecimales: prod.permiteDecimales,
                            pasoIncremento: prod.pasoIncremento,
                          };
                        const unidadVista = unidadSeleccionada || unidadPrincipal;
                        const calculoUnidadSeleccionada = unidadSeleccionada
                          ? calcularPrecioUnidadConDescuento(
                              unidadSeleccionada,
                              1
                            )
                          : null;
                        const equivUnidadSeleccionada = unidadSeleccionada
                          ? calcularEquivalenciaStockUnidad(
                              prod,
                              unidadSeleccionada,
                              1
                            )
                          : null;
                        const primeraSecundaria = unidadesProd.find(
                          (u) => u.unidadMedida !== prod.unidadMedida
                        );
                        const equivPrimeraSecundaria = primeraSecundaria
                          ? calcularEquivalenciaStockUnidad(
                              prod,
                              primeraSecundaria,
                              1
                            )
                          : null;
                        const tieneAlgunDescuento = unidadesProd.some(
                          (u) =>
                            u.aplicaDescuentoUnidadCompleta &&
                            (Number(u.valorDescuento || 0) > 0 ||
                              Number(u.precioMayoreoPorUnidad || 0) > 0)
                        );

                        return (
                          <div
                            key={prod.id}
                            className={`bg-white rounded-xl border p-3 transition-all flex flex-col justify-between gap-2 ${
                              itemEnCarrito
                                ? "border-2 border-green-700 ring-2 ring-green-700/15 shadow-xs"
                                : enAlerta
                                ? "border-2 border-amber-400 shadow-2xs"
                                : "border-slate-300 hover:border-blue-500 shadow-2xs"
                            }`}
                          >
                            {/* Cabecera superior compacta: SKU + Categoría | Stock + Editar */}
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-1.5">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-mono font-extrabold text-slate-700 shrink-0">
                                    {prod.codigo}
                                  </span>
                                  <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500 truncate">
                                    {prod.categoria}
                                  </span>
                                  {itemEnCarrito && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-green-100 border border-green-300 text-green-800 text-[9px] font-black shrink-0">
                                      En nota
                                    </span>
                                  )}
                                </div>

                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                    enAlerta
                                      ? "bg-amber-100 text-amber-900 border border-amber-400"
                                      : "bg-slate-100 text-slate-700 border border-slate-200"
                                  }`}
                                  title={
                                    primeraSecundaria && equivPrimeraSecundaria
                                      ? `Equivalente: ${formatearCantidadStock(
                                          equivPrimeraSecundaria.stockDisponibleEnUnidad
                                        )} ${primeraSecundaria.unidadEtiqueta}`
                                      : undefined
                                  }
                                >
                                  {enAlerta ? "⚠ " : ""}
                                  {unidadSeleccionada &&
                                  equivUnidadSeleccionada &&
                                  !equivUnidadSeleccionada.esUnidadPrincipal
                                    ? `${formatearCantidadStock(
                                        equivUnidadSeleccionada.stockDisponibleEnUnidad
                                      )} ${unidadSeleccionada.unidadEtiqueta}`
                                    : `${formatearCantidadStock(
                                        prod.stockActual
                                      )} ${prod.unidadEtiqueta}`}
                                </span>
                              </div>

                              {/* Título del producto + Precio visible de inmediato */}
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <h3 className="text-[13px] font-black text-slate-900 leading-snug line-clamp-2">
                                    {prod.nombre}
                                  </h3>
                                  {prod.ubicacionPatio && (
                                    <p className="text-[10px] font-medium text-slate-500 flex items-center gap-1 mt-0.5 truncate">
                                      <MapPin className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                                      <span className="truncate">
                                        {prod.ubicacionPatio}
                                      </span>
                                    </p>
                                  )}
                                </div>

                                <div className="text-right shrink-0">
                                  <span className="text-sm font-black text-slate-900 block leading-none">
                                    {formatearMoneda(unidadVista.precioUnitario)}
                                  </span>
                                  <span className="text-[10px] font-bold text-slate-500">
                                    / {unidadVista.unidadEtiqueta}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Selector interactivo de unidades con icono + nombre + precio */}
                            <div className="pt-2 border-t border-slate-200/80 space-y-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {unidadesProd.map((u) => {
                                  const activa =
                                    unidadActivaId === u.unidadMedida;
                                  const enCarritoEstaUnidad = carrito.some(
                                    (c) =>
                                      c.productoId === prod.id &&
                                      (c.unidadMedida || prod.unidadMedida) ===
                                        u.unidadMedida
                                  );

                                  return (
                                    <button
                                      key={`${prod.id}-${u.unidadMedida}`}
                                      type="button"
                                      onClick={() =>
                                        setUnidadCatalogoActiva((prev) => ({
                                          ...prev,
                                          [prod.id]:
                                            prev[prod.id] === u.unidadMedida
                                              ? null
                                              : u.unidadMedida,
                                        }))
                                      }
                                      title={`${u.unidadEtiqueta} — ${formatearMoneda(
                                        u.precioUnitario
                                      )}${
                                        u.aplicaDescuentoUnidadCompleta &&
                                        (u.valorDescuento || 0) > 0
                                          ? " (con descuento en unidad completa)"
                                          : ""
                                      }`}
                                      className={`relative inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-bold transition ${
                                        activa
                                          ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                                          : enCarritoEstaUnidad
                                          ? "bg-green-50 text-green-900 border-green-600 hover:bg-green-100"
                                          : "bg-[#F8F9FA] text-slate-700 border-slate-300 hover:border-blue-600 hover:bg-blue-50/50"
                                      }`}
                                    >
                                      <IconoUnidadMedida
                                        unidad={u.unidadMedida}
                                        className={`w-3.5 h-3.5 shrink-0 ${
                                          activa
                                            ? "text-amber-300"
                                            : enCarritoEstaUnidad
                                            ? "text-green-700"
                                            : "text-blue-700"
                                        }`}
                                      />
                                      <span>{u.unidadEtiqueta}</span>
                                      <span
                                        className={`font-mono text-[10px] ${
                                          activa
                                            ? "text-amber-200"
                                            : "text-slate-500"
                                        }`}
                                      >
                                        {formatearMoneda(u.precioUnitario)}
                                      </span>
                                      {enCarritoEstaUnidad && (
                                        <span className="w-1.5 h-1.5 rounded-full bg-green-600 shrink-0" />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>

                              {/* Barra rápida cuando no hay unidad expandida vs panel completo de fracciones/enteros */}
                              {!unidadSeleccionada ? (
                                <div className="flex items-center justify-between gap-2 pt-0.5">
                                  <span className="text-[10px] font-semibold text-slate-500 truncate">
                                    {tieneAlgunDescuento
                                      ? "Toca unidad para ver mayoreo/fracciones"
                                      : "Toca unidad para más cantidades"}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      agregarAlCarrito(prod, 1, unidadPrincipal)
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-green-700 hover:bg-green-800 text-white text-[11px] font-extrabold transition shadow-2xs shrink-0"
                                    title={`Agregar rápido 1 ${unidadPrincipal.unidadEtiqueta} a la nota`}
                                  >
                                    <Plus className="w-3 h-3" />1{" "}
                                    {unidadPrincipal.unidadEtiqueta}
                                  </button>
                                </div>
                              ) : (
                                calculoUnidadSeleccionada && (
                                  <div className="bg-[#F8F9FA] border border-slate-200 rounded-lg p-2 space-y-1.5">
                                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                                      {equivUnidadSeleccionada && (
                                        <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-900 text-[10px] font-bold">
                                          Disp:{" "}
                                          <strong>
                                            {formatearCantidadStock(
                                              equivUnidadSeleccionada.stockDisponibleEnUnidad
                                            )}{" "}
                                            {unidadSeleccionada.unidadEtiqueta}
                                          </strong>
                                          {!equivUnidadSeleccionada.esUnidadPrincipal
                                            ? ` (${equivUnidadSeleccionada.textoRelacion})`
                                            : ""}
                                        </span>
                                      )}

                                      {calculoUnidadSeleccionada.tieneReglaDescuento && (
                                        <span className="px-1.5 py-0.5 rounded-full bg-green-100 border border-green-300 text-green-900 text-[10px] font-black">
                                          {calculoUnidadSeleccionada.umbralMinimo >
                                          1
                                            ? `≥${calculoUnidadSeleccionada.umbralMinimo} (${
                                                calculoUnidadSeleccionada.esPrecioToneladaMayoreo
                                                  ? "Ton."
                                                  : "May."
                                              }): `
                                            : "Completa: "}
                                          {formatearMoneda(
                                            calculoUnidadSeleccionada.precioUnidadCompletaConDescuento
                                          )}{" "}
                                          c/u
                                        </span>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-1 flex-wrap justify-end pt-1 border-t border-slate-200/80">
                                      {unidadSeleccionada.permiteDecimales ? (
                                        <>
                                          {unidadSeleccionada.pasoIncremento ===
                                            0.25 && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                agregarAlCarrito(
                                                  prod,
                                                  0.25,
                                                  unidadSeleccionada
                                                )
                                              }
                                              className="px-2 py-1 rounded-md bg-white hover:bg-slate-200 border border-slate-300 text-slate-900 font-bold text-[11px] transition"
                                            >
                                              +0.25
                                            </button>
                                          )}
                                          <button
                                            type="button"
                                            onClick={() =>
                                              agregarAlCarrito(
                                                prod,
                                                0.5,
                                                unidadSeleccionada
                                              )
                                            }
                                            className="px-2 py-1 rounded-md bg-white hover:bg-slate-200 border border-slate-300 text-slate-900 font-bold text-[11px] transition"
                                          >
                                            +0.5
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              agregarAlCarrito(
                                                prod,
                                                1.5,
                                                unidadSeleccionada
                                              )
                                            }
                                            className="px-2 py-1 rounded-md bg-white hover:bg-slate-200 border border-slate-300 text-slate-900 font-bold text-[11px] transition"
                                          >
                                            +1.5
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              agregarAlCarrito(
                                                prod,
                                                1,
                                                unidadSeleccionada
                                              )
                                            }
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-green-700 hover:bg-green-800 text-white font-extrabold text-[11px] transition shadow-2xs"
                                          >
                                            <Plus className="w-3 h-3" />1{" "}
                                            {unidadSeleccionada.unidadEtiqueta}
                                          </button>
                                        </>
                                      ) : (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              agregarAlCarrito(
                                                prod,
                                                1,
                                                unidadSeleccionada
                                              )
                                            }
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-green-700 hover:bg-green-800 text-white font-extrabold text-[11px] transition shadow-2xs"
                                          >
                                            <Plus className="w-3 h-3" />1{" "}
                                            {unidadSeleccionada.unidadEtiqueta}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              agregarAlCarrito(
                                                prod,
                                                2,
                                                unidadSeleccionada
                                              )
                                            }
                                            className="px-2 py-1 rounded-md bg-white hover:bg-slate-200 border border-slate-300 text-slate-900 font-bold text-[11px] transition"
                                          >
                                            +2
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              agregarAlCarrito(
                                                prod,
                                                5,
                                                unidadSeleccionada
                                              )
                                            }
                                            className="px-2 py-1 rounded-md bg-white hover:bg-slate-200 border border-slate-300 text-slate-900 font-bold text-[11px] transition"
                                          >
                                            +5
                                          </button>
                                          {calculoUnidadSeleccionada.tieneReglaDescuento &&
                                            calculoUnidadSeleccionada.umbralMinimo >
                                              1 && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  agregarAlCarrito(
                                                    prod,
                                                    calculoUnidadSeleccionada.umbralMinimo,
                                                    unidadSeleccionada
                                                  )
                                                }
                                                className="px-2 py-1 rounded-md bg-amber-500 hover:bg-amber-400 border border-amber-600 text-slate-950 font-black text-[11px] transition shadow-2xs"
                                                title={`Agregar ${
                                                  calculoUnidadSeleccionada.umbralMinimo
                                                } ${
                                                  unidadSeleccionada.unidadEtiqueta
                                                } respetando precio de Tonelada (${formatearMoneda(
                                                  calculoUnidadSeleccionada.precioUnidadCompletaConDescuento
                                                )} c/u)`}
                                              >
                                                +
                                                {
                                                  calculoUnidadSeleccionada.umbralMinimo
                                                }{" "}
                                                (Ton.)
                                              </button>
                                            )}
                                        </>
                                      )}
                                    </div>
                                  </div>
                                )
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* =============================================================== */}
            {/* DERECHA (5 cols): CARRITO / RESUMEN DE NOTA O COTIZACIÓN ACTUAL */}
            {/* =============================================================== */}
            <aside className="lg:col-span-5 lg:h-full lg:min-h-0 lg:overflow-y-auto">
              <div
                style={
                  zoomNotaPanel !== 1 ? { zoom: zoomNotaPanel } : undefined
                }
                className={`w-full bg-white border-2 rounded-xl shadow-md overflow-hidden ${
                  modoCotizacion ? "border-amber-500" : "border-slate-300"
                }`}
              >
              {/* Cabecera del Documento Actual con Folio NR- o COT- Editable */}
              <div
                className={`px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 ${
                  modoCotizacion
                    ? "bg-amber-950 text-white"
                    : "bg-slate-900 text-white"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span
                    className={`text-[10px] font-extrabold uppercase tracking-wider shrink-0 ${
                      modoCotizacion ? "text-amber-300" : "text-green-400"
                    }`}
                  >
                    {modoCotizacion ? "COTIZACIÓN" : "NOTA DE REMISIÓN"}
                  </span>

                  <div
                    className="inline-flex items-center rounded-lg overflow-hidden border border-slate-600 bg-slate-800 focus-within:border-amber-400"
                    title={`El prefijo ${prefijoFolioActual} es fijo. Puedes editar el número si es necesario.`}
                  >
                    <span className="px-2 py-0.5 bg-slate-950 text-amber-400 font-mono text-xs font-black select-none border-r border-slate-700">
                      {prefijoFolioActual}
                    </span>
                    <input
                      type="text"
                      value={numeroFolioActual}
                      onChange={(e) => {
                        const limpio = e.target.value.replace(
                          /[^a-zA-Z0-9_-]/g,
                          ""
                        );
                        setNumeroFolioManual(limpio);
                      }}
                      className="w-16 px-2 py-0.5 bg-slate-800 text-white font-mono text-xs font-black focus:outline-none focus:bg-slate-950"
                      placeholder={numeroFolioBaseActivo}
                    />
                  </div>

                  {numeroFolioManual.trim() !== "" &&
                    numeroFolioManual.trim() !== numeroFolioBaseActivo && (
                      <button
                        type="button"
                        onClick={() => setNumeroFolioManual("")}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[10px] font-bold hover:bg-amber-500/30 transition"
                        title={`Volver al consecutivo automático (${prefijoFolioActual}${numeroFolioBaseActivo})`}
                      >
                        <RotateCcw className="w-3 h-3" />
                        Auto
                      </button>
                    )}

                  {modoCotizacion && (
                    <button
                      type="button"
                      onClick={() => {
                        setModoCotizacion(false);
                        setNumeroFolioManual("");
                      }}
                      className="px-2 py-0.5 rounded bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/50 text-amber-200 text-[10px] font-bold transition"
                    >
                      Volver a Remisión
                    </button>
                  )}
                </div>

                {(carrito.length > 0 || modoCotizacion) && (
                  <button
                    type="button"
                    onClick={handleCancelarNotaActual}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-red-900/80 text-slate-200 text-[11px] font-bold transition shrink-0"
                    title="Cancelar y vaciar documento (Esc)"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Cancelar
                  </button>
                )}
              </div>

              <div className="p-2.5 space-y-2">
                {/* 1. Selección de Cliente / Prospecto y Dirección / Vigencia */}
                <div
                  className={`border rounded-xl p-2.5 space-y-2 ${
                    modoCotizacion
                      ? "bg-amber-50/60 border-amber-300"
                      : "bg-[#F8F9FA] border-slate-300"
                  }`}
                >
                  <div className="relative">
                    <div className="flex items-center justify-between mb-1">
                      <label className="flex items-center gap-1 text-[10px] font-extrabold uppercase text-slate-700">
                        <User className="w-3 h-3 text-slate-600" />
                        {modoCotizacion
                          ? "Cliente / Prospecto (Opcional)"
                          : "Cliente / Constructora"}
                      </label>
                      <button
                        type="button"
                        onClick={() => setModalClientesAbierto(true)}
                        className="inline-flex items-center gap-1 text-[10px] font-extrabold text-green-700 hover:underline"
                      >
                        <UserPlus className="w-3 h-3" />
                        + Clientes
                      </button>
                    </div>

                    {modoCotizacion && (
                      <div className="mb-1.5">
                        <input
                          type="text"
                          value={nombreClienteCotizacion}
                          onChange={(e) =>
                            setNombreClienteCotizacion(e.target.value)
                          }
                          placeholder="Nombre del cliente / prospecto (Opcional)"
                          className="w-full px-2.5 py-1.5 rounded-lg border-2 border-amber-300 bg-white text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-600"
                        />
                      </div>
                    )}

                    {/* Barra de Búsqueda Rápida de Cliente */}
                    <div className="relative mb-1.5">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={busquedaClienteNota}
                        onFocus={() => setMostrarSugerenciasCliente(true)}
                        onChange={(e) => {
                          setBusquedaClienteNota(e.target.value);
                          setMostrarSugerenciasCliente(true);
                          if (e.target.value.trim().length > 0) {
                            setCatalogoDesplegado(true);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (
                            e.key === "Enter" &&
                            clientesFiltradosNota.length > 0
                          ) {
                            e.preventDefault();
                            handleSeleccionarCliente(
                              clientesFiltradosNota[0].id
                            );
                            setBusquedaClienteNota("");
                          }
                        }}
                        placeholder="Buscar cliente (nombre, CLI-001, tel, RFC u obra)..."
                        className="w-full pl-8 pr-14 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
                      />
                      {busquedaClienteNota && (
                        <button
                          type="button"
                          onClick={() => {
                            setBusquedaClienteNota("");
                            setMostrarSugerenciasCliente(false);
                          }}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-500 hover:text-slate-800"
                        >
                          Limpiar
                        </button>
                      )}
                    </div>

                    {/* Lista desplegable instantánea de resultados al buscar */}
                    {mostrarSugerenciasCliente &&
                      busquedaClienteNota.trim().length > 0 && (
                        <div className="absolute left-0 right-0 z-30 bg-white border-2 border-blue-700 rounded-xl shadow-xl max-h-56 overflow-y-auto divide-y divide-slate-100">
                          {clientesFiltradosNota.length === 0 ? (
                            <div className="p-3 text-center text-xs text-slate-600 space-y-1.5">
                              <p className="font-bold">
                                No se encontró ningún cliente con &ldquo;
                                {busquedaClienteNota}&rdquo;
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  setMostrarSugerenciasCliente(false);
                                  setModalClientesAbierto(true);
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-green-700 text-white font-bold text-[11px]"
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                                Registrar Nuevo Cliente
                              </button>
                            </div>
                          ) : (
                            clientesFiltradosNota.slice(0, 25).map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => {
                                  handleSeleccionarCliente(c.id);
                                  setBusquedaClienteNota("");
                                }}
                                className={`w-full text-left px-3 py-2 hover:bg-blue-50 transition flex items-start justify-between gap-2 ${
                                  c.id === clienteIdSeleccionado
                                    ? "bg-blue-50/80"
                                    : ""
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-black text-slate-900 truncate">
                                    <span className="text-blue-700 font-mono mr-1">
                                      {c.codigoCliente}
                                    </span>
                                    {c.nombre}
                                  </p>
                                  <p className="text-[11px] text-slate-500 truncate">
                                    {c.direccionObraDefault ||
                                      "Entrega en Patio"}
                                  </p>
                                </div>
                                {c.telefono && (
                                  <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded shrink-0">
                                    {c.telefono}
                                  </span>
                                )}
                              </button>
                            ))
                          )}
                        </div>
                      )}

                    {/* Selector del Cliente Activo + Botones Mostrador y Cotizar debajo */}
                    <div className="space-y-1.5">
                      <select
                        value={clienteIdSeleccionado}
                        onChange={(e) => {
                          handleSeleccionarCliente(e.target.value);
                          setNombreClienteCotizacion("");
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
                      >
                        <option value="">
                          -- Seleccionar cliente (o usar Mostrador) --
                        </option>
                        {clientes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.codigoCliente} — {c.nombre}
                          </option>
                        ))}
                      </select>

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            handleSeleccionarCliente("cli-mostrador");
                            setBusquedaClienteNota("");
                            setNombreClienteCotizacion("");
                          }}
                          className={`w-full px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition ${
                            clienteIdSeleccionado === "cli-mostrador"
                              ? "bg-slate-900 text-white border-slate-900"
                              : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                          }`}
                          title="Seleccionar Público en General / Venta en Patio"
                        >
                          Mostrador
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const siguienteModo = !modoCotizacion;
                            registrarUndoCarrito(
                              siguienteModo
                                ? "Cambiar a modo Cotización"
                                : "Volver a modo Nota de Remisión"
                            );
                            setModoCotizacion(siguienteModo);
                            setNumeroFolioManual("");
                            if (siguienteModo) {
                              mostrarBanner(
                                "AMBAR",
                                "Modo Cotización activado: nombre y dirección opcionales; selecciona la Fecha de Expiración obligatoria."
                              );
                            } else {
                              mostrarBanner(
                                "AZUL",
                                "Modo Nota de Remisión estándar activado."
                              );
                            }
                          }}
                          className={`w-full px-2.5 py-1.5 rounded-lg border text-[11px] font-extrabold transition flex items-center justify-center gap-1 ${
                            modoCotizacion
                              ? "bg-amber-500 text-slate-950 border-amber-600 shadow-xs"
                              : "bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100"
                          }`}
                          title="Convertir esta nota en una Cotización (Folio COT- con fecha de expiración)"
                        >
                          <FileText className="w-3 h-3" />
                          {modoCotizacion ? "Cotizando" : "Cotizar"}
                        </button>
                      </div>
                    </div>

                    {/* Alerta / Indicador de Límite de Crédito del Cliente (Oculto en Cotización) */}
                    {!modoCotizacion &&
                      estadoCreditoClienteActual.tieneLimite &&
                      (estadoCreditoClienteActual.excedeActual ||
                      (estatusPagoActual !== "PAGADO" &&
                        carrito.length > 0 &&
                        estadoCreditoClienteActual.excedeConNuevaNota) ? (
                        <div className="mt-2 p-2.5 rounded-lg bg-red-50 border border-red-400 text-red-950 text-[11px] flex items-start justify-between gap-2">
                          <div className="flex items-start gap-1.5">
                            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                            <div>
                              <p className="font-black text-red-800 uppercase">
                                Alerta: Límite de Crédito Excedido
                              </p>
                              <p className="font-semibold text-red-900">
                                Límite:{" "}
                                {formatearMoneda(
                                  estadoCreditoClienteActual.limiteCredito
                                )}{" "}
                                • Saldo actual:{" "}
                                {formatearMoneda(
                                  estadoCreditoClienteActual.saldoPendienteActual
                                )}
                                {estatusPagoActual !== "PAGADO" &&
                                carrito.length > 0
                                  ? ` • Proyectado: ${formatearMoneda(
                                      estadoCreditoClienteActual.saldoProyectado
                                    )}`
                                  : ""}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (clienteSeleccionadoObj) {
                                setClienteEstadoCuentaActivo(
                                  clienteSeleccionadoObj
                                );
                              }
                            }}
                            className="text-[10px] font-black text-red-800 underline shrink-0"
                          >
                            Ver cuenta
                          </button>
                        </div>
                      ) : (
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-600 px-0.5">
                          <span>
                            Crédito autorizado:{" "}
                            <strong className="text-slate-900">
                              {formatearMoneda(
                                estadoCreditoClienteActual.limiteCredito
                              )}
                            </strong>
                          </span>
                          <span>
                            Disponible:{" "}
                            <strong className="text-emerald-700">
                              {formatearMoneda(
                                estadoCreditoClienteActual.creditoDisponible
                              )}
                            </strong>
                          </span>
                        </div>
                      ))}
                  </div>

                  <div>
                    <label className="flex items-center gap-1 text-[10px] font-extrabold uppercase text-slate-700 mb-0.5">
                      <MapPin className="w-3 h-3 text-blue-700" />
                      {modoCotizacion
                        ? "Dirección de Entrega en Obra (Opcional)"
                        : "Dirección de Entrega en Obra"}
                    </label>
                    <input
                      type="text"
                      value={direccionEntregaObra}
                      onChange={(e) => {
                        registrarUndoCarrito(
                          "Editar dirección de entrega",
                          "dir-nota"
                        );
                        setDireccionEntregaObra(e.target.value);
                        setCatalogoDesplegado(true);
                      }}
                      placeholder={
                        modoCotizacion
                          ? "Opcional en cotización (puede dejarse en blanco)"
                          : "Calle, Número, Lote/Manzana, Colonia o 'Entrega en Patio'"
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
                    />
                  </div>

                  {modoCotizacion ? (
                    <div className="bg-white border-2 border-amber-400 rounded-lg p-2 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase text-amber-950">
                          <Calendar className="w-3 h-3 text-amber-700" />
                          Fecha de Expiración (Obligatoria) *
                        </label>
                        {!fechaExpiracionCotizacion && (
                          <span className="text-[10px] font-black text-red-700 uppercase">
                            Requerida
                          </span>
                        )}
                      </div>
                      <input
                        ref={inputFechaExpiracionRef}
                        type="date"
                        required
                        min={hoyIsoLocal}
                        value={fechaExpiracionCotizacion}
                        onChange={(e) =>
                          setFechaExpiracionCotizacion(e.target.value)
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50/40 text-xs font-bold text-slate-900 focus:outline-none focus:border-amber-600"
                      />
                      <p className="text-[10px] font-semibold text-amber-900">
                        Aviso: Esta cotización no asegura ni garantiza la entrega
                        ni apartado del material.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      <div>
                        <label className="flex items-center gap-1 text-[10px] font-extrabold uppercase text-slate-600 mb-0.5">
                          <Truck className="w-3 h-3 text-blue-700" />
                          Estatus de Entrega
                        </label>
                        <select
                          value={estatusEntregaActual}
                          onChange={(e) => {
                            setEstatusEntregaActual(
                              e.target.value as EstatusEntrega
                            );
                            setCatalogoDesplegado(true);
                          }}
                          className="w-full px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900"
                        >
                          <option value="EN_PATIO">En Patio (Por Cargar)</option>
                          <option value="EN_RUTA">En Ruta a Obra</option>
                          <option value="ENTREGADO">Entregado</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-extrabold uppercase text-slate-600 mb-0.5">
                          Estatus de Pago
                        </label>
                        <select
                          value={estatusPagoActual}
                          onChange={(e) => {
                            setEstatusPagoActual(e.target.value as EstatusPago);
                            setCatalogoDesplegado(true);
                          }}
                          className={`w-full px-2 py-1 rounded-lg border text-xs font-bold ${
                            estatusPagoActual === "PAGADO"
                              ? "bg-green-50 border-green-600 text-green-900"
                              : estatusPagoActual === "EN_REVISION"
                              ? "bg-amber-50 border-amber-500 text-amber-950"
                              : "bg-white border-slate-300 text-slate-900"
                          }`}
                        >
                          <option value="PAGADO">Pagado (Verde)</option>
                          <option value="PENDIENTE">
                            Pendiente / Crédito Obra
                          </option>
                          <option value="EN_REVISION">
                            En Revisión SPEI (Ámbar)
                          </option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Partidas de la Nota Actual (Cantidades Decimales / Fraccionadas en m²) */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-extrabold uppercase text-slate-700">
                      Materiales en la Nota ({carrito.length})
                    </span>
                    {!catalogoDesplegado ? (
                      <button
                        type="button"
                        onClick={() => setCatalogoDesplegado(true)}
                        className="inline-flex items-center gap-1 text-[11px] font-extrabold text-blue-700 hover:underline"
                      >
                        <LayoutGrid className="w-3 h-3" />
                        Desplegar Catálogo
                      </button>
                    ) : (
                      <span className="text-[10px] text-slate-500">
                        Decimales permitidos (ej. 0.5 m²)
                      </span>
                    )}
                  </div>

                  {carrito.length === 0 ? (
                    <div className="border-2 border-dashed border-slate-300 rounded-xl px-3 py-2.5 bg-[#F8F9FA] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <ShoppingCart className="w-4 h-4 text-slate-400 shrink-0" />
                        <p className="text-[11px] font-semibold text-slate-600">
                          Nota vacía — busca con <strong>F2</strong> o despliega el catálogo
                        </p>
                      </div>
                      {!catalogoDesplegado && (
                        <button
                          type="button"
                          onClick={() => setCatalogoDesplegado(true)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-extrabold transition shadow-2xs shrink-0"
                        >
                          <LayoutGrid className="w-3 h-3" />
                          Catálogo
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200 border border-slate-300 rounded-xl max-h-[155px] overflow-y-auto bg-white">
                      {carrito.map((item) => (
                        <div
                          key={item.id}
                          className="p-2 flex items-center justify-between gap-2 hover:bg-slate-50"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-extrabold text-slate-900 truncate flex items-center gap-1.5">
                              {item.unidadMedida && (
                                <span className="p-1 rounded bg-slate-100 text-slate-700 shrink-0">
                                  <IconoUnidadMedida
                                    unidad={item.unidadMedida}
                                    className="w-3.5 h-3.5"
                                  />
                                </span>
                              )}
                              <span className="truncate">
                                {item.nombreProducto}
                              </span>
                            </p>
                            <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                              <span className="text-[11px] text-slate-500">
                                {formatearMoneda(item.precioUnitario)} /{" "}
                                {item.unidadEtiqueta}
                              </span>
                              {item.descuentoUnidadCompletaAplicado &&
                                (item.ahorroDescuentoTotal || 0) > 0 && (
                                  <span className="px-1.5 py-0.2 rounded bg-green-100 border border-green-300 text-green-800 text-[10px] font-black">
                                    {(item.cantidadMinimaDescuento || 1) > 1
                                      ? `Precio Tonelada (≥${item.cantidadMinimaDescuento} pzas)`
                                      : "Desc. unidad completa"}
                                    : -
                                    {formatearMoneda(
                                      item.ahorroDescuentoTotal || 0
                                    )}
                                  </span>
                                )}
                              {!item.descuentoUnidadCompletaAplicado &&
                                (item.cantidadMinimaDescuento || 1) > 1 &&
                                (Number(item.precioMayoreoPorUnidad || 0) > 0 ||
                                  Number(item.valorDescuentoUnidad || 0) >
                                    0) && (
                                  <span className="px-1.5 py-0.2 rounded bg-amber-50 border border-amber-300 text-amber-900 text-[10px] font-bold">
                                    A partir de {item.cantidadMinimaDescuento}{" "}
                                    pzas aplica Precio Tonelada
                                  </span>
                                )}
                            </div>
                          </div>

                          {/* Control de cantidad decimal o entera */}
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                incrementarDecrementarItem(item.id, -1)
                              }
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800"
                              title="Disminuir cantidad"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>

                            <div className="flex items-center border border-slate-300 rounded-lg bg-[#F8F9FA] px-2 py-1">
                              <input
                                type="number"
                                step={item.permiteDecimales ? "0.25" : "1"}
                                min={item.permiteDecimales ? "0.1" : "1"}
                                value={item.cantidad}
                                onChange={(e) =>
                                  actualizarCantidadCarrito(
                                    item.id,
                                    e.target.value
                                  )
                                }
                                className="w-14 text-center font-black text-xs text-slate-900 bg-transparent focus:outline-none"
                              />
                              <span className="text-[10px] font-bold text-slate-600 ml-0.5">
                                {item.unidadEtiqueta}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                incrementarDecrementarItem(item.id, 1)
                              }
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800"
                              title="Aumentar cantidad"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="text-right min-w-[82px]">
                            <p className="text-xs font-black text-slate-900">
                              {formatearMoneda(item.subtotal)}
                            </p>
                            <button
                              type="button"
                              onClick={() => eliminarDelCarrito(item.id)}
                              className="text-[10px] text-red-600 hover:underline inline-flex items-center gap-0.5"
                            >
                              <Trash2 className="w-3 h-3" /> Quitar
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 3. Método de Pago y Total de Alto Contraste */}
                <div className="bg-[#F8F9FA] border border-slate-300 rounded-xl p-2.5 space-y-2">
                  {!modoCotizacion && (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-700">
                          Método de Pago:
                        </span>
                        <div className="flex items-center gap-1">
                          {(
                            [
                              "EFECTIVO",
                              "TRANSFERENCIA",
                              "CREDITO",
                            ] as MetodoPago[]
                          ).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => {
                                setMetodoPagoActual(m);
                                if (m === "CREDITO") {
                                  setEstatusPagoActual("PENDIENTE");
                                } else if (m === "EFECTIVO") {
                                  setEstatusPagoActual("PAGADO");
                                }
                              }}
                              className={`px-2 py-1 rounded-md text-[10px] font-bold border transition ${
                                metodoPagoActual === m
                                  ? "bg-slate-900 text-white border-slate-900"
                                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                              }`}
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      </div>

                      {metodoPagoActual === "TRANSFERENCIA" &&
                        (configEmpresa.bancoNombre ||
                          configEmpresa.bancoClabe ||
                          configEmpresa.bancoCuenta) && (
                          <div className="bg-white border border-blue-200 rounded-lg px-2.5 py-1.5 flex items-start justify-between gap-2 text-[10px]">
                            <div className="min-w-0">
                              <p className="font-extrabold text-slate-800 flex items-center gap-1">
                                <Landmark className="w-3 h-3 text-emerald-700 shrink-0" />
                                <span>
                                  {configEmpresa.bancoNombre}
                                  {configEmpresa.bancoTitular
                                    ? ` · ${configEmpresa.bancoTitular}`
                                    : ""}
                                </span>
                              </p>
                              <p className="font-mono text-slate-600 break-all mt-0.5">
                                {configEmpresa.bancoClabe
                                  ? `CLABE: ${configEmpresa.bancoClabe}`
                                  : ""}
                                {configEmpresa.bancoClabe &&
                                configEmpresa.bancoCuenta
                                  ? " • "
                                  : ""}
                                {configEmpresa.bancoCuenta
                                  ? `Cta: ${configEmpresa.bancoCuenta}`
                                  : ""}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setModalConfigAbierto(true)}
                              className="text-[10px] font-bold text-blue-700 hover:underline shrink-0"
                            >
                              Editar
                            </button>
                          </div>
                        )}
                    </>
                  )}

                  <div
                    className={`flex items-center justify-between gap-2 ${
                      modoCotizacion ? "" : "border-t border-slate-300 pt-1.5"
                    }`}
                  >
                    <div>
                      <span className="text-[11px] font-extrabold uppercase text-slate-600 block">
                        {modoCotizacion ? "TOTAL COTIZADO" : "TOTAL A COBRAR"}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {modoCotizacion
                          ? "No descuenta stock ni garantiza entrega"
                          : "Descuenta stock automáticamente al confirmar"}
                      </span>
                    </div>
                    <span className="text-2xl font-black text-slate-900 tracking-tight">
                      {formatearMoneda(totalNotaActual)}
                    </span>
                  </div>
                </div>

                {/* 4. Botones de Acción Semánticos */}
                <div className="space-y-1.5">
                  <button
                    type="button"
                    disabled={carrito.length === 0}
                    onClick={handleEmitirNotaRemision}
                    className={`w-full py-2.5 px-4 rounded-xl disabled:bg-slate-300 font-black text-xs sm:text-sm shadow-md transition flex items-center justify-center gap-2 ${
                      modoCotizacion
                        ? "bg-amber-500 hover:bg-amber-600 text-slate-950"
                        : "bg-green-700 hover:bg-green-800 text-white"
                    }`}
                  >
                    {modoCotizacion ? (
                      <>
                        <FileText className="w-4 h-4" />
                        <span>GENERAR COTIZACIÓN (F5)</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>COBRAR Y EMITIR NOTA DE REMISIÓN (F5)</span>
                      </>
                    )}
                  </button>

                  {notasConfirmadas.length > 0 && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setNotaDetalleActiva(notasConfirmadas[0])}
                        className="py-1.5 px-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-[11px] transition flex items-center justify-center gap-1"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        Última Nota / QR ({notasConfirmadas[0].folio})
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setNotaEvidenciaActiva(notasConfirmadas[0])
                        }
                        className="py-1.5 px-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-300 text-blue-900 font-bold text-[11px] transition flex items-center justify-center gap-1"
                      >
                        <Camera className="w-3.5 h-3.5 text-blue-700" />
                        Subir / Ver Evidencias
                      </button>
                    </div>
                  )}
                </div>
              </div>
              </div>
            </aside>
          </div>
        )}

        {/* ================================================================= */}
        {/* MÓDULO DE INVENTARIOS AUTOMATIZADO (m², Disminuir/Aumentar, ABM)  */}
        {/* ================================================================= */}
        {vistaActiva === "INVENTARIO" && (
          <div className="bg-white border border-slate-300 rounded-xl shadow-2xs overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-black">
                  Módulo de Inventario Automatizado (Metros Cuadrados m², Ton,
                  Bultos, Piezas)
                </h2>
                <p className="text-xs text-slate-300">
                  Busca por categoría, código, nombre o haz clic en el logo de
                  una marca personalizada para filtrar sus productos
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="px-3 py-1.5 rounded-full bg-amber-500 text-slate-950 text-xs font-black">
                  {productosEnAlertaStock.length} en Alerta de Stock Mínimo
                </span>
                <button
                  type="button"
                  onClick={() => setModalListaPreciosAbierto(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-black transition shadow-xs"
                  title="Generar Lista de Precios y exportar en PDF o Imagen a tu PC"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Lista de Precios (PDF / Imagen)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProductoEditarActivo(null);
                    setModalProductoAbierto(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-green-700 hover:bg-green-600 text-white text-xs font-black transition shadow-xs"
                >
                  <PackagePlus className="w-4 h-4" />
                  + Agregar Nuevo Producto
                </button>
              </div>
            </div>

            {/* ============================================================= */}
            {/* BARRA DE BÚSQUEDA, FILTROS Y RECUADROS DE MARCAS CON FOTO     */}
            {/* ============================================================= */}
            <div className="p-5 bg-[#F8F9FA] border-b border-slate-300 space-y-4">
              {/* 1. Barra de Búsqueda + Selector de Modo (Todos / Por Nombre / Por Código) */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[260px]">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={busquedaInventario}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBusquedaInventario(val);
                      if (val.trim().length > 0) {
                        setListaInventarioDesplegada(true);
                      }
                    }}
                    placeholder={
                      modoFiltroInventario === "CODIGO"
                        ? "Buscar por código o SKU (Ej. POL-001, CEM-002, ACE-001)..."
                        : modoFiltroInventario === "NOMBRE"
                        ? "Buscar por nombre de material o marca (Ej. Mortero Moctezuma, Arena, Varilla)..."
                        : "Buscar en inventario por nombre, código o categoría..."
                    }
                    className="w-full pl-10 pr-20 py-2.5 rounded-xl border-2 border-slate-300 bg-white text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
                  />
                  {busquedaInventario && (
                    <button
                      type="button"
                      onClick={() => setBusquedaInventario("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-extrabold text-slate-500 hover:text-slate-900"
                    >
                      Limpiar
                    </button>
                  )}
                </div>

                {/* Selector de Filtro de Búsqueda: Todos / Por Nombre / Por Código */}
                <div className="inline-flex items-center rounded-xl border border-slate-300 bg-white p-1 gap-1">
                  <span className="px-2 text-[10px] font-extrabold uppercase text-slate-500">
                    Buscar por:
                  </span>
                  {(
                    [
                      { id: "TODOS", etiqueta: "Todos" },
                      { id: "NOMBRE", etiqueta: "Nombre" },
                      { id: "CODIGO", etiqueta: "Código" },
                    ] as const
                  ).map((modo) => (
                    <button
                      key={modo.id}
                      type="button"
                      onClick={() => setModoFiltroInventario(modo.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                        modoFiltroInventario === modo.id
                          ? "bg-slate-900 text-white shadow-2xs"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {modo.etiqueta}
                    </button>
                  ))}
                </div>

                {/* Botón rápido Stock Bajo en Inventario */}
                <button
                  type="button"
                  onClick={() => {
                    const sig = !soloAlertasStockInventario;
                    setSoloAlertasStockInventario(sig);
                    if (sig) setListaInventarioDesplegada(true);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-extrabold transition ${
                    soloAlertasStockInventario
                      ? "bg-amber-500 text-slate-950 border-amber-600"
                      : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                  }`}
                >
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  Solo Stock Mínimo ({productosEnAlertaStock.length})
                </button>

                {hayFiltrosInventario && (
                  <button
                    type="button"
                    onClick={limpiarFiltrosInventario}
                    className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-extrabold transition"
                    title="Limpiar filtros de inventario (Esc)"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Limpiar Filtros (Esc)
                  </button>
                )}
              </div>

              {/* 2. Filtro por Categoría */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-extrabold uppercase text-slate-600 mr-1">
                  Categoría:
                </span>
                {CATEGORIAS_FILTRO.map((cat) => {
                  const activa = categoriaInventarioFiltro === cat.id;
                  return (
                    <button
                      key={`inv-cat-${cat.id}`}
                      type="button"
                      onClick={() => {
                        setCategoriaInventarioFiltro(cat.id);
                        if (cat.id !== "TODOS") {
                          setListaInventarioDesplegada(true);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-extrabold transition ${
                        activa
                          ? "bg-blue-700 text-white border-blue-800 shadow-2xs"
                          : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      {cat.etiqueta}
                    </button>
                  );
                })}
              </div>

              {/* 3. Recuadros de Marcas Personalizadas con Foto/Logo */}
              <div className="bg-white border border-slate-300 rounded-xl p-3.5 space-y-2.5">
                <div>
                  <h3 className="text-xs font-black uppercase text-slate-900">
                    Marcas Reconocidas
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Haz clic en una marca para ver sus productos relacionados
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
                  {marcasPersonalizadas.map((marca) => {
                    const activa = marcaInventarioFiltroId === marca.id;
                    const palabraNorm = normalizarTextoInv(
                      marca.palabraClave || marca.nombre
                    );
                    const totalRelacionados = productos.filter((p) =>
                      normalizarTextoInv(p.nombre).includes(palabraNorm)
                    ).length;

                    return (
                      <div
                        key={marca.id}
                        className={`group relative rounded-xl border-2 p-2.5 transition flex flex-col justify-between cursor-pointer ${
                          activa
                            ? "bg-blue-50/90 border-blue-700 ring-2 ring-blue-700/15 shadow-xs"
                            : "bg-[#F8F9FA] border-slate-300 hover:border-blue-500 hover:bg-white"
                        }`}
                        onClick={() => {
                          const siguienteId = activa ? null : marca.id;
                          setMarcaInventarioFiltroId(siguienteId);
                          if (siguienteId) {
                            setListaInventarioDesplegada(true);
                          }
                        }}
                      >
                        {/* Botón para personalizar foto/nombre de la marca */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMarcaEditarActiva(marca);
                            setModalMarcaAbierto(true);
                          }}
                          title={`Personalizar foto o palabra clave de "${marca.nombre}"`}
                          className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-white/90 hover:bg-blue-100 border border-slate-300 text-slate-700 hover:text-blue-900 shadow-2xs z-10"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>

                        <div className="h-14 w-full flex items-center justify-center bg-white rounded-lg border border-slate-200 p-1.5 overflow-hidden">
                          <img
                            src={marca.imagenUrl}
                            alt={marca.nombre}
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-1">
                          <span className="text-xs font-black text-slate-900 truncate">
                            {marca.nombre}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                              activa
                                ? "bg-blue-700 text-white"
                                : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {totalRelacionados} prod.
                          </span>
                        </div>
                      </div>
                    );
                  })}

                  {/* Recuadro rápido para agregar nueva marca */}
                  <button
                    type="button"
                    onClick={() => {
                      setMarcaEditarActiva(null);
                      setModalMarcaAbierto(true);
                    }}
                    className="rounded-xl border-2 border-dashed border-slate-300 hover:border-blue-600 bg-[#F8F9FA] hover:bg-blue-50/40 p-2.5 transition flex flex-col items-center justify-center text-center min-h-[104px] text-slate-600 hover:text-blue-900"
                  >
                    <Plus className="w-6 h-6 mb-1 text-blue-700" />
                    <span className="text-xs font-extrabold">
                      Personalizar Nueva Marca
                    </span>
                    <span className="text-[10px] text-slate-500">
                      Subir foto o logo
                    </span>
                  </button>
                </div>
              </div>

              {/* 4. Barra para Desplegar / Contraer Toda la Lista de Productos + Botones de Entrada y Salida de Material */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setListaInventarioDesplegada((prev) => !prev)}
                  className={`flex-1 min-w-[260px] px-4 py-3 rounded-xl border-2 font-black text-xs transition flex items-center justify-between gap-3 ${
                    listaInventarioDesplegada
                      ? "bg-slate-900 text-white border-slate-900 hover:bg-slate-800"
                      : "bg-blue-50/80 hover:bg-blue-100/80 text-blue-950 border-blue-300 hover:border-blue-600"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <LayoutGrid
                      className={`w-4 h-4 ${
                        listaInventarioDesplegada
                          ? "text-green-400"
                          : "text-blue-700"
                      }`}
                    />
                    {listaInventarioDesplegada
                      ? `Ocultar Lista de Productos del Inventario (${productosInventarioFiltrados.length} visibles${
                          marcaActivaInventarioObj
                            ? ` • Marca: ${marcaActivaInventarioObj.nombre}`
                            : ""
                        })`
                      : `Desplegar Lista de Productos del Inventario (${productosInventarioFiltrados.length} productos disponibles${
                          marcaActivaInventarioObj
                            ? ` • Marca: ${marcaActivaInventarioObj.nombre}`
                            : ""
                        })`}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${
                      listaInventarioDesplegada
                        ? "bg-slate-800 text-slate-200"
                        : "bg-blue-700 text-white shadow-2xs"
                    }`}
                  >
                    {listaInventarioDesplegada ? (
                      <>
                        Contraer Lista
                        <ChevronUp className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>
                        Desplegar Lista
                        <ChevronDown className="w-3.5 h-3.5" />
                      </>
                    )}
                  </span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTipoModalMovimientoInv("ENTRADA")}
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black transition shadow-2xs"
                    title="Registrar entrada de material al inventario"
                  >
                    <ArrowDownToLine className="w-4 h-4" />
                    Entrada de Material
                  </button>

                  <button
                    type="button"
                    onClick={() => setTipoModalMovimientoInv("SALIDA")}
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black transition shadow-2xs"
                    title="Registrar salida de material del inventario"
                  >
                    <ArrowUpFromLine className="w-4 h-4" />
                    Salida de Material
                  </button>

                  <button
                    type="button"
                    onClick={() => setModalHistorialMovimientosAbierto(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-white hover:bg-slate-100 border-2 border-slate-300 text-slate-900 text-xs font-black transition shadow-2xs"
                    title="Ver historial de entradas y salidas de material"
                  >
                    <History className="w-4 h-4 text-blue-700" />
                    Ver Movimientos
                    {movimientosInventario.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-900 text-[10px] font-black">
                        {movimientosInventario.length}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Tabla Desplegable de Productos */}
            {listaInventarioDesplegada && (
              <div className="overflow-x-auto">
                {productosInventarioFiltrados.length === 0 ? (
                  <div className="p-8 text-center space-y-2">
                    <p className="text-sm font-black text-slate-800">
                      No se encontraron productos con los filtros seleccionados
                      {marcaActivaInventarioObj
                        ? ` para la marca "${marcaActivaInventarioObj.nombre}"`
                        : ""}
                      .
                    </p>
                    <p className="text-xs text-slate-500">
                      Si agregas un producto cuyo nombre contenga &ldquo;
                      <strong>
                        {marcaActivaInventarioObj?.palabraClave ||
                          busquedaInventario ||
                          "la marca"}
                      </strong>
                      &rdquo;, aparecerá automáticamente aquí.
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F8F9FA] border-b border-slate-300 text-slate-600 uppercase font-extrabold">
                        <th className="py-3 px-4">Código</th>
                        <th className="py-3 px-4">Material</th>
                        <th className="py-3 px-4">Categoría</th>
                        <th className="py-3 px-4">Unidad</th>
                        <th className="py-3 px-4 text-right">Precio Unit.</th>
                        <th className="py-3 px-4 text-right">Stock Actual</th>
                        <th className="py-3 px-4 text-right">Stock Mínimo</th>
                        <th className="py-3 px-4 text-center">Estado</th>
                        <th className="py-3 px-4 text-right">
                          Editar / Quitar
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {productosInventarioFiltrados.map((p) => {
                    const bajo = p.stockActual <= p.stockMinimo;
                    return (
                      <tr
                        key={p.id}
                        className={bajo ? "bg-amber-50/70" : "hover:bg-slate-50"}
                      >
                        <td className="py-3 px-4 font-mono font-bold text-slate-800">
                          {p.codigo}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-bold text-slate-900">{p.nombre}</p>
                          <p className="text-[11px] text-slate-500">
                            {p.ubicacionPatio}
                          </p>
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-700">
                          {p.categoria}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1">
                            {obtenerUnidadesProducto(p).map((u) => (
                              <span
                                key={`${p.id}-inv-${u.unidadMedida}`}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-slate-300 font-semibold text-[11px]"
                              >
                                <IconoUnidadMedida
                                  unidad={u.unidadMedida}
                                  className="w-3.5 h-3.5 text-slate-700"
                                />
                                {u.unidadEtiqueta}{" "}
                                {u.permiteDecimales
                                  ? "(Fracc.)"
                                  : "(Entero)"}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-bold">
                          <div className="space-y-0.5">
                            {obtenerUnidadesProducto(p).map((u) => {
                              const calc = calcularPrecioUnidadConDescuento(
                                u,
                                1
                              );
                              return (
                                <div
                                  key={`${p.id}-prc-${u.unidadMedida}`}
                                  className="text-xs"
                                >
                                  <span className="text-slate-500 font-normal">
                                    {u.unidadEtiqueta}:{" "}
                                  </span>
                                  <span className="font-black text-slate-900">
                                    {formatearMoneda(u.precioUnitario)}
                                  </span>
                                  {calc.tieneReglaDescuento && (
                                    <span className="ml-1 text-[10px] text-green-700 font-extrabold">
                                      (
                                      {calc.umbralMinimo > 1
                                        ? `≥${calc.umbralMinimo}: `
                                        : "Comp: "}
                                      {formatearMoneda(
                                        calc.precioUnidadCompletaConDescuento
                                      )}
                                      )
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <p className="font-black text-sm text-slate-900">
                            {formatearCantidadStock(p.stockActual)}{" "}
                            {p.unidadEtiqueta}
                          </p>
                          {obtenerUnidadesProducto(p)
                            .filter((u) => u.unidadMedida !== p.unidadMedida)
                            .map((u) => {
                              const eq = calcularEquivalenciaStockUnidad(
                                p,
                                u,
                                1
                              );
                              return (
                                <p
                                  key={`${p.id}-stk-eq-${u.unidadMedida}`}
                                  className="text-[11px] font-bold text-blue-800"
                                >
                                  ≈{" "}
                                  {formatearCantidadStock(
                                    eq.stockDisponibleEnUnidad
                                  )}{" "}
                                  {u.unidadEtiqueta}
                                </p>
                              );
                            })}
                        </td>
                        <td className="py-3 px-4 text-right text-slate-600 font-semibold">
                          {p.stockMinimo} {p.unidadEtiqueta}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {bajo ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-200 text-amber-950 font-bold text-[11px]">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Reabastecer
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-green-100 text-green-800 font-bold text-[11px]">
                              Óptimo
                            </span>
                          )}
                        </td>

                        {/* Botones para Editar (Lápiz) y Quitar / Eliminar Producto del Inventario */}
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setProductoEditarActivo(p);
                                setModalProductoAbierto(true);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-900 font-bold text-[11px] transition"
                              title="Editar nombre, precio y detalles del producto"
                            >
                              <Pencil className="w-3.5 h-3.5 text-blue-700" />
                              Editar
                            </button>

                            <button
                              type="button"
                              onClick={() => handleEliminarProducto(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-[11px] transition"
                              title="Quitar producto del inventario"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Quitar
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* MÓDULO DE ESTADOS DE CUENTA Y CORTES                               */}
        {/* ================================================================= */}
        {vistaActiva === "CORTES" && (
          <CorteCajaPanel
            notas={notas}
            clientes={clientes}
            movimientosCaja={movimientosCaja}
            movimientosInventario={movimientosInventario}
            onRegistrarMovimientoCaja={handleRegistrarMovimientoCaja}
            onVerDetalleNota={(n) => setNotaDetalleActiva(n)}
            onAbrirEvidencias={(n) => setNotaEvidenciaActiva(n)}
            onValidarPagoRapido={handleCambiarEstatusPago}
            onAbrirEstadoCuentaCliente={(n) => setNotaEstadoCuentaActiva(n)}
            onSolicitarEditarPrecioNota={(n) => setNotaEditarPrecioActiva(n)}
            onAbrirMergeNotas={(notaInicial, nombreCliente) =>
              setModalMergeNotasContexto({
                abierto: true,
                notaInicial: notaInicial || null,
                nombreCliente,
              })
            }
            onSolicitarEliminarNota={handleSolicitarEliminarNota}
          />
        )}
      </main>

      {/* Tira fija de Notas de Remisión Recientes acoplada encima del pie de página */}
      {vistaActiva === "POS" && notasConfirmadas.length > 0 && (
        <section
          aria-label="Notas de remisión recientes"
          className="shrink-0 border-t border-slate-300 bg-white/95 px-3 pr-14 py-1.5 z-20 print:hidden"
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <h3 className="text-[10px] font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-blue-700" />
              <span>Notas de Remisión Recientes</span>
            </h3>
            <span className="text-[10px] text-slate-500 hidden sm:inline">
              Acceso rápido a Ticket QR y fotografías de respaldo
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {notasConfirmadas.slice(0, 3).map((n) => (
              <div
                key={n.id}
                className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-2 ${
                  n.estatusPago === "EN_REVISION"
                    ? "bg-amber-50 border-amber-400"
                    : "bg-[#F8F9FA] border-slate-300"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-black text-xs text-slate-900 shrink-0">
                      {n.folio}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${
                        n.estatusPago === "PAGADO"
                          ? "bg-green-100 text-green-800"
                          : n.estatusPago === "EN_REVISION"
                          ? "bg-amber-300 text-amber-950"
                          : "bg-slate-200 text-slate-800"
                      }`}
                    >
                      {n.estatusPago.replace("_", " ")}
                    </span>
                    <span className="font-black text-xs text-slate-900 ml-auto shrink-0">
                      {formatearMoneda(n.total)}
                    </span>
                  </div>
                  <p className="text-[10px] font-semibold text-slate-600 truncate mt-0.5">
                    {n.nombreCliente} • {n.direccionEntregaObra}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {n.archivosAdjuntos.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setVisorAdjuntoActivo({
                          adjunto: n.archivosAdjuntos[0],
                          folioNota: n.folio,
                        })
                      }
                      className="p-1.5 rounded-md bg-blue-100 hover:bg-blue-200 border border-blue-300 text-blue-900 transition"
                      title={`Ver imagen de respaldo (${n.archivosAdjuntos[0].tipoArchivo.split("_")[0]})`}
                      aria-label={`Ver foto adjunta de ${n.folio}`}
                    >
                      <Eye className="w-3 h-3 text-blue-700" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setNotaDetalleActiva(n)}
                    className="px-2 py-1 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-[10px] font-bold transition"
                  >
                    Ver / QR
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotaEvidenciaActiva(n)}
                    className="px-1.5 py-1 rounded-md bg-blue-100 hover:bg-blue-200 text-blue-900 text-[10px] font-bold inline-flex items-center gap-0.5 transition"
                    title="Subir o ver fotos de respaldo"
                  >
                    <Camera className="w-3 h-3" />
                    <span>{n.archivosAdjuntos.length}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Pie de página fijo al borde inferior con identidad del software */}
      <footer className="shrink-0 border-t border-slate-200 bg-white/90 px-3 py-1.5 text-[11px] text-slate-500 z-20 print:hidden">
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-slate-600">
            {configEmpresa.nombreEmpresa} • {configEmpresa.direccion} • Tel:{" "}
            {configEmpresa.telefono}
          </span>
          <span className="font-bold text-slate-700">
            {APP_CONFIG.software.leyendaPiePos}
          </span>
        </div>
      </footer>

      {/* Modales de Desglose / Impresión / QR y Respaldo Fotográfico */}
      <TicketNotaModal
        nota={notaDetalleActiva}
        configEmpresa={configEmpresa}
        onClose={() => setNotaDetalleActiva(null)}
        onCambiarEstatusPago={handleCambiarEstatusPago}
        onCambiarEstatusEntrega={handleCambiarEstatusEntrega}
        onActualizarFolioNota={handleActualizarFolioNota}
        onSolicitarEditarPrecioNota={(n) => setNotaEditarPrecioActiva(n)}
        onSolicitarMergeNota={(n) =>
          setModalMergeNotasContexto({
            abierto: true,
            notaInicial: n,
            nombreCliente: n.nombreCliente,
          })
        }
        onSolicitarEliminarNota={handleSolicitarEliminarNota}
        onAbrirEvidencias={(n) => {
          setNotaDetalleActiva(null);
          setNotaEvidenciaActiva(n);
        }}
        onVisualizarAdjunto={(adj, folio) =>
          setVisorAdjuntoActivo({ adjunto: adj, folioNota: folio })
        }
        onAbrirEstadoCuentaCliente={(n) => {
          setNotaDetalleActiva(null);
          setNotaEstadoCuentaActiva(n);
        }}
      />

      {/* Modal de Edición de Precios de una Nota ya creada (Protegido con Contraseña 563078) */}
      <EditarPrecioNotaModal
        nota={notaEditarPrecioActiva}
        onClose={() => setNotaEditarPrecioActiva(null)}
        onGuardarPreciosNota={handleGuardarPreciosNota}
      />

      {/* Modal para Fusionar (Merge) Notas de Remisión de un Cliente */}
      <MergeNotasClienteModal
        abierto={modalMergeNotasContexto.abierto}
        notas={notas}
        clientes={clientes}
        notaInicial={modalMergeNotasContexto.notaInicial}
        nombreClienteInicial={modalMergeNotasContexto.nombreCliente}
        onClose={() => setModalMergeNotasContexto({ abierto: false })}
        onConfirmarMerge={handleConfirmarMergeNotas}
      />

      {/* Modal de Confirmación con Contraseña (563078) para Eliminar Notas o Abonos */}
      <ConfirmarEliminacionModal
        solicitud={solicitudEliminacion}
        onClose={() => setSolicitudEliminacion(null)}
        onConfirmar={handleConfirmarEliminacion}
      />

      {/* Modal de Configuración General de la Empresa y Folios NR */}
      <ConfiguracionModal
        abierto={modalConfigAbierto}
        configActual={configEmpresa}
        onClose={() => setModalConfigAbierto(false)}
        onGuardarConfig={handleGuardarConfigEmpresa}
      />

      {/* Modal de Lista de Precios Exportable (PDF e Imagen PNG a la PC) */}
      <ListaPreciosModal
        abierto={modalListaPreciosAbierto}
        productos={productos}
        configEmpresa={configEmpresa}
        onClose={() => setModalListaPreciosAbierto(false)}
      />

      {/* Modal de Estado de Cuenta del Cliente o por Número de Referencia */}
      <EstadoCuentaClienteModal
        abierto={Boolean(notaEstadoCuentaActiva || clienteEstadoCuentaActivo)}
        notaInicial={notaEstadoCuentaActiva}
        clienteInicial={clienteEstadoCuentaActivo}
        notas={notas}
        clientes={clientes}
        configEmpresa={configEmpresa}
        onClose={() => {
          setNotaEstadoCuentaActiva(null);
          setClienteEstadoCuentaActivo(null);
        }}
        onSeleccionarNota={(n) => {
          setNotaEstadoCuentaActiva(null);
          setClienteEstadoCuentaActivo(null);
          setNotaDetalleActiva(n);
        }}
        onCambiarEstatusPago={handleCambiarEstatusPago}
        onRegistrarAbono={handleRegistrarAbono}
        onSolicitarEditarPrecioNota={(n) => setNotaEditarPrecioActiva(n)}
        onSolicitarMergeNotasCliente={(nombreCliente, notaInicial) =>
          setModalMergeNotasContexto({
            abierto: true,
            notaInicial: notaInicial || null,
            nombreCliente,
          })
        }
        onSolicitarEliminarNota={handleSolicitarEliminarNota}
        onSolicitarEliminarAbono={handleSolicitarEliminarAbono}
      />

      {/* Alerta al intentar hacer una Nueva Nota que sobrepasa el Límite de Crédito */}
      <AlertaCreditoExcedidoModal
        abierto={Boolean(alertaCreditoNuevaNota)}
        modo="NUEVA_NOTA"
        cliente={alertaCreditoNuevaNota?.cliente || null}
        estadoCredito={
          alertaCreditoNuevaNota?.estadoCredito || estadoCreditoClienteActual
        }
        montoNuevaNota={alertaCreditoNuevaNota?.montoNota || 0}
        nuevaNotaEsPagada={Boolean(alertaCreditoNuevaNota?.nuevaNotaEsPagada)}
        onCerrar={() => setAlertaCreditoNuevaNota(null)}
        onConfirmarEmision={() => {
          ejecutarEmisionNotaRemision();
        }}
        onAbrirEstadoCuenta={() => {
          if (alertaCreditoNuevaNota?.cliente) {
            setClienteEstadoCuentaActivo(alertaCreditoNuevaNota.cliente);
          }
          setAlertaCreditoNuevaNota(null);
        }}
      />

      {/* Confirmación Rápida antes de Cobrar y Emitir Nota de Remisión */}
      <ConfirmarCobroNotaModal
        abierto={modalConfirmarCobroAbierto}
        folio={siguienteFolio}
        nombreCliente={
          (clienteSeleccionadoObj || clientes[0] || CLIENTES_INICIALES[0])
            .nombre
        }
        direccionEntrega={
          direccionEntregaObra.trim() || "Entrega en Patio / Mostrador"
        }
        metodoPago={metodoPagoActual}
        estatusPago={estatusPagoActual}
        estatusEntrega={estatusEntregaActual}
        detalles={carrito}
        total={totalNotaActual}
        onCerrar={() => setModalConfirmarCobroAbierto(false)}
        onConfirmar={() => {
          setModalConfirmarCobroAbierto(false);
          ejecutarEmisionNotaRemision();
        }}
      />

      {/* Pantalla de Cierre Seguro de Jornada ("Finalizar el día") */}
      <FinalizarDiaModal
        abierto={modalFinalizarDiaAbierto}
        configEmpresa={configEmpresa}
        carritoCount={carrito.length}
        productosCount={productos.length}
        clientesCount={clientes.length}
        notasCount={notasConfirmadas.length}
        onCerrarOverlay={() => setModalFinalizarDiaAbierto(false)}
      />

      {/* Modal con QR directo y enlace móvil para operador / evidencias */}
      <EnlaceMovilModal
        abierto={modalEnlaceMovilAbierto}
        nombreEmpresa={configEmpresa.nombreEmpresa}
        tunelActivo={tunelNgrokActivo}
        cambiandoTunel={cambiandoTunelNgrok}
        errorTunel={errorTunelNgrok}
        onCambiarEstadoTunel={handleCambiarEstadoTunelNgrok}
        onClose={() => setModalEnlaceMovilAbierto(false)}
      />

      <EvidenciaFotograficaModal
        nota={notaEvidenciaActiva}
        onClose={() => setNotaEvidenciaActiva(null)}
        onGuardarEvidencia={handleGuardarEvidencia}
        onVisualizarAdjunto={(adj, folio) =>
          setVisorAdjuntoActivo({ adjunto: adj, folioNota: folio })
        }
      />

      {/* Modal para Agregar y Gestionar Clientes */}
      <ClienteModal
        abierto={modalClientesAbierto}
        clientes={clientes}
        notas={notas}
        onClose={() => setModalClientesAbierto(false)}
        onAgregarCliente={handleAgregarCliente}
        onActualizarCliente={handleActualizarCliente}
        onEliminarCliente={handleEliminarCliente}
        onSeleccionarClienteEnPos={handleSeleccionarCliente}
        onAbrirEstadoCuentaCliente={(cli) => {
          setClienteEstadoCuentaActivo(cli);
        }}
      />

      {/* Modal para Agregar o Editar Productos del Inventario */}
      <ProductoModal
        abierto={modalProductoAbierto}
        productos={productos}
        productoEditar={productoEditarActivo}
        onClose={() => {
          setModalProductoAbierto(false);
          setProductoEditarActivo(null);
        }}
        onAgregarProducto={handleAgregarProducto}
        onActualizarProducto={handleActualizarProducto}
      />

      {/* Modal para Crear o Personalizar Recuadro de Marca con Foto/Logo */}
      <MarcaPersonalizadaModal
        abierto={modalMarcaAbierto}
        marcaEditar={marcaEditarActiva}
        productos={productos}
        onClose={() => {
          setModalMarcaAbierto(false);
          setMarcaEditarActiva(null);
        }}
        onGuardarMarca={handleGuardarMarcaPersonalizada}
        onEliminarMarca={handleEliminarMarcaPersonalizada}
      />

      {/* Modal de Entrada / Salida de Material en Inventario */}
      <MovimientoInventarioModal
        abierto={tipoModalMovimientoInv !== null}
        tipo={tipoModalMovimientoInv || "ENTRADA"}
        productos={productos}
        movimientosRecientes={movimientosInventario}
        onClose={() => setTipoModalMovimientoInv(null)}
        onRegistrarMovimiento={handleRegistrarMovimientoInventario}
      />

      {/* Modal de Historial de Movimientos de Inventario */}
      <HistorialMovimientosInventarioModal
        abierto={modalHistorialMovimientosAbierto}
        movimientos={movimientosInventario}
        onClose={() => setModalHistorialMovimientosAbierto(false)}
        onAbrirNuevoMovimiento={(tipo) => setTipoModalMovimientoInv(tipo)}
      />

      {/* Visor de Imágenes de Respaldo y Comprobantes en Pantalla Completa */}
      <VisorEvidenciaLightbox
        adjunto={visorAdjuntoActivo?.adjunto || null}
        folioNota={visorAdjuntoActivo?.folioNota}
        onClose={() => setVisorAdjuntoActivo(null)}
      />

      {/* Agente Copiloto de IA de Cimenta (Conectado en Tiempo Real a la Base de Datos y Funciones del Software) */}
      <AgentePedidosChat
        productos={productos}
        clientes={clientes}
        notas={notas}
        movimientosInventario={movimientosInventario}
        movimientosCaja={movimientosCaja}
        marcasPersonalizadas={marcasPersonalizadas}
        configEmpresa={configEmpresa}
        estadoActivoApp={{
          vistaActiva,
          siguienteFolio,
          modoCotizacion,
          clienteSeleccionadoNombre:
            clientes.find((c) => c.id === clienteIdSeleccionado)?.nombre ||
            "Público en General / Venta en Patio",
          direccionEntregaObra,
          metodoPagoActual,
          estatusPagoActual,
          carrito,
        }}
        onEjecutarAccionSistema={(accion) => {
          if (accion === "ABRIR_MODAL_PRODUCTO") {
            setProductoEditarActivo(null);
            setModalProductoAbierto(true);
          } else if (accion === "ABRIR_MODAL_CLIENTE") {
            setModalClientesAbierto(true);
          } else if (accion === "ABRIR_ENTRADA_INVENTARIO") {
            setVistaActiva("INVENTARIO");
            setTipoModalMovimientoInv("ENTRADA");
          } else if (accion === "ABRIR_SALIDA_INVENTARIO") {
            setVistaActiva("INVENTARIO");
            setTipoModalMovimientoInv("SALIDA");
          } else if (accion === "ABRIR_HISTORIAL_INVENTARIO") {
            setVistaActiva("INVENTARIO");
            setModalHistorialMovimientosAbierto(true);
          } else if (accion === "ABRIR_NUEVA_MARCA") {
            setVistaActiva("INVENTARIO");
            setMarcaEditarActiva(null);
            setModalMarcaAbierto(true);
          } else if (
            accion === "ABRIR_CORTE_CAJA" ||
            accion === "IR_A_CORTES"
          ) {
            setVistaActiva("CORTES");
          } else if (
            accion === "ABRIR_INGRESO_CAJA" ||
            accion === "ABRIR_EGRESO_CAJA" ||
            accion === "ABRIR_HISTORIAL_CAJA" ||
            accion === "ABRIR_CORTE_ANIMADO"
          ) {
            setVistaActiva("CORTES");
            setTimeout(() => {
              window.dispatchEvent(
                new CustomEvent("cimenta:accion-corte", {
                  detail: { accion },
                })
              );
            }, 80);
          } else if (accion === "IR_A_POS") {
            setVistaActiva("POS");
          } else if (accion === "IR_A_INVENTARIO") {
            setVistaActiva("INVENTARIO");
          } else if (accion === "ABRIR_LISTA_PRECIOS") {
            setModalListaPreciosAbierto(true);
          } else if (accion === "ABRIR_CONFIGURACION") {
            setModalConfigAbierto(true);
          } else if (accion === "ABRIR_ENLACE_MOVIL") {
            setModalEnlaceMovilAbierto(true);
          } else if (accion === "ABRIR_FINALIZAR_DIA") {
            setModalFinalizarDiaAbierto(true);
          } else if (accion === "ABRIR_MERGE_NOTAS") {
            setModalMergeNotasContexto({ abierto: true });
          } else if (accion === "LIMPIAR_CARRITO") {
            setCarrito([]);
            mostrarBanner("AZUL", "Nota actual limpiada desde el Asistente IA.");
          }
        }}
        onAplicarPedidoEnPos={({
          items,
          clienteId,
          direccionEntrega,
          metodoPagoSugerido,
        }) => {
          setVistaActiva("POS");
          setCatalogoDesplegado(true);

          if (clienteId) {
            handleSeleccionarCliente(clienteId);
          }
          if (direccionEntrega) {
            setDireccionEntregaObra(direccionEntrega);
          }
          if (metodoPagoSugerido) {
            setMetodoPagoActual(metodoPagoSugerido);
            if (metodoPagoSugerido === "CREDITO") {
              setEstatusPagoActual("PENDIENTE");
            } else if (metodoPagoSugerido === "EFECTIVO") {
              setEstatusPagoActual("PAGADO");
            }
          }

          const nuevosDetalles: DetalleNotaItem[] = items.map((it, idx) => {
            const prodRef = productos.find((p) => p.id === it.productoId);
            return {
              id: `det-ia-${Date.now()}-${idx}`,
              productoId: it.productoId,
              codigoProducto: it.codigoProducto,
              nombreProducto: it.nombreProducto,
              categoria: prodRef?.categoria || "POLVOS",
              cantidad: it.cantidad,
              unidadMedida: it.unidadMedida || prodRef?.unidadMedida,
              unidadEtiqueta: it.unidadEtiqueta,
              precioUnitario: it.precioUnitario,
              subtotal: it.subtotal,
              permiteDecimales:
                typeof it.permiteDecimales === "boolean"
                  ? it.permiteDecimales
                  : prodRef
                  ? prodRef.permiteDecimales
                  : true,
              pasoIncremento:
                typeof it.pasoIncremento === "number"
                  ? it.pasoIncremento
                  : prodRef
                  ? prodRef.pasoIncremento
                  : 0.5,
              descuentoStockEnUnidadBase: it.descuentoStockEnUnidadBase,
            };
          });

          setCarrito(nuevosDetalles);
          mostrarBanner(
            "VERDE",
            `Copiloto Cimenta: Pedido con ${nuevosDetalles.length} partida(s) cargado en la Nota ${siguienteFolio}.`
          );
        }}
      />
    </div>
  );
}
