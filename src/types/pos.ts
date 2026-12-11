export type CategoriaMaterial =
  | "POLVOS"
  | "ACEROS"
  | "CEMENTOS"
  | "PLOMERIA"
  | "FERRETERIA";

export type UnidadMedida =
  | "M2"
  | "M3"
  | "CAMION"
  | "CARRETILLA"
  | "BOTE"
  | "TONELADA"
  | "BULTO"
  | "PIEZA"
  | "METRO"
  | "KG"
  | "LITRO"
  | "MILLAR";

export interface UnidadVentaProducto {
  unidadMedida: UnidadMedida;
  unidadEtiqueta: string;
  precioUnitario: number;
  permiteDecimales: boolean;
  pasoIncremento: number;
  pesoBultoKg?: number;
  modoEquivalenciaStock?: "UNIDADES_POR_PRINCIPAL" | "PRINCIPAL_POR_UNIDAD";
  valorEquivalenciaStock?: number;
  aplicaDescuentoUnidadCompleta?: boolean;
  tipoDescuento?: "MONTO" | "PORCENTAJE" | "PRECIO_TONELADA_MAYOREO";
  valorDescuento?: number;
  cantidadMinimaDescuento?: number;
  precioMayoreoPorUnidad?: number;
  piezasPorToneladaReferencia?: number;
}

export type EstatusEntrega =
  | "EN_PATIO"
  | "EN_RUTA"
  | "ENTREGADO"
  | "CANCELADO";

export type EstatusPago = "PAGADO" | "PENDIENTE" | "EN_REVISION";

export type MetodoPago = "EFECTIVO" | "TRANSFERENCIA" | "CREDITO" | "TARJETA";

export type TipoArchivoAdjunto =
  | "EVIDENCIA_CARGA"
  | "EVIDENCIA_ENTREGA"
  | "FIRMA_RECIBIDO"
  | "COMPROBANTE_TRANSFERENCIA"
  | "NOTA_FISICA";

export interface ProductoItem {
  id: string;
  codigo: string;
  nombre: string;
  descripcion?: string;
  categoria: CategoriaMaterial;
  unidadMedida: UnidadMedida;
  unidadEtiqueta: string;
  permiteDecimales: boolean;
  pasoIncremento: number;
  precioUnitario: number;
  costoUnitario?: number;
  stockActual: number;
  stockMinimo: number;
  ubicacionPatio?: string;
  activo: boolean;
  unidadesVenta?: UnidadVentaProducto[];
}

export interface MarcaPersonalizadaItem {
  id: string;
  nombre: string;
  palabraClave: string;
  imagenUrl: string;
  colorFondo?: string;
}

export interface ClienteItem {
  id: string;
  codigoCliente: string;
  nombre: string;
  rfc?: string;
  telefono?: string;
  email?: string;
  direccionObraDefault?: string;
  contactoObra?: string;
  limiteCredito: number;
  saldoPendiente: number;
}

export interface DetalleNotaItem {
  id: string;
  productoId: string;
  codigoProducto: string;
  nombreProducto: string;
  categoria: CategoriaMaterial;
  cantidad: number;
  unidadMedida?: UnidadMedida;
  unidadEtiqueta: string;
  precioBaseUnitario?: number;
  precioUnitario: number;
  descuentoUnidadCompletaAplicado?: boolean;
  tipoDescuentoUnidad?: "MONTO" | "PORCENTAJE" | "PRECIO_TONELADA_MAYOREO";
  valorDescuentoUnidad?: number;
  cantidadMinimaDescuento?: number;
  precioMayoreoPorUnidad?: number;
  ahorroDescuentoTotal?: number;
  descuentoStockEnUnidadBase?: number;
  subtotal: number;
  permiteDecimales?: boolean;
  pasoIncremento?: number;
}

export interface ArchivoAdjuntoItem {
  id: string;
  notaRemisionId: string;
  tipoArchivo: TipoArchivoAdjunto;
  nombreOriginal: string;
  mimeType: string;
  tamanoBytes: number;
  tamanoOriginalBytes?: number;
  urlArchivo: string;
  descripcion?: string;
  referenciaBancaria?: string;
  montoReportado?: number;
  subidoPor: "OPERADOR_POS" | "CLIENTE_PORTAL" | "OPERADOR_MOVIL";
  validadoPorOperador: boolean;
  fechaSubida: string;
}

export interface AbonoItem {
  id: string;
  folioAbono: string;
  notaRemisionId: string;
  folioNota: string;
  nombreCliente: string;
  monto: number;
  metodoPago: MetodoPago;
  referencia?: string;
  observaciones?: string;
  operadorCajero: string;
  fechaAbono: string;
}

export type TipoMovimientoInventario = "ENTRADA" | "SALIDA";

