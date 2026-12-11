/**
 * Configuración centralizada de identidad del software y datos de la empresa cliente.
 * Facilita actualizaciones, parches y despliegues multi-cliente en distintas casas de materiales.
 */

export interface EmpresaClienteConfig {
  nombreEmpresa: string;
  esloganEmpresa: string;
  giroEmpresa: string;
  direccion: string;
  telefono: string;
  rfc: string;
  logoUrl?: string;
  folioInicialNota: number;
  leyendaListaPrecios?: string;
  bancoNombre: string;
  bancoTitular: string;
  bancoCuenta: string;
  bancoClabe: string;
  bancoInstrucciones?: string;
}

export interface AppConfig extends EmpresaClienteConfig {
  // 1. Identidad del Software (Marca Comercial — Fija / Exclusiva de J&A Digital Software)
  nombreSoftware: string;
  nombreCompletoSoftware: string;
  subtituloSoftware: string;
  esloganSoftware: string;
  firmaDesarrolladora: string;
  version: string;
  versionCorta: string;

  // Objetos agrupados por conveniencia
  software: {
    nombre: string;
    nombreCompleto: string;
    subtitulo: string;
    eslogan: string;
    desarrollador: string;
    version: string;
    versionCorta: string;
    leyendaPiePos: string;
    leyendaPiePortal: string;
    leyendaPieTicket: string;
  };
  empresa: {
    nombreComercial: string;
    eslogan: string;
    giro: string;
    rfc: string;
    direccion: string;
    telefono: string;
    logoUrl?: string;
    folioInicialNota: number;
    bancoNombre: string;
    bancoTitular: string;
    bancoCuenta: string;
    bancoClabe: string;
    bancoInstrucciones?: string;
  };
}

export const EMPRESA_CONFIG_STORAGE_KEY = "cimenta_pos_empresa_config_v1";

export const DEFAULT_PUBLIC_PORTAL_URL =
  "https://flavourful-interminable-weston.ngrok-free.dev";

export const PUBLIC_PORTAL_URL = (
  process.env.NEXT_PUBLIC_PORTAL_URL ||
  process.env.PUBLIC_PORTAL_URL ||
  DEFAULT_PUBLIC_PORTAL_URL
).replace(/\/+$/, "");

export function obtenerUrlPortalComprobantes(folio?: string): string {
  const base = `${PUBLIC_PORTAL_URL}/comprobantes`;
  if (!folio) return base;
  return `${base}?folio=${encodeURIComponent(folio)}`;
}

export const DEFAULT_EMPRESA_CONFIG: EmpresaClienteConfig = {
  nombreEmpresa: "GRUPO MATERIALISTA SANCHEZ",
  esloganEmpresa:
    "Surtimos tu obra a tiempo • Polvos (m²), Aceros (Ton), Cementos y Plomería",
  giroEmpresa: "CASA DE MATERIALES PARA CONSTRUCCIÓN",
  direccion: "Carr. Federal Km 14.5, Zona Industrial",
  telefono: "(55) 5390-1120",
  rfc: "MAC1904228A1",
  logoUrl: "/icon-192.svg",
  folioInicialNota: 1043,
  leyendaListaPrecios:
    "Precios en MXN sujetos a cambio sin previo aviso. Consulte disponibilidad de entrega en obra.",
  bancoNombre: "BBVA Empresarial",
  bancoTitular: "GRUPO MATERIALISTA SANCHEZ",
  bancoCuenta: "0194827364",
  bancoClabe: "012180001948273645",
  bancoInstrucciones:
    "Incluir el folio NR o número de referencia en el concepto de pago.",
};

export const APP_CONFIG: AppConfig = {
  // Marca Comercial del Software (No editable por el cliente)
  nombreSoftware: "Cimenta",
  nombreCompletoSoftware: "Cimenta POS — J&A Digital Software",
  subtituloSoftware: "Punto de Venta para Materiales de Construcción",
  esloganSoftware: "Control firme desde el patio hasta la obra",
  firmaDesarrolladora: "J&A Digital Software",
  version: "1.0.2",
  versionCorta: "1.0",

  // Datos Configurables por defecto de la Materialista (Cliente)
  ...DEFAULT_EMPRESA_CONFIG,

  software: {
    nombre: "Cimenta",
    nombreCompleto: "Cimenta POS — J&A Digital Software",
    subtitulo: "Punto de Venta para Materiales de Construcción",
    eslogan: "Control firme desde el patio hasta la obra",
    desarrollador: "J&A Digital Software",
    version: "1.0.2",
    versionCorta: "1.0",
    leyendaPiePos: "Cimenta v1.0.2 · Desarrollado por J&A Digital Software",
    leyendaPiePortal:
      "Portal de Comprobantes impulsado por Cimenta · J&A Digital Software",
    leyendaPieTicket: "Emitido con Cimenta — J&A Digital Software",
  },

  empresa: {
    nombreComercial: DEFAULT_EMPRESA_CONFIG.nombreEmpresa,
    eslogan: DEFAULT_EMPRESA_CONFIG.esloganEmpresa,
    giro: DEFAULT_EMPRESA_CONFIG.giroEmpresa,
    rfc: DEFAULT_EMPRESA_CONFIG.rfc,
    direccion: DEFAULT_EMPRESA_CONFIG.direccion,
    telefono: DEFAULT_EMPRESA_CONFIG.telefono,
    logoUrl: DEFAULT_EMPRESA_CONFIG.logoUrl,
    folioInicialNota: DEFAULT_EMPRESA_CONFIG.folioInicialNota,
    bancoNombre: DEFAULT_EMPRESA_CONFIG.bancoNombre,
    bancoTitular: DEFAULT_EMPRESA_CONFIG.bancoTitular,
    bancoCuenta: DEFAULT_EMPRESA_CONFIG.bancoCuenta,
    bancoClabe: DEFAULT_EMPRESA_CONFIG.bancoClabe,
    bancoInstrucciones: DEFAULT_EMPRESA_CONFIG.bancoInstrucciones,
  },
};

