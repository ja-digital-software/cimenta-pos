import { NextRequest, NextResponse } from "next/server";
import {
  APP_CONFIG,
  DEFAULT_EMPRESA_CONFIG,
  EmpresaClienteConfig,
} from "@/config/app.config";
import {
  CLIENTES_INICIALES,
  MARCAS_INICIALES,
  NOTAS_INICIALES,
  PRODUCTOS_INICIALES,
} from "@/lib/mock-data";
import {
  CategoriaMaterial,
  ClienteItem,
  EstatusEntrega,
  EstatusPago,
  MarcaPersonalizadaItem,
  MetodoPago,
  MovimientoCajaItem,
  MovimientoInventarioItem,
  NotaRemisionItem,
  ProductoItem,
  UnidadMedida,
  UnidadVentaProducto,
} from "@/types/pos";
import {
  calcularEquivalenciaStockUnidad,
  calcularPrecioUnidadConDescuento,
  obtenerUnidadesProducto,
} from "@/components/IconoUnidadMedida";
import { calcularEstadoCreditoCliente, esCotizacionNota } from "@/lib/credito";
import { prisma } from "@/lib/prisma";
import {
  leerConfigEmpresaDisco,
  leerMapaUnidadesProductosDisco,
  leerMarcasInventarioDisco,
} from "@/lib/server-storage";

export interface ItemPedidoDetectado {
  productoId: string;
  codigoProducto: string;
  nombreProducto: string;
  cantidad: number;
  unidadMedida?: UnidadMedida;
  unidadEtiqueta: string;
  precioUnitario: number;
  subtotal: number;
  permiteDecimales?: boolean;
  pasoIncremento?: number;
  descuentoStockEnUnidadBase?: number;
}

export type AccionSistemaAgente =
  | "ABRIR_MODAL_PRODUCTO"
  | "ABRIR_MODAL_CLIENTE"
  | "ABRIR_ENTRADA_INVENTARIO"
  | "ABRIR_SALIDA_INVENTARIO"
  | "ABRIR_HISTORIAL_INVENTARIO"
  | "ABRIR_NUEVA_MARCA"
  | "ABRIR_INGRESO_CAJA"
  | "ABRIR_EGRESO_CAJA"
  | "ABRIR_HISTORIAL_CAJA"
  | "ABRIR_CORTE_ANIMADO"
  | "ABRIR_CORTE_CAJA"
  | "IR_A_POS"
  | "IR_A_INVENTARIO"
  | "IR_A_CORTES"
  | "ABRIR_LISTA_PRECIOS"
  | "ABRIR_CONFIGURACION"
  | "ABRIR_ENLACE_MOVIL"
  | "ABRIR_FINALIZAR_DIA"
  | "ABRIR_MERGE_NOTAS"
  | "LIMPIAR_CARRITO";

export interface EstadoActivoAppChat {
  vistaActiva: string;
  siguienteFolio: string;
  modoCotizacion: boolean;
  clienteSeleccionadoNombre: string;
  direccionEntregaObra: string;
  metodoPagoActual: MetodoPago;
  estatusPagoActual: EstatusPago;
  carrito: {
    codigoProducto: string;
    nombreProducto: string;
    cantidad: number;
    unidadEtiqueta: string;
    precioUnitario: number;
    subtotal: number;
  }[];
}

export interface ContextoBaseDatosTiempoReal {
  productos: ProductoItem[];
  clientes: ClienteItem[];
  notas: NotaRemisionItem[];
  movimientosInventario: MovimientoInventarioItem[];
  movimientosCaja: MovimientoCajaItem[];
  marcasPersonalizadas: MarcaPersonalizadaItem[];
  configEmpresa: EmpresaClienteConfig;
  estadoActivoApp?: EstadoActivoAppChat | null;
}

export interface RespuestaAgenteCimenta {
  tipo: "PEDIDO" | "MANUAL" | "FUERA_DE_CONTEXTO";
  respuesta: string;
  items: ItemPedidoDetectado[];
  clienteId: string | null;
  nombreCliente: string | null;
  direccionEntrega: string | null;
  metodoPagoSugerido: MetodoPago | null;
  totalEstimado: number;
  accionSistema?: AccionSistemaAgente | null;
  etiquetaAccionSistema?: string | null;
  ejecutarAccionAutomaticamente?: boolean;
}

export interface ContextoUltimoPedidoChat {
  items: ItemPedidoDetectado[];
  clienteId: string | null;
  nombreCliente: string | null;
  direccionEntrega: string | null;
  metodoPagoSugerido: MetodoPago | null;
}

const MANUAL_CIMENTA_CONOCIMIENTO = `
GUÍA RÁPIDA Y FUNCIONES DE CIMENTA (${APP_CONFIG.subtituloSoftware}):

1. ATAJOS DE TECLADO:
   - F1: Desplegar o contraer el catálogo de materiales en Punto de Venta.
   - F2: Ir directo al buscador de materiales.
   - F3: Abrir modal para crear o buscar Clientes.
   - F4: Abrir modal para dar de alta un nuevo Producto.
   - F5: Cobrar y emitir la Nota de Remisión (abre confirmación rápida y descuenta stock).
   - F6: Ir a Punto de Venta.
   - F7: Ir a Inventario.
   - F8: Ir a Estado de Cuenta y Corte.
   - Shift + Supr: Deshacer el último cambio (carrito, stock, producto o cliente).
   - Esc: Cerrar cualquier modal abierto o limpiar los filtros activos en Inventario, Estado de Cuenta y Corte o Punto de Venta.

2. UNIDADES DE MEDIDA, FRACCIONES Y PESOS DE BULTO:
   - Soporta ventas por entero o fracción (0.5 m², 1.5 Ton, 2.5 kg, Litros, Camión, Carretilla, Bote 19L, Pieza, Metro, Millar).
   - En Bulto / Saco se puede elegir el peso del saco (20 kg, 25 kg, 40 kg, 50 kg u otro peso personalizado).

3. INVENTARIO, ENTRADAS Y SALIDAS DE MATERIAL:
   - En Inventario (F7) puedes filtrar por categoría, código, nombre o haciendo clic en Marcas Reconocidas.
   - Con "Entrada de Material", "Salida de Material" y "Ver Movimientos" registras y consultas entradas/salidas con proveedor, quién recibió, quién descargó, observaciones y pagos.

4. ESTADO DE CUENTA, INGRESOS, EGRESOS Y CORTE ANIMADO:
   - En Estado de Cuenta y Corte (F8) por defecto ves el Día (Hoy), o puedes cambiar a Semana, Mes, Rango Personalizado o Todo el Historial.
   - Tienes los botones "Ingreso" (verde), "Egreso" (rojo, se refleja en Efectivo en Caja) y "Ver Movimientos".
   - Debajo de los recuadros de dinero está el botón "Hacer Corte..." que abre un modal en blanco con conteo animado de Ingresos, Egresos y la resta del Total Neto listo para imprimir.

5. FUSIONAR NOTAS DE UN CLIENTE (MERGE) Y EDITAR PRECIOS DE NOTAS YA CREADAS:
   - "Fusionar Notas (Merge)": Permite seleccionar un cliente, marcar 2 o más notas de remisión, elegir cuál folio conservar como principal y unificar todas sus partidas, importes, abonos y evidencias en una sola nota.
   - "Editar Precio de Nota": En el Historial de Notas (F8), en el Estado de Cuenta del Cliente o dentro del Ticket de una Nota, el botón "Editar Precio" permite modificar los precios unitarios o el total de una nota ya creada, pidiendo la misma contraseña de autorización que se utiliza para eliminar una nota.
`.trim();

function normalizarTexto(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    // Colapsar letras triplicadas por error de dedo (ej. "varillla" -> "varilla", "castilllo" -> "castillo")
    .replace(/l{3,}/g, "ll")
    .replace(/r{3,}/g, "rr")
    .replace(/c{3,}/g, "cc")
    // Colapsar consonantes o vocales duplicadas accidentales que no son dobles en español (ej. "cemmento" -> "cemento", "arenna" -> "arena", "bultto" -> "bulto", "nnuevo" -> "nuevo")
    .replace(/([abdefghijkmnñopstuvxyz])\1+/g, "$1")
    // Corregir errores de dedo frecuentes en mostrador ("cuantop" -> "cuanto", "u nuevo" -> "un nuevo", "prodcuto" -> "producto", "clinete" -> "cliente")
    .replace(/\bcuantop\b/g, "cuanto")
    .replace(/\bu\s+nuevo\b/g, "un nuevo")
    .replace(/\bu\s+nueva\b/g, "una nueva")
    .replace(/\b(?:prodcuto|porducto|pruducto)\b/g, "producto")
    .replace(/\b(?:clinete|cleinte)\b/g, "cliente")
    .replace(/\brebastecer\b/g, "reabastecer");
}

function escaparRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Distancia de edición de Levenshtein para tolerar errores de ortografía o dedo
 * (ej. "varrilla", "cemnto", "morterro", "tolteka", "carretiya").
 */
function distanciaLevenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const matriz: number[][] = [];
  for (let i = 0; i <= b.length; i++) {
    matriz[i] = [i];
  }
  for (let j = 0; j <= a.length; j++) {
    matriz[0][j] = j;
  }

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      const costo = b.charAt(i - 1) === a.charAt(j - 1) ? 0 : 1;
      matriz[i][j] = Math.min(
        matriz[i - 1][j] + 1,
        matriz[i][j - 1] + 1,
        matriz[i - 1][j - 1] + costo
      );
    }
  }
  return matriz[b.length][a.length];
}

function coincidePalabraAproximada(
  segmento: string,
  objetivo: string
): boolean {
  if (!objetivo || objetivo.length < 2) return false;

  // 1. Coincidencia exacta de palabra o frase
  const patronExacto = new RegExp(
    `(?:^|\\s|[,.;+])${escaparRegex(objetivo)}(?:$|\\s|[,.;+])`,
    "i"
  );
  if (patronExacto.test(segmento)) return true;

  // 2. Si es una sola palabra de 5+ letras, permitir 1 error (o 2 si tiene >= 8 letras)
  if (!objetivo.includes(" ") && objetivo.length >= 5) {
    const maxDist = objetivo.length >= 8 ? 2 : 1;
    const palabrasSeg = segmento
      .replace(/[,.;+()]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4);

    for (const pal of palabrasSeg) {
      if (Math.abs(pal.length - objetivo.length) > maxDist) continue;
      if (distanciaLevenshtein(pal, objetivo) <= maxDist) {
        return true;
      }
    }
  }

  // 3. Si es una frase de varias palabras (ej. "cemento cruz azul", "varilla corrugada"),
  // verificar si todas sus palabras clave coinciden exacta o aproximadamente en el segmento
  if (objetivo.includes(" ")) {
    const partes = objetivo.split(/\s+/).filter((p) => p.length >= 3);
    if (
      partes.length >= 2 &&
      partes.every((parte) => coincidePalabraAproximada(segmento, parte))
    ) {
      return true;
    }
  }

  return false;
}

function convertirNumerosHabladosACifras(texto: string): string {
  let t = texto;

  // Quitar frases introductorias donde "un" / "una" es artículo y NO cantidad de material
  // (ej. "un pedido con...", "una nota con...", "una cotizacion de...", "un favor...")
  t = t.replace(
    /\b(?:quiero|necesito|ocupo|armame|arma|hazme|hacer|dame|para)?\s*\b(?:un|una)\s+(?:pedido|nota|remision|cotizacion|venta|orden| Presupuesto|favor)\s*(?:con|de|para)?\b/gi,
    " "
  );

  // 1. Comas decimales entre dígitos ("1,5" -> "1.5")
  t = t.replace(/(\d),(\d)/g, "$1.$2");

  // 2. Palabras numéricas a dígitos
  const mapaBasico: Record<string, number> = {
    cero: 0,
    un: 1,
    uno: 1,
    una: 1,
    dos: 2,
    tres: 3,
    cuatro: 4,
    cinco: 5,
    seis: 6,
    siete: 7,
    ocho: 8,
    nueve: 9,
    diez: 10,
    once: 11,
    doce: 12,
    trece: 13,
    catorce: 14,
    quince: 15,
    dieciseis: 16,
    diecisiete: 17,
    dieciocho: 18,
    diecinueve: 19,
    veinte: 20,
    veintiuno: 21,
    veintidos: 22,
    veinticinco: 25,
    treinta: 30,
    cuarenta: 40,
    cincuenta: 50,
    sesenta: 60,
    setenta: 70,
    ochenta: 80,
    noventa: 90,
    cien: 100,
    ciento: 100,
  };

  // Compuestos como "treinta y cinco", "veinte y cinco"
  t = t.replace(
    /\b(veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa)\s+y\s+(un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)\b/gi,
    (_, decena, unidad) => {
      const d = mapaBasico[decena.toLowerCase()] || 0;
      const u = mapaBasico[unidad.toLowerCase()] || 0;
      return String(d + u);
    }
  );

  const regexPalabrasNum = new RegExp(
    `\\b(${Object.keys(mapaBasico).join("|")})\\b`,
    "gi"
  );
  t = t.replace(regexPalabrasNum, (match) => {
    const val = mapaBasico[match.toLowerCase()];
    return val !== undefined ? String(val) : match;
  });

  // "1 punto 5" -> "1.5"
  t = t.replace(/(\d+)\s+punto\s+(\d+)/g, "$1.$2");

  // "1 metro y medio", "2 toneladas y media", "3 bultos y medio", "1 y medio" -> sumar 0.5 ANTES de separar por "y"
  t = t.replace(
    /(\d+)\s*(m2|m3|metros?(?:\s*cuadrados?|\s*cubicos?)?|ton(?:eladas?)?|bultos?|sacos?|kilos?|kg|litros?|lt|lts|camion(?:es)?|viajes?|carretillas?|botes?)?\s+y\s+medi[oa]\b/gi,
    (_, entero, unidad) =>
      `${Number(entero) + 0.5}${unidad ? ` ${unidad}` : ""} `
  );

  // Fracciones habladas: "medio metro", "media tonelada", "medio bulto", "medio viaje", "medio camion", "medio kilo", "medio litro"
  t = t
    .replace(/\b1\s+medi[oa]\b/g, "0.5")
    .replace(
      /\bmedi[oa]\s+(?=metro|m2|m3|ton|bulto|saco|kilo|kg|litro|lt|carretilla|camion|viaje|bote)/g,
      "0.5 "
    )
    .replace(/\b1\/2\b/g, "0.5")
    .replace(/\b1\/4\b/g, "0.25")
    .replace(/\b3\/4\b/g, "0.75");

  return t;
}

const PATRONES_UNIDAD_A_ID: { regex: RegExp; unidad: UnidadMedida }[] = [
  { regex: /\b(camion(?:es)?|viajes?)\b/i, unidad: "CAMION" },
  { regex: /\b(carretillas?|carretilladas?)\b/i, unidad: "CARRETILLA" },
  { regex: /\b(botes?|cubetas?)\b/i, unidad: "BOTE" },
  { regex: /\b(m3|metros?\s+cubicos?)\b/i, unidad: "M3" },
  { regex: /\b(m2|metros?\s+cuadrados?)\b/i, unidad: "M2" },
  { regex: /\b(ton(?:eladas?)?|tons?)\b/i, unidad: "TONELADA" },
  { regex: /\b(bultos?|sacos?|costales?)\b/i, unidad: "BULTO" },
  { regex: /\b(kg|kilos?|kilogramos?)\b/i, unidad: "KG" },
  { regex: /\b(litros?|lts?|lt)\b/i, unidad: "LITRO" },
  { regex: /\b(millar(?:es)?)\b/i, unidad: "MILLAR" },
  { regex: /\b(pzas?|piezas?|tramos?)\b/i, unidad: "PIEZA" },
  { regex: /\b(metros?\s+lineal(?:es)?)\b/i, unidad: "METRO" },
];

