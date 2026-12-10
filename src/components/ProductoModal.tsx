"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  PackagePlus,
  Pencil,
  X,
  CheckCircle2,
  Check,
  Tag,
  Sparkles,
  Calculator,
  Layers,
  Scale,
} from "lucide-react";
import {
  CategoriaMaterial,
  ProductoItem,
  UnidadMedida,
  UnidadVentaProducto,
} from "@/types/pos";
import {
  CATALOGO_UNIDADES_MEDIDA,
  calcularEquivalenciaStockUnidad,
  calcularPrecioUnidadConDescuento,
  formatearCantidadStock,
  IconoUnidadMedida,
  obtenerDefinicionUnidad,
  obtenerEquivalenciaPorDefecto,
  obtenerUnidadesProducto,
} from "./IconoUnidadMedida";
import { formatearMoneda } from "@/lib/storage";

interface ProductoModalProps {
  abierto: boolean;
  productos: ProductoItem[];
  productoEditar?: ProductoItem | null;
  onClose: () => void;
  onAgregarProducto: (nuevoProducto: ProductoItem) => void;
  onActualizarProducto: (productoEditado: ProductoItem) => void;
}

interface UnidadChecklistDraft {
  seleccionada: boolean;
  esPrincipal: boolean;
  unidadMedida: UnidadMedida;
  unidadEtiqueta: string;
  pesoBultoKg: string;
  precioUnitario: string;
  permiteDecimales: boolean;
  pasoIncremento: string;
  modoEquivalenciaStock: "UNIDADES_POR_PRINCIPAL" | "PRINCIPAL_POR_UNIDAD";
  valorEquivalenciaStock: string;
  aplicaDescuentoUnidadCompleta: boolean;
  tipoDescuento: "MONTO" | "PORCENTAJE" | "PRECIO_TONELADA_MAYOREO";
  valorDescuento: string;
  cantidadMinimaDescuento: string;
  precioMayoreoPorUnidad: string;
  piezasPorToneladaReferencia: string;
}

const PESOS_BULTO_COMUNES_KG = [20, 25, 40, 50] as const;

function extraerPesoBultoInicial(configGuardada?: UnidadVentaProducto): string {
  if (configGuardada?.pesoBultoKg && configGuardada.pesoBultoKg > 0) {
    return String(configGuardada.pesoBultoKg);
  }
  const match = configGuardada?.unidadEtiqueta?.match(
    /(\d+(?:\.\d+)?)\s*kg/i
  );
  if (match && Number(match[1]) > 0) {
    return String(Number(match[1]));
  }
  return "50";
}

function crearMapaUnidadesInicial(
  productoEditar?: ProductoItem | null
): Record<UnidadMedida, UnidadChecklistDraft> {
  const unidadesExistentes = productoEditar
    ? obtenerUnidadesProducto(productoEditar)
    : [];
  const unidadPrincipalActual: UnidadMedida =
    productoEditar?.unidadMedida ||
    unidadesExistentes[0]?.unidadMedida ||
    "M2";

  const mapa = {} as Record<UnidadMedida, UnidadChecklistDraft>;

  for (const def of CATALOGO_UNIDADES_MEDIDA) {
    const configGuardada = unidadesExistentes.find(
      (u) => u.unidadMedida === def.id
    );
    const seleccionadaPorDefecto = productoEditar
      ? Boolean(configGuardada)
      : def.id === "M2";

    const esPieza = def.id === "PIEZA";
    const equivDefault = obtenerEquivalenciaPorDefecto(
      unidadPrincipalActual,
      def.id
    );
    const valorEquivInicial =
      configGuardada?.valorEquivalenciaStock ||
      configGuardada?.piezasPorToneladaReferencia ||
      equivDefault.valor;

    mapa[def.id] = {
      seleccionada: seleccionadaPorDefecto,
      esPrincipal: productoEditar
        ? def.id === unidadPrincipalActual
        : def.id === "M2",
      unidadMedida: def.id,
      unidadEtiqueta: configGuardada?.unidadEtiqueta || def.etiquetaDefault,
      pesoBultoKg: def.id === "BULTO" ? extraerPesoBultoInicial(configGuardada) : "",
      precioUnitario:
        configGuardada && configGuardada.precioUnitario > 0
          ? String(configGuardada.precioUnitario)
          : "",
      permiteDecimales:
        typeof configGuardada?.permiteDecimales === "boolean"
          ? configGuardada.permiteDecimales
          : def.decimalDefault,
      pasoIncremento: String(
        configGuardada?.pasoIncremento || def.pasoDefault
      ),
      modoEquivalenciaStock:
        configGuardada?.modoEquivalenciaStock || equivDefault.modo,
      valorEquivalenciaStock: String(valorEquivInicial || 1),
      aplicaDescuentoUnidadCompleta: Boolean(
        configGuardada?.aplicaDescuentoUnidadCompleta
      ),
      tipoDescuento:
        configGuardada?.tipoDescuento ||
        (esPieza ? "PRECIO_TONELADA_MAYOREO" : "MONTO"),
      valorDescuento:
        configGuardada?.valorDescuento && configGuardada.valorDescuento > 0
          ? String(configGuardada.valorDescuento)
          : "",
      cantidadMinimaDescuento: String(
        configGuardada?.cantidadMinimaDescuento || (esPieza ? 75 : 1)
      ),
      precioMayoreoPorUnidad:
        configGuardada?.precioMayoreoPorUnidad &&
        configGuardada.precioMayoreoPorUnidad > 0
          ? String(configGuardada.precioMayoreoPorUnidad)
          : "",
      piezasPorToneladaReferencia:
        configGuardada?.piezasPorToneladaReferencia &&
        configGuardada.piezasPorToneladaReferencia > 0
          ? String(configGuardada.piezasPorToneladaReferencia)
          : esPieza
          ? String(valorEquivInicial || 150)
          : "",
    };
  }

  const seleccionadas = Object.values(mapa).filter((u) => u.seleccionada);
  if (seleccionadas.length > 0 && !seleccionadas.some((u) => u.esPrincipal)) {
    seleccionadas[0].esPrincipal = true;
  }

  return mapa;
}