/**
 * Normaliza un objeto parcial de configuración contra una configuración base,
 * garantizando compatibilidad con configuraciones previas sin campos bancarios.
 */
export function normalizarEmpresaConfig(
  parsed?: Partial<EmpresaClienteConfig> | null,
  base: EmpresaClienteConfig = DEFAULT_EMPRESA_CONFIG
): EmpresaClienteConfig {
  if (!parsed) return base;
  return {
    nombreEmpresa: parsed.nombreEmpresa?.trim() || base.nombreEmpresa,
    esloganEmpresa:
      typeof parsed.esloganEmpresa === "string"
        ? parsed.esloganEmpresa.trim()
        : base.esloganEmpresa,
    giroEmpresa: parsed.giroEmpresa?.trim() || base.giroEmpresa,
    direccion: parsed.direccion?.trim() || base.direccion,
    telefono: parsed.telefono?.trim() || base.telefono,
    rfc: parsed.rfc?.trim() || base.rfc,
    logoUrl: parsed.logoUrl || base.logoUrl,
    folioInicialNota:
      typeof parsed.folioInicialNota === "number" &&
      !isNaN(parsed.folioInicialNota) &&
      parsed.folioInicialNota >= 1
        ? Math.floor(parsed.folioInicialNota)
        : base.folioInicialNota,
    leyendaListaPrecios:
      typeof parsed.leyendaListaPrecios === "string"
        ? parsed.leyendaListaPrecios.trim()
        : base.leyendaListaPrecios,
    bancoNombre:
      typeof parsed.bancoNombre === "string"
        ? parsed.bancoNombre.trim() || base.bancoNombre
        : base.bancoNombre,
    bancoTitular:
      typeof parsed.bancoTitular === "string"
        ? parsed.bancoTitular.trim()
        : base.bancoTitular,
    bancoCuenta:
      typeof parsed.bancoCuenta === "string"
        ? parsed.bancoCuenta.trim()
        : base.bancoCuenta,
    bancoClabe:
      typeof parsed.bancoClabe === "string"
        ? parsed.bancoClabe.trim()
        : base.bancoClabe,
    bancoInstrucciones:
      typeof parsed.bancoInstrucciones === "string"
        ? parsed.bancoInstrucciones.trim()
        : base.bancoInstrucciones,
  };
}

/**
 * Obtiene la configuración de la empresa cliente guardada en el navegador/app,
 * o devuelve los valores por defecto de APP_CONFIG.
 */
export function obtenerConfigEmpresaLocal(): EmpresaClienteConfig {
  if (typeof window === "undefined") {
    return DEFAULT_EMPRESA_CONFIG;
  }
  try {
    const raw = window.localStorage.getItem(EMPRESA_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_EMPRESA_CONFIG;
    const parsed = JSON.parse(raw) as Partial<EmpresaClienteConfig>;
    return normalizarEmpresaConfig(parsed, DEFAULT_EMPRESA_CONFIG);
  } catch {
    return DEFAULT_EMPRESA_CONFIG;
  }
}

/**
 * Guarda la configuración de la empresa cliente en localStorage y notifica a otras pestañas.
 */
export function guardarConfigEmpresaLocal(config: EmpresaClienteConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      EMPRESA_CONFIG_STORAGE_KEY,
      JSON.stringify(config)
    );
    if ("BroadcastChannel" in window) {
      const bc = new BroadcastChannel("pos_materialista_sync_channel");
      bc.postMessage({ tipo: "CONFIG_EMPRESA_ACTUALIZADA", config });
      bc.close();
    }
  } catch {
    // Ignorar errores de cuota
  }
}
