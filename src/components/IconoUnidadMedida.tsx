import React from "react";
import { ProductoItem, UnidadMedida, UnidadVentaProducto } from "@/types/pos";

export interface DefinicionUnidadCatalogo {
  id: UnidadMedida;
  nombre: string;
  etiquetaDefault: string;
  descripcion: string;
  decimalDefault: boolean;
  pasoDefault: number;
}

export const CATALOGO_UNIDADES_MEDIDA: DefinicionUnidadCatalogo[] = [
  {
    id: "M2",
    nombre: "Metro cuadrado (m²)",
    etiquetaDefault: "m²",
    descripcion: "Metro cuadrado o medio m² (Arena, Grava, Tezontle, Malla)",
    decimalDefault: true,
    pasoDefault: 0.5,
  },
  {
    id: "CAMION",
    nombre: "Camión / Viaje",
    etiquetaDefault: "Camión",
    descripcion: "Viaje de camión volteo (Grava, Arena, Tepetate, Tezontle)",
    decimalDefault: false,
    pasoDefault: 1,
  },
  {
    id: "CARRETILLA",
    nombre: "Carretilla",
    etiquetaDefault: "Carretilla",
    descripcion: "Carga por carretilla (Arena, Grava, Mezcla, Piedra)",
    decimalDefault: false,
    pasoDefault: 1,
  },
  {
    id: "BOTE",
    nombre: "Bote (19 L)",
    etiquetaDefault: "Bote",
    descripcion: "Bote / Cubeta de 19 litros (Grava, Arena, Cal, Granel)",
    decimalDefault: false,
    pasoDefault: 1,
  },
  {
    id: "M3",
    nombre: "Metro cúbico (m³)",
    etiquetaDefault: "m³",
    descripcion: "Metro cúbico de volumen (Agregados, Concreto, Excavación)",
    decimalDefault: true,
    pasoDefault: 0.5,
  },
  {
    id: "TONELADA",
    nombre: "Tonelada (Ton)",
    etiquetaDefault: "Ton",
    descripcion: "Tonelada métrica o fracción (Varilla, Acero, Cemento)",
    decimalDefault: true,
    pasoDefault: 0.25,
  },
  {
    id: "BULTO",
    nombre: "Bulto / Saco",
    etiquetaDefault: "Bulto 50kg",
    descripcion: "Bulto o saco cerrado (Cemento, Mortero, Cal, Pegazulejo)",
    decimalDefault: false,
    pasoDefault: 1,
  },
  {
    id: "KG",
    nombre: "Kilogramo (kg)",
    etiquetaDefault: "kg",
    descripcion: "Kilogramo o fracción (Alambre recocido, Clavo a granel)",
    decimalDefault: true,
    pasoDefault: 0.5,
  },
  {
    id: "LITRO",
    nombre: "Litro (L)",
    etiquetaDefault: "Litro",
    descripcion: "Litro o fracción (Impermeabilizante, Sellador, Pintura, Aditivo, Solvente)",
    decimalDefault: true,
    pasoDefault: 0.5,
  },
  {
    id: "PIEZA",
    nombre: "Pieza (Pza)",
    etiquetaDefault: "Pza",
    descripcion: "Pieza individual (Armex, Tubo PVC, Block, Herramienta)",
    decimalDefault: false,
    pasoDefault: 1,
  },
  {
    id: "METRO",
    nombre: "Metro lineal",
    etiquetaDefault: "Metro",
    descripcion: "Metro lineal o fracción (Poliducto, Manguera, Cadena)",
    decimalDefault: true,
    pasoDefault: 0.5,
  },
  {
    id: "MILLAR",
    nombre: "Millar",
    etiquetaDefault: "Millar",
    descripcion: "Millar o medio millar (Tabique rojo, Ladrillo, Block)",
    decimalDefault: true,
    pasoDefault: 0.5,
  },
];

export function obtenerDefinicionUnidad(
  unidad: UnidadMedida
): DefinicionUnidadCatalogo {
  return (
    CATALOGO_UNIDADES_MEDIDA.find((u) => u.id === unidad) ||
    CATALOGO_UNIDADES_MEDIDA[0]
  );
}