export function ProductoModal({
  abierto,
  productos,
  productoEditar = null,
  onClose,
  onAgregarProducto,
  onActualizarProducto,
}: ProductoModalProps) {
  const esEdicion = Boolean(productoEditar);

  const [categoria, setCategoria] = useState<CategoriaMaterial>("POLVOS");
  const [codigo, setCodigo] = useState("");
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [costoUnitario, setCostoUnitario] = useState("");
  const [stockActual, setStockActual] = useState("20");
  const [stockMinimo, setStockMinimo] = useState("5");
  const [ubicacionPatio, setUbicacionPatio] = useState("Patio General");
  const [errorValidacion, setErrorValidacion] = useState("");
  const inputNombreProductoRef = useRef<HTMLInputElement>(null);

  const [mapaUnidades, setMapaUnidades] = useState<
    Record<UnidadMedida, UnidadChecklistDraft>
  >(() => crearMapaUnidadesInicial(null));

  useEffect(() => {
    setErrorValidacion("");
    if (productoEditar) {
      setCategoria(productoEditar.categoria);
      setCodigo(productoEditar.codigo);
      setNombre(productoEditar.nombre);
      setDescripcion(productoEditar.descripcion || "");
      setCostoUnitario(
        typeof productoEditar.costoUnitario === "number"
          ? String(productoEditar.costoUnitario)
          : ""
      );
      setStockActual(String(productoEditar.stockActual));
      setStockMinimo(String(productoEditar.stockMinimo));
      setUbicacionPatio(productoEditar.ubicacionPatio || "Patio General");
      setMapaUnidades(crearMapaUnidadesInicial(productoEditar));
    } else {
      setCategoria("POLVOS");
      setCodigo("");
      setNombre("");
      setDescripcion("");
      setCostoUnitario("");
      setStockActual("20");
      setStockMinimo("5");
      setUbicacionPatio("Patio General");
      setMapaUnidades(crearMapaUnidadesInicial(null));
    }
    if (abierto && !productoEditar) {
      setTimeout(() => inputNombreProductoRef.current?.focus(), 40);
    }
  }, [productoEditar, abierto]);

  if (!abierto) return null;

  const codigoSugerido = () => {
    const prefijo = categoria.slice(0, 3).toUpperCase();
    const existentes = productos.filter((p) => p.codigo.startsWith(prefijo));
    const maxNum = existentes.reduce((max, p) => {
      const m = p.codigo.match(/\d+/);
      const val = m ? parseInt(m[0], 10) : 0;
      return val > max ? val : max;
    }, 0);
    return `${prefijo}-${String(maxNum + 1).padStart(3, "0")}`;
  };

  const unidadesSeleccionadas = CATALOGO_UNIDADES_MEDIDA.map(
    (def) => mapaUnidades[def.id]
  ).filter((u) => u && u.seleccionada);

  const unidadPrincipalDraft =
    unidadesSeleccionadas.find((u) => u.esPrincipal) ||
    unidadesSeleccionadas[0] ||
    mapaUnidades.M2;

  const etiquetaPrincipalActual =
    unidadPrincipalDraft?.unidadEtiqueta ||
    obtenerDefinicionUnidad(unidadPrincipalDraft?.unidadMedida || "M2")
      .etiquetaDefault;

  const stockActualNumero = Math.max(0, Number(stockActual || 0));

  const precioToneladaConfigurado = Number(
    mapaUnidades.TONELADA?.seleccionada
      ? mapaUnidades.TONELADA.precioUnitario || 0
      : 0
  );

  const obtenerEquivConPesoBulto = (
    principalId: UnidadMedida,
    secundariaId: UnidadMedida,
    mapa: Record<UnidadMedida, UnidadChecklistDraft>
  ) => {
    const pesoBulto = Number(mapa.BULTO?.pesoBultoKg || 0);
    if (pesoBulto > 0) {
      if (principalId === "BULTO" && secundariaId === "TONELADA") {
        return {
          modo: "PRINCIPAL_POR_UNIDAD" as const,
          valor: Number((1000 / pesoBulto).toFixed(2)),
        };
      }
      if (principalId === "TONELADA" && secundariaId === "BULTO") {
        return {
          modo: "UNIDADES_POR_PRINCIPAL" as const,
          valor: Number((1000 / pesoBulto).toFixed(2)),
        };
      }
      if (principalId === "BULTO" && secundariaId === "KG") {
        return {
          modo: "UNIDADES_POR_PRINCIPAL" as const,
          valor: Number(pesoBulto.toFixed(2)),
        };
      }
      if (principalId === "KG" && secundariaId === "BULTO") {
        return {
          modo: "PRINCIPAL_POR_UNIDAD" as const,
          valor: Number(pesoBulto.toFixed(2)),
        };
      }
    }
    return obtenerEquivalenciaPorDefecto(principalId, secundariaId);
  };

  const handleToggleUnidad = (uId: UnidadMedida) => {
    setErrorValidacion("");
    setMapaUnidades((prev) => {
      const actual = prev[uId];
      const nuevoEstado = !actual.seleccionada;
      const principalId =
        Object.values(prev).find((u) => u.seleccionada && u.esPrincipal)
          ?.unidadMedida || uId;
      const equivDef = obtenerEquivConPesoBulto(principalId, uId, prev);
      const recalcularConPesoBulto =
        nuevoEstado &&
        !productoEditar &&
        (uId === "BULTO" || principalId === "BULTO");

      const siguiente = {
        ...prev,
        [uId]: {
          ...actual,
          seleccionada: nuevoEstado,
          esPrincipal: nuevoEstado ? actual.esPrincipal : false,
          modoEquivalenciaStock:
            Number(actual.valorEquivalenciaStock || 0) <= 1 ||
            recalcularConPesoBulto
              ? equivDef.modo
              : actual.modoEquivalenciaStock,
          valorEquivalenciaStock:
            Number(actual.valorEquivalenciaStock || 0) <= 1 ||
            recalcularConPesoBulto
              ? String(equivDef.valor)
              : actual.valorEquivalenciaStock,
        },
      };

      const activas = Object.values(siguiente).filter((u) => u.seleccionada);
      if (activas.length > 0 && !activas.some((u) => u.esPrincipal)) {
        const nuevaPrincipal = activas[0].unidadMedida;
        siguiente[nuevaPrincipal] = {
          ...siguiente[nuevaPrincipal],
          esPrincipal: true,
        };
      }

      return siguiente;
    });
  };

  const handleMarcarPrincipal = (uId: UnidadMedida) => {
    setMapaUnidades((prev) => {
      const copia = { ...prev };
      for (const k of Object.keys(copia) as UnidadMedida[]) {
        const equivDef = obtenerEquivConPesoBulto(uId, k, prev);
        const esParRelacionadoBulto =
          (uId === "BULTO" && (k === "TONELADA" || k === "KG")) ||
          (k === "BULTO" && (uId === "TONELADA" || uId === "KG"));
        copia[k] = {
          ...copia[k],
          esPrincipal: k === uId,
          ...(k !== uId &&
          (Number(copia[k].valorEquivalenciaStock || 0) <= 1 ||
            esParRelacionadoBulto)
            ? {
                modoEquivalenciaStock: equivDef.modo,
                valorEquivalenciaStock: String(equivDef.valor),
              }
            : {}),
        };
      }
      return copia;
    });
  };

  const handleActualizarCampoUnidad = (
    uId: UnidadMedida,
    parcial: Partial<UnidadChecklistDraft>
  ) => {
    setErrorValidacion("");
    setMapaUnidades((prev) => ({
      ...prev,
      [uId]: {
        ...prev[uId],
        ...parcial,
      },
    }));
  };

  const handleCambiarPesoBulto = (nuevoPesoStr: string) => {
    setErrorValidacion("");
    const pesoNum = Number(nuevoPesoStr);
    const pesoValido = !isNaN(pesoNum) && pesoNum > 0;
    const pesoLimpio = pesoValido
      ? String(Number(pesoNum.toFixed(2)))
      : nuevoPesoStr.trim();

    setMapaUnidades((prev) => {
      const bultoActual = prev.BULTO;
      const bultosPorTon = pesoValido
        ? String(Number((1000 / pesoNum).toFixed(2)))
        : "";
      const esPrefijoSaco = /^\s*saco/i.test(bultoActual.unidadEtiqueta || "");
      const nuevaEtiqueta = pesoValido
        ? `${esPrefijoSaco ? "Saco" : "Bulto"} ${pesoLimpio}kg`
        : bultoActual.unidadEtiqueta;

      const copia: Record<UnidadMedida, UnidadChecklistDraft> = {
        ...prev,
        BULTO: {
          ...bultoActual,
          pesoBultoKg: nuevoPesoStr,
          unidadEtiqueta: nuevaEtiqueta,
          ...(!bultoActual.esPrincipal && prev.TONELADA.esPrincipal && pesoValido
            ? {
                modoEquivalenciaStock: "UNIDADES_POR_PRINCIPAL",
                valorEquivalenciaStock: bultosPorTon,
              }
            : !bultoActual.esPrincipal && prev.KG.esPrincipal && pesoValido
            ? {
                modoEquivalenciaStock: "PRINCIPAL_POR_UNIDAD",
                valorEquivalenciaStock: pesoLimpio,
              }
            : {}),
        },
      };

      if (bultoActual.esPrincipal && pesoValido) {
        if (prev.TONELADA.seleccionada) {
          copia.TONELADA = {
            ...prev.TONELADA,
            modoEquivalenciaStock: "PRINCIPAL_POR_UNIDAD",
            valorEquivalenciaStock: bultosPorTon,
          };
        }
        if (prev.KG.seleccionada) {
          copia.KG = {
            ...prev.KG,
            modoEquivalenciaStock: "UNIDADES_POR_PRINCIPAL",
            valorEquivalenciaStock: pesoLimpio,
          };
        }
      }

      return copia;
    });
  };

  const handleSeleccionarPresetPolvos = () => {
    setErrorValidacion("");
    setMapaUnidades((prev) => {
      const copia = { ...prev };
      const activar: UnidadMedida[] = ["M2", "CAMION", "CARRETILLA", "BOTE"];
      for (const id of activar) {
        const equivDef = obtenerEquivalenciaPorDefecto("M2", id);
        copia[id] = {
          ...copia[id],
          seleccionada: true,
          esPrincipal: id === "M2",
          modoEquivalenciaStock: equivDef.modo,
          valorEquivalenciaStock: String(equivDef.valor),
        };
      }
      return copia;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) {
      setErrorValidacion("Ingresa el nombre del material o producto.");
      return;
    }

    if (unidadesSeleccionadas.length === 0) {
      setErrorValidacion(
        "Selecciona al menos una unidad de medida en el checklist (ej. m², Camión, Carretilla, Bote)."
      );
      return;
    }

    for (const u of unidadesSeleccionadas) {
      if (u.unidadMedida === "BULTO") {
        const pesoNum = Number(u.pesoBultoKg);
        if (!u.pesoBultoKg || isNaN(pesoNum) || pesoNum <= 0) {
          setErrorValidacion(
            "Ingresa un peso válido en kilogramos (ej. 50 o 25) para el Bulto / Saco."
          );
          return;
        }
      }
      const precioNum = Number(u.precioUnitario);
      if (!u.precioUnitario || isNaN(precioNum) || precioNum <= 0) {
        const def = obtenerDefinicionUnidad(u.unidadMedida);
        setErrorValidacion(
          `Ingresa un precio de venta válido mayor a $0 para la unidad "${
            u.unidadEtiqueta || def.nombre
          }".`
        );
        return;
      }
    }

    const listaFinalUnidades: UnidadVentaProducto[] = [
      ...unidadesSeleccionadas,
    ]
      .sort((a, b) =>
        a.esPrincipal === b.esPrincipal ? 0 : a.esPrincipal ? -1 : 1
      )
      .map((u) => {
        const def = obtenerDefinicionUnidad(u.unidadMedida);
        const valorDesc = Number(u.valorDescuento || 0);
        const precioMayoreo = Number(u.precioMayoreoPorUnidad || 0);
        const umbralCant = Math.max(
          1,
          Math.round(Number(u.cantidadMinimaDescuento || 1))
        );
        const valorEquiv = Math.max(
          0.01,
          Number(
            u.valorEquivalenciaStock ||
              u.piezasPorToneladaReferencia ||
              1
          )
        );
        const pzasPorTon = Number(
          u.piezasPorToneladaReferencia || valorEquiv || 0
        );
        const pesoBulto = Number(u.pesoBultoKg || 0);

        const esModoPrecioTonelada =
          u.tipoDescuento === "PRECIO_TONELADA_MAYOREO";
        const aplicaDesc =
          Boolean(u.aplicaDescuentoUnidadCompleta) &&
          (esModoPrecioTonelada ? precioMayoreo > 0 : valorDesc > 0);

        return {
          unidadMedida: u.unidadMedida,
          unidadEtiqueta: (u.unidadEtiqueta || def.etiquetaDefault).trim(),
          precioUnitario: Number(Number(u.precioUnitario).toFixed(2)),
          permiteDecimales: Boolean(u.permiteDecimales),
          pasoIncremento: Number(
            u.pasoIncremento || (u.permiteDecimales ? 0.5 : 1)
          ),
          pesoBultoKg:
            u.unidadMedida === "BULTO" && pesoBulto > 0
              ? Number(pesoBulto.toFixed(2))
              : undefined,
          modoEquivalenciaStock: u.esPrincipal
            ? "UNIDADES_POR_PRINCIPAL"
            : u.modoEquivalenciaStock,
          valorEquivalenciaStock: u.esPrincipal ? 1 : valorEquiv,
          aplicaDescuentoUnidadCompleta: aplicaDesc,
          tipoDescuento: aplicaDesc ? u.tipoDescuento : undefined,
          valorDescuento:
            aplicaDesc && !esModoPrecioTonelada ? valorDesc : undefined,
          cantidadMinimaDescuento: aplicaDesc ? umbralCant : undefined,
          precioMayoreoPorUnidad:
            aplicaDesc && esModoPrecioTonelada
              ? Number(precioMayoreo.toFixed(2))
              : undefined,
          piezasPorToneladaReferencia:
            aplicaDesc && esModoPrecioTonelada && pzasPorTon > 0
              ? pzasPorTon
              : undefined,
        };
      });

    const principal = listaFinalUnidades[0];
    const resumenUnidades = listaFinalUnidades
      .map((u) => u.unidadEtiqueta)
      .join(", ");

    const payloadProducto: ProductoItem = {
      id: productoEditar ? productoEditar.id : `prod-${Date.now()}`,
      codigo: (codigo.trim() || codigoSugerido()).toUpperCase(),
      nombre: nombre.trim(),
      descripcion:
        descripcion.trim() ||
        `Material categoría ${categoria} (Unidades: ${resumenUnidades})`,
      categoria,
      unidadMedida: principal.unidadMedida,
      unidadEtiqueta: principal.unidadEtiqueta,
      permiteDecimales: principal.permiteDecimales,
      pasoIncremento: principal.pasoIncremento,
      precioUnitario: principal.precioUnitario,
      costoUnitario: costoUnitario ? Number(costoUnitario) : undefined,
      stockActual: Number(stockActual || 0),
      stockMinimo: Number(stockMinimo || 5),
      ubicacionPatio: ubicacionPatio.trim() || "Patio General",
      activo: true,
      unidadesVenta: listaFinalUnidades,
    };

    if (esEdicion) {
      onActualizarProducto(payloadProducto);
    } else {
      onAgregarProducto(payloadProducto);
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white border border-slate-300 rounded-xl shadow-2xl w-full max-w-7xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabecera */}
        <div
          className={`${
            esEdicion ? "bg-blue-800" : "bg-slate-900"
          } text-white px-6 py-4 flex items-start justify-between gap-3 shrink-0`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`p-2 rounded-lg shrink-0 ${
                esEdicion ? "bg-blue-600" : "bg-green-700"
              } text-white`}
            >
              {esEdicion ? (
                <Pencil className="w-5 h-5" />
              ) : (
                <PackagePlus className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-black">
                {esEdicion
                  ? `Editar Material / Producto • ${productoEditar?.codigo}`
                  : "Alta de Nuevo Material / Producto en Inventario"}
              </h2>
              <p className="text-xs text-slate-200">
                Configura unidades de venta, equivalencia automática de stock
                (ej. piezas por tonelada) y descuentos
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-900/40 hover:bg-slate-900/70 text-slate-200 hover:text-white shrink-0 transition"
            title="Cerrar"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 min-h-0 flex flex-col overflow-hidden"
        >
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
            {/* Columna Izquierda: Datos Generales, Costo y Existencias */}
            <div className="lg:col-span-5 p-5 sm:p-6 bg-white border-b lg:border-b-0 lg:border-r border-slate-300 lg:overflow-y-auto space-y-4">
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                      Categoría *
                    </label>
                    <select
                      value={categoria}
                      onChange={(e) =>
                        setCategoria(e.target.value as CategoriaMaterial)
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-[#F8F9FA] text-xs font-bold text-slate-900"
                    >
                      <option value="POLVOS">
                        POLVOS (Arena, Grava, Tezontle)
                      </option>
                      <option value="ACEROS">
                        ACEROS (Varilla, Alambre)
                      </option>
                      <option value="CEMENTOS">CEMENTOS (Bultos, Cal)</option>
                      <option value="PLOMERIA">
                        PLOMERÍA (Tubos, Tinacos)
                      </option>
                      <option value="FERRETERIA">
                        FERRETERÍA (Herramienta)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                      Código / SKU
                    </label>
                    <input
                      type="text"
                      value={codigo}
                      onChange={(e) => setCodigo(e.target.value.toUpperCase())}
                      placeholder={codigoSugerido()}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono font-bold text-slate-900 uppercase"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Ubicación en Patio / Bodega
                  </label>
                  <input
                    type="text"
                    value={ubicacionPatio}
                    onChange={(e) => setUbicacionPatio(e.target.value)}
                    placeholder="Ej. Patio Norte - Bahía 4"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Nombre del Material / Producto *
                  </label>
                  <input
                    ref={inputNombreProductoRef}
                    type="text"
                    required
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej. Grava Triturada 3/4 / Arena de Mina Cernida / Varilla Corrugada 3/8"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                    Descripción / Detalles Adicionales
                  </label>
                  <input
                    type="text"
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                    placeholder="Ej. Venta por Camión, m², Carretilla o Bote; material limpio para concreto"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>

              {/* Costo y Existencias de Inventario con Resumen de Equivalencias Automáticas */}
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                      Costo Reposición
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={costoUnitario}
                      onChange={(e) => setCostoUnitario(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                      Stock Actual ({etiquetaPrincipalActual})
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      min="0"
                      value={stockActual}
                      onChange={(e) => setStockActual(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-black text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                      Stock Mínimo ({etiquetaPrincipalActual})
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      min="0"
                      value={stockMinimo}
                      onChange={(e) => setStockMinimo(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900"
                    />
                  </div>
                </div>

                {unidadesSeleccionadas.length > 1 && (
                  <div className="p-3 rounded-xl bg-slate-900 text-white space-y-2 text-xs">
                    <span className="block font-bold text-slate-300">
                      Stock equivalente calculado automáticamente:
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {unidadesSeleccionadas.map((u) => {
                        const def = obtenerDefinicionUnidad(u.unidadMedida);
                        const eq = calcularEquivalenciaStockUnidad(
                          {
                            unidadMedida:
                              unidadPrincipalDraft?.unidadMedida || "M2",
                            unidadEtiqueta: etiquetaPrincipalActual,
                            stockActual: stockActualNumero,
                          },
                          {
                            unidadMedida: u.unidadMedida,
                            unidadEtiqueta:
                              u.unidadEtiqueta || def.etiquetaDefault,
                            precioUnitario: Number(u.precioUnitario || 0),
                            permiteDecimales: u.permiteDecimales,
                            pasoIncremento: Number(u.pasoIncremento || 1),
                            modoEquivalenciaStock: u.modoEquivalenciaStock,
                            valorEquivalenciaStock: Number(
                              u.valorEquivalenciaStock ||
                                u.piezasPorToneladaReferencia ||
                                1
                            ),
                          },
                          1
                        );
                        return (
                          <span
                            key={`resumen-eq-${u.unidadMedida}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 font-black text-amber-300"
                          >
                            <IconoUnidadMedida
                              unidad={u.unidadMedida}
                              className="w-3.5 h-3.5"
                            />
                            {formatearCantidadStock(eq.stockDisponibleEnUnidad)}{" "}
                            {u.unidadEtiqueta || def.etiquetaDefault}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Columna Derecha: Checklist de Unidades, Precios y Descuentos */}
            <div className="lg:col-span-7 p-5 sm:p-6 bg-[#F8F9FA] lg:overflow-y-auto space-y-4">
              <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-black uppercase text-slate-900">
                  1. Checklist de Unidades de Medida para este Producto *
                </h3>
                <p className="text-[11px] text-slate-600">
                  Marca todas las presentaciones en las que vendes este material
                  (ej. m², Camión, Carretilla, Bote, Ton, Pieza)
                </p>
              </div>
              <button
                type="button"
                onClick={handleSeleccionarPresetPolvos}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-300 text-blue-900 text-[11px] font-extrabold transition"
                title="Marcar rápidamente m², Camión, Carretilla y Bote"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                Marcar Kit Agregados (m² + Camión + Carretilla + Bote)
              </button>
            </div>

            {/* Cuadrícula de Checklist con Iconos */}
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2">
              {CATALOGO_UNIDADES_MEDIDA.map((def) => {
                const draft = mapaUnidades[def.id];
                const marcada = Boolean(draft?.seleccionada);
                return (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() => handleToggleUnidad(def.id)}
                    className={`p-2.5 rounded-xl border-2 text-left transition flex items-center gap-2.5 ${
                      marcada
                        ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                        : "bg-white text-slate-800 border-slate-300 hover:border-slate-400"
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                        marcada
                          ? "bg-green-500 border-green-400 text-slate-950"
                          : "bg-slate-100 border-slate-300 text-transparent"
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>

                    <div
                      className={`p-1.5 rounded-lg shrink-0 ${
                        marcada
                          ? "bg-slate-800 text-amber-300"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      <IconoUnidadMedida unidad={def.id} className="w-4 h-4" />
                    </div>

                    <div className="min-w-0">
                      <p className="text-xs font-extrabold truncate">
                        {def.nombre}
                      </p>
                      <p
                        className={`text-[10px] truncate ${
                          marcada ? "text-slate-300" : "text-slate-500"
                        }`}
                      >
                        {def.decimalDefault ? "Fraccionable" : "Por entero"}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selector rápido de peso del Bulto / Saco al seleccionarlo en el checklist */}
            {mapaUnidades.BULTO?.seleccionada && (
              <div className="rounded-xl border-2 border-amber-400 bg-amber-50/80 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-amber-500 text-slate-950 shrink-0">
                      <Scale className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-black text-slate-900 block">
                        Peso del Bulto / Saco (kg) *
                      </span>
                      <span className="text-[11px] text-amber-950 font-medium">
                        Elige un peso estándar o escribe los kg exactos de este
                        saco (ej. 50 kg o 25 kg)
                      </span>
                    </div>
                  </div>

                  <span className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-[11px] font-black text-slate-900">
                    Etiqueta: {mapaUnidades.BULTO.unidadEtiqueta || "Bulto 50kg"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {PESOS_BULTO_COMUNES_KG.map((pesoPreset) => {
                    const activo =
                      Number(mapaUnidades.BULTO.pesoBultoKg || 0) ===
                      pesoPreset;
                    return (
                      <button
                        key={`peso-bulto-${pesoPreset}`}
                        type="button"
                        onClick={() =>
                          handleCambiarPesoBulto(String(pesoPreset))
                        }
                        className={`px-3 py-1.5 rounded-lg border-2 text-xs font-black transition ${
                          activo
                            ? "bg-slate-900 text-white border-slate-900 shadow-2xs"
                            : "bg-white text-slate-800 border-amber-300 hover:border-slate-900"
                        }`}
                      >
                        {pesoPreset} kg
                      </button>
                    );
                  })}

                  <div className="flex items-center gap-1.5 ml-auto bg-white px-2.5 py-1 rounded-lg border border-amber-300">
                    <span className="text-[11px] font-extrabold text-slate-600">
                      Otro peso:
                    </span>
                    <input
                      type="number"
                      min="0.5"
                      step="0.5"
                      value={mapaUnidades.BULTO.pesoBultoKg}
                      onChange={(e) => handleCambiarPesoBulto(e.target.value)}
                      placeholder="Ej. 50"
                      className="w-20 px-2 py-1 rounded border border-slate-300 text-xs font-black text-slate-900 focus:outline-none focus:border-blue-700"
                    />
                    <span className="text-xs font-extrabold text-slate-700">
                      kg
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Tarjetas de Configuración de Precio, Equivalencia de Stock y Descuento */}
            {unidadesSeleccionadas.length === 0 ? (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-xs font-bold text-amber-900 text-center">
                Selecciona al menos una unidad de medida arriba para configurar
                su precio específico.
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase text-slate-800">
                    2. Precio, Equivalencia de Stock y Descuentos (
                    {unidadesSeleccionadas.length}{" "}
                    {unidadesSeleccionadas.length === 1
                      ? "unidad seleccionada"
                      : "unidades seleccionadas"}
                    )
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    Estos iconos aparecerán en el catálogo antes del precio
                  </span>
                </div>

                {unidadesSeleccionadas.map((u) => {
                  const def = obtenerDefinicionUnidad(u.unidadMedida);
                  const esPieza = u.unidadMedida === "PIEZA";
                  const umbralNum = Math.max(
                    1,
                    Math.round(Number(u.cantidadMinimaDescuento || 1))
                  );
                  const calculoPreview = calcularPrecioUnidadConDescuento(
                    {
                      precioUnitario: Number(u.precioUnitario || 0),
                      aplicaDescuentoUnidadCompleta:
                        u.aplicaDescuentoUnidadCompleta,
                      tipoDescuento: u.tipoDescuento,
                      valorDescuento: Number(u.valorDescuento || 0),
                      cantidadMinimaDescuento: umbralNum,
                      precioMayoreoPorUnidad: Number(
                        u.precioMayoreoPorUnidad || 0
                      ),
                    },
                    umbralNum
                  );

                  const equivPreview = calcularEquivalenciaStockUnidad(
                    {
                      unidadMedida:
                        unidadPrincipalDraft?.unidadMedida || "M2",
                      unidadEtiqueta: etiquetaPrincipalActual,
                      stockActual: stockActualNumero,
                    },
                    {
                      unidadMedida: u.unidadMedida,
                      unidadEtiqueta: u.unidadEtiqueta || def.etiquetaDefault,
                      precioUnitario: Number(u.precioUnitario || 0),
                      permiteDecimales: u.permiteDecimales,
                      pasoIncremento: Number(u.pasoIncremento || 1),
                      modoEquivalenciaStock: u.modoEquivalenciaStock,
                      valorEquivalenciaStock: Number(
                        u.valorEquivalenciaStock ||
                          u.piezasPorToneladaReferencia ||
                          1
                      ),
                    },
                    esPieza ? umbralNum : 1
                  );

                  return (
                    <div
                      key={u.unidadMedida}
                      className={`p-3.5 rounded-xl border-2 bg-white space-y-3 ${
                        u.esPrincipal
                          ? "border-blue-600 ring-2 ring-blue-600/10"
                          : "border-slate-300"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-slate-900 text-amber-300 flex items-center justify-center shrink-0">
                            <IconoUnidadMedida
                              unidad={u.unidadMedida}
                              className="w-5 h-5"
                            />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-black text-slate-900">
                                {def.nombre}
                              </span>
                              {u.unidadMedida === "BULTO" &&
                                Number(u.pesoBultoKg || 0) > 0 && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-400 text-[10px] font-black">
                                    {u.pesoBultoKg} kg
                                  </span>
                                )}
                              {u.esPrincipal ? (
                                <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-900 border border-blue-300 text-[10px] font-extrabold">
                                  Unidad Principal de Stock ({stockActualNumero}{" "}
                                  {etiquetaPrincipalActual})
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 border border-slate-300 text-[10px] font-extrabold">
                                  Stock equivalente:{" "}
                                  {formatearCantidadStock(
                                    equivPreview.stockDisponibleEnUnidad
                                  )}{" "}
                                  {u.unidadEtiqueta || def.etiquetaDefault}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500">
                              {def.descripcion}
                            </p>
                          </div>
                        </div>

                        {!u.esPrincipal && (
                          <button
                            type="button"
                            onClick={() =>
                              handleMarcarPrincipal(u.unidadMedida)
                            }
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 border border-slate-300 hover:border-blue-400 text-[11px] font-bold text-slate-700 hover:text-blue-900 transition"
                          >
                            Usar como unidad principal de stock
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[10px] font-extrabold uppercase text-slate-600 mb-1">
                            Precio Específico (
                            {u.unidadEtiqueta || def.etiquetaDefault}) *
                          </label>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-slate-500">
                              $
                            </span>
                            <input
                              type="number"
                              required
                              step="0.01"
                              min="0.01"
                              value={u.precioUnitario}
                              onChange={(e) =>
                                handleActualizarCampoUnidad(u.unidadMedida, {
                                  precioUnitario: e.target.value,
                                })
                              }
                              placeholder="0.00"
                              className="w-full pl-7 pr-3 py-2 rounded-lg border-2 border-blue-500 bg-white text-xs font-black text-slate-900"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] font-extrabold uppercase text-slate-600 mb-1">
                            Etiqueta de Unidad en Ticket
                          </label>
                          <input
                            type="text"
                            value={u.unidadEtiqueta}
                            onChange={(e) =>
                              handleActualizarCampoUnidad(u.unidadMedida, {
                                unidadEtiqueta: e.target.value,
                              })
                            }
                            placeholder={def.etiquetaDefault}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-extrabold uppercase text-slate-600 mb-1">
                            Modo de Venta en Catálogo
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              handleActualizarCampoUnidad(u.unidadMedida, {
                                permiteDecimales: !u.permiteDecimales,
                                pasoIncremento: !u.permiteDecimales
                                  ? "0.5"
                                  : "1",
                              })
                            }
                            className={`w-full px-3 py-2 rounded-lg border text-xs font-extrabold transition flex items-center justify-between ${
                              u.permiteDecimales
                                ? "bg-indigo-50 border-indigo-400 text-indigo-950"
                                : "bg-slate-100 border-slate-300 text-slate-800"
                            }`}
                          >
                            <span>
                              {u.permiteDecimales
                                ? "Fracciones y Enteros (+0.5, +1)"
                                : "Solo Unidades Enteras (+1, +2)"}
                            </span>
                          </button>
                        </div>
                      </div>

                      {/* Equivalencia Automática de Stock con la Unidad Principal (ej. Cuántas Piezas contiene 1 Tonelada) */}
                      {!u.esPrincipal && (
                        <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-extrabold text-blue-950 flex items-center gap-1.5">
                              <Layers className="w-3.5 h-3.5 text-blue-700" />
                              Conversión Automática de Stock respecto a{" "}
                              {etiquetaPrincipalActual}
                            </span>

                            <div className="inline-flex rounded-lg border border-blue-300 bg-white p-0.5 text-[10px] font-black">
                              <button
                                type="button"
                                onClick={() =>
                                  handleActualizarCampoUnidad(u.unidadMedida, {
                                    modoEquivalenciaStock:
                                      "UNIDADES_POR_PRINCIPAL",
                                  })
                                }
                                className={`px-2 py-1 rounded-md transition ${
                                  u.modoEquivalenciaStock ===
                                  "UNIDADES_POR_PRINCIPAL"
                                    ? "bg-blue-700 text-white"
                                    : "text-slate-700 hover:bg-slate-100"
                                }`}
                              >
                                1 {etiquetaPrincipalActual} contiene X{" "}
                                {u.unidadEtiqueta || def.etiquetaDefault}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleActualizarCampoUnidad(u.unidadMedida, {
                                    modoEquivalenciaStock:
                                      "PRINCIPAL_POR_UNIDAD",
                                  })
                                }
                                className={`px-2 py-1 rounded-md transition ${
                                  u.modoEquivalenciaStock ===
                                  "PRINCIPAL_POR_UNIDAD"
                                    ? "bg-blue-700 text-white"
                                    : "text-slate-700 hover:bg-slate-100"
                                }`}
                              >
                                1 {u.unidadEtiqueta || def.etiquetaDefault}{" "}
                                equivale a X {etiquetaPrincipalActual}
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-700 shrink-0">
                                {u.modoEquivalenciaStock ===
                                "UNIDADES_POR_PRINCIPAL"
                                  ? `1 ${etiquetaPrincipalActual} contiene:`
                                  : `1 ${
                                      u.unidadEtiqueta || def.etiquetaDefault
                                    } equivale a:`}
                              </span>
                              <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                value={u.valorEquivalenciaStock}
                                onChange={(e) => {
                                  const nuevoVal = e.target.value;
                                  const parcial: Partial<UnidadChecklistDraft> =
                                    {
                                      valorEquivalenciaStock: nuevoVal,
                                    };
                                  if (esPieza) {
                                    parcial.piezasPorToneladaReferencia =
                                      nuevoVal;
                                    const numPzas = Number(nuevoVal || 0);
                                    if (
                                      precioToneladaConfigurado > 0 &&
                                      numPzas > 0 &&
                                      u.tipoDescuento ===
                                        "PRECIO_TONELADA_MAYOREO"
                                    ) {
                                      parcial.precioMayoreoPorUnidad = String(
                                        Number(
                                          (
                                            precioToneladaConfigurado / numPzas
                                          ).toFixed(2)
                                        )
                                      );
                                    }
                                  }
                                  handleActualizarCampoUnidad(
                                    u.unidadMedida,
                                    parcial
                                  );
                                }}
                                placeholder="Ej. 150"
                                className="w-24 px-3 py-1.5 rounded-lg border-2 border-blue-500 bg-white text-xs font-black text-slate-900"
                              />
                              <span className="text-xs font-bold text-slate-800">
                                {u.modoEquivalenciaStock ===
                                "UNIDADES_POR_PRINCIPAL"
                                  ? u.unidadEtiqueta || def.etiquetaDefault
                                  : etiquetaPrincipalActual}
                              </span>
                            </div>

                            <div className="text-[11px] text-blue-950 leading-snug">
                              <span className="font-black">
                                Stock calculado:{" "}
                                {formatearCantidadStock(
                                  equivPreview.stockDisponibleEnUnidad
                                )}{" "}
                                {u.unidadEtiqueta || def.etiquetaDefault}
                              </span>{" "}
                              <span className="text-blue-800">
                                (Si vendes{" "}
                                {esPieza ? umbralNum : 1}{" "}
                                {u.unidadEtiqueta || def.etiquetaDefault},
                                descuenta{" "}
                                <strong>
                                  {formatearCantidadStock(
                                    equivPreview.descuentoEnStockPrincipal
                                  )}{" "}
                                  {etiquetaPrincipalActual}
                                </strong>{" "}
                                → quedan{" "}
                                <strong>
                                  {formatearCantidadStock(
                                    equivPreview.stockRestantePrincipal
                                  )}{" "}
                                  {etiquetaPrincipalActual}
                                </strong>{" "}
                                /{" "}
                                <strong>
                                  {formatearCantidadStock(
                                    equivPreview.stockRestanteEnUnidad
                                  )}{" "}
                                  {u.unidadEtiqueta || def.etiquetaDefault}
                                </strong>
                                )
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Pregunta de Descuento por Unidad Completa o A partir de N Piezas (Precio Tonelada) */}
                      <div className="pt-2 border-t border-slate-100">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={u.aplicaDescuentoUnidadCompleta}
                              onChange={(e) =>
                                handleActualizarCampoUnidad(u.unidadMedida, {
                                  aplicaDescuentoUnidadCompleta:
                                    e.target.checked,
                                })
                              }
                              className="w-4 h-4 accent-green-700 rounded"
                            />
                            <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1">
                              <Tag className="w-3.5 h-3.5 text-green-700" />
                              {esPieza
                                ? "¿Aplicar descuento o respetar precio de Tonelada a partir de cierta cantidad de piezas (ej. 75 piezas)?"
                                : `¿Aplicar descuento si el cliente lleva esta unidad completa (1 o más ${
                                    u.unidadEtiqueta || def.etiquetaDefault
                                  })?`}
                            </span>
                          </label>

                          {u.aplicaDescuentoUnidadCompleta &&
                            calculoPreview.tieneReglaDescuento && (
                              <span className="px-2.5 py-1 rounded-full bg-green-100 border border-green-400 text-green-900 text-[11px] font-black">
                                {umbralNum > 1
                                  ? `A partir de ${umbralNum} pzas: `
                                  : "Unidad completa: "}
                                {formatearMoneda(
                                  calculoPreview.precioUnidadCompletaConDescuento
                                )}{" "}
                                c/u (Ahorra{" "}
                                {formatearMoneda(
                                  calculoPreview.descuentoPorUnidadCompleta
                                )}
                                /u)
                              </span>
                            )}
                        </div>

                        {u.aplicaDescuentoUnidadCompleta && (
                          <div className="mt-2.5 bg-green-50/70 border border-green-300 rounded-xl p-3 space-y-3">
                            {esPieza ? (
                              <>
                                {/* Configuración especial para PIEZA (ej. Varilla a partir de 75 piezas se respeta precio de Tonelada) */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <div>
                                    <label className="block text-[10px] font-extrabold uppercase text-green-950 mb-1">
                                      A partir de cuántas piezas aplica *
                                    </label>
                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="number"
                                        min="1"
                                        step="1"
                                        value={u.cantidadMinimaDescuento}
                                        onChange={(e) =>
                                          handleActualizarCampoUnidad(
                                            u.unidadMedida,
                                            {
                                              cantidadMinimaDescuento:
                                                e.target.value,
                                            }
                                          )
                                        }
                                        placeholder="Ej. 75"
                                        className="w-24 px-3 py-1.5 rounded-lg border-2 border-green-600 bg-white text-xs font-black text-slate-900"
                                      />
                                      <span className="text-xs font-bold text-green-900">
                                        piezas
                                      </span>
                                      {[50, 75, 100].map((presetCant) => (
                                        <button
                                          key={presetCant}
                                          type="button"
                                          onClick={() =>
                                            handleActualizarCampoUnidad(
                                              u.unidadMedida,
                                              {
                                                cantidadMinimaDescuento:
                                                  String(presetCant),
                                              }
                                            )
                                          }
                                          className={`px-2 py-1 rounded-md text-[10px] font-black border transition ${
                                            Number(
                                              u.cantidadMinimaDescuento
                                            ) === presetCant
                                              ? "bg-green-800 text-white border-green-900"
                                              : "bg-white text-green-900 border-green-300 hover:bg-green-100"
                                          }`}
                                        >
                                          {presetCant} pzas
                                        </button>
                                      ))}
                                    </div>
                                  </div>

                                  <div>
                                    <label className="block text-[10px] font-extrabold uppercase text-green-950 mb-1">
                                      Modalidad de Descuento en Piezas
                                    </label>
                                    <div className="grid grid-cols-3 gap-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleActualizarCampoUnidad(
                                            u.unidadMedida,
                                            {
                                              tipoDescuento:
                                                "PRECIO_TONELADA_MAYOREO",
                                            }
                                          )
                                        }
                                        className={`py-1.5 px-2 rounded-lg text-[11px] font-black border transition ${
                                          u.tipoDescuento ===
                                          "PRECIO_TONELADA_MAYOREO"
                                            ? "bg-green-700 text-white border-green-800"
                                            : "bg-white text-slate-700 border-slate-300"
                                        }`}
                                      >
                                        Precio Tonelada
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleActualizarCampoUnidad(
                                            u.unidadMedida,
                                            { tipoDescuento: "MONTO" }
                                          )
                                        }
                                        className={`py-1.5 px-2 rounded-lg text-[11px] font-black border transition ${
                                          u.tipoDescuento === "MONTO"
                                            ? "bg-green-700 text-white border-green-800"
                                            : "bg-white text-slate-700 border-slate-300"
                                        }`}
                                      >
                                        $ Descuento
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleActualizarCampoUnidad(
                                            u.unidadMedida,
                                            { tipoDescuento: "PORCENTAJE" }
                                          )
                                        }
                                        className={`py-1.5 px-2 rounded-lg text-[11px] font-black border transition ${
                                          u.tipoDescuento === "PORCENTAJE"
                                            ? "bg-green-700 text-white border-green-800"
                                            : "bg-white text-slate-700 border-slate-300"
                                        }`}
                                      >
                                        % Porcentaje
                                      </button>
                                    </div>
                                  </div>
                                </div>

                                {u.tipoDescuento ===
                                "PRECIO_TONELADA_MAYOREO" ? (
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-green-200">
                                    <div>
                                      <label className="block text-[10px] font-extrabold uppercase text-green-950 mb-1">
                                        Piezas por Tonelada
                                      </label>
                                      <div className="flex items-center gap-1.5">
                                        <input
                                          type="number"
                                          min="1"
                                          step="1"
                                          value={u.piezasPorToneladaReferencia}
                                          onChange={(e) => {
                                            const pzasTon = Number(
                                              e.target.value || 0
                                            );
                                            const nuevoParcial: Partial<UnidadChecklistDraft> =
                                              {
                                                piezasPorToneladaReferencia:
                                                  e.target.value,
                                                valorEquivalenciaStock:
                                                  e.target.value,
                                                modoEquivalenciaStock:
                                                  "UNIDADES_POR_PRINCIPAL",
                                              };
                                            if (
                                              precioToneladaConfigurado > 0 &&
                                              pzasTon > 0
                                            ) {
                                              nuevoParcial.precioMayoreoPorUnidad =
                                                String(
                                                  Number(
                                                    (
                                                      precioToneladaConfigurado /
                                                      pzasTon
                                                    ).toFixed(2)
                                                  )
                                                );
                                            }
                                            handleActualizarCampoUnidad(
                                              u.unidadMedida,
                                              nuevoParcial
                                            );
                                          }}
                                          placeholder="Ej. 150"
                                          className="w-full px-3 py-1.5 rounded-lg border border-green-400 bg-white text-xs font-bold text-slate-900"
                                        />
                                        {precioToneladaConfigurado > 0 &&
                                          Number(
                                            u.piezasPorToneladaReferencia || 0
                                          ) > 0 && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const pzasTon = Number(
                                                  u.piezasPorToneladaReferencia ||
                                                    150
                                                );
                                                const calc = Number(
                                                  (
                                                    precioToneladaConfigurado /
                                                    pzasTon
                                                  ).toFixed(2)
                                                );
                                                handleActualizarCampoUnidad(
                                                  u.unidadMedida,
                                                  {
                                                    precioMayoreoPorUnidad:
                                                      String(calc),
                                                  }
                                                );
                                              }}
                                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-green-700 hover:bg-green-800 text-white text-[10px] font-black shrink-0"
                                              title="Calcular precio por pieza dividiendo el precio de Tonelada entre las piezas por tonelada"
                                            >
                                              <Calculator className="w-3 h-3" />
                                              Calcular
                                            </button>
                                          )}
                                      </div>
                                    </div>

                                    <div>
                                      <label className="block text-[10px] font-extrabold uppercase text-green-950 mb-1">
                                        Precio por Pieza Respetando Tonelada ($)
                                        *
                                      </label>
                                      <input
                                        type="number"
                                        step="0.01"
                                        min="0.01"
                                        value={u.precioMayoreoPorUnidad}
                                        onChange={(e) =>
                                          handleActualizarCampoUnidad(
                                            u.unidadMedida,
                                            {
                                              precioMayoreoPorUnidad:
                                                e.target.value,
                                            }
                                          )
                                        }
                                        placeholder="Ej. 126.00"
                                        className="w-full px-3 py-1.5 rounded-lg border-2 border-green-600 bg-white text-xs font-black text-slate-900"
                                      />
                                    </div>

                                    <div className="flex flex-col justify-center text-[11px] text-green-950">
                                      <span className="font-bold">
                                        Regla automática en POS:
                                      </span>
                                      <span>
                                        Menos de{" "}
                                        <strong>{umbralNum} pzas</strong> cobra{" "}
                                        <strong>
                                          {formatearMoneda(
                                            Number(u.precioUnitario || 0)
                                          )}
                                        </strong>
                                        ; a partir de{" "}
                                        <strong>{umbralNum} pzas</strong>{" "}
                                        respeta{" "}
                                        <strong>
                                          {formatearMoneda(
                                            calculoPreview.precioUnidadCompletaConDescuento
                                          )}{" "}
                                          c/u
                                        </strong>
                                        .
                                      </span>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-green-200">
                                    <div>
                                      <label className="block text-[10px] font-extrabold uppercase text-green-950 mb-1">
                                        {u.tipoDescuento === "PORCENTAJE"
                                          ? `Porcentaje de Descuento a partir de ${umbralNum} pzas (%)`
                                          : `Descuento por Pieza a partir de ${umbralNum} pzas ($)`}
                                      </label>
                                      <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={u.valorDescuento}
                                        onChange={(e) =>
                                          handleActualizarCampoUnidad(
                                            u.unidadMedida,
                                            {
                                              valorDescuento: e.target.value,
                                            }
                                          )
                                        }
                                        placeholder={
                                          u.tipoDescuento === "PORCENTAJE"
                                            ? "Ej. 10"
                                            : "Ej. 19.00"
                                        }
                                        className="w-full px-3 py-1.5 rounded-lg border border-green-400 bg-white text-xs font-black text-slate-900"
                                      />
                                    </div>
                                    <div className="flex flex-col justify-center text-[11px] text-green-950">
                                      <span className="font-bold">
                                        Regla automática en POS:
                                      </span>
                                      <span>
                                        A partir de{" "}
                                        <strong>{umbralNum} piezas</strong> cada
                                        pieza queda en{" "}
                                        <strong>
                                          {formatearMoneda(
                                            calculoPreview.precioUnidadCompletaConDescuento
                                          )}
                                        </strong>
                                        .
                                      </span>
                                    </div>
                                  </div>
                                )}
                              </>
                            ) : (
                              /* Configuración estándar de descuento por unidad completa (m², Camión, Ton, etc.) */
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <div>
                                  <label className="block text-[10px] font-extrabold uppercase text-green-900 mb-1">
                                    Tipo de Descuento
                                  </label>
                                  <div className="grid grid-cols-2 gap-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleActualizarCampoUnidad(
                                          u.unidadMedida,
                                          { tipoDescuento: "MONTO" }
                                        )
                                      }
                                      className={`py-1.5 px-2 rounded-lg text-xs font-black border transition ${
                                        u.tipoDescuento === "MONTO"
                                          ? "bg-green-700 text-white border-green-800"
                                          : "bg-white text-slate-700 border-slate-300"
                                      }`}
                                    >
                                      $ Monto MXN
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleActualizarCampoUnidad(
                                          u.unidadMedida,
                                          { tipoDescuento: "PORCENTAJE" }
                                        )
                                      }
                                      className={`py-1.5 px-2 rounded-lg text-xs font-black border transition ${
                                        u.tipoDescuento === "PORCENTAJE"
                                          ? "bg-green-700 text-white border-green-800"
                                          : "bg-white text-slate-700 border-slate-300"
                                      }`}
                                    >
                                      % Porcentaje
                                    </button>
                                  </div>
                                </div>

                                <div>
                                  <label className="block text-[10px] font-extrabold uppercase text-green-900 mb-1">
                                    {u.tipoDescuento === "PORCENTAJE"
                                      ? "Porcentaje de Descuento (%)"
                                      : "Descuento por Unidad Completa ($)"}
                                  </label>
                                  <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={u.valorDescuento}
                                    onChange={(e) =>
                                      handleActualizarCampoUnidad(
                                        u.unidadMedida,
                                        {
                                          valorDescuento: e.target.value,
                                        }
                                      )
                                    }
                                    placeholder={
                                      u.tipoDescuento === "PORCENTAJE"
                                        ? "Ej. 5"
                                        : "Ej. 50.00"
                                    }
                                    className="w-full px-3 py-1.5 rounded-lg border border-green-400 bg-white text-xs font-black text-slate-900"
                                  />
                                </div>

                                <div className="flex flex-col justify-center text-[11px] text-green-950">
                                  <span className="font-bold">
                                    Regla en el Catálogo:
                                  </span>
                                  <span>
                                    Si pide fracción (0.5) cobra{" "}
                                    <strong>
                                      {formatearMoneda(
                                        Number(u.precioUnitario || 0)
                                      )}
                                    </strong>{" "}
                                    base; en unidad completa cobra{" "}
                                    <strong>
                                      {formatearMoneda(
                                        calculoPreview.precioUnidadCompletaConDescuento
                                      )}
                                    </strong>
                                    .
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              )}
              </div>
            </div>
          </div>

          {/* Barra inferior fija con error de validación y acciones */}
          <div className="shrink-0 bg-white border-t border-slate-200 px-5 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
            {errorValidacion ? (
              <div className="flex-1 min-w-[220px] px-3 py-2 rounded-xl bg-red-50 border border-red-300 text-xs font-bold text-red-800">
                {errorValidacion}
              </div>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg ${
                  esEdicion
                    ? "bg-blue-700 hover:bg-blue-800"
                    : "bg-green-700 hover:bg-green-800"
                } text-white text-xs font-black transition shadow-2xs`}
              >
                <CheckCircle2 className="w-4 h-4" />
                {esEdicion
                  ? "Guardar Cambios y Unidades"
                  : "Agregar Producto al Inventario"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