const SINONIMOS_PRODUCTO_POR_CODIGO: Record<string, string[]> = {
  "POL-001": ["arena de mina", "arena cernida", "arena", "arenas"],
  "POL-002": ["grava triturada", "gravilla", "grava", "graba", "gravas"],
  "ACE-001": [
    "varilla corrugada",
    "varilla 3/8",
    "varilla de 3/8",
    "varilla",
    "barilla",
    "varillas",
    "barillas",
  ],
  "ACE-002": ["alambre recocido", "recocido", "alambre", "alambres"],
  "CEM-001": [
    "cemento gris",
    "cemento tolteca",
    "tolteca",
    "cemento",
    "semento",
    "cementos",
  ],
  "CEM-002": [
    "mortero moctezuma",
    "mortero albanileria",
    "pega tabique",
    "pegatabique",
    "mortero",
    "morteros",
  ],
  "CEM-003": ["cal hidratada", "calidra", "cal"],
  "ACE-003": ["castillo armex", "armex", "castillo", "castillos"],
  "PLO-001": ["tubo pvc", "tubo sanitario", "tubo", "tubos", "pvc"],
  "PLO-002": ["tinaco rotoplas", "rotoplas", "tinaco", "tinacos"],
  "FER-001": ["clavo para madera", "clavo", "clavos"],
  "FER-002": ["carretilla truper", "truper", "carretilla", "carretillas"],
};

const STOPWORDS_NOMBRE_PRODUCTO = new Set([
  "para",
  "con",
  "del",
  "las",
  "los",
  "por",
  "una",
  "uno",
  "grado",
  "tipo",
  "extra",
  "alta",
  "resistencia",
  "bulto",
  "saco",
  "pieza",
  "metro",
  "tonelada",
  "kilo",
  "litro",
  "50kg",
  "25kg",
  "40kg",
  "20kg",
]);