/**
 * Determina el modo y factor de equivalencia por defecto entre una unidad principal de stock
 * y una unidad secundaria de venta (ej. 1 Ton = 150 Piezas, 1 m² = 10 Carretillas, 1 Camión = 6 m²).
 */
export function obtenerEquivalenciaPorDefecto(
  unidadPrincipal: UnidadMedida,
  unidadSecundaria: UnidadMedida
): {
  modo: "UNIDADES_POR_PRINCIPAL" | "PRINCIPAL_POR_UNIDAD";
  valor: number;
} {
  if (unidadPrincipal === unidadSecundaria) {
    return { modo: "UNIDADES_POR_PRINCIPAL", valor: 1 };
  }

  if (unidadPrincipal === "TONELADA") {
    if (unidadSecundaria === "PIEZA")
      return { modo: "UNIDADES_POR_PRINCIPAL", valor: 150 };
    if (unidadSecundaria === "KG")
      return { modo: "UNIDADES_POR_PRINCIPAL", valor: 1000 };
    if (unidadSecundaria === "BULTO")
      return { modo: "UNIDADES_POR_PRINCIPAL", valor: 20 };
  }

  if (unidadPrincipal === "M2" || unidadPrincipal === "M3") {
    if (unidadSecundaria === "CARRETILLA")
      return { modo: "UNIDADES_POR_PRINCIPAL", valor: 10 };
    if (unidadSecundaria === "BOTE")
      return { modo: "UNIDADES_POR_PRINCIPAL", valor: 35 };
    if (unidadSecundaria === "CAMION")
      return { modo: "PRINCIPAL_POR_UNIDAD", valor: 6 };
  }

  if (unidadPrincipal === "BULTO") {
    if (unidadSecundaria === "TONELADA")
      return { modo: "PRINCIPAL_POR_UNIDAD", valor: 20 };
    if (unidadSecundaria === "KG")
      return { modo: "UNIDADES_POR_PRINCIPAL", valor: 50 };
    if (unidadSecundaria === "BOTE")
      return { modo: "UNIDADES_POR_PRINCIPAL", valor: 2 };
  }

  if (unidadPrincipal === "CAMION") {
    if (unidadSecundaria === "M2" || unidadSecundaria === "M3")
      return { modo: "UNIDADES_POR_PRINCIPAL", valor: 6 };
    if (unidadSecundaria === "CARRETILLA")
      return { modo: "UNIDADES_POR_PRINCIPAL", valor: 60 };
    if (unidadSecundaria === "BOTE")
      return { modo: "UNIDADES_POR_PRINCIPAL", valor: 210 };
  }

  if (unidadPrincipal === "KG") {
    if (unidadSecundaria === "BULTO")
      return { modo: "PRINCIPAL_POR_UNIDAD", valor: 50 };
    if (unidadSecundaria === "TONELADA")
      return { modo: "PRINCIPAL_POR_UNIDAD", valor: 1000 };
  }

  if (unidadPrincipal === "BOTE" && unidadSecundaria === "LITRO") {
    return { modo: "UNIDADES_POR_PRINCIPAL", valor: 19 };
  }
  if (unidadPrincipal === "LITRO" && unidadSecundaria === "BOTE") {
    return { modo: "PRINCIPAL_POR_UNIDAD", valor: 19 };
  }

  if (unidadPrincipal === "MILLAR") {
    if (unidadSecundaria === "PIEZA")
      return { modo: "UNIDADES_POR_PRINCIPAL", valor: 1000 };
  }

  return { modo: "UNIDADES_POR_PRINCIPAL", valor: 1 };
}

/**
 * Formatea una cantidad de stock redondeando a máximo 2 decimales limpios.
 */
