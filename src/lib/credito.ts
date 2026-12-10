import { ClienteItem, NotaRemisionItem } from "@/types/pos";

/**
 * Determina si un registro corresponde a una Cotización (no confirmada)
 * en lugar de una Nota de Remisión confirmada.
 */
export function esCotizacionNota(
  n: Pick<NotaRemisionItem, "folio" | "esCotizacion">
): boolean {
  return (
    Boolean(n.esCotizacion) ||
    n.folio.trim().toUpperCase().startsWith("COT-")
  );
}

export interface EstadoCreditoCliente {
  limiteCredito: number;
  tieneLimite: boolean;
  saldoPendienteActual: number;
  creditoDisponible: number;
  excedeActual: boolean;
  excedenteActual: number;
  saldoProyectado: number;
  excedeConNuevaNota: boolean;
  excedenteConNuevaNota: number;
  porcentajeUso: number;
  cantidadNotas: number;
  cantidadNotasConSaldo: number;
}

/**
 * Calcula el monto pagado/abonado acumulado de una Nota de Remisión.
 */
export function obtenerAbonadoNota(n: NotaRemisionItem): number {
  if (n.estatusPago === "PAGADO") return n.total;
  const sumaAbonos = (n.abonos || []).reduce((acc, a) => acc + a.monto, 0);
  return Math.min(n.total, Math.max(n.montoPagado || 0, sumaAbonos));
}

/**
 * Calcula el saldo restante por liquidar de una Nota de Remisión.
 */
export function obtenerSaldoNota(n: NotaRemisionItem): number {
  const abonado = obtenerAbonadoNota(n);
  return Number(Math.max(0, n.total - abonado).toFixed(2));
}

/**
 * Determina si una Nota de Remisión pertenece a un cliente específico,
 * comparando primero por clienteId y como respaldo por nombre exacto.
 */
export function notaPerteneceACliente(
  nota: NotaRemisionItem,
  cliente: Pick<ClienteItem, "id" | "nombre">
): boolean {
  if (esCotizacionNota(nota)) {
    return false;
  }
  if (nota.clienteId && nota.clienteId === cliente.id) {
    return true;
  }
  return nota.nombreCliente.trim().toLowerCase() === cliente.nombre.trim().toLowerCase();
}

/**
 * Calcula el estado crediticio real del cliente a partir de todas sus notas activas
 * (excluyendo cotizaciones y notas canceladas) y opcionalmente proyecta una nueva nota a crédito/pendiente.
 */
export function calcularEstadoCreditoCliente(
  cliente: ClienteItem | null | undefined,
  notas: NotaRemisionItem[],
  montoNuevoPendiente = 0
): EstadoCreditoCliente {
  const limiteCredito = Math.max(0, Number(cliente?.limiteCredito || 0));
  const tieneLimite = limiteCredito > 0;

  if (!cliente) {
    return {
      limiteCredito: 0,
      tieneLimite: false,
      saldoPendienteActual: 0,
      creditoDisponible: 0,
      excedeActual: false,
      excedenteActual: 0,
      saldoProyectado: 0,
      excedeConNuevaNota: false,
      excedenteConNuevaNota: 0,
      porcentajeUso: 0,
      cantidadNotas: 0,
      cantidadNotasConSaldo: 0,
    };
  }

  const notasCliente = notas.filter(
    (n) =>
      !esCotizacionNota(n) &&
      n.estatusEntrega !== "CANCELADO" &&
      notaPerteneceACliente(n, cliente)
  );

  let saldoPendienteActual = 0;
  let cantidadNotasConSaldo = 0;

  for (const n of notasCliente) {
    const saldoNota = obtenerSaldoNota(n);
    if (saldoNota > 0) {
      saldoPendienteActual += saldoNota;
      cantidadNotasConSaldo += 1;
    }
  }

  saldoPendienteActual = Number(saldoPendienteActual.toFixed(2));
  const nuevoPendienteLim = Math.max(0, Number(montoNuevoPendiente || 0));
  const saldoProyectado = Number(
    (saldoPendienteActual + nuevoPendienteLim).toFixed(2)
  );

  const excedeActual = tieneLimite && saldoPendienteActual > limiteCredito;
  const excedenteActual = excedeActual
    ? Number((saldoPendienteActual - limiteCredito).toFixed(2))
    : 0;

  const excedeConNuevaNota = tieneLimite && saldoProyectado > limiteCredito;
  const excedenteConNuevaNota = excedeConNuevaNota
    ? Number((saldoProyectado - limiteCredito).toFixed(2))
    : 0;

  const creditoDisponible = tieneLimite
    ? Number(Math.max(0, limiteCredito - saldoPendienteActual).toFixed(2))
    : 0;

  const porcentajeUso = tieneLimite
    ? Math.min(999, Math.round((saldoPendienteActual / limiteCredito) * 100))
    : 0;

  return {
    limiteCredito,
    tieneLimite,
    saldoPendienteActual,
    creditoDisponible,
    excedeActual,
    excedenteActual,
    saldoProyectado,
    excedeConNuevaNota,
    excedenteConNuevaNota,
    porcentajeUso,
    cantidadNotas: notasCliente.length,
    cantidadNotasConSaldo,
  };
}