export interface MovimientoInventarioItem {
  id: string;
  folioMovimiento: string;
  tipo: TipoMovimientoInventario;
  fechaIso: string;
  productoId: string;
  codigoProducto: string;
  nombreProducto: string;
  unidadMedida: UnidadMedida;
  unidadEtiqueta: string;
  cantidad: number;
  cantidadEnUnidadPrincipal: number;
  unidadPrincipalEtiqueta: string;
  stockAnterior: number;
  stockResultante: number;
  empresaProveedor: string;
  nombreQuienRecibio: string;
  nombreQuienDescargo: string;
  observaciones?: string;
  seRealizoPago: boolean;
  montoPago?: number;
  metodoPago?: MetodoPago;
  referenciaPago?: string;
}

export type TipoMovimientoCaja = "INGRESO" | "EGRESO";

export interface MovimientoCajaItem {
  id: string;
  folioMovimiento: string;
  tipo: TipoMovimientoCaja;
  fechaIso: string;
  personaEmpresa: string; // A quién se le pagó (Egreso) o de quién se recibió dinero (Ingreso)
  nombreQuienEntrego: string; // Nombre de quien entregó el dinero
  monto: number;
  metodoPago: MetodoPago;
  referencia?: string;
  observaciones?: string;
}

export interface NotaRemisionItem {
  id: string;
  folio: string;
  codigoQrToken: string;
  clienteId?: string;
  nombreCliente: string;
  telefonoCliente?: string;
  direccionEntregaObra: string;
  referenciaObra?: string;
  choferAsignado?: string;
  estatusEntrega: EstatusEntrega;
  estatusPago: EstatusPago;
  metodoPago: MetodoPago;
  subtotal: number;
  impuestos: number;
  descuento: number;
  total: number;
  montoPagado: number;
  observaciones?: string;
  operadorCajero: string;
  inventarioDescontado: boolean;
  esCotizacion?: boolean;
  fechaExpiracion?: string;
  alertaRevisionVista: boolean;
  fechaEmision: string;
  fechaEntrega?: string;
  fechaValidacionPago?: string;
  detalles: DetalleNotaItem[];
  archivosAdjuntos: ArchivoAdjuntoItem[];
  abonos?: AbonoItem[];
}

export interface ResumenCierreDia {
  dbIntegridadOk: boolean;
  respaldoCreado: boolean;
  tamanoDbBytes: number;
  totalProductos: number;
  totalClientes: number;
  totalNotas: number;
  notasHoy: number;
  notasEnRevision: number;
  uploadsVerificados: number;
  configSincronizada: boolean;
  timestamp: string;
}

export interface EstadoActualizacionDesktop {
  estado:
    | "IDLE"
    | "BUSCANDO"
    | "DISPONIBLE"
    | "DESCARGANDO"
    | "LISTA"
    | "ACTUALIZADO"
    | "ERROR";
  versionActual: string;
  versionDisponible?: string | null;
  progresoDescarga: number;
  mensaje: string;
  updateFeedUrl?: string;
  ultimaVerificacion?: string | null;
}

export interface CimentaDesktopApi {
  esElectron: boolean;
  plataforma: string;
  obtenerInfoEntorno: () => Promise<{
    version: string;
    isPackaged: boolean;
    userDataDir: string;
    databaseUrl: string;
    uploadsDir: string;
    puerto: number;
    ngrokActivo?: boolean;
    ngrokUrl?: string | null;
    ngrokError?: string | null;
    estadoActualizacion?: EstadoActualizacionDesktop;
    zoomFactor?: number;
  }>;
  obtenerZoom?: () => Promise<{ ok: boolean; zoomFactor: number }>;
  establecerZoom?: (
    factor: number
  ) => Promise<{ ok: boolean; zoomFactor: number }>;
  obtenerEstadoActualizacion?: () => Promise<EstadoActualizacionDesktop>;
  buscarActualizaciones: (urlOpcional?: string) => Promise<{
    ok: boolean;
    versionDisponible?: string | null;
    mensaje?: string;
    estadoActualizacion?: EstadoActualizacionDesktop;
  }>;
  guardarUrlActualizacion?: (nuevaUrl: string) => Promise<{
    ok: boolean;
    updateFeedUrl: string;
  }>;
  instalarActualizacion?: () => Promise<{
    ok: boolean;
    mensaje?: string;
  }>;
  abrirCarpetaDatos?: () => Promise<{
    ok: boolean;
    path?: string;
    mensaje?: string;
  }>;
  suscribirEventosActualizacion?: (
    callback: (estado: EstadoActualizacionDesktop) => void
  ) => () => void;
  apagarServidorInterno?: () => Promise<{ ok: boolean }>;
  cerrarAplicacion?: () => Promise<void>;
  cambiarEstadoTunel?: (encender: boolean) => Promise<{
    ok: boolean;
    activo: boolean;
    url?: string | null;
    error?: string | null;
  }>;
}

declare global {
  interface Window {
    cimentaDesktop?: CimentaDesktopApi;
  }
}
