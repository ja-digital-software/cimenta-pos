"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Banknote,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Eye,
  Camera,
  Search,
  Trash2,
  Hash,
  User,
  FileSpreadsheet,
  X,
  ArrowDownLeft,
  ArrowUpRight,
  History,
  Calculator,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  RotateCcw,
  GitMerge,
  Lock,
} from "lucide-react";
import {
  ClienteItem,
  EstatusPago,
  MovimientoCajaItem,
  MovimientoInventarioItem,
  NotaRemisionItem,
  TipoMovimientoCaja,
} from "@/types/pos";
import { formatearMoneda } from "@/lib/storage";
import { esCotizacionNota } from "@/lib/credito";
import { MovimientoCajaModal } from "@/components/MovimientoCajaModal";
import { HistorialMovimientosCajaModal } from "@/components/HistorialMovimientosCajaModal";
import {
  CorteCuentaAnimadoModal,
  PartidaCorteDetalle,
} from "@/components/CorteCuentaAnimadoModal";

interface CorteCajaPanelProps {
  notas: NotaRemisionItem[];
  clientes?: ClienteItem[];
  movimientosCaja?: MovimientoCajaItem[];
  movimientosInventario?: MovimientoInventarioItem[];
  onRegistrarMovimientoCaja?: (movimiento: MovimientoCajaItem) => void;
  onVerDetalleNota: (nota: NotaRemisionItem) => void;
  onAbrirEvidencias: (nota: NotaRemisionItem) => void;
  onValidarPagoRapido: (notaId: string, estatus: EstatusPago) => void;
  onAbrirEstadoCuentaCliente?: (nota: NotaRemisionItem) => void;
  onSolicitarEditarPrecioNota?: (nota: NotaRemisionItem) => void;
  onAbrirMergeNotas?: (
    notaInicial?: NotaRemisionItem,
    nombreCliente?: string
  ) => void;
  onSolicitarEliminarNota?: (nota: NotaRemisionItem) => void;
}

type FiltroPeriodo = "HOY" | "SEMANA" | "MES" | "TODAS" | "PERSONALIZADO";
type TipoFiltroBuscador =
  | "CLIENTE"
  | "PUBLICO_GENERAL"
  | "FECHA"
  | "REFERENCIA"
  | "COTIZACIONES";