function evaluarMejorProductoEnSegmento(
  segmento: string,
  productos: ProductoItem[]
): {
  producto: ProductoItem;
  terminoCoincidente: string;
  puntaje: number;
} | null {
  let mejor: {
    producto: ProductoItem;
    terminoCoincidente: string;
    puntaje: number;
  } | null = null;

  const carretillaEsUnidadDeOtroMaterial =
    /\bcarretillas?\s+de\s+(arena|grava|graba|mezcla|piedra|tepetate|tezontle|tierra|cal|escombro)\b/i.test(
      segmento
    );

  for (const prod of productos) {
    if (
      carretillaEsUnidadDeOtroMaterial &&
      prod.codigo.toUpperCase() === "FER-002"
    ) {
      continue;
    }

    const nombreNorm = normalizarTexto(prod.nombre);
    const codigoNorm = normalizarTexto(prod.codigo);
    const sinonimos =
      SINONIMOS_PRODUCTO_POR_CODIGO[prod.codigo.toUpperCase()] || [];

    const palabrasSignificativas = nombreNorm
      .replace(/[()"]/g, " ")
      .split(/\s+/)
      .filter(
        (w) =>
          w.length >= 3 &&
          !STOPWORDS_NOMBRE_PRODUCTO.has(w) &&
          !/^\d+$/.test(w)
      );

    // Contar cuántas palabras propias de este producto aparecen en el segmento
    // (muy importante cuando hay varios cementos: ej. "Cemento Tolteca" vs "Cemento Cruz Azul")
    let palabrasCoincidentesCount = 0;
    for (const pal of palabrasSignificativas) {
      if (coincidePalabraAproximada(segmento, pal)) {
        palabrasCoincidentesCount += 1;
      }
    }
    const bonusEspecificidad = palabrasCoincidentesCount * 18;

    const candidatos: { texto: string; pesoBase: number }[] = [
      { texto: codigoNorm, pesoBase: 120 },
      { texto: nombreNorm, pesoBase: 110 },
      ...sinonimos.map((s) => ({
        texto: normalizarTexto(s),
        pesoBase: s.includes(" ") ? 85 : 65,
      })),
    ];

    if (palabrasSignificativas.length >= 3) {
      candidatos.push({
        texto: `${palabrasSignificativas[0]} ${palabrasSignificativas[1]} ${palabrasSignificativas[2]}`,
        pesoBase: 95,
      });
    }
    if (palabrasSignificativas.length >= 2) {
      candidatos.push({
        texto: `${palabrasSignificativas[0]} ${palabrasSignificativas[1]}`,
        pesoBase: 82,
      });
    }
    if (palabrasSignificativas.length >= 1) {
      candidatos.push({
        texto: palabrasSignificativas[0],
        pesoBase: 60,
      });
    }

    for (const cand of candidatos) {
      if (!cand.texto || cand.texto.length < 2) continue;
      if (coincidePalabraAproximada(segmento, cand.texto)) {
        const puntaje =
          cand.pesoBase + cand.texto.length + bonusEspecificidad;
        if (!mejor || puntaje > mejor.puntaje) {
          mejor = {
            producto: prod,
            terminoCoincidente: cand.texto,
            puntaje,
          };
        }
      }
    }
  }

  return mejor;
}

function seleccionarUnidadParaSegmento(
  segmento: string,
  prod: ProductoItem
): UnidadVentaProducto {
  const unidades = obtenerUnidadesProducto(prod);
  if (unidades.length <= 1) {
    return unidades[0];
  }

  for (const pat of PATRONES_UNIDAD_A_ID) {
    if (pat.regex.test(segmento)) {
      const encontrada = unidades.find((u) => u.unidadMedida === pat.unidad);
      if (encontrada) return encontrada;
    }
  }

  // Tolerar errores de dedo en unidad como "tonelda", "carretiya", "piesas"
  const palabras = segmento.replace(/[,.;+()]/g, " ").split(/\s+/);
  for (const pal of palabras) {
    if (pal.length >= 5) {
      if (distanciaLevenshtein(pal, "tonelada") <= 2 || distanciaLevenshtein(pal, "toneladas") <= 2) {
        const uTon = unidades.find((u) => u.unidadMedida === "TONELADA");
        if (uTon) return uTon;
      }
      if (distanciaLevenshtein(pal, "pieza") <= 1 || distanciaLevenshtein(pal, "piezas") <= 1) {
        const uPza = unidades.find((u) => u.unidadMedida === "PIEZA");
        if (uPza) return uPza;
      }
      if (distanciaLevenshtein(pal, "carretilla") <= 2 || distanciaLevenshtein(pal, "carretillas") <= 2) {
        const uCarr = unidades.find((u) => u.unidadMedida === "CARRETILLA");
        if (uCarr) return uCarr;
      }
      if (distanciaLevenshtein(pal, "camion") <= 1 || distanciaLevenshtein(pal, "camiones") <= 1) {
        const uCam = unidades.find((u) => u.unidadMedida === "CAMION");
        if (uCam) return uCam;
      }
    }
  }

  if (/\bmetros?\b/i.test(segmento)) {
    const m2 = unidades.find(
      (u) => u.unidadMedida === "M2" || u.unidadMedida === "M3"
    );
    if (m2) return m2;
  }

  return unidades[0];
}

function extraerCantidadDeSegmento(
  segmento: string,
  terminoProducto: string
): number | null {
  // Limpiar medidas técnicas que forman parte del nombre del producto para que nunca se tomen como la cantidad pedida
  // (ej. "varilla de 3/8", "3/8", "50 kg", "25 kg", "1100 l", "grado 42", "cpc 30r", "4 pulgadas")
  const limpio = segmento
    .replace(/\b(?:de\s+)?3\/8\b/gi, " ")
    .replace(/\b(?:de\s+)?(?:50|25|40|20)\s*kg\b/gi, " ")
    .replace(/\b1100\s*l(?:ts?)?\b/gi, " ")
    .replace(/\b30r\b/gi, " ")
    .replace(/\bgrado\s*42\b/gi, " ")
    .replace(/\b4\s*pulgadas\b/gi, " ")
    .replace(/\b[a-z]{3}-\d{3}\b/gi, " ")
    .replace(/\b1\s+(?:pedido|nota|cotizacion|venta|orden)\b/gi, " ");

  const patronUnidades =
    "(?:m2|m3|metros?(?:\\s*cuadrados?|\\s*cubicos?|\\s*lineales?)?|ton(?:eladas?)?|tons?|bultos?|sacos?|costales?|viajes?|camion(?:es)?|carretillas?|botes?|cubetas?|pzas?|piezas?|kg|kilos?|kilogramos?|lt|lts|litros?|millar(?:es)?|tramos?|rollos?)";

  // 1. Número acompañado directamente de una unidad en cualquier posición del segmento
  // (ej. "varilla de 3/8 1 tonelada", "5 bultos de cemento cruz azul", "arena 0.5 m2")
  const regexNumeroConUnidad = new RegExp(
    `(\\d+(?:\\.\\d+)?)\\s*${patronUnidades}\\b`,
    "i"
  );
  const mUnidad = limpio.match(regexNumeroConUnidad);
  if (mUnidad) {
    return parseFloat(mUnidad[1]);
  }

  // 2. Cantidad antes del producto (ej. "10 de cemento", "3 arena")
  const termEsc = escaparRegex(terminoProducto.split(/\s+/)[0]);
  const regexAntes = new RegExp(
    `(\\d+(?:\\.\\d+)?)\\s*(?:de\\s+)?${termEsc}`,
    "i"
  );
  const mAntes = limpio.match(regexAntes);
  if (mAntes) {
    return parseFloat(mAntes[1]);
  }

  // 3. Cantidad después del producto (ej. "cemento x 10", "arena 2")
  const regexDespues = new RegExp(
    `${termEsc}[a-z0-9\\s]*?\\s+(?:x|de|:|-)?\\s*(\\d+(?:\\.\\d+)?)\\b`,
    "i"
  );
  const mDespues = limpio.match(regexDespues);
  if (mDespues) {
    return parseFloat(mDespues[1]);
  }

  // 4. Cualquier número restante en el segmento
  const mCualquiera = limpio.match(/(\d+(?:\.\d+)?)/);
  if (mCualquiera) {
    return parseFloat(mCualquiera[1]);
  }

  return null;
}

/**
 * Busca el cliente que mejor coincide con el texto usando puntuación por nombre completo,
 * código de cliente, nombre de pila (primera palabra) y apellidos.
 * Evita confundir clientes con los mismos apellidos (ej. "Alejandra Montes Lopez" vs "arturo montes lopez").
 */
function buscarMejorClienteEnTexto(
  textoBaseNorm: string,
  clientes: ClienteItem[]
): ClienteItem | null {
  let mejorCliente: ClienteItem | null = null;
  let mejorPuntaje = 0;

  const palabrasIgnorar = new Set([
    "constructora",
    "grupo",
    "inmobiliaria",
    "materiales",
    "general",
    "publico",
    "mtro",
    "maestro",
    "obra",
    "ing",
    "arq",
    "lic",
    "del",
    "los",
    "las",
    "san",
    "para",
    "cliente",
    "nota",
    "notas",
  ]);

  for (const cli of clientes) {
    if (cli.id === "cli-mostrador") continue;
    const nomCli = normalizarTexto(cli.nombre);
    const codCli = normalizarTexto(cli.codigoCliente);

    let puntaje = 0;

    if (
      codCli &&
      new RegExp(`\\b${escaparRegex(codCli)}\\b`, "i").test(textoBaseNorm)
    ) {
      puntaje = 400;
    } else if (nomCli && textoBaseNorm.includes(nomCli)) {
      puntaje = 300 + nomCli.length;
    } else {
      const palabrasSignificativas = nomCli
        .replace(/[.,()/-]/g, " ")
        .split(/\s+/)
        .filter((p) => p.length >= 3 && !palabrasIgnorar.has(p));

      if (palabrasSignificativas.length > 0) {
        let coincidencias = 0;
        let coincidePrimeraPalabra = false;

        palabrasSignificativas.forEach((palabra, idx) => {
          if (idx > 0 && palabra.length < 4) return;
          const regexPalabra = new RegExp(
            `\\b${escaparRegex(palabra)}\\b`,
            "i"
          );
          if (regexPalabra.test(textoBaseNorm)) {
            coincidencias++;
            if (idx === 0) {
              coincidePrimeraPalabra = true;
            }
          }
        });

        if (coincidencias > 0) {
          puntaje = coincidencias * 50;
          if (coincidePrimeraPalabra) {
            puntaje += 90;
          } else {
            puntaje -= 25;
          }
        }
      }
    }

    if (puntaje > mejorPuntaje) {
      mejorPuntaje = puntaje;
      mejorCliente = cli;
    }
  }

  if (
    !mejorCliente &&
    /\b(mostrador|publico en general)\b/i.test(textoBaseNorm)
  ) {
    mejorCliente =
      clientes.find((c) => c.id === "cli-mostrador") || clientes[0] || null;
  }

  return mejorCliente;
}

function extraerPedidosDeTextoLocal(
  mensajeOriginal: string,
  productos: ProductoItem[],
  clientes: ClienteItem[]
): {
  items: ItemPedidoDetectado[];
  clienteDetectado: ClienteItem | null;
  direccionDetectada: string | null;
  metodoPagoDetectado: MetodoPago | null;
  esPreguntaPrecioOStock: boolean;
} {
  const textoBaseNorm = normalizarTexto(mensajeOriginal);

  const preguntaPrecioStockExplicita =
    /\b(que precio|cual es el precio|a como|en cuanto sale|cuanto cuesta|cuanto vale|cuanto stock|cuanta existencia|cuantos? quedan|cuantos? tienes|hay en stock|tienes en existencia|lista de precios|que vendes|que materiales tienes|que productos tienes|stock\s*bajo|bajo\s*stock|poco\s*stock|stock\s*minimo|reabastecer|rebastecer|resurtir|por\s*agotarse|alertas?\s*de\s*stock)\b/i.test(
      textoBaseNorm
    ) &&
    !/\b(dame|agrega|pon|ponle|ponme|echame|anota|anotame|manda|mandame|arma|carga|cargame|vendeme|pedido)\b/i.test(
      textoBaseNorm
    );

  // 1. Detectar cliente mencionado con desambiguación por nombre completo y nombre de pila
  const clienteDetectado = buscarMejorClienteEnTexto(textoBaseNorm, clientes);

  // 2. Detectar dirección de entrega
  let direccionDetectada: string | null = null;
  const matchDir = mensajeOriginal.match(
    /(?:entregar en|enviar a|direccion|obra en|en av\.?|en calle|en fracc\.?|en lote|en col\.?)\s+([^,.;]+)/i
  );
  if (matchDir && matchDir[1]) {
    direccionDetectada = matchDir[1].trim();
  } else if (clienteDetectado?.direccionObraDefault) {
    direccionDetectada = clienteDetectado.direccionObraDefault;
  }

  // 3. Detectar método de pago sugerido
  let metodoPagoDetectado: MetodoPago | null = null;
  if (/\b(transferencia|spei)\b/i.test(textoBaseNorm)) {
    metodoPagoDetectado = "TRANSFERENCIA";
  } else if (/\b(a credito|credito|fiado|a cuenta)\b/i.test(textoBaseNorm)) {
    metodoPagoDetectado = "CREDITO";
  } else if (
    /\b(en efectivo|efectivo|de contado|contado)\b/i.test(textoBaseNorm)
  ) {
    metodoPagoDetectado = "EFECTIVO";
  }

  if (preguntaPrecioStockExplicita) {
    return {
      items: [],
      clienteDetectado,
      direccionDetectada,
      metodoPagoDetectado,
      esPreguntaPrecioOStock: true,
    };
  }

  // Si es una pregunta sobre un folio de nota ("de que cliente es la nota NR1055"), no extraer productos
  if (
    /\b(folio|nr[-_\s]*\d+|cot[-_\s]*\d+|de que cliente es la nota|quien es el cliente de la nota)\b/i.test(
      textoBaseNorm
    )
  ) {
    return {
      items: [],
      clienteDetectado: null,
      direccionDetectada: null,
      metodoPagoDetectado: null,
      esPreguntaPrecioOStock: false,
    };
  }

  let textoParaItems = convertirNumerosHabladosACifras(textoBaseNorm);
  if (clienteDetectado) {
    const nomCliNorm = normalizarTexto(clienteDetectado.nombre);
    textoParaItems = textoParaItems.replace(
      new RegExp(
        `\\b(?:para|al|a|cliente)\\s+${escaparRegex(nomCliNorm)}`,
        "gi"
      ),
      " "
    );
  }
  if (matchDir && matchDir[0]) {
    textoParaItems = textoParaItems.replace(
      normalizarTexto(matchDir[0]),
      " "
    );
  }

  const segmentos = textoParaItems
    .split(/(?:[,;+\n]|\b(?:y|e|mas|tambien|ademas)\b)/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const verboPedidoPresente =
    /\b(dame|agrega|agregale|pon|ponle|ponme|echame|anota|anotame|quiero|necesito|ocupo|manda|mandame|envia|arma|armame|pedido|vender|vende|vendeme|cobra|cotiza|cotizame|carga|cargame|llevare|se lleva|para llevar|van a ser|serian)\b/i.test(
      textoBaseNorm
    );

  const mapaItemsAcumulados = new Map<string, ItemPedidoDetectado>();

  for (const seg of segmentos) {
    const matchProd = evaluarMejorProductoEnSegmento(seg, productos);
    if (!matchProd) continue;

    const { producto, terminoCoincidente } = matchProd;
    let cantidad = extraerCantidadDeSegmento(seg, terminoCoincidente);

    if (cantidad === null && verboPedidoPresente) {
      cantidad = 1;
    }

    if (cantidad === null || cantidad <= 0) continue;

    const unidadElegida = seleccionarUnidadParaSegmento(seg, producto);
    const cantFinal = unidadElegida.permiteDecimales
      ? Number(cantidad.toFixed(3))
      : Math.max(1, Math.round(cantidad));

    const claveItem = `${producto.id}__${unidadElegida.unidadMedida}`;
    const existente = mapaItemsAcumulados.get(claveItem);
    const cantidadTotal = existente
      ? Number((existente.cantidad + cantFinal).toFixed(3))
      : cantFinal;

    const calculoPrecio = calcularPrecioUnidadConDescuento(
      unidadElegida,
      cantidadTotal
    );
    const calculoEquiv = calcularEquivalenciaStockUnidad(
      producto,
      unidadElegida,
      cantidadTotal
    );

    mapaItemsAcumulados.set(claveItem, {
      productoId: producto.id,
      codigoProducto: producto.codigo,
      nombreProducto: producto.nombre,
      cantidad: cantidadTotal,
      unidadMedida: unidadElegida.unidadMedida,
      unidadEtiqueta: unidadElegida.unidadEtiqueta,
      precioUnitario: calculoPrecio.precioUnitarioEfectivo,
      subtotal: calculoPrecio.subtotal,
      permiteDecimales: unidadElegida.permiteDecimales,
      pasoIncremento: unidadElegida.pasoIncremento,
      descuentoStockEnUnidadBase: calculoEquiv.descuentoEnStockPrincipal,
    });
  }

  return {
    items: Array.from(mapaItemsAcumulados.values()),
    clienteDetectado,
    direccionDetectada,
    metodoPagoDetectado,
    esPreguntaPrecioOStock: false,
  };
}

/**
 * Consulta inteligente de Notas de Remisión, Folios (ej. "NR1055", "NR-1042", "1041"),
 * ventas del día o notas de un cliente específico.
 */
function responderConsultaNotasOFolios(
  mensajeOriginal: string,
  textoNorm: string,
  notas: NotaRemisionItem[],
  clientes: ClienteItem[]
): string | null {
  // 1. ¿Menciona un folio específico como "NR1055", "NR-1055", "COT-1043", "folio 1055", "nota 1055"?
  const matchFolioExplicito =
    mensajeOriginal.match(/\b((?:nr|cot)[-_\s]*\d+)\b/i) ||
    mensajeOriginal.match(
      /\b(?:folio|nota|remision|cotizacion)\s*(?:#|num\.?|numero|no\.?|con el folio)?\s*((?:nr|cot)?[-_\s]*\d+)\b/i
    );

  if (matchFolioExplicito && matchFolioExplicito[1]) {
    const rawFolio = matchFolioExplicito[1]
      .toUpperCase()
      .replace(/[\s_-]+/g, "");
    const soloDigitos = rawFolio.replace(/\D+/g, "");

    const notaEncontrada = notas.find((n) => {
      const fNorm = n.folio.toUpperCase().replace(/[\s_-]+/g, "");
      const fDigitos = fNorm.replace(/\D+/g, "");
      return (
        fNorm === rawFolio ||
        (soloDigitos.length >= 3 && fDigitos === soloDigitos)
      );
    });

    if (notaEncontrada) {
      const esCot = esCotizacionNota(notaEncontrada);
      const partidasTxt = notaEncontrada.detalles
        .map(
          (d) =>
            `• **${d.cantidad} ${d.unidadEtiqueta}** de ${d.nombreProducto} ($${d.subtotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })})`
        )
        .join("\n");
      const fechaStr = new Date(notaEncontrada.fechaEmision).toLocaleString(
        "es-MX",
        {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }
      );

      const abonado =
        notaEncontrada.estatusPago === "PAGADO"
          ? notaEncontrada.total
          : notaEncontrada.montoPagado || 0;
      const saldoPendiente = Math.max(0, notaEncontrada.total - abonado);

      return (
        `📄 La ${esCot ? "cotización" : "nota"} con folio **${notaEncontrada.folio}** pertenece al cliente **${notaEncontrada.nombreCliente}**.\n\n` +
        `• **Cliente:** ${notaEncontrada.nombreCliente}${notaEncontrada.telefonoCliente ? ` (Tel: ${notaEncontrada.telefonoCliente})` : ""}\n` +
        `• **Entrega en obra:** ${notaEncontrada.direccionEntregaObra} (${notaEncontrada.estatusEntrega.replace("_", " ")})\n` +
        `• **Fecha de emisión:** ${fechaStr}\n` +
        `• **Pago:** ${notaEncontrada.estatusPago} (${notaEncontrada.metodoPago}) — **Total: $${notaEncontrada.total.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN**${saldoPendiente > 0 ? ` • Saldo pendiente: **$${saldoPendiente.toLocaleString("es-MX", { minimumFractionDigits: 2 })}**` : ""}\n\n` +
        `**Materiales en la nota:**\n${partidasTxt}`
      );
    }

    const foliosExistentes = notas
      .slice(0, 6)
      .map((n) => `**${n.folio}** (${n.nombreCliente})`)
      .join(", ");

    return (
      `🔎 Busqué el folio **${matchFolioExplicito[1].toUpperCase()}**, pero no hay ninguna nota ni cotización registrada con ese número.\n\n` +
      (foliosExistentes
        ? `Los folios registrados actualmente son: ${foliosExistentes}.`
        : `Todavía no hay notas emitidas en el historial.`)
    );
  }

  // 2. ¿Pregunta por las notas, compras, folios o adeudos de un cliente específico? (ej. "que notas son del cliente alejandra montes lopez", "cuanto debe alejandra montes lopez")
  const preguntaPorNotasDeCliente =
    /\b(que\s+notas|cuales\s+notas|cuales\s+son\s+las\s+notas|notas\s+de|notas\s+del|notas\s+son\s+de|notas\s+tiene|cuantas\s+notas|folios\s+de|folios\s+del|compras\s+de|compras\s+del|que\s+ha\s+comprado|historial\s+de|cuanto\s+debe|cuanto\s+nos\s+debe|que\s+debe|debe\s+algo|tiene\s+deuda|tiene\s+adeudo|adeudo\s+de|deuda\s+de|saldo\s+de|saldo\s+pendiente\s+de|estado\s+de\s+cuenta\s+de)\b/i.test(
      textoNorm
    ) &&
    !/\b(dame|agrega|pon|ponle|echame|anota|manda|arma|armame|carga|vendeme|nuevo\s+pedido|nueva\s+nota)\b/i.test(
      textoNorm
    );

  if (preguntaPorNotasDeCliente) {
    const cli = buscarMejorClienteEnTexto(textoNorm, clientes);
    if (cli) {
      const notasCli = notas.filter(
        (n) =>
          !esCotizacionNota(n) &&
          (n.clienteId === cli.id ||
            normalizarTexto(n.nombreCliente) === normalizarTexto(cli.nombre))
      );
      const credito = calcularEstadoCreditoCliente(cli, notas);
      const esPreguntaDeudaEspecifica =
        /\b(cuanto\s+(?:nos\s+)?debe|que\s+debe|debe\s+algo|tiene\s+deuda|tiene\s+adeudo|adeudo\s+de|deuda\s+de|saldo\s+de|saldo\s+pendiente\s+de)\b/i.test(
          textoNorm
        );

      if (notasCli.length === 0) {
        return esPreguntaDeudaEspecifica
          ? `✅ El cliente **${cli.nombre}** (${cli.codigoCliente}) **no debe nada actualmente ($0.00 MXN)** y no tiene notas de remisión registradas.\n\n` +
              `• **Dirección de obra:** ${cli.direccionObraDefault || "Entrega en Patio"}\n` +
              `• **Crédito disponible:** $${credito.creditoDisponible.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN (Límite: $${cli.limiteCredito.toLocaleString("es-MX", { minimumFractionDigits: 2 })})`
          : `🧾 El cliente **${cli.nombre}** (${cli.codigoCliente}) **no tiene notas de remisión registradas** hasta el momento.\n\n` +
              `• **Dirección de obra:** ${cli.direccionObraDefault || "Entrega en Patio"}\n` +
              `• **Crédito disponible:** $${credito.creditoDisponible.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN (Límite: $${cli.limiteCredito.toLocaleString("es-MX", { minimumFractionDigits: 2 })})`;
      }

      const desgloseNotas = notasCli
        .slice(0, 10)
        .map((n) => {
          const fechaStr = new Date(n.fechaEmision).toLocaleDateString("es-MX", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          });
          const abonado =
            n.estatusPago === "PAGADO" ? n.total : n.montoPagado || 0;
          const pendiente = Math.max(0, n.total - abonado);
          const resumenMat = n.detalles
            .map(
              (d) => `${d.cantidad} ${d.unidadEtiqueta} de ${d.nombreProducto}`
            )
            .join(", ");
          return (
            `• **${n.folio}** (${fechaStr}) — **$${n.total.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN** • ${n.estatusPago} (${n.metodoPago})` +
            (pendiente > 0
              ? ` • Saldo pendiente: **$${pendiente.toLocaleString("es-MX", { minimumFractionDigits: 2 })}**`
              : "") +
            (resumenMat ? `\n  ↳ *${resumenMat}*` : "")
          );
        })
        .join("\n");

      if (esPreguntaDeudaEspecifica) {
        const notasPendientes = notasCli.filter(
          (n) => n.estatusPago !== "PAGADO"
        );
        if (credito.saldoPendienteActual > 0) {
          return (
            `💰 El cliente **${cli.nombre}** (${cli.codigoCliente}) **debe actualmente $${credito.saldoPendienteActual.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN** (${notasPendientes.length} nota(s) pendiente(s)):\n\n` +
            `${desgloseNotas}\n\n` +
            `• **Dirección de obra:** ${cli.direccionObraDefault || "Entrega en Patio"}${cli.telefono ? ` • **Tel:** ${cli.telefono}` : ""}\n` +
            `• **Crédito autorizado:** $${cli.limiteCredito.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN • **Crédito disponible:** $${credito.creditoDisponible.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN.`
          );
        }
        return (
          `✅ El cliente **${cli.nombre}** (${cli.codigoCliente}) **no debe nada actualmente ($0.00 MXN)**. Sus ${notasCli.length} nota(s) están **Pagadas**:\n\n` +
          `${desgloseNotas}\n\n` +
          `• **Crédito disponible:** $${credito.creditoDisponible.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN (Límite: $${cli.limiteCredito.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN).`
        );
      }

      return (
        `🧾 **Notas de remisión de ${cli.nombre}** (${cli.codigoCliente}) — **${notasCli.length} registrada(s):**\n\n` +
        `${desgloseNotas}\n\n` +
        `💰 **Saldo pendiente total:** $${credito.saldoPendienteActual.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN • **Crédito disponible:** $${credito.creditoDisponible.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN.`
      );
    }
  }

  // 3. ¿Pregunta por las notas recientes, ventas de hoy o notas pendientes en general?
  if (
    /\b(ultimas notas|notas recientes|notas de hoy|ventas de hoy|cuanto hemos vendido|notas pendientes|quien nos debe|quienes deben)\b/i.test(
      textoNorm
    )
  ) {
    const notasReales = notas.filter((n) => !esCotizacionNota(n));
    if (notasReales.length === 0) {
      return "Aún no hay notas de remisión registradas en el sistema.";
    }

    if (/\b(pendientes|debe|deben)\b/i.test(textoNorm)) {
      const pendientes = notasReales.filter((n) => n.estatusPago !== "PAGADO");
      if (pendientes.length === 0) {
        return "✅ Todas las notas de remisión registradas están **Pagadas** al 100%. No hay saldos pendientes por cobrar.";
      }
      const listaPend = pendientes
        .slice(0, 8)
        .map((n) => {
          const rest = Math.max(0, n.total - (n.montoPagado || 0));
          return `• **${n.folio}** — **${n.nombreCliente}**: Saldo pendiente **$${rest.toLocaleString("es-MX", { minimumFractionDigits: 2 })}** (${n.estatusPago})`;
        })
        .join("\n");
      return `⏳ **Notas pendientes de pago (${pendientes.length}):**\n${listaPend}`;
    }

    const listaRecientes = notasReales
      .slice(0, 6)
      .map(
        (n) =>
          `• **${n.folio}** — **${n.nombreCliente}** — **$${n.total.toLocaleString("es-MX", { minimumFractionDigits: 2 })}** (${n.estatusPago})`
      )
      .join("\n");

    return `🧾 **Últimas Notas de Remisión registradas (${notasReales.length} en total):**\n${listaRecientes}\n\nPuedes preguntarme por cualquiera diciendo por ejemplo: *"de qué cliente es la nota ${notasReales[0].folio}"*.`;
  }

  return null;
}

function responderManualInteractivo(textoNorm: string): string | null {
  const secciones: string[] = [];

  if (
    /\b(atajos?|teclas?|teclado|f1|f2|f3|f4|f5|f6|f7|f8|suprimir|supr|deshacer|esc|escape)\b/i.test(
      textoNorm
    )
  ) {
    secciones.push(
      "⌨️ **Atajos de teclado en Cimenta:**\n" +
        "• **F1**: Abrir o cerrar el catálogo de materiales.\n" +
        "• **F2**: Ir directo al buscador de materiales.\n" +
        "• **F3**: Crear o buscar clientes.\n" +
        "• **F4**: Crear nuevo producto.\n" +
        "• **F5**: Cobrar y emitir la Nota de Remisión.\n" +
        "• **F6 / F7 / F8**: Cambiar entre Punto de Venta (`F6`), Inventario (`F7`) y Estado de Cuenta y Corte (`F8`).\n" +
        "• **Shift + Supr**: Deshacer el último cambio.\n" +
        "• **Esc**: Cerrar cualquier ventana o limpiar los filtros activos."
    );
  }

  if (
    /\b(qr|comprobantes?|transferencias?|spei|ambar|revision|portal)\b/i.test(
      textoNorm
    )
  ) {
    secciones.push(
      "📲 **QR de pagos y comprobantes (`/comprobantes`):**\n" +
        "Cada nota impresa o en PDF lleva un código QR. El cliente lo escanea, escribe su folio (ej. `NR-1042`) y sube su comprobante SPEI. En cuanto lo sube, te aparece una alerta color ámbar arriba para validarlo como **Pagado**."
    );
  }

  if (/\b(fotos?|evidencias?|respaldo|camara|imagenes?)\b/i.test(textoNorm)) {
    secciones.push(
      "📷 **Evidencias fotográficas:**\n" +
        "Desde el desglose de cualquier nota (o en el botón de cámara) puedes subir fotos del camión cargado, entrega en obra o firma de recibido. Se comprimen solas y puedes abrirlas en grande con zoom."
    );
  }

  if (
    /\b(fraccion(?:es)?|decimal(?:es)?|medio metro|0\.5|bultos? de 25|peso del bulto|litros?)\b/i.test(
      textoNorm
    )
  ) {
    secciones.push(
      "📐 **Fracciones, Litros y Pesos de Bulto:**\n" +
        "Puedes vender decimales como `0.5 m²`, `1.5 Ton` o `2.5 Litros`, elegir entre las distintas unidades de cada producto y, al dar de alta un producto por **Bulto / Saco**, elegir si es de `20 kg`, `25 kg`, `40 kg`, `50 kg` u otro peso."
    );
  }

  if (
    /\b(estado de cuenta|abonos?|abonar|liquidar|cortes?|corte de caja|ingresos?|egresos?)\b/i.test(
      textoNorm
    )
  ) {
    secciones.push(
      "📊 **Estado de Cuenta, Ingresos, Egresos y Corte de Caja (`F8`):**\n" +
        "• Por defecto ves el movimiento del **Día (Hoy)** (puedes cambiar a Semana, Mes o Rango).\n" +
        "• Con el botón verde **Ingreso** y el botón rojo **Egreso** registras entradas o salidas de efectivo (los egresos se descuentan al instante de **Efectivo en Caja**), y con **Ver Movimientos** consultas toda la bitácora.\n" +
        "• Debajo de los recuadros de dinero tienes el botón **Hacer Corte...**, que abre el cálculo animado de Ingresos menos Egresos listo para imprimir."
    );
  }

  if (
    /\b(entradas? de material|salidas? de material|proveedores?|recibio|descargo|movimientos de inventario)\b/i.test(
      textoNorm
    )
  ) {
    secciones.push(
      "🚚 **Entradas y Salidas de Material en Inventario (`F7`):**\n" +
        "En **Inventario** tienes los botones **Entrada de Material**, **Salida de Material** y **Ver Movimientos** para registrar qué proveedor o empresa entregó o retiró material, la cantidad, quién recibió, quién descargó, observaciones y si se realizó algún pago para el corte del día."
    );
  }

  if (secciones.length > 0) {
    return secciones.join("\n\n");
  }

  return null;
}

function combinarItemsConUltimoPedido(
  itemsAnteriores: ItemPedidoDetectado[],
  itemsNuevos: ItemPedidoDetectado[],
  productos: ProductoItem[]
): ItemPedidoDetectado[] {
  const mapa = new Map<string, ItemPedidoDetectado>();

  for (const it of itemsAnteriores) {
    const clave = `${it.productoId}__${it.unidadMedida || it.unidadEtiqueta}`;
    mapa.set(clave, { ...it });
  }

  for (const nuevo of itemsNuevos) {
    const clave = `${nuevo.productoId}__${nuevo.unidadMedida || nuevo.unidadEtiqueta}`;
    const previo = mapa.get(clave);
    if (!previo) {
      mapa.set(clave, { ...nuevo });
    } else {
      const prod = productos.find((p) => p.id === nuevo.productoId);
      const unidades = prod ? obtenerUnidadesProducto(prod) : [];
      const uConfig =
        unidades.find((u) => u.unidadMedida === nuevo.unidadMedida) ||
        unidades[0];

      const cantSumada = Number((previo.cantidad + nuevo.cantidad).toFixed(3));
      const calcPrecio = uConfig
        ? calcularPrecioUnidadConDescuento(uConfig, cantSumada)
        : null;
      const calcEquiv =
        prod && uConfig
          ? calcularEquivalenciaStockUnidad(prod, uConfig, cantSumada)
          : null;

      mapa.set(clave, {
        ...nuevo,
        cantidad: cantSumada,
        precioUnitario: calcPrecio
          ? calcPrecio.precioUnitarioEfectivo
          : nuevo.precioUnitario,
        subtotal: calcPrecio
          ? calcPrecio.subtotal
          : Number((cantSumada * nuevo.precioUnitario).toFixed(2)),
        descuentoStockEnUnidadBase: calcEquiv
          ? calcEquiv.descuentoEnStockPrincipal
          : nuevo.descuentoStockEnUnidadBase,
      });
    }
  }

  return Array.from(mapa.values());
}

/**
 * Lee en tiempo real la base de datos SQLite mediante Prisma + archivos de configuración en disco
 * y los fusiona con el estado activo de la sesión del navegador para garantizar 0% de desfase.
 */
async function cargarBaseDatosTiempoReal(
  body: Record<string, unknown>
): Promise<ContextoBaseDatosTiempoReal> {
  const productosCliente = Array.isArray(body.productos)
    ? (body.productos as ProductoItem[])
    : [];
  const clientesCliente = Array.isArray(body.clientes)
    ? (body.clientes as ClienteItem[])
    : [];
  const notasCliente = Array.isArray(body.notas)
    ? (body.notas as NotaRemisionItem[])
    : [];
  const movimientosInventario = Array.isArray(body.movimientosInventario)
    ? (body.movimientosInventario as MovimientoInventarioItem[])
    : [];
  const movimientosCaja = Array.isArray(body.movimientosCaja)
    ? (body.movimientosCaja as MovimientoCajaItem[])
    : [];
  const marcasCliente = Array.isArray(body.marcasPersonalizadas)
    ? (body.marcasPersonalizadas as MarcaPersonalizadaItem[])
    : [];
  const estadoActivoApp =
    body.estadoActivoApp && typeof body.estadoActivoApp === "object"
      ? (body.estadoActivoApp as EstadoActivoAppChat)
      : null;

  let productosDb: ProductoItem[] = [];
  let clientesDb: ClienteItem[] = [];
  let notasDb: NotaRemisionItem[] = [];

  const mapaUnidadesDisco = leerMapaUnidadesProductosDisco();
  const configDisco = leerConfigEmpresaDisco();
  const marcasDisco =
    (leerMarcasInventarioDisco() as MarcaPersonalizadaItem[] | null) || [];

  try {
    const [rawProds, rawClis, rawNotas] = await Promise.all([
      prisma.productos.findMany({
        where: { activo: true },
        orderBy: [{ categoria: "asc" }, { nombre: "asc" }],
      }),
      prisma.clientes.findMany({
        where: { activo: true },
        orderBy: { nombre: "asc" },
      }),
      prisma.notasRemision.findMany({
        include: {
          detalles: true,
          archivosAdjuntos: true,
        },
        orderBy: { fechaEmision: "desc" },
      }),
    ]);

    productosDb = rawProds.map((p) => {
      const unidadesDisco = mapaUnidadesDisco[p.id] as
        | UnidadVentaProducto[]
        | undefined;
      const semilla = PRODUCTOS_INICIALES.find(
        (s) => s.id === p.id || s.codigo === p.codigo
      );
      return {
        id: p.id,
        codigo: p.codigo,
        nombre: p.nombre,
        descripcion: p.descripcion || undefined,
        categoria: p.categoria as CategoriaMaterial,
        unidadMedida: p.unidadMedida as UnidadMedida,
        unidadEtiqueta: p.unidadEtiqueta,
        permiteDecimales: p.permiteDecimales,
        pasoIncremento: p.pasoIncremento,
        precioUnitario: p.precioUnitario,
        costoUnitario: p.costoUnitario || undefined,
        stockActual: p.stockActual,
        stockMinimo: p.stockMinimo,
        ubicacionPatio: p.ubicacionPatio || undefined,
        activo: p.activo,
        unidadesVenta:
          Array.isArray(unidadesDisco) && unidadesDisco.length > 0
            ? unidadesDisco
            : semilla?.unidadesVenta,
      };
    });

    clientesDb = rawClis.map((c) => ({
      id: c.id,
      codigoCliente: c.codigoCliente,
      nombre: c.nombre,
      rfc: c.rfc || undefined,
      telefono: c.telefono || undefined,
      email: c.email || undefined,
      direccionObraDefault: c.direccionObraDefault || undefined,
      contactoObra: c.contactoObra || undefined,
      limiteCredito: c.limiteCredito,
      saldoPendiente: c.saldoPendiente,
      activo: c.activo,
    }));

    notasDb = rawNotas.map((n) => ({
      id: n.id,
      folio: n.folio,
      codigoQrToken: n.codigoQrToken,
      clienteId: n.clienteId || undefined,
      nombreCliente: n.nombreCliente,
      telefonoCliente: n.telefonoCliente || undefined,
      direccionEntregaObra: n.direccionEntregaObra,
      referenciaObra: n.referenciaObra || undefined,
      choferAsignado: n.choferAsignado || undefined,
      estatusEntrega: n.estatusEntrega as EstatusEntrega,
      estatusPago: n.estatusPago as EstatusPago,
      metodoPago: n.metodoPago as MetodoPago,
      subtotal: n.subtotal,
      impuestos: n.impuestos,
      descuento: n.descuento,
      total: n.total,
      montoPagado: n.montoPagado,
      observaciones: n.observaciones || undefined,
      operadorCajero: n.operadorCajero,
      inventarioDescontado: n.inventarioDescontado,
      esCotizacion: n.esCotizacion,
      fechaExpiracion: n.fechaExpiracion
        ? n.fechaExpiracion.toISOString()
        : undefined,
      alertaRevisionVista: n.alertaRevisionVista,
      fechaEmision: n.fechaEmision.toISOString(),
      fechaEntrega: n.fechaEntrega ? n.fechaEntrega.toISOString() : undefined,
      fechaValidacionPago: n.fechaValidacionPago
        ? n.fechaValidacionPago.toISOString()
        : undefined,
      detalles: n.detalles.map((d) => ({
        id: d.id,
        productoId: d.productoId || "",
        codigoProducto: d.codigoProducto,
        nombreProducto: d.nombreProducto,
        categoria: d.categoria as CategoriaMaterial,
        cantidad: d.cantidad,
        unidadEtiqueta: d.unidadEtiqueta,
        precioUnitario: d.precioUnitario,
        subtotal: d.subtotal,
        permiteDecimales: true,
        pasoIncremento: 1,
      })),
      archivosAdjuntos: n.archivosAdjuntos.map((a) => ({
        id: a.id,
        notaRemisionId: a.notaRemisionId,
        tipoArchivo: a.tipoArchivo as
          | "EVIDENCIA_CARGA"
          | "EVIDENCIA_ENTREGA"
          | "FIRMA_RECIBIDO"
          | "COMPROBANTE_TRANSFERENCIA"
          | "NOTA_FISICA",
        nombreOriginal: a.nombreOriginal,
        mimeType: a.mimeType,
        tamanoBytes: a.tamanoBytes,
        tamanoOriginalBytes: a.tamanoOriginalBytes || undefined,
        urlArchivo: a.urlArchivo,
        descripcion: a.descripcion || undefined,
        referenciaBancaria: a.referenciaBancaria || undefined,
        montoReportado: a.montoReportado || undefined,
        subidoPor: a.subidoPor as "OPERADOR_POS" | "CLIENTE_PORTAL",
        validadoPorOperador: a.validadoPorOperador,
        fechaSubida: a.fechaSubida.toISOString(),
      })),
    }));
  } catch {
    // Si SQLite está ocupado o en modo solo-lectura, continuar con estado del cliente
  }

  // Fusionar Productos (priorizando estado vivo del cliente cuando existe, más registros de BD SQLite)
  const mapaProds = new Map<string, ProductoItem>();
  for (const p of productosDb) {
    mapaProds.set(p.codigo.toUpperCase(), p);
  }
  for (const p of productosCliente) {
    mapaProds.set(p.codigo.toUpperCase(), p);
  }
  const productosFinales =
    mapaProds.size > 0 ? Array.from(mapaProds.values()) : PRODUCTOS_INICIALES;

  // Fusionar Clientes
  const mapaClis = new Map<string, ClienteItem>();
  for (const c of clientesDb) {
    mapaClis.set(c.id, c);
  }
  for (const c of clientesCliente) {
    mapaClis.set(c.id, c);
  }
  const clientesFinales =
    mapaClis.size > 0 ? Array.from(mapaClis.values()) : CLIENTES_INICIALES;

  // Fusionar Notas de Remisión y Cotizaciones (conservando comprobantes subidos en BD y abonos locales)
  const mapaNotas = new Map<string, NotaRemisionItem>();
  for (const n of notasDb) {
    mapaNotas.set(n.folio.toUpperCase(), n);
  }
  for (const n of notasCliente) {
    const prevDb = mapaNotas.get(n.folio.toUpperCase());
    if (prevDb) {
      // Unificar archivosAdjuntos de BD (ej. comprobantes SPEI recién subidos por QR) con abonos del cliente
      const mapaAdj = new Map<
        string,
        NotaRemisionItem["archivosAdjuntos"][number]
      >();
      for (const a of prevDb.archivosAdjuntos || []) mapaAdj.set(a.id, a);
      for (const a of n.archivosAdjuntos || []) mapaAdj.set(a.id, a);
      mapaNotas.set(n.folio.toUpperCase(), {
        ...prevDb,
        ...n,
        archivosAdjuntos: Array.from(mapaAdj.values()),
      });
    } else {
      mapaNotas.set(n.folio.toUpperCase(), n);
    }
  }
  const notasFinales =
    mapaNotas.size > 0 ? Array.from(mapaNotas.values()) : NOTAS_INICIALES;

  // Fusionar Marcas Personalizadas
  const mapaMarcas = new Map<string, MarcaPersonalizadaItem>();
  for (const m of MARCAS_INICIALES) mapaMarcas.set(m.id, m);
  for (const m of marcasDisco) if (m?.id) mapaMarcas.set(m.id, m);
  for (const m of marcasCliente) if (m?.id) mapaMarcas.set(m.id, m);

  const configEmpresa: EmpresaClienteConfig =
    body.configEmpresa && typeof body.configEmpresa === "object"
      ? { ...DEFAULT_EMPRESA_CONFIG, ...configDisco, ...(body.configEmpresa as Partial<EmpresaClienteConfig>) }
      : configDisco;

  return {
    productos: productosFinales,
    clientes: clientesFinales,
    notas: notasFinales,
    movimientosInventario,
    movimientosCaja,
    marcasPersonalizadas: Array.from(mapaMarcas.values()),
    configEmpresa,
    estadoActivoApp,
  };
}

/**
 * Detecta cuando el usuario pide realizar o abrir cualquier acción o función del software
 * (ej. "agrega un nuevo producto", "agrega u nnuevo cliente", "hacer corte de caja",
 * "registra un egreso", "registra un ingreso", "entrada de material", "lista de precios", etc.).
 */
function detectarAccionOModalDeSistema(
  textoNorm: string
): RespuestaAgenteCimenta | null {
  // 1. Dar de alta / agregar / crear un nuevo producto
  if (
    /\b(?:(?:agrega(?:r)?|crea(?:r)?|dar\s+de\s+alta|alta\s+de|registra(?:r)?|abre|abrir|meter|anadir|anade)\s+(?:un\s+)?(?:nuevo\s+)?(?:producto|material)(?:\s+nuevo)?|nuevo\s+(?:producto|material)|(?:producto|material)\s+nuevo|como\s+(?:agrego|registro|doy\s+de\s+alta|creo)\s+un\s+(?:nuevo\s+)?(?:producto|material))\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta:
        "📦 ¡Listo! Te abrí la ventana para **Dar de Alta un Nuevo Producto (F4)**.\n\n" +
        "• Captura su **nombre**, **marca**, **categoría**, **stock mínimo** y selecciona sus **unidades de medida**.\n" +
        "• Si eliges **Bulto / Saco**, podrás indicar el peso del bulto (`20 kg`, `25 kg`, `40 kg`, `50 kg` u otro), o bien elegir **Litro (L)** y demás unidades.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "ABRIR_MODAL_PRODUCTO",
      etiquetaAccionSistema: "Abrir Alta de Nuevo Producto (F4)",
      ejecutarAccionAutomaticamente: true,
    };
  }

  // 2. Dar de alta / agregar / crear un nuevo cliente
  if (
    /\b(?:(?:agrega(?:r)?|crea(?:r)?|dar\s+de\s+alta|alta\s+de|registra(?:r)?|abre|abrir|meter|anadir|anade)\s+(?:un\s+|al\s+)?(?:nuevo\s+)?cliente(?:\s+nuevo)?|nuevo\s+cliente|cliente\s+nuevo|como\s+(?:agrego|registro|doy\s+de\s+alta|creo)\s+un\s+(?:nuevo\s+)?cliente)\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta:
        "👤 ¡Listo! Te abrí la ventana de **Directorio y Alta de Clientes (F3)**.\n\n" +
        "• En el formulario del lado derecho captura el **Nombre o Razón Social**, **Teléfono**, **Dirección de Obra** y **Límite de Crédito** y presiona **Guardar Cliente**.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "ABRIR_MODAL_CLIENTE",
      etiquetaAccionSistema: "Abrir Alta de Nuevo Cliente (F3)",
      ejecutarAccionAutomaticamente: true,
    };
  }

  // 3. Registrar entrada o salida de material en inventario o ver bitácora de inventario
  if (
    /\b(?:registra(?:r)?|abre|abrir|hacer|anota(?:r)?|nueva|agrega(?:r)?)\s+(?:una\s+)?entrada\s+de\s+(?:material|inventario|mercancia)\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta:
        "🚚 ¡Listo! Te abrí la ventana de **Entrada de Material en Inventario (F7)** para registrar la llegada de mercancía, proveedor, quién recibió y quién descargó.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "ABRIR_ENTRADA_INVENTARIO",
      etiquetaAccionSistema: "Registrar Entrada de Material (F7)",
      ejecutarAccionAutomaticamente: true,
    };
  }

  if (
    /\b(?:registra(?:r)?|abre|abrir|hacer|anota(?:r)?|nueva|agrega(?:r)?)\s+(?:una\s+)?salida\s+de\s+(?:material|inventario|mercancia)\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta:
        "📤 ¡Listo! Te abrí la ventana de **Salida de Material en Inventario (F7)**.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "ABRIR_SALIDA_INVENTARIO",
      etiquetaAccionSistema: "Registrar Salida de Material (F7)",
      ejecutarAccionAutomaticamente: true,
    };
  }

  // 4. Registrar Ingreso o Egreso de Caja o Ejecutar el Corte Animado
  if (
    /\b(?:registra(?:r)?|agrega(?:r)?|anota(?:r)?|abre|abrir|hacer|nuevo)\s+(?:un\s+)?egreso(?:\s+de\s+caja)?\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta:
        "💸 ¡Listo! Te abrí la ventana para **Registrar un Egreso de Caja (F8)**.\n\n" +
        "• Anota a quién se le pagó, quién entregó el dinero, monto, método y detalles. El monto en efectivo se descontará automáticamente de **Efectivo en Caja**.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "ABRIR_EGRESO_CAJA",
      etiquetaAccionSistema: "Registrar Egreso de Caja (F8)",
      ejecutarAccionAutomaticamente: true,
    };
  }

  if (
    /\b(?:registra(?:r)?|agrega(?:r)?|anota(?:r)?|abre|abrir|hacer|nuevo)\s+(?:un\s+)?ingreso(?:\s+de\s+caja)?\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta:
        "💵 ¡Listo! Te abrí la ventana para **Registrar un Ingreso de Caja (F8)**.\n\n" +
        "• Anota de quién se recibió el dinero, quién lo entregó, monto, método y observaciones.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "ABRIR_INGRESO_CAJA",
      etiquetaAccionSistema: "Registrar Ingreso de Caja (F8)",
      ejecutarAccionAutomaticamente: true,
    };
  }

  if (
    /\b(?:hacer|haz|sacar|saca|ejecuta(?:r)?|realiza(?:r)?|abre|abrir)\s+(?:el\s+)?corte(?:\s+de\s+caja|\s+de\s+cuenta|\s+del\s+dia)?\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta:
        "🧮 ¡Listo! Te abrí el **Corte de Cuenta Animado (F8)** donde se suman los Ingresos, se restan los Egresos y puedes imprimir el comprobante del corte.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "ABRIR_CORTE_ANIMADO",
      etiquetaAccionSistema: "Abrir Corte de Cuenta Animado (F8)",
      ejecutarAccionAutomaticamente: true,
    };
  }

  // 5. Agregar nueva marca reconocida, abrir lista de precios, configuración, enlace móvil, finalizar día o limpiar carrito
  if (
    /\b(?:agrega(?:r)?|crea(?:r)?|nueva|dar\s+de\s+alta)\s+(?:una\s+)?marca\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta:
        "🏷️ ¡Listo! Te abrí la ventana para **Agregar una Marca Reconocida** en Inventario.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "ABRIR_NUEVA_MARCA",
      etiquetaAccionSistema: "Agregar Marca Reconocida",
      ejecutarAccionAutomaticamente: true,
    };
  }

  if (
    /\b(?:fusiona(?:r)?|unifica(?:r)?|junta(?:r)?|unir|hacer\s+(?:un\s+)?merge|merge)\s+(?:las\s+|de\s+)?notas?\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta:
        "🔀 ¡Listo! Te abrí la ventana para **Fusionar Notas de un Cliente (Merge)**.\n\n" +
        "• Selecciona al cliente, marca las 2 o más notas que deseas unir, elige qué folio conservar como principal y confirma el Merge.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "ABRIR_MERGE_NOTAS",
      etiquetaAccionSistema: "Abrir Fusión de Notas (Merge)",
      ejecutarAccionAutomaticamente: true,
    };
  }

  if (/\b(?:abre|abrir|ver|mostrar|imprime|imprimir)\s+(?:la\s+)?lista\s+de\s+precios\b/i.test(textoNorm)) {
    return {
      tipo: "MANUAL",
      respuesta:
        "📋 ¡Listo! Te abrí la **Lista Oficial de Precios** de Cimenta lista para consultar o imprimir.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "ABRIR_LISTA_PRECIOS",
      etiquetaAccionSistema: "Abrir Lista de Precios",
      ejecutarAccionAutomaticamente: true,
    };
  }

  if (
    /\b(?:abre|abrir|cambiar|editar)\s+(?:la\s+)?configuracion(?:\s+de\s+la\s+empresa)?\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta:
        "⚙️ ¡Listo! Te abrí la **Configuración de la Empresa** (nombre de la casa de materiales, RFC, dirección, teléfono y folio inicial).",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "ABRIR_CONFIGURACION",
      etiquetaAccionSistema: "Abrir Configuración de Empresa",
      ejecutarAccionAutomaticamente: true,
    };
  }

  if (
    /\b(?:abre|abrir|ver|mostrar)\s+(?:el\s+)?(?:enlace\s+movil|qr\s+movil|tunel|ngrok)\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta:
        "📱 ¡Listo! Te abrí el panel de **Enlace Móvil y Portal QR (`/comprobantes`)**.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "ABRIR_ENLACE_MOVIL",
      etiquetaAccionSistema: "Abrir Enlace Móvil",
      ejecutarAccionAutomaticamente: true,
    };
  }

  if (
    /\b(?:finaliza(?:r)?|cerrar|cierre\s+de)\s+(?:el\s+)?dia\b|\brespaldo\s+de\s+base\s+de\s+datos\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta:
        "🛡️ ¡Listo! Te abrí el asistente de **Finalizar Día y Respaldo de Base de Datos SQLite**.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "ABRIR_FINALIZAR_DIA",
      etiquetaAccionSistema: "Abrir Finalizar Día y Respaldo",
      ejecutarAccionAutomaticamente: true,
    };
  }

  if (
    /\b(?:limpia(?:r)?|vacia(?:r)?|borra(?:r)?)\s+(?:el\s+)?(?:carrito|nota\s+actual)\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta:
        "🧹 ¡Listo! Limpié las partidas del carrito de la nota actual.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "LIMPIAR_CARRITO",
      etiquetaAccionSistema: "Limpiar Carrito Actual",
      ejecutarAccionAutomaticamente: true,
    };
  }

  if (
    /\b(?:ir\s+a|ve\s+a|abre|abrir|cambia(?:r)?\s+a)\s+(?:el\s+)?inventario\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta: "📦 ¡Listo! Te cambié al módulo de **Inventario (F7)**.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "IR_A_INVENTARIO",
      etiquetaAccionSistema: "Ir a Inventario (F7)",
      ejecutarAccionAutomaticamente: true,
    };
  }

  if (
    /\b(?:ir\s+a|ve\s+a|abre|abrir|cambia(?:r)?\s+a)\s+(?:estado\s+de\s+cuenta|cortes?\s+de\s+caja)\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta:
        "📊 ¡Listo! Te cambié al módulo de **Estado de Cuenta y Corte de Caja (F8)**.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "IR_A_CORTES",
      etiquetaAccionSistema: "Ir a Estado de Cuenta y Corte (F8)",
      ejecutarAccionAutomaticamente: true,
    };
  }

  if (
    /\b(?:ir\s+a|ve\s+a|abre|abrir|cambia(?:r)?\s+a)\s+(?:punto\s+de\s+venta|mostrador)\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta: "🛒 ¡Listo! Te cambié al módulo de **Punto de Venta (F6)**.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "IR_A_POS",
      etiquetaAccionSistema: "Ir a Punto de Venta (F6)",
      ejecutarAccionAutomaticamente: true,
    };
  }

  return null;
}