export function formatearCantidadStock(valor: number): string {
  if (!isFinite(valor) || valor <= 0) return "0";
  const redondeado = Number(valor.toFixed(2));
  if (Number.isInteger(redondeado)) {
    return redondeado.toLocaleString("es-MX");
  }
  return redondeado.toLocaleString("es-MX", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

/**
 * Calcula cuánto stock hay disponible en una unidad específica y cuánto debe descontarse
 * de la unidad principal de inventario al vender `cantidadVendida` en esa unidad.
 */
export function calcularEquivalenciaStockUnidad(
  prod: Pick<
    ProductoItem,
    "unidadMedida" | "unidadEtiqueta" | "stockActual" | "unidadesVenta"
  >,
  unidad: UnidadVentaProducto,
  cantidadVendida: number = 1
): {
  esUnidadPrincipal: boolean;
  modo: "UNIDADES_POR_PRINCIPAL" | "PRINCIPAL_POR_UNIDAD";
  valorEquivalencia: number;
  stockDisponibleEnUnidad: number;
  descuentoEnStockPrincipal: number;
  stockRestantePrincipal: number;
  stockRestanteEnUnidad: number;
  textoRelacion: string;
} {
  const stockPrincipal = Math.max(0, Number(prod.stockActual || 0));
  const cant = Math.max(0, Number(cantidadVendida || 0));

  if (unidad.unidadMedida === prod.unidadMedida) {
    const restante = Math.max(0, Number((stockPrincipal - cant).toFixed(4)));
    return {
      esUnidadPrincipal: true,
      modo: "UNIDADES_POR_PRINCIPAL",
      valorEquivalencia: 1,
      stockDisponibleEnUnidad: Number(stockPrincipal.toFixed(2)),
      descuentoEnStockPrincipal: Number(cant.toFixed(4)),
      stockRestantePrincipal: restante,
      stockRestanteEnUnidad: Number(restante.toFixed(2)),
      textoRelacion: `Unidad base (${prod.unidadEtiqueta})`,
    };
  }

  const def = obtenerEquivalenciaPorDefecto(
    prod.unidadMedida,
    unidad.unidadMedida
  );
  const modo = unidad.modoEquivalenciaStock || def.modo;
  const valorRaw = Number(
    unidad.valorEquivalenciaStock ||
      unidad.piezasPorToneladaReferencia ||
      def.valor ||
      1
  );
  const valorEquivalencia = valorRaw > 0 ? valorRaw : 1;

  if (modo === "PRINCIPAL_POR_UNIDAD") {
    // Ej. 1 Camión = 6 m², o 1 Tonelada = 20 Bultos
    const stockDisponibleEnUnidad = Number(
      (stockPrincipal / valorEquivalencia).toFixed(2)
    );
    const descuentoEnStockPrincipal = Number(
      (cant * valorEquivalencia).toFixed(4)
    );
    const stockRestantePrincipal = Math.max(
      0,
      Number((stockPrincipal - descuentoEnStockPrincipal).toFixed(4))
    );
    const stockRestanteEnUnidad = Number(
      (stockRestantePrincipal / valorEquivalencia).toFixed(2)
    );
    return {
      esUnidadPrincipal: false,
      modo,
      valorEquivalencia,
      stockDisponibleEnUnidad,
      descuentoEnStockPrincipal,
      stockRestantePrincipal,
      stockRestanteEnUnidad,
      textoRelacion: `1 ${unidad.unidadEtiqueta} = ${valorEquivalencia} ${prod.unidadEtiqueta}`,
    };
  }

  // Modo "UNIDADES_POR_PRINCIPAL": Ej. 1 Ton = 150 Piezas, 1 m² = 10 Carretillas
  const stockDisponibleEnUnidad = Number(
    (stockPrincipal * valorEquivalencia).toFixed(2)
  );
  const descuentoEnStockPrincipal = Number(
    (cant / valorEquivalencia).toFixed(4)
  );
  const stockRestantePrincipal = Math.max(
    0,
    Number((stockPrincipal - descuentoEnStockPrincipal).toFixed(4))
  );
  const stockRestanteEnUnidad = Number(
    (stockRestantePrincipal * valorEquivalencia).toFixed(2)
  );

  return {
    esUnidadPrincipal: false,
    modo,
    valorEquivalencia,
    stockDisponibleEnUnidad,
    descuentoEnStockPrincipal,
    stockRestantePrincipal,
    stockRestanteEnUnidad,
    textoRelacion: `1 ${prod.unidadEtiqueta} = ${valorEquivalencia} ${unidad.unidadEtiqueta}`,
  };
}

/**
 * Devuelve siempre la lista de unidades de venta configuradas en el producto.
 * Si el producto proviene de una versión previa sin `unidadesVenta`, genera su unidad base.
 */
export function obtenerUnidadesProducto(
  prod: ProductoItem
): UnidadVentaProducto[] {
  if (Array.isArray(prod.unidadesVenta) && prod.unidadesVenta.length > 0) {
    return prod.unidadesVenta;
  }

  return [
    {
      unidadMedida: prod.unidadMedida || "M2",
      unidadEtiqueta: prod.unidadEtiqueta || "m²",
      precioUnitario: Number(prod.precioUnitario || 0),
      permiteDecimales: Boolean(prod.permiteDecimales),
      pasoIncremento: Number(
        prod.pasoIncremento || (prod.permiteDecimales ? 0.5 : 1)
      ),
      aplicaDescuentoUnidadCompleta: false,
    },
  ];
}

/**
 * Calcula el precio unitario efectivo, el ahorro y el subtotal considerando:
 * 1) Descuento al llevar unidad(es) completa(s) (cantidad >= 1), o
 * 2) En venta por PIEZA (u otra unidad con umbral), descuento o respeto de precio de Tonelada / Mayoreo
 *    a partir de `cantidadMinimaDescuento` piezas (ej. a partir de 75 piezas de varilla).
 */
export function calcularPrecioUnidadConDescuento(
  unidad: Pick<
    UnidadVentaProducto,
    | "precioUnitario"
    | "aplicaDescuentoUnidadCompleta"
    | "tipoDescuento"
    | "valorDescuento"
    | "cantidadMinimaDescuento"
    | "precioMayoreoPorUnidad"
  >,
  cantidad: number = 1
): {
  precioBase: number;
  tieneReglaDescuento: boolean;
  umbralMinimo: number;
  esPrecioToneladaMayoreo: boolean;
  descuentoPorUnidadCompleta: number;
  precioUnidadCompletaConDescuento: number;
  aplicaDescuentoEnCantidad: boolean;
  precioUnitarioEfectivo: number;
  ahorroTotal: number;
  subtotal: number;
} {
  const precioBase = Math.max(0, Number(unidad.precioUnitario || 0));
  const umbralMinimo = Math.max(
    1,
    Number(unidad.cantidadMinimaDescuento || 1)
  );
  const esPrecioToneladaMayoreo =
    unidad.tipoDescuento === "PRECIO_TONELADA_MAYOREO" &&
    Number(unidad.precioMayoreoPorUnidad || 0) > 0;

  const tieneConfigDescuento =
    Boolean(unidad.aplicaDescuentoUnidadCompleta) &&
    (esPrecioToneladaMayoreo || Number(unidad.valorDescuento || 0) > 0);

  let descuentoPorUnidadCompleta = 0;
  let precioUnidadCompletaConDescuento = precioBase;

  if (tieneConfigDescuento) {
    if (esPrecioToneladaMayoreo) {
      const precioMayoreo = Math.max(
        0,
        Number(unidad.precioMayoreoPorUnidad || 0)
      );
      precioUnidadCompletaConDescuento = Number(precioMayoreo.toFixed(2));
      descuentoPorUnidadCompleta = Number(
        Math.max(0, precioBase - precioUnidadCompletaConDescuento).toFixed(2)
      );
    } else {
      const val = Number(unidad.valorDescuento || 0);
      if (unidad.tipoDescuento === "PORCENTAJE") {
        descuentoPorUnidadCompleta = Number(
          ((precioBase * Math.min(100, Math.max(0, val))) / 100).toFixed(2)
        );
      } else {
        descuentoPorUnidadCompleta = Math.min(precioBase, Math.max(0, val));
      }
      precioUnidadCompletaConDescuento = Number(
        Math.max(0, precioBase - descuentoPorUnidadCompleta).toFixed(2)
      );
    }
  }

  const tieneReglaDescuento =
    tieneConfigDescuento && descuentoPorUnidadCompleta > 0;

  const cantSegura = Math.max(0, Number(cantidad || 0));
  const unidadesEnteras = Math.floor(cantSegura + 1e-6);
  const fraccionRestante = Number(
    Math.max(0, cantSegura - unidadesEnteras).toFixed(3)
  );

  // Si el umbral mínimo es > 1 (ej. a partir de 75 piezas), aplica cuando cantSegura >= umbralMinimo
  const cumpleUmbral =
    umbralMinimo > 1
      ? cantSegura + 1e-6 >= umbralMinimo
      : unidadesEnteras >= 1;

  const aplicaDescuentoEnCantidad = tieneReglaDescuento && cumpleUmbral;

  if (!aplicaDescuentoEnCantidad) {
    const subtotalNormal = Number((cantSegura * precioBase).toFixed(2));
    return {
      precioBase,
      tieneReglaDescuento,
      umbralMinimo,
      esPrecioToneladaMayoreo,
      descuentoPorUnidadCompleta,
      precioUnidadCompletaConDescuento,
      aplicaDescuentoEnCantidad: false,
      precioUnitarioEfectivo: precioBase,
      ahorroTotal: 0,
      subtotal: subtotalNormal,
    };
  }

  if (umbralMinimo > 1) {
    // Al cumplir el volumen mínimo (ej. >= 75 piezas), todas las piezas respetan el precio de tonelada/mayoreo
    const subtotalMayoreo = Number(
      (cantSegura * precioUnidadCompletaConDescuento).toFixed(2)
    );
    const ahorroTotal = Number(
      Math.max(0, cantSegura * precioBase - subtotalMayoreo).toFixed(2)
    );
    return {
      precioBase,
      tieneReglaDescuento,
      umbralMinimo,
      esPrecioToneladaMayoreo,
      descuentoPorUnidadCompleta,
      precioUnidadCompletaConDescuento,
      aplicaDescuentoEnCantidad: true,
      precioUnitarioEfectivo: precioUnidadCompletaConDescuento,
      ahorroTotal,
      subtotal: subtotalMayoreo,
    };
  }

  const ahorroTotal = Number(
    (unidadesEnteras * descuentoPorUnidadCompleta).toFixed(2)
  );
  const subtotal = Number(
    (
      unidadesEnteras * precioUnidadCompletaConDescuento +
      fraccionRestante * precioBase
    ).toFixed(2)
  );
  const precioUnitarioEfectivo =
    cantSegura > 0
      ? Number((subtotal / cantSegura).toFixed(2))
      : precioUnidadCompletaConDescuento;

  return {
    precioBase,
    tieneReglaDescuento,
    umbralMinimo,
    esPrecioToneladaMayoreo,
    descuentoPorUnidadCompleta,
    precioUnidadCompletaConDescuento,
    aplicaDescuentoEnCantidad: true,
    precioUnitarioEfectivo,
    ahorroTotal,
    subtotal,
  };
}

/**
 * Iconos vectoriales dedicados para cada unidad de medida de materialista
 * (Camión volteo, Carretilla, Bote 19L, m², m³, Bulto, Tonelada, Kg, Litro, Pieza, Metro, Millar).
 */
export function IconoUnidadMedida({
  unidad,
  className = "w-5 h-5",
}: {
  unidad: UnidadMedida;
  className?: string;
}) {
  switch (unidad) {
    case "CAMION":
      // Icono de Camión de Volteo con caja cargada de material
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          {/* Montículo de grava/arena y caja de volteo */}
          <path d="M2 10L5 6.5L9 8L12 6L14 10" />
          <path d="M1.5 10H14.5V16H2.5L1.5 10Z" />
          {/* Cabina del camión */}
          <path d="M14.5 11H19L21.5 14V16H14.5V11Z" />
          {/* Ruedas */}
          <circle cx="6" cy="17.5" r="2.2" />
          <circle cx="18" cy="17.5" r="2.2" />
        </svg>
      );

    case "CARRETILLA":
      // Icono de Carretilla de albañilería con concha, maneral, pata y rueda delantera
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          {/* Copete de material en la concha */}
          <path d="M7 9.5C8.5 7.2 12.5 7.2 15 9.5" />
          {/* Concha trapezoidal */}
          <path d="M5.5 9.5H17.5L15 15H8.5L5.5 9.5Z" />
          {/* Maneral izquierdo y soporte hacia rueda */}
          <path d="M2 8.5H5.5" />
          <path d="M3.5 8.5L8.5 15L18.5 17" />
          {/* Pata de apoyo trasera */}
          <path d="M8.5 15L6.8 19.5H9.8" />
          {/* Rueda delantera */}
          <circle cx="19.5" cy="17.5" r="2.5" />
        </svg>
      );

    case "BOTE":
      // Icono de Bote / Cubeta de 19 litros con asa curva
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          {/* Asa superior del bote */}
          <path d="M6.5 8.5C6.5 4.8 17.5 4.8 17.5 8.5" />
          {/* Borde superior */}
          <rect x="4.5" y="8.5" width="15" height="2.2" rx="0.8" />
          {/* Cuerpo cónico de la cubeta */}
          <path d="M6 10.7L7.5 20.5H16.5L18 10.7" />
          {/* Costilla media */}
          <path d="M6.8 15H17.2" />
        </svg>
      );

    case "M2":
      // Icono de Metro Cuadrado (Cuadrícula 2x2 de superficie)
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect x="3.5" y="3.5" width="17" height="17" rx="2" />
          <path d="M12 3.5V20.5" />
          <path d="M3.5 12H20.5" />
          <path d="M6.5 6.5L9 9" />
        </svg>
      );

    case "M3":
      // Icono de Metro Cúbico (Cubo isométrico 3D)
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M12 2.5L20.5 7.2V16.8L12 21.5L3.5 16.8V7.2L12 2.5Z" />
          <path d="M3.5 7.2L12 12L20.5 7.2" />
          <path d="M12 12V21.5" />
        </svg>
      );

    case "BULTO":
      // Icono de Bulto / Saco de Cemento de 50kg
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M7.5 3.5H16.5L18.5 7V17L16.5 20.5H7.5L5.5 17V7L7.5 3.5Z" />
          <path d="M6 7.5H18" />
          <path d="M6 16.5H18" />
          <path d="M9.5 12H14.5" />
        </svg>
      );

    case "TONELADA":
      // Icono de Pesa Industrial de Tonelada
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <circle cx="12" cy="5" r="2.2" />
          <path d="M6.5 8H17.5L20 20.5H4L6.5 8Z" />
          <path d="M10 12.5H14" />
          <path d="M12 12.5V17" />
        </svg>
      );

    case "KG":
      // Icono de Báscula / Kilogramo a granel
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M9.5 4.5H14.5" />
          <path d="M12 4.5V7.5" />
          <rect x="4.5" y="7.5" width="15" height="13" rx="2.5" />
          <circle cx="12" cy="14" r="3.5" />
          <path d="M12 14L14 12" />
        </svg>
      );

    case "LITRO":
      // Icono de Gota / Envase para líquidos en Litros (Impermeabilizante, Sellador, Pintura)
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M12 2.8C12 2.8 6 9.8 6 14.5C6 17.8 8.7 20.5 12 20.5C15.3 20.5 18 17.8 18 14.5C18 9.8 12 2.8 12 2.8Z" />
          <path d="M9.5 14.5C9.5 16.2 10.6 17.3 12.2 17.3" />
        </svg>
      );

    case "PIEZA":
      // Icono de Block / Pieza unitaria de construcción
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect x="3" y="6" width="18" height="12" rx="2" />
          <rect x="6.5" y="9.5" width="4" height="5" rx="0.6" />
          <rect x="13.5" y="9.5" width="4" height="5" rx="0.6" />
        </svg>
      );

    case "METRO":
      // Icono de Regla / Metro lineal
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect x="2.5" y="7.5" width="19" height="9" rx="1.8" />
          <path d="M6.5 7.5V11.5" />
          <path d="M10.2 7.5V10.5" />
          <path d="M13.8 7.5V11.5" />
          <path d="M17.5 7.5V10.5" />
        </svg>
      );

    case "MILLAR":
      // Icono de Muro de Tabiques / Millar
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect x="3" y="4" width="18" height="16" rx="1.5" />
          <path d="M3 9.3H21" />
          <path d="M3 14.7H21" />
          <path d="M12 4V9.3" />
          <path d="M8 9.3V14.7" />
          <path d="M16 9.3V14.7" />
          <path d="M12 14.7V20" />
        </svg>
      );

    default:
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={className}
        >
          <rect x="4" y="4" width="16" height="16" rx="2" />
        </svg>
      );
  }
}