function obtenerFechaLocalIso(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

function esPublicoEnGeneralNota(n: NotaRemisionItem): boolean {
  const nombre = n.nombreCliente.toLowerCase();
  return (
    n.clienteId === "cli-mostrador" ||
    nombre.includes("público en general") ||
    nombre.includes("publico en general") ||
    nombre.includes("mostrador")
  );
}

export function CorteCajaPanel({
  notas,
  clientes = [],
  movimientosCaja = [],
  movimientosInventario = [],
  onRegistrarMovimientoCaja,
  onVerDetalleNota,
  onAbrirEvidencias,
  onValidarPagoRapido,
  onAbrirEstadoCuentaCliente,
  onSolicitarEditarPrecioNota,
  onAbrirMergeNotas,
  onSolicitarEliminarNota,
}: CorteCajaPanelProps) {
  const hoyIso = obtenerFechaLocalIso(new Date());
  const hace7DiasIso = obtenerFechaLocalIso(new Date(Date.now() - 7 * 86400000));

  // Por defecto se posiciona en "HOY" ("Día (Hoy)")
  const [periodo, setPeriodo] = useState<FiltroPeriodo>("HOY");
  const [fechaInicio, setFechaInicio] = useState<string>(hace7DiasIso);
  const [fechaFin, setFechaFin] = useState<string>(hoyIso);
  const [historialNotasDesplegado, setHistorialNotasDesplegado] =
    useState<boolean>(true);
  const [tipoModalCajaAbierto, setTipoModalCajaAbierto] =
    useState<TipoMovimientoCaja | null>(null);
  const [modalHistorialCajaAbierto, setModalHistorialCajaAbierto] =
    useState<boolean>(false);
  const [modalCorteAnimadoAbierto, setModalCorteAnimadoAbierto] =
    useState<boolean>(false);

  // Filtro único del buscador (solo 4 opciones: Cliente, Público en General, Fecha, Número de Referencia)
  const [tipoFiltroBuscador, setTipoFiltroBuscador] =
    useState<TipoFiltroBuscador>("CLIENTE");
  const [busquedaHistorial, setBusquedaHistorial] = useState<string>("");
  const [mostrarSugerenciasCliente, setMostrarSugerenciasCliente] =
    useState<boolean>(false);
  const [fechaBusquedaInicio, setFechaBusquedaInicio] =
    useState<string>(hoyIso);
  const [fechaBusquedaFin, setFechaBusquedaFin] = useState<string>("");

  const hayFiltrosActivosCorte =
    periodo !== "HOY" ||
    tipoFiltroBuscador !== "CLIENTE" ||
    busquedaHistorial.trim() !== "" ||
    mostrarSugerenciasCliente ||
    fechaBusquedaFin !== "";

  const limpiarFiltrosCorte = () => {
    setPeriodo("HOY");
    setFechaInicio(hace7DiasIso);
    setFechaFin(hoyIso);
    setTipoFiltroBuscador("CLIENTE");
    setBusquedaHistorial("");
    setMostrarSugerenciasCliente(false);
    setFechaBusquedaInicio(hoyIso);
    setFechaBusquedaFin("");
  };

  useEffect(() => {
    const handleEscCortes = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;

      // Primero cerrar modales propios de CorteCajaPanel
      if (modalCorteAnimadoAbierto) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setModalCorteAnimadoAbierto(false);
        return;
      }
      if (modalHistorialCajaAbierto) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setModalHistorialCajaAbierto(false);
        return;
      }
      if (tipoModalCajaAbierto !== null) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setTipoModalCajaAbierto(null);
        return;
      }

      // No limpiar filtros si existe algún modal padre abierto
      if (document.body.querySelector(".fixed.inset-0")) {
        return;
      }

      if (hayFiltrosActivosCorte) {
        e.preventDefault();
        limpiarFiltrosCorte();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      }
    };

    window.addEventListener("keydown", handleEscCortes, { capture: true });
    return () =>
      window.removeEventListener("keydown", handleEscCortes, { capture: true });
  });

  useEffect(() => {
    const handleAccionCorteIA = (e: Event) => {
      const custom = e as CustomEvent<{ accion?: string }>;
      const acc = custom.detail?.accion;
      if (acc === "ABRIR_INGRESO_CAJA") {
        setTipoModalCajaAbierto("INGRESO");
      } else if (acc === "ABRIR_EGRESO_CAJA") {
        setTipoModalCajaAbierto("EGRESO");
      } else if (acc === "ABRIR_HISTORIAL_CAJA") {
        setModalHistorialCajaAbierto(true);
      } else if (acc === "ABRIR_CORTE_ANIMADO") {
        setModalCorteAnimadoAbierto(true);
      }
    };

    window.addEventListener("cimenta:accion-corte", handleAccionCorteIA);
    return () =>
      window.removeEventListener("cimenta:accion-corte", handleAccionCorteIA);
  }, []);

  // Generar el Número de Referencia de Estado de Cuenta y referencias SPEI/QR de cada nota
  const obtenerDatosReferenciaNota = (n: NotaRemisionItem) => {
    const cli = clientes.find(
      (c) =>
        c.id === n.clienteId ||
        c.nombre.toLowerCase() === n.nombreCliente.toLowerCase()
    );
    const codCli = cli?.codigoCliente?.replace("-", "") || "GRAL";
    const folioLimpio = n.folio.replace("-", "");
    const refCuenta = `REF-${codCli}-${folioLimpio}`;
    const refClienteBase = `REF-${codCli}`;
    const refSpei =
      n.archivosAdjuntos.find((a) => a.referenciaBancaria)
        ?.referenciaBancaria ||
      (n.abonos || []).find((ab) => ab.referencia)?.referencia ||
      null;

    return {
      codigoCliente: cli?.codigoCliente || "CLI-GRAL",
      refCuenta,
      refClienteBase,
      refQr: n.codigoQrToken,
      refSpei,
    };
  };

  // Verificar si una nota coincide por Cliente
  const coincidePorCliente = (n: NotaRemisionItem, query: string): boolean => {
    const q = query.toLowerCase().trim();
    if (!q) return true;
    const refs = obtenerDatosReferenciaNota(n);
    const cli = clientes.find(
      (c) =>
        c.id === n.clienteId ||
        c.nombre.toLowerCase() === n.nombreCliente.toLowerCase()
    );
    return (
      n.nombreCliente.toLowerCase().includes(q) ||
      refs.codigoCliente.toLowerCase().includes(q) ||
      Boolean(n.telefonoCliente && n.telefonoCliente.toLowerCase().includes(q)) ||
      Boolean(cli?.rfc && cli.rfc.toLowerCase().includes(q))
    );
  };

  // Verificar si una nota coincide por Número de Referencia (REF-, SPEI, QR, Folio NR, Abono)
  const coincidePorReferencia = (
    n: NotaRemisionItem,
    query: string
  ): boolean => {
    const q = query.toLowerCase().trim();
    if (!q) return true;
    const refs = obtenerDatosReferenciaNota(n);
    const matchFolio = n.folio.toLowerCase().includes(q);
    const matchRefCuenta =
      refs.refCuenta.toLowerCase().includes(q) ||
      refs.refClienteBase.toLowerCase().includes(q);
    const matchQr = n.codigoQrToken.toLowerCase().includes(q);
    const matchRefObra = Boolean(
      n.referenciaObra && n.referenciaObra.toLowerCase().includes(q)
    );
    const matchSpei = n.archivosAdjuntos.some(
      (a) =>
        (a.referenciaBancaria &&
          a.referenciaBancaria.toLowerCase().includes(q)) ||
        (a.descripcion && a.descripcion.toLowerCase().includes(q))
    );
    const matchAbono = (n.abonos || []).some(
      (ab) =>
        ab.folioAbono.toLowerCase().includes(q) ||
        (ab.referencia && ab.referencia.toLowerCase().includes(q))
    );
    return (
      matchFolio ||
      matchRefCuenta ||
      matchQr ||
      matchRefObra ||
      matchSpei ||
      matchAbono
    );
  };

  // Sugerencias rápidas de clientes mientras el usuario escribe en el buscador
  const clientesSugeridos = useMemo(() => {
    if (tipoFiltroBuscador !== "CLIENTE") return [];
    const q = busquedaHistorial.toLowerCase().trim();
    if (!q) return [];

    const unicos = new Map<
      string,
      { nombre: string; codigo: string; telefono?: string }
    >();

    for (const c of clientes) {
      unicos.set(c.nombre.toLowerCase(), {
        nombre: c.nombre,
        codigo: c.codigoCliente,
        telefono: c.telefono,
      });
    }
    for (const n of notas) {
      if (esCotizacionNota(n)) continue;
      const key = n.nombreCliente.toLowerCase();
      if (!unicos.has(key)) {
        unicos.set(key, {
          nombre: n.nombreCliente,
          codigo: "CLI-REG",
          telefono: n.telefonoCliente,
        });
      }
    }

    return Array.from(unicos.values())
      .filter(
        (c) =>
          c.nombre.toLowerCase().includes(q) ||
          c.codigo.toLowerCase().includes(q) ||
          (c.telefono && c.telefono.toLowerCase().includes(q))
      )
      .slice(0, 12);
  }, [tipoFiltroBuscador, busquedaHistorial, clientes, notas]);

  // Filtrar notas según periodo superior + los modos del filtro del buscador
  const notasFiltradas = useMemo(() => {
    const ahora = new Date();
    const q = busquedaHistorial.trim().toLowerCase();

    return notas.filter((n) => {
      // 1. Filtro de periodo superior (se ignora si se busca texto específico o filtro directo por fecha)
      const usarFiltroFechaBuscador = tipoFiltroBuscador === "FECHA";
      const hayTextoActivo =
        (tipoFiltroBuscador === "CLIENTE" ||
          tipoFiltroBuscador === "REFERENCIA" ||
          tipoFiltroBuscador === "COTIZACIONES") &&
        q.length > 0;

      if (!usarFiltroFechaBuscador && !hayTextoActivo && periodo !== "TODAS") {
        const fechaNota = new Date(n.fechaEmision);
        if (periodo === "HOY") {
          if (fechaNota.toDateString() !== ahora.toDateString()) return false;
        } else if (periodo === "SEMANA") {
          const hace7Dias = new Date(ahora.getTime() - 7 * 86400000);
          if (fechaNota < hace7Dias) return false;
        } else if (periodo === "MES") {
          if (
            fechaNota.getMonth() !== ahora.getMonth() ||
            fechaNota.getFullYear() !== ahora.getFullYear()
          ) {
            return false;
          }
        } else if (periodo === "PERSONALIZADO") {
          const fechaLocal = obtenerFechaLocalIso(fechaNota);
          if (fechaInicio && fechaLocal < fechaInicio) return false;
          if (fechaFin && fechaLocal > fechaFin) return false;
        }
      }

      // 2. Filtro exclusivo de Cotizaciones (no confirmadas; aisladas del resto)
      if (tipoFiltroBuscador === "COTIZACIONES") {
        if (!esCotizacionNota(n)) return false;
        if (!q) return true;
        return (
          n.folio.toLowerCase().includes(q) ||
          n.nombreCliente.toLowerCase().includes(q) ||
          n.direccionEntregaObra.toLowerCase().includes(q) ||
          n.detalles.some((d) => d.nombreProducto.toLowerCase().includes(q))
        );
      }

      // Cualquier otro filtro muestra únicamente Notas de Remisión confirmadas
      if (esCotizacionNota(n)) return false;

      // 3. Filtros de Notas de Remisión confirmadas (Cliente, Público en General, Fecha, Referencia)
      if (tipoFiltroBuscador === "CLIENTE") {
        return coincidePorCliente(n, q);
      }

      if (tipoFiltroBuscador === "PUBLICO_GENERAL") {
        if (!esPublicoEnGeneralNota(n)) return false;
        if (!q) return true;
        return (
          n.folio.toLowerCase().includes(q) ||
          n.direccionEntregaObra.toLowerCase().includes(q) ||
          n.detalles.some((d) => d.nombreProducto.toLowerCase().includes(q))
        );
      }

      if (tipoFiltroBuscador === "FECHA") {
        const fechaLocal = obtenerFechaLocalIso(new Date(n.fechaEmision));
        if (fechaBusquedaInicio && fechaBusquedaFin) {
          return (
            fechaLocal >= fechaBusquedaInicio &&
            fechaLocal <= fechaBusquedaFin
          );
        }
        if (fechaBusquedaInicio) {
          return fechaLocal === fechaBusquedaInicio;
        }
        if (fechaBusquedaFin) {
          return fechaLocal <= fechaBusquedaFin;
        }
        return true;
      }

      if (tipoFiltroBuscador === "REFERENCIA") {
        return coincidePorReferencia(n, q);
      }

      return true;
    });
  }, [
    notas,
    clientes,
    periodo,
    fechaInicio,
    fechaFin,
    tipoFiltroBuscador,
    busquedaHistorial,
    fechaBusquedaInicio,
    fechaBusquedaFin,
  ]);

  // Función que evalúa si una fecha ISO entra dentro del periodo seleccionado (Día, Semana, Mes, Personalizado o Todas)
  const fechaEntraEnPeriodoCorte = (isoString: string): boolean => {
    if (periodo === "TODAS") return true;
    const fechaItem = new Date(isoString);
    if (isNaN(fechaItem.getTime())) return false;
    const ahora = new Date();

    if (periodo === "HOY") {
      return fechaItem.toDateString() === ahora.toDateString();
    }
    if (periodo === "SEMANA") {
      const hace7Dias = new Date(ahora.getTime() - 7 * 86400000);
      return fechaItem >= hace7Dias;
    }
    if (periodo === "MES") {
      return (
        fechaItem.getMonth() === ahora.getMonth() &&
        fechaItem.getFullYear() === ahora.getFullYear()
      );
    }
    if (periodo === "PERSONALIZADO") {
      const fechaLocal = obtenerFechaLocalIso(fechaItem);
      if (fechaInicio && fechaLocal < fechaInicio) return false;
      if (fechaFin && fechaLocal > fechaFin) return false;
      return true;
    }
    return true;
  };

  const metricas = useMemo(() => {
    let efectivoNotas = 0;
    let transferenciasValidadas = 0;
    let pagosEnRevision = 0;
    let cuentasPorCobrar = 0;

    for (const n of notasFiltradas) {
      if (esCotizacionNota(n)) continue;
      const abonado =
        n.estatusPago === "PAGADO"
          ? n.total
          : Math.min(
            n.total,
            Math.max(
              n.montoPagado || 0,
              (n.abonos || []).reduce((acc, a) => acc + a.monto, 0)
            )
          );
      const restante = Math.max(0, n.total - abonado);

      if (abonado > 0) {
        if (n.metodoPago === "EFECTIVO") {
          efectivoNotas += abonado;
        } else {
          transferenciasValidadas += abonado;
        }
      }

      if (restante > 0) {
        if (n.estatusPago === "EN_REVISION") {
          pagosEnRevision += restante;
        } else {
          cuentasPorCobrar += restante;
        }
      }
    }

    let ingresosExtraCaja = 0;
    let egresosCaja = 0;

    for (const m of movimientosCaja) {
      if (!fechaEntraEnPeriodoCorte(m.fechaIso)) continue;
      if (m.tipo === "INGRESO") {
        ingresosExtraCaja += m.monto;
      } else {
        egresosCaja += m.monto;
      }
    }

    for (const inv of movimientosInventario) {
      if (!inv.seRealizoPago || !inv.montoPago || inv.montoPago <= 0) continue;
      if (!fechaEntraEnPeriodoCorte(inv.fechaIso)) continue;
      if (inv.tipo === "ENTRADA") {
        egresosCaja += inv.montoPago;
      } else {
        ingresosExtraCaja += inv.montoPago;
      }
    }

    const efectivoCobrado = Number(
      (efectivoNotas + ingresosExtraCaja - egresosCaja).toFixed(2)
    );

    return {
      efectivoNotas,
      ingresosExtraCaja,
      egresosCaja,
      efectivoCobrado,
      transferenciasValidadas,
      pagosEnRevision,
      cuentasPorCobrar,
      totalIngresosValidados:
        efectivoNotas + ingresosExtraCaja + transferenciasValidadas,
    };
  }, [
    notasFiltradas,
    movimientosCaja,
    movimientosInventario,
    periodo,
    fechaInicio,
    fechaFin,
  ]);

  // Cálculo integral del Corte según el periodo seleccionado (Día, Semana, Mes, Personalizado o Todo el Historial)
  const datosCortePeriodo = useMemo(() => {
    let ventasEfectivoPeriodo = 0;
    let ventasTransferenciaPeriodo = 0;
    const partidasIngresos: PartidaCorteDetalle[] = [];
    const partidasEgresos: PartidaCorteDetalle[] = [];

    for (const n of notas) {
      if (esCotizacionNota(n)) continue;
      if (!fechaEntraEnPeriodoCorte(n.fechaEmision)) continue;

      const abonado =
        n.estatusPago === "PAGADO"
          ? n.total
          : Math.min(
            n.total,
            Math.max(
              n.montoPagado || 0,
              (n.abonos || []).reduce((acc, a) => acc + a.monto, 0)
            )
          );

      if (abonado > 0) {
        if (n.metodoPago === "EFECTIVO") {
          ventasEfectivoPeriodo += abonado;
        } else {
          ventasTransferenciaPeriodo += abonado;
        }
        partidasIngresos.push({
          id: `nota-${n.id}`,
          folio: n.folio,
          concepto: `Nota de Remisión • ${n.nombreCliente}`,
          responsable: n.operadorCajero || "Cajero POS",
          metodo: n.metodoPago,
          fechaIso: n.fechaEmision,
          monto: abonado,
        });
      }
    }

    let ingresosCajaManuales = 0;
    let egresosCajaManuales = 0;

    for (const m of movimientosCaja) {
      if (!fechaEntraEnPeriodoCorte(m.fechaIso)) continue;
      if (m.tipo === "INGRESO") {
        ingresosCajaManuales += m.monto;
        partidasIngresos.push({
          id: m.id,
          folio: m.folioMovimiento,
          concepto: m.personaEmpresa,
          responsable: `Entregó: ${m.nombreQuienEntrego}`,
          metodo: m.metodoPago,
          fechaIso: m.fechaIso,
          monto: m.monto,
        });
      } else {
        egresosCajaManuales += m.monto;
        partidasEgresos.push({
          id: m.id,
          folio: m.folioMovimiento,
          concepto: m.personaEmpresa,
          responsable: `Entregó: ${m.nombreQuienEntrego}`,
          metodo: m.metodoPago,
          fechaIso: m.fechaIso,
          monto: m.monto,
        });
      }
    }

    let egresosPagosInventario = 0;
    for (const inv of movimientosInventario) {
      if (!inv.seRealizoPago || !inv.montoPago || inv.montoPago <= 0) continue;
      if (!fechaEntraEnPeriodoCorte(inv.fechaIso)) continue;

      if (inv.tipo === "ENTRADA") {
        egresosPagosInventario += inv.montoPago;
        partidasEgresos.push({
          id: `inv-${inv.id}`,
          folio: inv.folioMovimiento,
          concepto: `Entrada Material: ${inv.cantidad} ${inv.unidadEtiqueta} ${inv.nombreProducto} (${inv.empresaProveedor})`,
          responsable: `Recibió: ${inv.nombreQuienRecibio}`,
          metodo: inv.metodoPago || "EFECTIVO",
          fechaIso: inv.fechaIso,
          monto: inv.montoPago,
        });
      } else {
        ingresosCajaManuales += inv.montoPago;
        partidasIngresos.push({
          id: `inv-${inv.id}`,
          folio: inv.folioMovimiento,
          concepto: `Salida Material: ${inv.cantidad} ${inv.unidadEtiqueta} ${inv.nombreProducto} (${inv.empresaProveedor})`,
          responsable: `Recibió: ${inv.nombreQuienRecibio}`,
          metodo: inv.metodoPago || "EFECTIVO",
          fechaIso: inv.fechaIso,
          monto: inv.montoPago,
        });
      }
    }

    const etiquetaPeriodo =
      periodo === "HOY"
        ? "Día (Hoy)"
        : periodo === "SEMANA"
          ? "Semana (Últimos 7 días)"
          : periodo === "MES"
            ? "Mes Actual"
            : periodo === "PERSONALIZADO"
              ? `Periodo (${fechaInicio} a ${fechaFin})`
              : "Todo el Historial";

    const textoBotonCorte =
      periodo === "HOY"
        ? "Hacer Corte del Día (Hoy)"
        : periodo === "SEMANA"
          ? "Hacer Corte de la Semana"
          : periodo === "MES"
            ? "Hacer Corte del Mes"
            : periodo === "PERSONALIZADO"
              ? "Hacer Corte del Periodo Seleccionado"
              : "Hacer Corte General (Todo el Historial)";

    const subtituloPeriodo =
      periodo === "HOY"
        ? `Fecha: ${hoyIso}`
        : periodo === "SEMANA"
          ? `${hace7DiasIso} al ${hoyIso}`
          : periodo === "MES"
            ? new Date().toLocaleDateString("es-MX", {
              month: "long",
              year: "numeric",
            })
            : periodo === "PERSONALIZADO"
              ? `${fechaInicio} al ${fechaFin}`
              : "Acumulado histórico completo";

    const totalIngresos =
      ventasEfectivoPeriodo +
      ventasTransferenciaPeriodo +
      ingresosCajaManuales;
    const totalEgresos = egresosCajaManuales + egresosPagosInventario;

    return {
      ventasEfectivoPeriodo,
      ventasTransferenciaPeriodo,
      ingresosCajaManuales,
      egresosCajaManuales,
      egresosPagosInventario,
      totalIngresos,
      totalEgresos,
      totalNeto: totalIngresos - totalEgresos,
      partidasIngresos,
      partidasEgresos,
      etiquetaPeriodo,
      textoBotonCorte,
      subtituloPeriodo,
    };
  }, [
    notas,
    movimientosCaja,
    movimientosInventario,
    periodo,
    fechaInicio,
    fechaFin,
    hoyIso,
    hace7DiasIso,
  ]);

  const totalMovimientosCajaEInventario =
    movimientosCaja.length +
    movimientosInventario.filter((m) => m.seRealizoPago && (m.montoPago || 0) > 0)
      .length;

  return (
    <div className="space-y-5">
      {/* Barra de Filtros de Periodo */}
      <div className="bg-white border border-slate-300 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div>
          <h2 className="text-base font-black text-slate-900">
            Estados de Cuenta y Corte de Caja
          </h2>
          <p className="text-xs text-slate-600">
            Desglose de ingresos en efectivo, transferencias SPEI validadas,
            egresos y cuentas por cobrar en obra
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "HOY", label: "Día (Hoy)" },
              { id: "SEMANA", label: "Semana" },
              { id: "MES", label: "Mes" },
              { id: "PERSONALIZADO", label: "Rango Personalizado" },
              { id: "TODAS", label: "Todo el Historial" },
            ] as { id: FiltroPeriodo; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setPeriodo(f.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition ${periodo === f.id
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-[#F8F9FA] text-slate-700 border-slate-300 hover:bg-slate-200"
                }`}
            >
              {f.label}
            </button>
          ))}

          {periodo === "PERSONALIZADO" && (
            <div className="flex items-center gap-2 bg-[#F8F9FA] px-3 py-1.5 rounded-lg border border-slate-300 text-xs">
              <Calendar className="w-4 h-4 text-slate-600" />
              <input
                type="date"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
                className="bg-transparent font-semibold text-slate-900 focus:outline-none"
              />
              <span className="text-slate-400">a</span>
              <input
                type="date"
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
                className="bg-transparent font-semibold text-slate-900 focus:outline-none"
              />
            </div>
          )}
        </div>
      </div>

      {/* Tarjetas de Desglose Semántico */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border-2 border-green-600 rounded-xl p-4 shadow-2xs">
          <div className="flex items-center justify-between text-green-800 mb-1">
            <span className="text-xs font-extrabold uppercase">
              Efectivo en Caja
            </span>
            <Banknote className="w-5 h-5" />
          </div>
          <p
            className={`text-2xl font-black ${metricas.efectivoCobrado < 0 ? "text-red-700" : "text-slate-900"
              }`}
          >
            {formatearMoneda(metricas.efectivoCobrado)}
          </p>
          <p className="text-[11px] font-semibold text-green-700 mt-1">
            Cobros y abonos en efectivo
          </p>
        </div>

        <div className="bg-white border-2 border-green-700 rounded-xl p-4 shadow-2xs">
          <div className="flex items-center justify-between text-green-800 mb-1">
            <span className="text-xs font-extrabold uppercase">
              Transferencias Validadas
            </span>
            <Building2 className="w-5 h-5" />
          </div>
          <p className="text-2xl font-black text-slate-900">
            {formatearMoneda(metricas.transferenciasValidadas)}
          </p>
          <p className="text-[11px] font-semibold text-green-700 mt-1">
            Comprobantes SPEI verificados
          </p>
        </div>

        <div className="bg-amber-50 border-2 border-amber-500 rounded-xl p-4 shadow-2xs">
          <div className="flex items-center justify-between text-amber-900 mb-1">
            <span className="text-xs font-extrabold uppercase">
              En Revisión (Portal QR)
            </span>
            <AlertTriangle className="w-5 h-5 text-amber-600" />
          </div>
          <p className="text-2xl font-black text-amber-950">
            {formatearMoneda(metricas.pagosEnRevision)}
          </p>
          <p className="text-[11px] font-bold text-amber-800 mt-1">
            Pendientes de validar por cajero
          </p>
        </div>

        <div className="bg-white border-2 border-slate-300 rounded-xl p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-700 mb-1">
            <span className="text-xs font-extrabold uppercase">
              Cuentas por Cobrar
            </span>
            <Clock className="w-5 h-5 text-slate-600" />
          </div>
          <p className="text-2xl font-black text-slate-900">
            {formatearMoneda(metricas.cuentasPorCobrar)}
          </p>
          <p className="text-[11px] font-semibold text-slate-500 mt-1">
            Crédito en obra / saldo pendiente
          </p>
        </div>
      </div>

      {/* ================================================================= */}
      {/* SECCIÓN DEBAJO DE LOS RECUADROS DE DINERO: BOTÓN PARA HACER CORTE */}
      {/* ================================================================= */}
      <div className="bg-white border-2 border-slate-300 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-slate-900 text-amber-400">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase text-slate-900">
                  Corte de Cuenta • {datosCortePeriodo.etiquetaPeriodo}
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-[10px] font-bold text-slate-700">
                  {datosCortePeriodo.subtituloPeriodo}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Calcula los ingresos del periodo seleccionado menos los egresos
                y pagos de material registrados.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-300 font-bold text-emerald-900">
              Ingresos: +{formatearMoneda(datosCortePeriodo.totalIngresos)}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-red-50 border border-red-300 font-bold text-red-800">
              Egresos: -{formatearMoneda(datosCortePeriodo.totalEgresos)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setModalCorteAnimadoAbierto(true)}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black transition shadow-sm"
        >
          <Calculator className="w-4 h-4 text-amber-400" />
          {datosCortePeriodo.textoBotonCorte}
        </button>
      </div>

      {/* Tabla de Historial de Notas de Remisión con Buscador por Cliente y Número de Referencia */}
      <div className="bg-white border border-slate-300 rounded-xl overflow-hidden shadow-2xs">
        <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black">
              Historial de Notas de Remisión ({notasFiltradas.length})
            </h3>
            <p className="text-[11px] text-slate-300">
              Busca por nombre de cliente o por número de referencia para ver
              todas las notas asociadas
            </p>
          </div>
          <span className="text-xs font-extrabold text-green-400">
            Total Ingresos Validados:{" "}
            {formatearMoneda(metricas.totalIngresosValidados)}
          </span>
        </div>

        {/* Barra de Búsqueda con Filtro de 4 Opciones (Cliente, Público en General, Fecha, Número de Referencia) */}
        <div className="p-4 bg-[#F8F9FA] border-b border-slate-300 space-y-2.5">
          <div className="flex flex-wrap items-center gap-3">
            {/* Selector de Filtro: Únicamente las 4 opciones solicitadas */}
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-extrabold uppercase text-slate-600">
                Filtro:
              </span>
              <select
                value={tipoFiltroBuscador}
                onChange={(e) => {
                  const nuevoTipo = e.target.value as TipoFiltroBuscador;
                  setTipoFiltroBuscador(nuevoTipo);
                  setMostrarSugerenciasCliente(false);
                  if (nuevoTipo === "FECHA") {
                    if (!fechaBusquedaInicio) setFechaBusquedaInicio(hoyIso);
                  } else {
                    setBusquedaHistorial("");
                  }
                }}
                className="px-3.5 py-2.5 rounded-xl border-2 border-slate-300 bg-white text-xs font-black text-slate-900 focus:outline-none focus:border-blue-700 cursor-pointer"
              >
                <option value="CLIENTE">Filtrar por Cliente</option>
                <option value="PUBLICO_GENERAL">
                  Filtrar por Público en General
                </option>
                <option value="FECHA">Filtrar por Fecha</option>
                <option value="REFERENCIA">
                  Filtrar por Número de Referencia
                </option>
                <option value="COTIZACIONES">
                  Filtrar por Cotizaciones
                </option>
              </select>
            </div>

            {/* Control del Buscador según el Filtro seleccionado */}
            {tipoFiltroBuscador === "FECHA" ? (
              <div className="flex-1 min-w-[280px] flex flex-wrap items-center gap-2 bg-white border-2 border-slate-300 rounded-xl px-3 py-1.5">
                <Calendar className="w-4 h-4 text-blue-700 shrink-0" />
                <label className="text-[11px] font-extrabold text-slate-600">
                  Fecha:
                </label>
                <input
                  type="date"
                  value={fechaBusquedaInicio}
                  onChange={(e) => setFechaBusquedaInicio(e.target.value)}
                  className="px-2 py-1 rounded-lg border border-slate-200 bg-[#F8F9FA] text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
                />
                <span className="text-[11px] font-bold text-slate-400">
                  Hasta (opcional):
                </span>
                <input
                  type="date"
                  value={fechaBusquedaFin}
                  onChange={(e) => setFechaBusquedaFin(e.target.value)}
                  className="px-2 py-1 rounded-lg border border-slate-200 bg-[#F8F9FA] text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
                />
                <button
                  type="button"
                  onClick={() => {
                    setFechaBusquedaInicio(hoyIso);
                    setFechaBusquedaFin("");
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold"
                >
                  Hoy
                </button>
                {(fechaBusquedaInicio || fechaBusquedaFin) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFechaBusquedaInicio("");
                      setFechaBusquedaFin("");
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-[11px] font-bold text-slate-700"
                  >
                    <X className="w-3 h-3" />
                    Limpiar
                  </button>
                )}
              </div>
            ) : (
              <div className="relative flex-1 min-w-[280px]">
                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={busquedaHistorial}
                  onFocus={() => {
                    if (tipoFiltroBuscador === "CLIENTE") {
                      setMostrarSugerenciasCliente(true);
                    }
                  }}
                  onBlur={() => {
                    setTimeout(() => setMostrarSugerenciasCliente(false), 180);
                  }}
                  onChange={(e) => {
                    setBusquedaHistorial(e.target.value);
                    if (tipoFiltroBuscador === "CLIENTE") {
                      setMostrarSugerenciasCliente(true);
                    }
                  }}
                  placeholder={
                    tipoFiltroBuscador === "CLIENTE"
                      ? "Buscar cliente por nombre, código (CLI-001), RFC o teléfono..."
                      : tipoFiltroBuscador === "PUBLICO_GENERAL"
                        ? "Filtrando Público en General (opcional: escribe folio o material)..."
                        : tipoFiltroBuscador === "COTIZACIONES"
                          ? "Buscar cotización por folio (COT-), cliente opcional o material..."
                          : "Buscar por Número de Referencia (ej. REF-CLI001-NR1042, SPEI, QR, NR-1042)..."
                  }
                  className="w-full pl-10 pr-24 py-2.5 rounded-xl border-2 border-slate-300 bg-white text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
                />
                {busquedaHistorial && (
                  <button
                    type="button"
                    onClick={() => {
                      setBusquedaHistorial("");
                      setMostrarSugerenciasCliente(false);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200 hover:bg-slate-300 text-[11px] font-bold text-slate-700"
                  >
                    <X className="w-3 h-3" />
                    Limpiar
                  </button>
                )}

                {/* Lista de sugerencias rápidas al escribir en "Filtrar por Cliente" */}
                {tipoFiltroBuscador === "CLIENTE" &&
                  mostrarSugerenciasCliente &&
                  clientesSugeridos.length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border-2 border-blue-700 rounded-xl shadow-xl max-h-52 overflow-y-auto divide-y divide-slate-100">
                      {clientesSugeridos.map((c) => (
                        <button
                          key={c.nombre}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setBusquedaHistorial(c.nombre);
                            setMostrarSugerenciasCliente(false);
                          }}
                          className="w-full text-left px-3.5 py-2 hover:bg-blue-50 flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="font-black text-slate-900">
                            <span className="font-mono text-blue-700 mr-1.5">
                              {c.codigo}
                            </span>
                            {c.nombre}
                          </span>
                          {c.telefono && (
                            <span className="text-[11px] font-semibold text-slate-500">
                              {c.telefono}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            )}

            {hayFiltrosActivosCorte && (
              <button
                type="button"
                onClick={limpiarFiltrosCorte}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-extrabold transition shrink-0"
                title="Limpiar filtros y volver a Día (Hoy) (Esc)"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Limpiar Filtros (Esc)
              </button>
            )}
          </div>

          {/* Barra informativa del filtro activo */}
          {(busquedaHistorial.trim() !== "" ||
            tipoFiltroBuscador === "PUBLICO_GENERAL" ||
            tipoFiltroBuscador === "FECHA" ||
            tipoFiltroBuscador === "COTIZACIONES") &&
            (notasFiltradas.length > 0 ||
              tipoFiltroBuscador === "COTIZACIONES") && (
              <div
                className={`flex flex-wrap items-center justify-between gap-2 border rounded-lg px-3.5 py-2 text-xs ${tipoFiltroBuscador === "COTIZACIONES"
                    ? "bg-amber-50 border-amber-300 text-amber-950"
                    : "bg-blue-50 border-blue-200 text-blue-950"
                  }`}
              >
                <div className="flex items-center gap-2">
                  {tipoFiltroBuscador === "COTIZACIONES" ? (
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                  ) : (
                    <User className="w-4 h-4 text-blue-700" />
                  )}
                  <span>
                    {tipoFiltroBuscador === "COTIZACIONES" ? (
                      <>
                        Mostrando{" "}
                        <strong>
                          {notasFiltradas.length} cotización(es)
                        </strong>{" "}
                        {busquedaHistorial.trim()
                          ? `para "${busquedaHistorial}" `
                          : ""}
                        (No confirmadas: no comprometen inventario, no garantizan
                        entrega ni suman al corte).
                      </>
                    ) : tipoFiltroBuscador === "PUBLICO_GENERAL" ? (
                      <>
                        Mostrando{" "}
                        <strong>{notasFiltradas.length} nota(s)</strong> de{" "}
                        <strong>Público en General</strong>.
                      </>
                    ) : tipoFiltroBuscador === "FECHA" ? (
                      <>
                        Mostrando{" "}
                        <strong>{notasFiltradas.length} nota(s)</strong>{" "}
                        {fechaBusquedaInicio && fechaBusquedaFin
                          ? `del ${fechaBusquedaInicio} al ${fechaBusquedaFin}`
                          : fechaBusquedaInicio
                            ? `de la fecha ${fechaBusquedaInicio}`
                            : "para todas las fechas"}
                        .
                      </>
                    ) : (
                      <>
                        Mostrando{" "}
                        <strong>{notasFiltradas.length} nota(s)</strong> para{" "}
                        <strong>&ldquo;{busquedaHistorial}&rdquo;</strong>{" "}
                        (Cliente:{" "}
                        <strong>{notasFiltradas[0].nombreCliente}</strong>)
                      </>
                    )}
                  </span>
                </div>
                {tipoFiltroBuscador !== "COTIZACIONES" &&
                  notasFiltradas.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      {onAbrirMergeNotas && notasFiltradas.length >= 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            onAbrirMergeNotas(
                              notasFiltradas[0],
                              notasFiltradas[0].nombreCliente
                            )
                          }
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-indigo-700 hover:bg-indigo-800 text-white font-black text-[11px] transition"
                          title="Fusionar notas de este cliente en una sola nota"
                        >
                          <GitMerge className="w-3.5 h-3.5" />
                          Fusionar Notas de {notasFiltradas[0].nombreCliente}
                        </button>
                      )}
                      {onAbrirEstadoCuentaCliente && (
                        <button
                          type="button"
                          onClick={() =>
                            onAbrirEstadoCuentaCliente(notasFiltradas[0])
                          }
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-blue-700 hover:bg-blue-800 text-white font-black text-[11px] transition"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                          Abrir Estado de Cuenta de{" "}
                          {notasFiltradas[0].nombreCliente}
                        </button>
                      )}
                    </div>
                  )}
              </div>
            )}

          {/* Barra para Desplegar / Plegar el Historial de Notas de Remisión + Botones Ingreso, Egreso, Ver Movimientos y Fusionar Notas */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setHistorialNotasDesplegado((prev) => !prev)}
              className={`flex-1 min-w-[260px] px-4 py-3 rounded-xl border-2 font-black text-xs transition flex items-center justify-between gap-3 ${historialNotasDesplegado
                  ? "bg-slate-900 text-white border-slate-900 hover:bg-slate-800"
                  : "bg-blue-50/80 hover:bg-blue-100/80 text-blue-950 border-blue-300 hover:border-blue-600"
                }`}
            >
              <span className="flex items-center gap-2">
                <LayoutGrid
                  className={`w-4 h-4 ${historialNotasDesplegado
                      ? "text-green-400"
                      : "text-blue-700"
                    }`}
                />
                {historialNotasDesplegado
                  ? `Ocultar Historial de Notas de Remisión (${notasFiltradas.length} visibles)`
                  : `Desplegar Historial de Notas de Remisión (${notasFiltradas.length} notas)`}
              </span>

              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${historialNotasDesplegado
                    ? "bg-slate-800 text-slate-200"
                    : "bg-blue-700 text-white shadow-2xs"
                  }`}
              >
                {historialNotasDesplegado ? (
                  <>
                    Plegar Lista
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
              {onAbrirMergeNotas && (
                <button
                  type="button"
                  onClick={() =>
                    onAbrirMergeNotas(
                      notasFiltradas[0] || undefined,
                      busquedaHistorial.trim() || undefined
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-black transition shadow-2xs"
                  title="Fusionar 2 o más notas de un cliente en una sola nota (Merge)"
                >
                  <GitMerge className="w-4 h-4" />
                  Fusionar Notas
                </button>
              )}

              <button
                type="button"
                onClick={() => setTipoModalCajaAbierto("INGRESO")}
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black transition shadow-2xs"
                title="Registrar ingreso de dinero a caja"
              >
                <ArrowDownLeft className="w-4 h-4" />
                Ingreso
              </button>

              <button
                type="button"
                onClick={() => setTipoModalCajaAbierto("EGRESO")}
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black transition shadow-2xs"
                title="Registrar egreso o pago de caja"
              >
                <ArrowUpRight className="w-4 h-4" />
                Egreso
              </button>

              <button
                type="button"
                onClick={() => setModalHistorialCajaAbierto(true)}
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-white hover:bg-slate-100 border-2 border-slate-300 text-slate-900 text-xs font-black transition shadow-2xs"
                title="Ver movimientos de ingresos y egresos"
              >
                <History className="w-4 h-4 text-blue-700" />
                Ver Movimientos
                {totalMovimientosCajaEInventario > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-900 text-[10px] font-black">
                    {totalMovimientosCajaEInventario}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {historialNotasDesplegado && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-slate-300 text-slate-600 uppercase font-extrabold">
                  <th className="py-3 px-4">Folio</th>
                  <th className="py-3 px-4">Número de Referencia</th>
                  <th className="py-3 px-4">Cliente / Dirección en Obra</th>
                  <th className="py-3 px-4">Partidas</th>
                  <th className="py-3 px-4">Entrega</th>
                  <th className="py-3 px-4">Estatus Pago</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {notasFiltradas.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="py-8 px-4 text-center text-slate-500 font-semibold"
                    >
                      {tipoFiltroBuscador === "COTIZACIONES"
                        ? "No se encontraron cotizaciones con el criterio buscado."
                        : "No se encontraron notas de remisión con el criterio buscado."}
                    </td>
                  </tr>
                ) : (
                  notasFiltradas.map((n) => {
                    const esCotizacion = esCotizacionNota(n);
                    const refs = obtenerDatosReferenciaNota(n);
                    const fechaExpObj = n.fechaExpiracion
                      ? new Date(n.fechaExpiracion)
                      : null;
                    const expiraValida =
                      fechaExpObj && !isNaN(fechaExpObj.getTime())
                        ? fechaExpObj
                        : null;
                    const cotizacionVencida = expiraValida
                      ? obtenerFechaLocalIso(expiraValida) < hoyIso
                      : false;
                    const esMatchDirecto =
                      busquedaHistorial.trim() !== "" &&
                      (tipoFiltroBuscador === "REFERENCIA"
                        ? coincidePorReferencia(n, busquedaHistorial)
                        : coincidePorCliente(n, busquedaHistorial));

                    return (
                      <tr
                        key={n.id}
                        className={
                          esCotizacion
                            ? "bg-amber-50/40 hover:bg-amber-50/80"
                            : n.estatusPago === "EN_REVISION"
                              ? "bg-amber-50/70 hover:bg-amber-100/60"
                              : esMatchDirecto
                                ? "bg-blue-50/40 hover:bg-blue-50/80"
                                : "hover:bg-slate-50"
                        }
                      >
                        <td className="py-3 px-4 font-black text-sm text-slate-900">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>{n.folio}</span>
                            {esCotizacion && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-black text-[10px] uppercase">
                                Cotización
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-normal text-slate-500">
                            {new Date(n.fechaEmision).toLocaleDateString(
                              "es-MX",
                              {
                                day: "2-digit",
                                month: "short",
                              }
                            )}{" "}
                            •{" "}
                            {new Date(n.fechaEmision).toLocaleTimeString(
                              "es-MX",
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                              }
                            )}
                          </div>
                        </td>

                        {/* Columna de Número de Referencia (o Vigencia cuando es Cotización) */}
                        <td className="py-3 px-4">
                          {esCotizacion ? (
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-950 font-bold text-[11px]">
                                <Calendar className="w-3 h-3 text-amber-700" />
                                Expira:{" "}
                                {expiraValida
                                  ? expiraValida.toLocaleDateString("es-MX", {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                  })
                                  : "Sin definir"}
                              </span>
                              {expiraValida && (
                                <div>
                                  <span
                                    className={`inline-block px-1.5 py-0.5 rounded font-bold text-[10px] ${cotizacionVencida
                                        ? "bg-red-100 text-red-800 border border-red-300"
                                        : "bg-emerald-100 text-emerald-800 border border-emerald-300"
                                      }`}
                                  >
                                    {cotizacionVencida ? "Vencida" : "Vigente"}
                                  </span>
                                </div>
                              )}
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setTipoFiltroBuscador("REFERENCIA");
                                  setBusquedaHistorial(refs.refClienteBase);
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-100 border border-slate-300 text-slate-900 font-mono font-bold text-[11px] transition"
                                title="Haz clic para filtrar por este Número de Referencia"
                              >
                                <Hash className="w-3 h-3 text-blue-700" />
                                {refs.refCuenta}
                              </button>
                              <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                                QR: {refs.refQr}
                              </div>
                              {refs.refSpei && (
                                <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-950 font-mono font-bold text-[10px]">
                                  SPEI: {refs.refSpei}
                                </span>
                              )}
                            </>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          {esCotizacion ? (
                            <p className="font-bold text-slate-900">
                              {n.nombreCliente || "Público en General"}
                            </p>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setTipoFiltroBuscador("CLIENTE");
                                setBusquedaHistorial(n.nombreCliente);
                              }}
                              className="font-bold text-slate-900 hover:text-blue-700 hover:underline text-left"
                              title="Haz clic para ver todas las notas de este cliente"
                            >
                              {n.nombreCliente}
                            </button>
                          )}
                          <p className="text-slate-600 truncate max-w-xs">
                            {n.direccionEntregaObra || "Por definir"}
                          </p>
                        </td>

                        <td className="py-3 px-4 text-slate-700 font-medium">
                          {n.detalles.map((d) => (
                            <span
                              key={d.id}
                              className="inline-block mr-1.5 mb-1 px-2 py-0.5 bg-slate-100 border border-slate-300 rounded text-[11px] font-semibold"
                            >
                              {d.cantidad} {d.unidadEtiqueta}{" "}
                              {d.nombreProducto.split(" ")[0]}
                            </span>
                          ))}
                        </td>

                        <td className="py-3 px-4">
                          {esCotizacion ? (
                            <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-300 font-bold text-[11px]">
                              SIN APARTADO
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-900 border border-blue-200 font-bold text-[11px]">
                              {n.estatusEntrega.replace("_", " ")}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          {esCotizacion ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-950 border border-amber-300 font-bold text-[11px]">
                              <Clock className="w-3.5 h-3.5" />
                              COTIZACIÓN
                            </span>
                          ) : (
                            <>
                              {n.estatusPago === "PAGADO" && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-green-100 text-green-800 border border-green-300 font-bold text-[11px]">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  PAGADO ({n.metodoPago})
                                </span>
                              )}
                              {n.estatusPago === "EN_REVISION" && (
                                <div className="flex items-center gap-1.5">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-200 text-amber-950 border border-amber-400 font-bold text-[11px]">
                                    <AlertTriangle className="w-3.5 h-3.5" />
                                    EN REVISIÓN
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onValidarPagoRapido(n.id, "PAGADO")
                                    }
                                    className="px-2 py-1 rounded bg-green-700 hover:bg-green-800 text-white font-bold text-[10px]"
                                  >
                                    Validar
                                  </button>
                                </div>
                              )}
                              {n.estatusPago === "PENDIENTE" && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-200 text-slate-800 font-bold text-[11px]">
                                  <Clock className="w-3.5 h-3.5" />
                                  PENDIENTE
                                </span>
                              )}
                            </>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right font-black text-sm text-slate-900">
                          {formatearMoneda(n.total)}
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {!esCotizacion && onAbrirEstadoCuentaCliente && (
                              <button
                                type="button"
                                onClick={() => onAbrirEstadoCuentaCliente(n)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px]"
                                title="Ver Estado de Cuenta y Abonos de este cliente"
                              >
                                <FileSpreadsheet className="w-3.5 h-3.5" />
                                Cuenta
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => onVerDetalleNota(n)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold text-[11px] ${esCotizacion
                                  ? "bg-amber-500 hover:bg-amber-400 text-slate-950 font-black"
                                  : "bg-blue-700 hover:bg-blue-800 text-white"
                                }`}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              {esCotizacion ? "Ver Cotización" : "Ticket / QR"}
                            </button>

                            {!esCotizacion && (
                              <button
                                type="button"
                                onClick={() => onAbrirEvidencias(n)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-900 font-bold text-[11px]"
                              >
                                <Camera className="w-3.5 h-3.5" />
                                ({n.archivosAdjuntos.length})
                              </button>
                            )}

                            {onSolicitarEditarPrecioNota && (
                              <button
                                type="button"
                                onClick={() => onSolicitarEditarPrecioNota(n)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-[11px] transition"
                                title="Editar precio de esta nota (Requiere contraseña)"
                              >
                                <Lock className="w-3.5 h-3.5 text-amber-400" />
                                Precio
                              </button>
                            )}

                            {onSolicitarEliminarNota && (
                              <button
                                type="button"
                                onClick={() => onSolicitarEliminarNota(n)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-[11px] transition"
                                title={
                                  esCotizacion
                                    ? "Eliminar Cotización (Requiere contraseña)"
                                    : "Eliminar Nota de Remisión (Requiere contraseña)"
                                }
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Eliminar
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal para registrar Ingreso o Egreso */}
      <MovimientoCajaModal
        abierto={tipoModalCajaAbierto !== null}
        tipo={tipoModalCajaAbierto || "INGRESO"}
        movimientosExistentes={movimientosCaja}
        onClose={() => setTipoModalCajaAbierto(null)}
        onRegistrarMovimientoCaja={(nuevo) => {
          if (onRegistrarMovimientoCaja) {
            onRegistrarMovimientoCaja(nuevo);
          }
        }}
      />

      {/* Modal para ver los movimientos de Ingresos y Egresos */}
      <HistorialMovimientosCajaModal
        abierto={modalHistorialCajaAbierto}
        movimientosCaja={movimientosCaja}
        movimientosInventario={movimientosInventario}
        onClose={() => setModalHistorialCajaAbierto(false)}
        onAbrirNuevoMovimientoCaja={(tipo) => setTipoModalCajaAbierto(tipo)}
      />

      {/* Modal en Blanco con Animación Paso a Paso del Corte (Día, Semana, Mes, etc.) */}
      <CorteCuentaAnimadoModal
        abierto={modalCorteAnimadoAbierto}
        etiquetaPeriodo={datosCortePeriodo.etiquetaPeriodo}
        subtituloPeriodo={datosCortePeriodo.subtituloPeriodo}
        ingresosVentasEfectivo={datosCortePeriodo.ventasEfectivoPeriodo}
        ingresosVentasTransferencia={
          datosCortePeriodo.ventasTransferenciaPeriodo
        }
        ingresosCajaManuales={datosCortePeriodo.ingresosCajaManuales}
        egresosCajaManuales={datosCortePeriodo.egresosCajaManuales}
        egresosPagosInventario={datosCortePeriodo.egresosPagosInventario}
        partidasIngresos={datosCortePeriodo.partidasIngresos}
        partidasEgresos={datosCortePeriodo.partidasEgresos}
        onClose={() => setModalCorteAnimadoAbierto(false)}
      />
    </div>
  );
}