/**
 * Calcula en tiempo real todas las métricas financieras de Caja y Corte (Hoy y Total Histórico)
 * exactamente con la misma fórmula que CorteCajaPanel.tsx.
 */
function calcularMetricasCajaTiempoReal(
  notas: NotaRemisionItem[],
  movimientosCaja: MovimientoCajaItem[]
) {
  const ahora = new Date();
  const hoyIso = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`;

  const esDeHoy = (fechaIso: string) => {
    const d = new Date(fechaIso);
    if (isNaN(d.getTime())) return false;
    const fIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return fIso === hoyIso;
  };

  const notasReales = notas.filter((n) => !esCotizacionNota(n));
  const notasHoy = notasReales.filter((n) => esDeHoy(n.fechaEmision));
  const movsCajaHoy = movimientosCaja.filter((m) => esDeHoy(m.fechaIso));

  const calcularSobreConjunto = (
    conjuntoNotas: NotaRemisionItem[],
    conjuntoMovs: MovimientoCajaItem[]
  ) => {
    let ventasCobradas = 0;
    let efectivoNotas = 0;
    let transferenciasNotas = 0;
    let tarjetaNotas = 0;
    let cuentasPorCobrar = 0;

    for (const n of conjuntoNotas) {
      const pagado =
        n.estatusPago === "PAGADO" ? n.total : n.montoPagado || 0;
      const pendiente = Math.max(0, n.total - pagado);
      ventasCobradas += pagado;
      cuentasPorCobrar += pendiente;

      if (n.abonos && n.abonos.length > 0) {
        let sumaAbonos = 0;
        for (const ab of n.abonos) {
          sumaAbonos += ab.monto;
          if (ab.metodoPago === "EFECTIVO") efectivoNotas += ab.monto;
          else if (ab.metodoPago === "TRANSFERENCIA")
            transferenciasNotas += ab.monto;
          else if (ab.metodoPago === "TARJETA") tarjetaNotas += ab.monto;
        }
        const rem = Math.max(0, pagado - sumaAbonos);
        if (rem > 0) {
          if (n.metodoPago === "EFECTIVO") efectivoNotas += rem;
          else if (n.metodoPago === "TRANSFERENCIA")
            transferenciasNotas += rem;
          else if (n.metodoPago === "TARJETA") tarjetaNotas += rem;
        }
      } else if (pagado > 0) {
        if (n.metodoPago === "EFECTIVO") efectivoNotas += pagado;
        else if (n.metodoPago === "TRANSFERENCIA")
          transferenciasNotas += pagado;
        else if (n.metodoPago === "TARJETA") tarjetaNotas += pagado;
      }
    }

    const ingresosExtra = conjuntoMovs
      .filter((m) => m.tipo === "INGRESO")
      .reduce((acc, m) => acc + m.monto, 0);
    const egresosExtra = conjuntoMovs
      .filter((m) => m.tipo === "EGRESO")
      .reduce((acc, m) => acc + m.monto, 0);
    const ingresosEfectivo = conjuntoMovs
      .filter((m) => m.tipo === "INGRESO" && m.metodoPago === "EFECTIVO")
      .reduce((acc, m) => acc + m.monto, 0);
    const egresosEfectivo = conjuntoMovs
      .filter((m) => m.tipo === "EGRESO" && m.metodoPago === "EFECTIVO")
      .reduce((acc, m) => acc + m.monto, 0);

    const efectivoEnCaja =
      efectivoNotas + ingresosEfectivo - egresosEfectivo;
    const totalIngresos = ventasCobradas + ingresosExtra;
    const totalEgresos = egresosExtra;
    const saldoNetoCorte = totalIngresos - totalEgresos;

    return {
      cantidadNotas: conjuntoNotas.length,
      ventasCobradas,
      efectivoNotas,
      efectivoEnCaja,
      transferenciasNotas,
      tarjetaNotas,
      cuentasPorCobrar,
      ingresosExtra,
      egresosExtra,
      totalIngresos,
      totalEgresos,
      saldoNetoCorte,
    };
  };

  return {
    hoy: calcularSobreConjunto(notasHoy, movsCajaHoy),
    total: calcularSobreConjunto(notasReales, movimientosCaja),
    notasHoy,
    movsCajaHoy,
  };
}

/**
 * Responde consultas en tiempo real sobre todas las tablas de la base de datos y funciones del software:
 * - Efectivo en caja, corte del día, ventas cobradas, ingresos y egresos registrados.
 * - Movimientos de inventario (entradas y salidas de material) y valor total del inventario.
 * - Marcas reconocidas/personalizadas y productos por marca.
 * - Cotizaciones, comprobantes SPEI/QR en revisión, entregas en ruta/patio y fotos de evidencia.
 * - Carrito activo en pantalla, configuración de la empresa, estadísticas de la BD y funciones completas.
 */
function responderConsultasBaseDatosTiempoReal(
  mensajeOriginal: string,
  textoNorm: string,
  ctx: ContextoBaseDatosTiempoReal
): RespuestaAgenteCimenta | null {
  const {
    productos,
    clientes,
    notas,
    movimientosInventario,
    movimientosCaja,
    marcasPersonalizadas,
    configEmpresa,
    estadoActivoApp,
  } = ctx;

  // 1. Consultas sobre Efectivo en Caja, Ventas del Día, Ingresos, Egresos, Movimientos de Caja o Corte en Tiempo Real
  if (
    /\b(cuanto\s+(?:efectivo|dinero)\s+hay|efectivo\s+en\s+caja|dinero\s+en\s+caja|como\s+va\s+el\s+corte|resumen\s+de(?:l)?\s+corte|corte\s+de\s+hoy|cuanto\s+llevamos\s+vendido|ventas\s+de\s+hoy|ingresos\s+de\s+(?:hoy|caja)|egresos\s+de\s+(?:hoy|caja)|gastos\s+de\s+(?:hoy|caja)|que\s+egresos|que\s+ingresos|movimientos\s+de\s+caja|bitacora\s+de\s+caja|cuanto\s+entro\s+por\s+transferencia|cuentas\s+por\s+cobrar|cartera\s+vencida|cuanto\s+nos\s+deben\s+en\s+total)\b/i.test(
      textoNorm
    )
  ) {
    const metricas = calcularMetricasCajaTiempoReal(notas, movimientosCaja);
    const { hoy, total } = metricas;

    // Si pregunta específicamente por la lista de movimientos de caja (ingresos/egresos)
    if (
      /\b(que\s+egresos|que\s+ingresos|movimientos\s+de\s+caja|bitacora\s+de\s+caja|gastos\s+de\s+(?:hoy|caja))\b/i.test(
        textoNorm
      )
    ) {
      if (movimientosCaja.length === 0) {
        return {
          tipo: "MANUAL",
          respuesta:
            "📭 Aún **no hay movimientos manuales de Ingreso ni Egreso** registrados en la bitácora de caja.\n\n" +
            `• **Efectivo actual en caja (Hoy):** $${hoy.efectivoEnCaja.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN\n` +
            `• **Efectivo acumulado histórico:** $${total.efectivoEnCaja.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN\n\n` +
            "Puedes registrar un Ingreso o Egreso desde **Estado de Cuenta y Corte (F8)** o con el botón de abajo.",
          items: [],
          clienteId: null,
          nombreCliente: null,
          direccionEntrega: null,
          metodoPagoSugerido: null,
          totalEstimado: 0,
          accionSistema: "ABRIR_EGRESO_CAJA",
          etiquetaAccionSistema: "Registrar Egreso en Caja (F8)",
          ejecutarAccionAutomaticamente: false,
        };
      }

      const listaMovs = movimientosCaja
        .slice(0, 10)
        .map((m) => {
          const fechaStr = new Date(m.fechaIso).toLocaleString("es-MX", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          });
          return (
            `• **${m.folioMovimiento}** [${m.tipo}] (${fechaStr}) — **$${m.monto.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN** (${m.metodoPago})\n` +
            `  ↳ *Acreditado a:* ${m.personaEmpresa} • *Entregó:* ${m.nombreQuienEntrego}${m.observaciones ? ` • *Detalle:* ${m.observaciones}` : ""}`
          );
        })
        .join("\n");

      return {
        tipo: "MANUAL",
        respuesta:
          `📒 **Movimientos de Caja en tiempo real (${movimientosCaja.length} registrados):**\n\n` +
          `${listaMovs}\n\n` +
          `💰 **Efectivo en Caja (Hoy):** $${hoy.efectivoEnCaja.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN • **Egresos Hoy:** -$${hoy.egresosExtra.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN`,
        items: [],
        clienteId: null,
        nombreCliente: null,
        direccionEntrega: null,
        metodoPagoSugerido: null,
        totalEstimado: 0,
        accionSistema: "ABRIR_HISTORIAL_CAJA",
        etiquetaAccionSistema: "Ver Bitácora de Movimientos de Caja (F8)",
        ejecutarAccionAutomaticamente: false,
      };
    }

    return {
      tipo: "MANUAL",
      respuesta:
        `💵 **Estado de Caja y Corte en Tiempo Real:**\n\n` +
        `**📌 Movimiento del Día (Hoy):**\n` +
        `• **Efectivo en Caja (Hoy):** **$${hoy.efectivoEnCaja.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN**\n` +
        `• **Ventas Cobradas (Hoy):** $${hoy.ventasCobradas.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN (${hoy.cantidadNotas} nota(s))\n` +
        `• **Transferencias SPEI (Hoy):** $${hoy.transferenciasNotas.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN\n` +
        `• **Ingresos Extra de Caja (Hoy):** +$${hoy.ingresosExtra.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN\n` +
        `• **Egresos de Caja (Hoy):** -$${hoy.egresosExtra.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN\n` +
        `• **Saldo Neto del Corte (Hoy):** **$${hoy.saldoNetoCorte.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN**\n\n` +
        `**📊 Acumulado General en Base de Datos:**\n` +
        `• **Ventas Cobradas Totales:** $${total.ventasCobradas.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN (${total.cantidadNotas} notas)\n` +
        `• **Efectivo en Caja Total:** $${total.efectivoEnCaja.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN\n` +
        `• **Cuentas por Cobrar (Crédito Pendiente):** **$${total.cuentasPorCobrar.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN**`,
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "ABRIR_CORTE_ANIMADO",
      etiquetaAccionSistema: "Hacer Corte de Cuenta Animado (F8)",
      ejecutarAccionAutomaticamente: false,
    };
  }

  // 2. Consultas sobre Bitácora de Movimientos de Inventario (Entradas y Salidas de Material) o Valor del Inventario
  if (
    /\b(que\s+entradas\s+de\s+material|que\s+salidas\s+de\s+material|movimientos\s+de\s+inventario|bitacora\s+de\s+inventario|historial\s+de\s+inventario|quien\s+recibio\s+material|quien\s+descargo\s+material|ultimas\s+entradas|ultimas\s+salidas|valor\s+de(?:l)?\s+inventario|cuanto\s+vale\s+(?:todo\s+)?(?:el|mi)\s+inventario)\b/i.test(
      textoNorm
    )
  ) {
    if (
      /\b(valor\s+de(?:l)?\s+inventario|cuanto\s+vale\s+(?:todo\s+)?(?:el|mi)\s+inventario)\b/i.test(
        textoNorm
      )
    ) {
      const valorVentaTotal = productos.reduce(
        (acc, p) => acc + p.stockActual * p.precioUnitario,
        0
      );
      const valorCostoTotal = productos.reduce(
        (acc, p) =>
          acc + p.stockActual * (p.costoUnitario || p.precioUnitario * 0.72),
        0
      );
      const bajosCount = productos.filter(
        (p) => p.stockActual <= p.stockMinimo
      ).length;

      return {
        tipo: "MANUAL",
        respuesta:
          `📦 **Valuación del Inventario en Tiempo Real (${productos.length} productos activos):**\n\n` +
          `• **Valor total a precio de venta:** **$${valorVentaTotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN**\n` +
          `• **Costo estimado de reposición:** $${valorCostoTotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN\n` +
          `• **Utilidad bruta proyectada:** $${(valorVentaTotal - valorCostoTotal).toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN\n` +
          `• **Productos en alerta de bajo stock:** ${bajosCount} producto(s)`,
        items: [],
        clienteId: null,
        nombreCliente: null,
        direccionEntrega: null,
        metodoPagoSugerido: null,
        totalEstimado: 0,
        accionSistema: "IR_A_INVENTARIO",
        etiquetaAccionSistema: "Abrir Inventario (F7)",
        ejecutarAccionAutomaticamente: false,
      };
    }

    if (movimientosInventario.length === 0) {
      return {
        tipo: "MANUAL",
        respuesta:
          "📭 Aún **no hay movimientos de Entrada o Salida de Material** registrados en la bitácora de inventario.\n\n" +
          "Puedes registrar una entrada o salida haciendo clic abajo o desde **Inventario (F7)**.",
        items: [],
        clienteId: null,
        nombreCliente: null,
        direccionEntrega: null,
        metodoPagoSugerido: null,
        totalEstimado: 0,
        accionSistema: "ABRIR_ENTRADA_INVENTARIO",
        etiquetaAccionSistema: "Registrar Entrada de Material (F7)",
        ejecutarAccionAutomaticamente: false,
      };
    }

    const listaInv = movimientosInventario
      .slice(0, 10)
      .map((m) => {
        const fechaStr = new Date(m.fechaIso).toLocaleString("es-MX", {
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        });
        return (
          `• **${m.folioMovimiento}** [${m.tipo}] (${fechaStr}) — **${m.cantidad} ${m.unidadEtiqueta}** de **${m.nombreProducto}** (${m.codigoProducto})\n` +
          `  ↳ *Proveedor/Empresa:* ${m.empresaProveedor} • *Recibió:* ${m.nombreQuienRecibio} • *Descargó:* ${m.nombreQuienDescargo} • *Stock resultante:* ${m.stockResultante} ${m.unidadPrincipalEtiqueta}` +
          (m.seRealizoPago && m.montoPago
            ? ` • *Pago:* $${m.montoPago.toLocaleString("es-MX", { minimumFractionDigits: 2 })} (${m.metodoPago})`
            : "")
        );
      })
      .join("\n");

    return {
      tipo: "MANUAL",
      respuesta:
        `🚚 **Movimientos de Inventario en Tiempo Real (${movimientosInventario.length} registrados):**\n\n` +
        `${listaInv}`,
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "ABRIR_HISTORIAL_INVENTARIO",
      etiquetaAccionSistema: "Ver Historial de Movimientos en Inventario",
      ejecutarAccionAutomaticamente: false,
    };
  }

  // 3. Consultas sobre Marcas Reconocidas / Personalizadas
  if (
    /\b(que\s+marcas|cuales\s+marcas|marcas\s+reconocidas|marcas\s+registradas|productos\s+de\s+la\s+marca|materiales\s+de\s+la\s+marca)\b/i.test(
      textoNorm
    )
  ) {
    const marcasTxt = marcasPersonalizadas
      .map((m) => {
        const kws = [m.nombre, m.palabraClave]
          .map((k) => normalizarTexto(k || ""))
          .filter(Boolean);
        const prodsMarca = productos.filter((p) => {
          const nomP = normalizarTexto(`${p.nombre} ${p.descripcion || ""}`);
          return kws.some((k) => nomP.includes(k));
        });
        return `• **${m.nombre}** (clave: \`${m.palabraClave}\`) — **${prodsMarca.length} producto(s)**: ${prodsMarca.map((p) => p.nombre).join(", ") || "Sin productos asociados aún"}`;
      })
      .join("\n");

    return {
      tipo: "MANUAL",
      respuesta:
        `🏷️ **Marcas Reconocidas en Inventario (${marcasPersonalizadas.length} registradas):**\n\n` +
        `${marcasTxt}\n\n` +
        `En **Inventario (F7)** puedes hacer clic sobre cualquiera de estas marcas para filtrar sus productos o agregar una nueva marca.`,
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "ABRIR_NUEVA_MARCA",
      etiquetaAccionSistema: "Agregar Nueva Marca en Inventario",
      ejecutarAccionAutomaticamente: false,
    };
  }

  // 4. Consultas sobre Cotizaciones, Comprobantes SPEI en Revisión, Entregas en Ruta/Patio o Evidencias Fotográficas
  if (
    /\b(que\s+cotizaciones|cuantas\s+cotizaciones|cotizaciones\s+registradas|comprobantes?\s+en\s+revision|pagos?\s+en\s+revision|pendientes?\s+de\s+revision|notas?\s+en\s+ruta|pedidos?\s+en\s+ruta|notas?\s+en\s+patio|pendientes?\s+de\s+entrega|notas?\s+con\s+(?:fotos?|evidencias?))\b/i.test(
      textoNorm
    )
  ) {
    if (/\b(cotizaciones)\b/i.test(textoNorm)) {
      const cotizaciones = notas.filter((n) => esCotizacionNota(n));
      if (cotizaciones.length === 0) {
        return {
          tipo: "MANUAL",
          respuesta:
            "📄 Actualmente **no hay cotizaciones (`COT-xxxx`) registradas** en la base de datos.",
          items: [],
          clienteId: null,
          nombreCliente: null,
          direccionEntrega: null,
          metodoPagoSugerido: null,
          totalEstimado: 0,
        };
      }
      const listaCot = cotizaciones
        .slice(0, 10)
        .map(
          (c) =>
            `• **${c.folio}** — **${c.nombreCliente}** — **$${c.total.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN**${c.fechaExpiracion ? ` (Expira: ${new Date(c.fechaExpiracion).toLocaleDateString("es-MX")})` : ""}`
        )
        .join("\n");
      return {
        tipo: "MANUAL",
        respuesta: `📄 **Cotizaciones registradas en base de datos (${cotizaciones.length}):**\n\n${listaCot}`,
        items: [],
        clienteId: null,
        nombreCliente: null,
        direccionEntrega: null,
        metodoPagoSugerido: null,
        totalEstimado: 0,
      };
    }

    if (/\b(revision|comprobantes?)\b/i.test(textoNorm)) {
      const enRevision = notas.filter(
        (n) => !esCotizacionNota(n) && n.estatusPago === "EN_REVISION"
      );
      if (enRevision.length === 0) {
        return {
          tipo: "MANUAL",
          respuesta:
            "✅ En este momento **no hay notas ni comprobantes SPEI pendientes de revisión (`EN_REVISION`)**.",
          items: [],
          clienteId: null,
          nombreCliente: null,
          direccionEntrega: null,
          metodoPagoSugerido: null,
          totalEstimado: 0,
        };
      }
      const listaRev = enRevision
        .map(
          (n) =>
            `• **${n.folio}** — **${n.nombreCliente}** — **$${n.total.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN** (${n.archivosAdjuntos.length} adjunto(s))`
        )
        .join("\n");
      return {
        tipo: "MANUAL",
        respuesta: `amber ⚠️ **Notas con comprobante SPEI en revisión (${enRevision.length}):**\n\n${listaRev}`,
        items: [],
        clienteId: null,
        nombreCliente: null,
        direccionEntrega: null,
        metodoPagoSugerido: null,
        totalEstimado: 0,
        accionSistema: "IR_A_CORTES",
        etiquetaAccionSistema: "Validar Pagos en Estado de Cuenta (F8)",
        ejecutarAccionAutomaticamente: false,
      };
    }

    if (/\b(en\s+ruta|en\s+patio|pendientes?\s+de\s+entrega)\b/i.test(textoNorm)) {
      const porEntregar = notas.filter(
        (n) =>
          !esCotizacionNota(n) &&
          (n.estatusEntrega === "EN_RUTA" || n.estatusEntrega === "EN_PATIO")
      );
      if (porEntregar.length === 0) {
        return {
          tipo: "MANUAL",
          respuesta:
            "✅ Todas las notas de remisión registradas figuran como **ENTREGADAS**.",
          items: [],
          clienteId: null,
          nombreCliente: null,
          direccionEntrega: null,
          metodoPagoSugerido: null,
          totalEstimado: 0,
        };
      }
      const listaEnt = porEntregar
        .slice(0, 10)
        .map(
          (n) =>
            `• **${n.folio}** [${n.estatusEntrega.replace("_", " ")}] — **${n.nombreCliente}** → *${n.direccionEntregaObra}*`
        )
        .join("\n");
      return {
        tipo: "MANUAL",
        respuesta: `🚚 **Notas en Patio o en Ruta de Entrega (${porEntregar.length}):**\n\n${listaEnt}`,
        items: [],
        clienteId: null,
        nombreCliente: null,
        direccionEntrega: null,
        metodoPagoSugerido: null,
        totalEstimado: 0,
      };
    }
  }

  // 5. Consultas sobre el Carrito / Nota Actual en Pantalla, Siguiente Folio, Datos de la Empresa o Resumen Completo de la Base de Datos y Funciones
  if (
    /\b(que\s+tengo\s+en\s+el\s+carrito|carrito\s+actual|nota\s+actual|que\s+hay\s+en\s+la\s+nota|cual\s+es\s+el\s+siguiente\s+folio|siguiente\s+folio|datos\s+de\s+la\s+empresa|rfc\s+de\s+la\s+empresa|como\s+se\s+llama\s+la\s+empresa|base\s+de\s+datos|estado\s+del\s+sistema|resumen\s+del\s+sistema|todas\s+las\s+funciones|funciones\s+del\s+software|que\s+funciones\s+tiene)\b/i.test(
      textoNorm
    )
  ) {
    if (
      /\b(carrito|nota\s+actual|siguiente\s+folio)\b/i.test(textoNorm) &&
      estadoActivoApp
    ) {
      const totalCarrito = estadoActivoApp.carrito.reduce(
        (acc, c) => acc + c.subtotal,
        0
      );
      const partidasCarrito =
        estadoActivoApp.carrito.length > 0
          ? estadoActivoApp.carrito
              .map(
                (c) =>
                  `• **${c.cantidad} ${c.unidadEtiqueta}** de ${c.nombreProducto} — **$${c.subtotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })}**`
              )
              .join("\n")
          : "• *(El carrito de la nota actual está vacío)*";

      return {
        tipo: "MANUAL",
        respuesta:
          `🛒 **Estado en Tiempo Real de la Nota Actual en Pantalla:**\n\n` +
          `• **Folio activo:** **${estadoActivoApp.siguienteFolio}** (${estadoActivoApp.modoCotizacion ? "Modo Cotización" : "Nota de Remisión"})\n` +
          `• **Cliente seleccionado:** ${estadoActivoApp.clienteSeleccionadoNombre}\n` +
          `• **Entrega en obra:** ${estadoActivoApp.direccionEntregaObra || "Entrega en Patio / Mostrador"}\n` +
          `• **Método de pago:** ${estadoActivoApp.metodoPagoActual} (${estadoActivoApp.estatusPagoActual})\n` +
          `• **Módulo abierto actualmente:** ${estadoActivoApp.vistaActiva}\n\n` +
          `**Partidas en el carrito (${estadoActivoApp.carrito.length}):**\n${partidasCarrito}\n\n` +
          `💰 **Total en carrito:** **$${totalCarrito.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN**`,
        items: [],
        clienteId: null,
        nombreCliente: null,
        direccionEntrega: null,
        metodoPagoSugerido: null,
        totalEstimado: 0,
      };
    }

    const metricas = calcularMetricasCajaTiempoReal(notas, movimientosCaja);
    const notasReales = notas.filter((n) => !esCotizacionNota(n));
    const cotizaciones = notas.filter((n) => esCotizacionNota(n));
    const bajos = productos.filter((p) => p.stockActual <= p.stockMinimo);

    return {
      tipo: "MANUAL",
      respuesta:
        `🗄️ **Lectura en Tiempo Real de la Base de Datos y Funciones de ${APP_CONFIG.nombreSoftware}:**\n\n` +
        `**1. Empresa Configurada:**\n` +
        `• **Nombre:** ${configEmpresa.nombreEmpresa} (${configEmpresa.esloganEmpresa || configEmpresa.giroEmpresa})\n` +
        `• **RFC:** ${configEmpresa.rfc} • **Tel:** ${configEmpresa.telefono} • **Dirección:** ${configEmpresa.direccion}\n` +
        `• **Siguiente Folio en Mostrador:** **${estadoActivoApp?.siguienteFolio || `NR-${configEmpresa.folioInicialNota}`}**\n\n` +
        `**2. Estado de la Base de Datos SQLite en Vivo:**\n` +
        `• **Productos en Catálogo:** **${productos.length}** (${bajos.length} en alerta de bajo stock)\n` +
        `• **Marcas Reconocidas:** **${marcasPersonalizadas.length}** marcas activas\n` +
        `• **Clientes Registrados:** **${clientes.length}** clientes\n` +
        `• **Notas de Remisión:** **${notasReales.length}** emitidas • **Cotizaciones:** **${cotizaciones.length}**\n` +
        `• **Movimientos de Inventario:** **${movimientosInventario.length}** (Entradas/Salidas)\n` +
        `• **Movimientos de Caja:** **${movimientosCaja.length}** (Ingresos/Egresos)\n` +
        `• **Efectivo en Caja (Hoy):** **$${metricas.hoy.efectivoEnCaja.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN** • **Cuentas por Cobrar:** **$${metricas.total.cuentasPorCobrar.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN**\n\n` +
        `**3. Funciones que puedo ejecutar o consultar por ti en el chat:**\n` +
        `• **Armar pedidos en una o varias partes** y asignarlos a cualquier cliente.\n` +
        `• **Consultar cualquier folio (` +
        "`NR-xxxx` / `COT-xxxx`" +
        `), adeudos de clientes, efectivo en caja, corte del día, entradas/salidas de material y bajo stock.**\n` +
        `• **Abrir cualquier función del software** con solo pedírmelo: *"agrega un nuevo producto"*, *"agrega un nuevo cliente"*, *"hacer corte de caja"*, *"registra un egreso"*, *"registra un ingreso"*, *"entrada de material"*, *"salida de material"*, *"abre lista de precios"*, *"abre configuración"* o *"finalizar día"*.`,
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
    };
  }

  return null;
}

function procesarConMotorLocal(
  mensaje: string,
  ctx: ContextoBaseDatosTiempoReal,
  ultimoPedido?: ContextoUltimoPedidoChat | null
): RespuestaAgenteCimenta {
  const { productos, clientes, notas } = ctx;
  const textoNorm = normalizarTexto(mensaje);

  // 0. Verificar si el usuario pide ejecutar o abrir una función del software ("agrega un nuevo producto", "agrega u nnuevo cliente", "hacer corte", "registra un egreso", etc.)
  const accionDetectada = detectarAccionOModalDeSistema(textoNorm);
  if (accionDetectada) {
    return accionDetectada;
  }

  // 0.5 Verificar si es una consulta en tiempo real de Caja, Corte, Movimientos de Inventario, Marcas, Cotizaciones, Carrito Actual o Resumen de Base de Datos
  const respuestaTiempoReal = responderConsultasBaseDatosTiempoReal(
    mensaje,
    textoNorm,
    ctx
  );
  if (respuestaTiempoReal) {
    return respuestaTiempoReal;
  }

  // 1. Verificar si es una consulta sobre un Folio, Nota de Remisión o notas/adeudo de un cliente (ej. "de que cliente es la nota con el folio NR1055", "que notas son del cliente alejandra montes lopez", "cuantop debe alejandra montes Lopez")
  const respuestaNota = responderConsultaNotasOFolios(
    mensaje,
    textoNorm,
    notas,
    clientes
  );
  if (respuestaNota) {
    return {
      tipo: "MANUAL",
      respuesta: respuestaNota,
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
    };
  }

  // 1.5 Verificar si pregunta explícitamente si existe o está registrado un cliente por nombre (ej. "existe algun cliente con nombre Jazmin Sanchez", "existe el cliente arturo montes")
  const preguntaExistenciaCliente =
    /\b(existe\s+(?:algun\s+|el\s+|la\s+)?cliente|hay\s+algun\s+cliente|cliente\s+con\s+(?:el\s+)?nombre|cliente\s+llamad[oa]|esta\s+registrad[oa]\s+(?:el\s+cliente|la\s+clienta)?|tienes\s+registrad[oa]\s+(?:al\s+cliente|a)?|busca(?:r)?\s+(?:al\s+|el\s+)?cliente)\b/i.test(
      textoNorm
    );

  if (preguntaExistenciaCliente) {
    const cliBuscado = buscarMejorClienteEnTexto(textoNorm, clientes);
    if (cliBuscado) {
      const credito = calcularEstadoCreditoCliente(cliBuscado, notas);
      const notasCli = notas.filter(
        (n) =>
          !esCotizacionNota(n) &&
          (n.clienteId === cliBuscado.id ||
            normalizarTexto(n.nombreCliente) ===
              normalizarTexto(cliBuscado.nombre))
      );
      const foliosCli =
        notasCli.length > 0
          ? notasCli
              .slice(0, 5)
              .map(
                (n) =>
                  `**${n.folio}** ($${n.total.toLocaleString("es-MX")} • ${n.estatusPago})`
              )
              .join(", ")
          : "Sin notas registradas aún";

      return {
        tipo: "MANUAL",
        respuesta:
          `✅ Sí, el cliente **${cliBuscado.nombre}** (${cliBuscado.codigoCliente}) **sí está registrado**:\n\n` +
          `• **Dirección de obra:** ${cliBuscado.direccionObraDefault || "Entrega en Patio"}\n` +
          `• **Teléfono:** ${cliBuscado.telefono || "Sin teléfono"}\n` +
          `• **Crédito autorizado:** $${cliBuscado.limiteCredito.toLocaleString("es-MX")} MXN • **Saldo pendiente:** $${credito.saldoPendienteActual.toLocaleString("es-MX")} MXN\n` +
          `• **Notas del cliente (${notasCli.length}):** ${foliosCli}\n\n` +
          `Si quieres armarle un pedido dime los materiales (ej. *"5 bultos de cemento y 1 tonelada de varilla para ${cliBuscado.nombre.split(" ")[0]}"*).`,
        items: [],
        clienteId: cliBuscado.id,
        nombreCliente: cliBuscado.nombre,
        direccionEntrega: cliBuscado.direccionObraDefault || null,
        metodoPagoSugerido: null,
        totalEstimado: 0,
      };
    }

    const matchNombreNoEncontrado = mensaje.match(
      /(?:con\s+(?:el\s+)?nombre(?:\s+de)?|llamad[oa]|existe\s+(?:algun\s+|el\s+|la\s+)?cliente|busca(?:r)?\s+(?:al\s+|el\s+)?cliente|registrad[oa]\s+(?:el\s+cliente\s+|a\s+)?)\s+([^?¿!¡.,;]+)/i
    );
    const nombreConsultado = (matchNombreNoEncontrado?.[1] || "")
      .trim()
      .replace(
        /^(?:con\s+(?:el\s+)?nombre(?:\s+de)?|de\s+nombre|llamad[oa])\s+/i,
        ""
      )
      .trim();

    return {
      tipo: "MANUAL",
      respuesta:
        `❌ No, **no existe ningún cliente registrado**${nombreConsultado ? ` con el nombre **"${nombreConsultado}"**` : " con ese nombre"} en el directorio actual.\n\n` +
        `Si deseas darlo de alta ahora mismo, haz clic en el botón de abajo o presiona **F3**.`,
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "ABRIR_MODAL_CLIENTE",
      etiquetaAccionSistema: "Dar de Alta Nuevo Cliente (F3)",
      ejecutarAccionAutomaticamente: false,
    };
  }

  // 2. Si pregunta por stock bajo / productos por reabastecer / alertas de inventario
  if (
    /\b(stock\s*bajo|bajo\s*stock|poco\s*stock|stock\s*minimo|minimo\s*de\s*stock|reabastecer|rebastecer|resurtir|surtir|por\s*agotarse|agotados?|sin\s*stock|alertas?\s*de\s*stock|que\s+(?:productos?|materiales?)\s+(?:tengo\s+que|hay\s+que|faltan?\s+por|ocupo)\s+re?abastecer)\b/i.test(
      textoNorm
    )
  ) {
    const bajos = productos.filter((p) => p.stockActual <= p.stockMinimo);
    if (bajos.length === 0) {
      return {
        tipo: "MANUAL",
        respuesta:
          "✅ Todos los productos del inventario están por encima de su stock mínimo. No tienes materiales pendientes por reabastecer en este momento.",
        items: [],
        clienteId: null,
        nombreCliente: null,
        direccionEntrega: null,
        metodoPagoSugerido: null,
        totalEstimado: 0,
      };
    }
    const listaBajos = bajos
      .map(
        (p) =>
          `• **${p.nombre}** (${p.codigo}): quedan **${p.stockActual} ${p.unidadEtiqueta}** (mínimo recomendado: **${p.stockMinimo} ${p.unidadEtiqueta}**)`
      )
      .join("\n");
    return {
      tipo: "MANUAL",
      respuesta:
        `⚠️ **Materiales en bajo stock / por reabastecer (${bajos.length}):**\n\n` +
        `${listaBajos}\n\n` +
        `Puedes registrar la llegada de cualquiera de ellos en **Inventario (F7)** con el botón verde **Entrada de Material**.`,
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
      accionSistema: "ABRIR_ENTRADA_INVENTARIO",
      etiquetaAccionSistema: "Registrar Entrada de Material (F7)",
      ejecutarAccionAutomaticamente: false,
    };
  }

  // 3. Intentar detectar un pedido o continuación de pedido ("y una tonelada de varilla de 3/8", "para el cliente arturo montes lopez")
  const {
    items: itemsDetectados,
    clienteDetectado,
    direccionDetectada,
    metodoPagoDetectado,
  } = extraerPedidosDeTextoLocal(mensaje, productos, clientes);

  const esConsultaInformativa =
    /\b(que|cual|cuales|cuanto|cuantos|cuantas|como|donde|quien|quienes|notas?|folios?|remision|debe|deuda|saldo|historial|tiene|tengo|hay|stock|bajo|rebastecer|reabastecer|precio|cuesta|vale)\b/i.test(
      textoNorm
    );

  const esContinuacionDePedido =
    Boolean(ultimoPedido && ultimoPedido.items.length > 0) &&
    ((itemsDetectados.length > 0 &&
      /^\s*(?:y\b|e\b|mas\b|tambien\b|ademas\b|agrega\b|agregale\b|ponle\b|suma\b|sumale\b|falta\b|con\b|\+)/i.test(
        textoNorm
      )) ||
      (itemsDetectados.length === 0 &&
        !esConsultaInformativa &&
        Boolean(clienteDetectado || direccionDetectada || metodoPagoDetectado) &&
        /\b(para|cliente|entregar|enviar|obra|credito|efectivo|transferencia)\b/i.test(
          textoNorm
        )));

  if (itemsDetectados.length > 0 || esContinuacionDePedido) {
    const itemsFinales =
      esContinuacionDePedido && ultimoPedido
        ? combinarItemsConUltimoPedido(
            ultimoPedido.items,
            itemsDetectados,
            productos
          )
        : itemsDetectados;

    if (itemsFinales.length > 0) {
      const clienteIdFinal =
        clienteDetectado?.id ||
        (esContinuacionDePedido ? ultimoPedido?.clienteId || null : null);
      const nombreClienteFinal =
        clienteDetectado?.nombre ||
        (esContinuacionDePedido ? ultimoPedido?.nombreCliente || null : null);
      const direccionFinal =
        direccionDetectada ||
        (esContinuacionDePedido
          ? ultimoPedido?.direccionEntrega || null
          : null);
      const metodoPagoFinal =
        metodoPagoDetectado ||
        (esContinuacionDePedido
          ? ultimoPedido?.metodoPagoSugerido || null
          : null);

      const totalEstimado = Number(
        itemsFinales.reduce((acc, i) => acc + i.subtotal, 0).toFixed(2)
      );
      const resumenPartidas = itemsFinales
        .map(
          (i) =>
            `• **${i.cantidad} ${i.unidadEtiqueta}** de ${i.nombreProducto} — **$${i.subtotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })}**`
        )
        .join("\n");

      const infoCliente = nombreClienteFinal
        ? `\n👤 **Cliente:** ${nombreClienteFinal}`
        : "";
      const infoObra = direccionFinal
        ? `\n📍 **Entrega:** ${direccionFinal}`
        : "";
      const infoPago = metodoPagoFinal
        ? `\n💳 **Pago:** ${metodoPagoFinal}`
        : "";

      const encabezado =
        esContinuacionDePedido && ultimoPedido && itemsDetectados.length > 0
          ? `¡Listo! Agregué lo nuevo al pedido que estábamos armando (**${itemsFinales.length} partida(s)** en total):`
          : esContinuacionDePedido &&
              ultimoPedido &&
              itemsDetectados.length === 0 &&
              clienteDetectado
            ? `¡Listo! Asigné el pedido al cliente **${clienteDetectado.nombre}** (**${itemsFinales.length} partida(s)** en total):`
            : `¡Listo! Aquí tienes el pedido preparado:`;

      return {
        tipo: "PEDIDO",
        respuesta:
          `${encabezado}\n\n` +
          `${resumenPartidas}${infoCliente}${infoObra}${infoPago}\n\n` +
          `💰 **Total:** $${totalEstimado.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN.\n` +
          `Puedes seguir agregando cosas (ej. *"y 2 bultos de mortero"*) o darle clic abajo para cargarlo a la nota.`,
        items: itemsFinales,
        clienteId: clienteIdFinal,
        nombreCliente: nombreClienteFinal,
        direccionEntrega: direccionFinal,
        metodoPagoSugerido: metodoPagoFinal,
        totalEstimado,
      };
    }
  }

  // 4. Verificar si pregunta sobre algún tema del manual o funciones del sistema
  const respuestaManual = responderManualInteractivo(textoNorm);
  if (respuestaManual) {
    return {
      tipo: "MANUAL",
      respuesta: respuestaManual,
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
    };
  }

  // 5. Verificar si menciona algún producto del catálogo (precios, unidades y stock)
  const productosMencionados = productos.filter((p) => {
    const match = evaluarMejorProductoEnSegmento(textoNorm, [p]);
    return match !== null;
  });

  if (
    productosMencionados.length > 0 ||
    /\b(precios?|cuanto cuesta|cuanto vale|a como|en cuanto|stock|existencias?|tienes|hay|catalogo|materiales|productos|inventario|lista)\b/i.test(
      textoNorm
    )
  ) {
    const listaMostrar =
      productosMencionados.length > 0
        ? productosMencionados
        : productos.slice(0, 8);

    const listadoTexto = listaMostrar
      .map((p) => {
        const unidadesTxt = obtenerUnidadesProducto(p)
          .map(
            (u) =>
              `${u.unidadEtiqueta}: **$${u.precioUnitario.toLocaleString("es-MX")}**`
          )
          .join(" | ");
        return `• **${p.nombre}** (${p.codigo}) — ${unidadesTxt} • Stock: **${p.stockActual} ${p.unidadEtiqueta}**`;
      })
      .join("\n");

    const ejemploProd = listaMostrar[0];
    return {
      tipo: "MANUAL",
      respuesta:
        productosMencionados.length > 0
          ? `📦 **Precio y existencias:**\n${listadoTexto}\n\nPara agregarlo a la nota dime la cantidad, por ejemplo: *"3 ${ejemploProd.unidadEtiqueta} de ${ejemploProd.nombre.split(" ")[0].toLowerCase()}"*.`
          : `📦 **Materiales en catálogo (${productos.length} registrados):**\n${listadoTexto}\n\nDime qué materiales y cantidades ocupas y te armo el pedido enseguida.`,
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
    };
  }

  // 6. Si menciona a un cliente registrado o pregunta por las notas/saldo de un cliente
  if (
    clienteDetectado ||
    /\b(clientes?|constructoras?|directorio)\b/i.test(textoNorm)
  ) {
    if (clienteDetectado) {
      const credito = calcularEstadoCreditoCliente(clienteDetectado, notas);
      const notasCli = notas.filter(
        (n) =>
          !esCotizacionNota(n) &&
          (n.clienteId === clienteDetectado.id ||
            normalizarTexto(n.nombreCliente) ===
              normalizarTexto(clienteDetectado.nombre))
      );
      const foliosCli =
        notasCli.length > 0
          ? notasCli
              .slice(0, 5)
              .map(
                (n) =>
                  `**${n.folio}** ($${n.total.toLocaleString("es-MX")} • ${n.estatusPago})`
              )
              .join(", ")
          : "Sin notas registradas aún";

      return {
        tipo: "MANUAL",
        respuesta:
          `👤 **${clienteDetectado.nombre}** (${clienteDetectado.codigoCliente})\n` +
          `• **Dirección de obra:** ${clienteDetectado.direccionObraDefault || "Entrega en Patio"}\n` +
          `• **Teléfono:** ${clienteDetectado.telefono || "Sin teléfono"}\n` +
          `• **Crédito autorizado:** $${clienteDetectado.limiteCredito.toLocaleString("es-MX")} MXN • **Saldo pendiente:** $${credito.saldoPendienteActual.toLocaleString("es-MX")} MXN\n` +
          `• **Notas del cliente (${notasCli.length}):** ${foliosCli}\n\n` +
          `Si quieres armarle un pedido dime los materiales (ej. *"5 bultos de cemento y 1 tonelada de varilla para ${clienteDetectado.nombre.split(" ")[0]}"*).`,
        items: [],
        clienteId: clienteDetectado.id,
        nombreCliente: clienteDetectado.nombre,
        direccionEntrega: clienteDetectado.direccionObraDefault || null,
        metodoPagoSugerido: null,
        totalEstimado: 0,
      };
    }

    const resumenClientes = clientes
      .slice(0, 8)
      .map(
        (c) =>
          `• **${c.nombre}** (${c.codigoCliente}) — ${c.direccionObraDefault || "Mostrador"}`
      )
      .join("\n");

    return {
      tipo: "MANUAL",
      respuesta:
        `👥 **Clientes registrados (${clientes.length}):**\n${resumenClientes}\n\n` +
        `Puedes preguntarme por cualquiera de ellos (ej. *"cuánto debe Constructora del Valle"*) o presionar **F3** para agregar uno nuevo.`,
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
    };
  }

  // 7. Conversación natural: "¿cómo estás?", "¿quién eres?", saludos, agradecimientos
  if (/\b(como estas|como andas|que tal estas|todo bien)\b/i.test(textoNorm)) {
    return {
      tipo: "MANUAL",
      respuesta:
        "¡Todo excelente y listo en mostrador! ¿Qué te ayudo a buscar o a preparar hoy? Puedes dictarme un pedido, preguntarme de quién es alguna nota (ej. `NR-1042`) o checar precios y existencias.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
    };
  }

  if (/\b(quien eres|que eres|que haces|para que sirves|que puedes hacer)\b/i.test(textoNorm)) {
    return {
      tipo: "MANUAL",
      respuesta:
        `Soy tu asistente de mostrador en **${APP_CONFIG.nombreSoftware}**. Puedo:\n` +
        "• **Armar pedidos al instante** aunque los escribas rápido o en partes (ej. *\"1 tonelada de varilla de 3/8 y 5 bultos de cemento\"*, y luego *\"y 2 metros de arena\"*).\n" +
        "• **Buscar notas y folios** (ej. *\"de qué cliente es la nota NR-1042\"* o *\"notas pendientes\"*).\n" +
        "• **Checar precios, stock y saldos de clientes**.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
    };
  }

  if (
    /\b(hola|buenos dias|buenas tardes|buenas noches|buen dia|que tal|que onda|saludos|hey|oye)\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta:
        "¡Hola! Dime qué necesitas: armar un pedido, consultar un folio de nota, ver precios/stock o cualquier duda de Cimenta.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
    };
  }

  if (
    /\b(gracias|perfecto|excelente|listo|ok|vale|sale|muy bien|genial)\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta:
        "¡Con gusto! Aquí estoy al pendiente para lo que se ofrezca en mostrador.",
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
    };
  }

  // 8. Peticiones de abrir apps o sitios externos (ej. "abre instagram", "abre youtube")
  if (
    /\b(abre|abrir|entra a|metete a|pon)\b.*\b(instagram|facebook|youtube|tiktok|whatsapp|spotify|netflix|google|internet|juego)\b/i.test(
      textoNorm
    ) ||
    /\b(instagram|facebook|tiktok|netflix|chiste|receta|horoscopo|futbol)\b/i.test(
      textoNorm
    )
  ) {
    return {
      tipo: "MANUAL",
      respuesta:
        `No puedo abrir aplicaciones externas ni redes sociales desde aquí, ya que estoy conectado directamente al punto de venta e inventario de **${APP_CONFIG.nombreSoftware}**. Pero cualquier pedido, consulta de folio (ej. \`NR-1042\`), precio o stock que necesites te lo resuelvo al instante.`,
      items: [],
      clienteId: null,
      nombreCliente: null,
      direccionEntrega: null,
      metodoPagoSugerido: null,
      totalEstimado: 0,
    };
  }

  // 9. Respuesta conversacional cuando no reconoció un material específico
  return {
    tipo: "MANUAL",
    respuesta:
      `No encontré ese material o dato en el catálogo actual. Puedes decirme por ejemplo:\n` +
      `• *"1 tonelada de varilla de 3/8 y 5 bultos de cemento"*\n` +
      `• *"de qué cliente es la nota NR-1042"*\n` +
      `• *"a cómo está el cemento"* o *"qué productos tienen stock bajo"*`,
    items: [],
    clienteId: null,
    nombreCliente: null,
    direccionEntrega: null,
    metodoPagoSugerido: null,
    totalEstimado: 0,
  };
}

function construirSystemInstruction(
  ctx: ContextoBaseDatosTiempoReal,
  ultimoPedido?: ContextoUltimoPedidoChat | null
): string {
  const {
    productos,
    clientes,
    notas,
    movimientosInventario,
    movimientosCaja,
    marcasPersonalizadas,
    configEmpresa,
    estadoActivoApp,
  } = ctx;

  const metricasCaja = calcularMetricasCajaTiempoReal(notas, movimientosCaja);

  const catalogoResumen = productos
    .map((p) => {
      const unidades = obtenerUnidadesProducto(p)
        .map((u) => `${u.unidadEtiqueta}: $${u.precioUnitario} MXN`)
        .join(" | ");
      return `- ID: "${p.id}" | Código: ${p.codigo} | Nombre: "${p.nombre}" | Categoría: ${p.categoria} | Unidades y Precios: [${unidades}] | Stock actual: ${p.stockActual} ${p.unidadEtiqueta} (Mín: ${p.stockMinimo})`;
    })
    .join("\n");

  const clientesResumen = clientes
    .map((c) => {
      const cred = calcularEstadoCreditoCliente(c, notas);
      return `- ID: "${c.id}" | Código: ${c.codigoCliente} | Nombre: "${c.nombre}" | Obra default: "${c.direccionObraDefault || "Entrega en Patio"}" | Tel: ${c.telefono || "S/N"} | Límite crédito: $${c.limiteCredito} | Saldo pendiente real: $${cred.saldoPendienteActual}`;
    })
    .join("\n");

  const notasResumen = notas
    .slice(0, 35)
    .map(
      (n) =>
        `- Folio: "${n.folio}" | Cliente: "${n.nombreCliente}" | Total: $${n.total} | Pagado: $${n.estatusPago === "PAGADO" ? n.total : n.montoPagado || 0} | Pago: ${n.estatusPago} (${n.metodoPago}) | Entrega: ${n.estatusEntrega} en "${n.direccionEntregaObra}" | Partidas: ${n.detalles.map((d) => `${d.cantidad} ${d.unidadEtiqueta} ${d.nombreProducto}`).join(", ")}`
    )
    .join("\n");

  const movsInvResumen =
    movimientosInventario.length > 0
      ? movimientosInventario
          .slice(0, 15)
          .map(
            (m) =>
              `- ${m.folioMovimiento} [${m.tipo}] ${m.cantidad} ${m.unidadEtiqueta} de ${m.nombreProducto} | Proveedor: ${m.empresaProveedor} | Recibió: ${m.nombreQuienRecibio} | Descargó: ${m.nombreQuienDescargo}`
          )
          .join("\n")
      : "Sin movimientos de inventario registrados aún.";

  const movsCajaResumen =
    movimientosCaja.length > 0
      ? movimientosCaja
          .slice(0, 15)
          .map(
            (m) =>
              `- ${m.folioMovimiento} [${m.tipo}] $${m.monto} (${m.metodoPago}) | Acreditado: ${m.personaEmpresa} | Entregó: ${m.nombreQuienEntrego} | Obs: ${m.observaciones || "S/N"}`
          )
          .join("\n")
      : "Sin ingresos/egresos manuales registrados aún.";

  const marcasResumen = marcasPersonalizadas
    .map((m) => `${m.nombre} (${m.palabraClave})`)
    .join(", ");

  const estadoPantallaResumen = estadoActivoApp
    ? `Módulo abierto: ${estadoActivoApp.vistaActiva} | Siguiente folio: ${estadoActivoApp.siguienteFolio} | Cliente en pantalla: ${estadoActivoApp.clienteSeleccionadoNombre} | Partidas en carrito actual: ${estadoActivoApp.carrito.length}`
    : "No especificado";

  const contextoPedidoPrevio =
    ultimoPedido && ultimoPedido.items.length > 0
      ? `\nPEDIDO EN CURSO EN LA CONVERSACIÓN (Si el usuario dice "y agrega...", "y una tonelada de...", "para el cliente X", combina o actualiza este pedido):\n${JSON.stringify(ultimoPedido)}`
      : "";

  return `
Eres el asistente conversacional con acceso en TIEMPO REAL a toda la base de datos SQLite y a todas las funciones de "${APP_CONFIG.nombreSoftware}" (${configEmpresa.nombreEmpresa} - ${configEmpresa.esloganEmpresa || configEmpresa.giroEmpresa}, RFC: ${configEmpresa.rfc}).
Habla con naturalidad, calidez y fluidez, como un compañero experto en mostrador.

ESTADO DE CAJA Y CORTE EN TIEMPO REAL:
- Efectivo en Caja Hoy: $${metricasCaja.hoy.efectivoEnCaja} MXN
- Ventas Cobradas Hoy: $${metricasCaja.hoy.ventasCobradas} MXN (${metricasCaja.hoy.cantidadNotas} notas)
- Ingresos Extra Hoy: $${metricasCaja.hoy.ingresosExtra} MXN | Egresos Hoy: $${metricasCaja.hoy.egresosExtra} MXN
- Saldo Neto Corte Hoy: $${metricasCaja.hoy.saldoNetoCorte} MXN
- Cuentas por Cobrar Totales: $${metricasCaja.total.cuentasPorCobrar} MXN

ESTADO ACTUAL EN PANTALLA:
${estadoPantallaResumen}

MARCAS RECONOCIDAS EN INVENTARIO:
${marcasResumen}

CATÁLOGO ACTUAL DE MATERIALES (${productos.length}):
${catalogoResumen}

CLIENTES REGISTRADOS (${clientes.length}):
${clientesResumen}

NOTAS DE REMISIÓN Y COTIZACIONES REGISTRADAS (${notas.length}):
${notasResumen}

MOVIMIENTOS DE INVENTARIO (ENTRADAS/SALIDAS):
${movsInvResumen}

MOVIMIENTOS DE CAJA (INGRESOS/EGRESOS):
${movsCajaResumen}
${contextoPedidoPrevio}

${MANUAL_CIMENTA_CONOCIMIENTO}

FORMATO DE RESPUESTA OBLIGATORIO (JSON PURO):
{
  "tipo": "PEDIDO" | "MANUAL",
  "respuesta": "Respuesta natural y clara para el usuario",
  "items": [],
  "clienteId": null,
  "nombreCliente": null,
  "direccionEntrega": null,
  "metodoPagoSugerido": null,
  "totalEstimado": 0,
  "accionSistema": null,
  "etiquetaAccionSistema": null,
  "ejecutarAccionAutomaticamente": false
}
`.trim();
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const mensaje: string = String(body.mensaje || "").trim();
    const audioBase64: string | undefined =
      typeof body.audioBase64 === "string" ? body.audioBase64 : undefined;
    const audioMimeType: string =
      typeof body.audioMimeType === "string"
        ? body.audioMimeType
        : "audio/webm";
    const ultimoPedido: ContextoUltimoPedidoChat | null =
      body.ultimoPedido && typeof body.ultimoPedido === "object"
        ? (body.ultimoPedido as ContextoUltimoPedidoChat)
        : null;

    if (!mensaje && !audioBase64) {
      return NextResponse.json(
        {
          tipo: "MANUAL",
          respuesta:
            "Dime qué materiales necesitas cargar a la nota o qué consulta de la base de datos o función del software necesitas.",
          items: [],
          clienteId: null,
          nombreCliente: null,
          direccionEntrega: null,
          metodoPagoSugerido: null,
          totalEstimado: 0,
        } satisfies RespuestaAgenteCimenta,
        { status: 200 }
      );
    }

    // Cargar en tiempo real la base de datos SQLite (Prisma) + archivos de disco + estado activo del cliente
    const ctxTiempoReal = await cargarBaseDatosTiempoReal(body);

    // Resolver determinísticamente pedidos, acciones del sistema y consultas de base de datos en tiempo real
    if (mensaje && !audioBase64) {
      const textoNormMsg = normalizarTexto(mensaje);
      const resultadoLocal = procesarConMotorLocal(
        mensaje,
        ctxTiempoReal,
        ultimoPedido
      );
      const esConsultaBajoStock =
        /\b(stock\s*bajo|bajo\s*stock|poco\s*stock|stock\s*minimo|minimo\s*de\s*stock|reabastecer|rebastecer|resurtir|surtir|por\s*agotarse|agotados?|sin\s*stock|alertas?\s*de\s*stock)\b/i.test(
          textoNormMsg
        );
      const esConsultaExistenciaCliente =
        /\b(existe\s+(?:algun\s+|el\s+|la\s+)?cliente|hay\s+algun\s+cliente|cliente\s+con\s+(?:el\s+)?nombre|cliente\s+llamad[oa]|esta\s+registrad[oa]|tienes\s+registrad[oa]|busca(?:r)?\s+(?:al\s+|el\s+)?cliente)\b/i.test(
          textoNormMsg
        );
      if (
        resultadoLocal.tipo === "PEDIDO" ||
        Boolean(resultadoLocal.accionSistema) ||
        esConsultaBajoStock ||
        esConsultaExistenciaCliente ||
        responderConsultasBaseDatosTiempoReal(
          mensaje,
          textoNormMsg,
          ctxTiempoReal
        ) !== null ||
        responderConsultaNotasOFolios(
          mensaje,
          textoNormMsg,
          ctxTiempoReal.notas,
          ctxTiempoReal.clientes
        ) !== null
      ) {
        return NextResponse.json(resultadoLocal, { status: 200 });
      }
    }

    const apiKey =
      process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;

    if (apiKey) {
      try {
        const systemInstruction = construirSystemInstruction(
          ctxTiempoReal,
          ultimoPedido
        );

        const userParts: Record<string, unknown>[] = [];
        if (audioBase64) {
          userParts.push({
            inlineData: {
              mimeType: audioMimeType,
              data: audioBase64,
            },
          });
          userParts.push({
            text:
              mensaje ||
              "Transcribe e interpreta este audio del usuario y responde en el formato JSON indicado.",
          });
        } else {
          userParts.push({ text: mensaje });
        }

        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
            apiKey
          )}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: {
                parts: [{ text: systemInstruction }],
              },
              contents: [
                {
                  role: "user",
                  parts: userParts,
                },
              ],
              generationConfig: {
                temperature: 0.2,
                responseMimeType: "application/json",
              },
            }),
          }
        );

        if (geminiRes.ok) {
          const data = await geminiRes.json();
          const rawText =
            data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          if (rawText) {
            const parsed = JSON.parse(rawText) as RespuestaAgenteCimenta;
            return NextResponse.json(parsed, { status: 200 });
          }
        }
      } catch {
        // Fallback al motor conversacional local en tiempo real
      }
    }

    const resultadoFallback = procesarConMotorLocal(
      mensaje || "hola",
      ctxTiempoReal,
      ultimoPedido
    );
    return NextResponse.json(resultadoFallback, { status: 200 });
  } catch {
    return NextResponse.json(
      {
        tipo: "MANUAL",
        respuesta:
          "Escríbeme qué materiales quieres agregar a la nota (ej. *\"5 de cemento y medio metro de arena\"*) o qué folio deseas consultar.",
        items: [],
        clienteId: null,
        nombreCliente: null,
        direccionEntrega: null,
        metodoPagoSugerido: null,
        totalEstimado: 0,
      } satisfies RespuestaAgenteCimenta,
      { status: 200 }
    );
  }
}
