import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Iniciando seed de base de datos para Casa de Materiales...");

  await prisma.archivosAdjuntos.deleteMany();
  await prisma.detalleNota.deleteMany();
  await prisma.notasRemision.deleteMany();
  await prisma.productos.deleteMany();
  await prisma.clientes.deleteMany();

  // 1. Catálogo de Productos (Polvos en m², Aceros, Cementos, Plomería, Ferretería)
  const productosData = [
    {
      id: "prod-arena-m2",
      codigo: "POL-001",
      nombre: "Arena de Mina Cernida",
      descripcion: "Arena limpia para mezcla y repello, venta por metro cuadrado (m²) o fracción",
      categoria: "POLVOS",
      unidadMedida: "M2",
      unidadEtiqueta: "m²",
      permiteDecimales: true,
      pasoIncremento: 0.5,
      precioUnitario: 480,
      costoUnitario: 340,
      stockActual: 34.5,
      stockMinimo: 10,
      ubicacionPatio: "Patio Norte - Bahía 1",
    },
    {
      id: "prod-grava-m2",
      codigo: "POL-002",
      nombre: "Grava Triturada 3/4\"",
      descripcion: "Grava basáltica para concreto estructural (por m²)",
      categoria: "POLVOS",
      unidadMedida: "M2",
      unidadEtiqueta: "m²",
      permiteDecimales: true,
      pasoIncremento: 0.5,
      precioUnitario: 520,
      costoUnitario: 380,
      stockActual: 8.5, // Stock bajo (< 10 m²) para disparar alerta de stock mínimo
      stockMinimo: 10,
      ubicacionPatio: "Patio Norte - Bahía 2",
    },
    {
      id: "prod-varilla-ton",
      codigo: "ACE-001",
      nombre: "Varilla Corrugada 3/8\" (Grado 42)",
      descripcion: "Varilla de acero corrugado por tonelada o fracción (tramos de 12m)",
      categoria: "ACEROS",
      unidadMedida: "TONELADA",
      unidadEtiqueta: "Ton",
      permiteDecimales: true,
      pasoIncremento: 0.25,
      precioUnitario: 18900,
      costoUnitario: 16200,
      stockActual: 12.75,
      stockMinimo: 3,
      ubicacionPatio: "Nave Acero - Rack A",
    },
    {
      id: "prod-alambre-kg",
      codigo: "ACE-002",
      nombre: "Alambre Recocido Cal. 16",
      descripcion: "Alambre recocido para amarre estructural por kilogramo",
      categoria: "ACEROS",
      unidadMedida: "KG",
      unidadEtiqueta: "kg",
      permiteDecimales: true,
      pasoIncremento: 0.5,
      precioUnitario: 38,
      costoUnitario: 27,
      stockActual: 18.5, // Stock bajo (< 25)
      stockMinimo: 25,
      ubicacionPatio: "Nave Acero - Mostrador",
    },
    {
      id: "prod-cemento-bulto",
      codigo: "CEM-001",
      nombre: "Cemento Gris Tolteca Extra CPC 30R (50 kg)",
      descripcion: "Cemento Portland Compuesto de alta resistencia inicial",
      categoria: "CEMENTOS",
      unidadMedida: "BULTO",
      unidadEtiqueta: "Bulto 50kg",
      permiteDecimales: false,
      pasoIncremento: 1,
      precioUnitario: 265,
      costoUnitario: 228,
      stockActual: 140,
      stockMinimo: 40,
      ubicacionPatio: "Bodega Seca - Tarima 1",
    },
    {
      id: "prod-mortero-bulto",
      codigo: "CEM-002",
      nombre: "Mortero Albañilería Moctezuma (50 kg)",
      descripcion: "Cemento para albañilería, junteo y aplanados",
      categoria: "CEMENTOS",
      unidadMedida: "BULTO",
      unidadEtiqueta: "Bulto 50kg",
      permiteDecimales: false,
      pasoIncremento: 1,
      precioUnitario: 198,
      costoUnitario: 162,
      stockActual: 22, // Stock bajo (< 30)
      stockMinimo: 30,
      ubicacionPatio: "Bodega Seca - Tarima 3",
    },
    {
      id: "prod-tubo-pvc",
      codigo: "PLO-001",
      nombre: "Tubo PVC Sanitario 4\" x 6m Norma",
      descripcion: "Tubería sanitaria de PVC serie métrica",
      categoria: "PLOMERIA",
      unidadMedida: "PIEZA",
      unidadEtiqueta: "Pza",
      permiteDecimales: false,
      pasoIncremento: 1,
      precioUnitario: 345,
      costoUnitario: 260,
      stockActual: 45,
      stockMinimo: 15,
      ubicacionPatio: "Pasillo Plomería B2",
    },
    {
      id: "prod-carretilla",
      codigo: "FER-001",
      nombre: "Carretilla Uso Pesado 6 ft³ Llanta Neumática Reforzada",
      descripcion: "Concha calibre 18 para obra pesada",
      categoria: "FERRETERIA",
      unidadMedida: "PIEZA",
      unidadEtiqueta: "Pza",
      permiteDecimales: false,
      pasoIncremento: 1,
      precioUnitario: 1850,
      costoUnitario: 1420,
      stockActual: 4, // Stock bajo (< 5)
      stockMinimo: 5,
      ubicacionPatio: "Exhibición Caja",
    },
  ];

  for (const prod of productosData) {
    await prisma.productos.create({ data: prod });
  }

  // 2. Clientes
  const cli1 = await prisma.clientes.create({
    data: {
      id: "cli-constructora-del-valle",
      codigoCliente: "CLI-001",
      nombre: "Constructora Residencial del Valle S.A.",
      rfc: "CRV1804129A1",
      telefono: "55 4123 8900",
      email: "compras@constructoradelvalle.mx",
      direccionObraDefault: "Av. Insurgentes Sur #1420, Lote 4 (Fracc. Los Olivos)",
      contactoObra: "Ing. Roberto Méndez",
      limiteCredito: 150000,
      saldoPendiente: 29830,
    },
  });

  const cli2 = await prisma.clientes.create({
    data: {
      id: "cli-maestro-arturo",
      codigoCliente: "CLI-002",
      nombre: "Mtro. Jorge Luis Hernández (Obra San Pedro)",
      rfc: "HEJL790821HDF",
      telefono: "55 8891 2034",
      direccionObraDefault: "Calle Reforma #88 esq. Juárez, Col. San Pedro",
      contactoObra: "Mtro. Jorge Luis",
      limiteCredito: 40000,
      saldoPendiente: 6990,
    },
  });

  // 3. Notas de Remisión de ejemplo (usando m²)
  await prisma.notasRemision.create({
    data: {
      id: "nota-1041",
      folio: "NR-1041",
      codigoQrToken: "qr-nr-1041-verif",
      clienteId: cli1.id,
      nombreCliente: cli1.nombre,
      telefonoCliente: cli1.telefono,
      direccionEntregaObra: "Av. Insurgentes Sur #1420, Lote 4 (Fracc. Los Olivos)",
      referenciaObra: "Portón gris de obra, recibe Ing. Roberto Méndez",
      choferAsignado: "Camión Volteo #02 - Rogelio Díaz",
      estatusEntrega: "EN_RUTA",
      estatusPago: "EN_REVISION",
      metodoPago: "TRANSFERENCIA",
      subtotal: 29830,
      impuestos: 0,
      descuento: 0,
      total: 29830,
      montoPagado: 29830,
      operadorCajero: "Operador Caja 01",
      alertaRevisionVista: false,
      detalles: {
        create: [
          {
            productoId: "prod-varilla-ton",
            codigoProducto: "ACE-001",
            nombreProducto: "Varilla Corrugada 3/8\" (Grado 42)",
            categoria: "ACEROS",
            cantidad: 1.5,
            unidadEtiqueta: "Ton",
            precioUnitario: 18900,
            subtotal: 28350,
          },
          {
            productoId: "prod-arena-m2",
            codigoProducto: "POL-001",
            nombreProducto: "Arena de Mina Cernida",
            categoria: "POLVOS",
            cantidad: 1.5,
            unidadEtiqueta: "m²",
            precioUnitario: 480,
            subtotal: 720,
          },
          {
            productoId: "prod-alambre-kg",
            codigoProducto: "ACE-002",
            nombreProducto: "Alambre Recocido Cal. 16",
            categoria: "ACEROS",
            cantidad: 20,
            unidadEtiqueta: "kg",
            precioUnitario: 38,
            subtotal: 760,
          },
        ],
      },
      archivosAdjuntos: {
        create: [
          {
            tipoArchivo: "COMPROBANTE_TRANSFERENCIA",
            nombreOriginal: "Comprobante_BBVA_SPEI_1041.jpg",
            mimeType: "image/jpeg",
            tamanoBytes: 142800,
            tamanoOriginalBytes: 890000,
            urlArchivo: "/uploads/demo-spei-1041.jpg",
            referenciaBancaria: "SPEI-994810234",
            montoReportado: 29830,
            subidoPor: "CLIENTE_PORTAL",
            validadoPorOperador: false,
          },
        ],
      },
    },
  });

  await prisma.notasRemision.create({
    data: {
      id: "nota-1040",
      folio: "NR-1040",
      codigoQrToken: "qr-nr-1040-verif",
      clienteId: cli2.id,
      nombreCliente: cli2.nombre,
      telefonoCliente: cli2.telefono,
      direccionEntregaObra: "Calle Reforma #88 esq. Juárez, Col. San Pedro",
      referenciaObra: "Frente a tienda de abarrotes",
      choferAsignado: "Rabón Plataforma #01 - Mario Gómez",
      estatusEntrega: "ENTREGADO",
      estatusPago: "PAGADO",
      metodoPago: "EFECTIVO",
      subtotal: 5540,
      impuestos: 0,
      descuento: 0,
      total: 5540,
      montoPagado: 5540,
      operadorCajero: "Operador Caja 01",
      alertaRevisionVista: true,
      detalles: {
        create: [
          {
            productoId: "prod-cemento-bulto",
            codigoProducto: "CEM-001",
            nombreProducto: "Cemento Gris Tolteca Extra CPC 30R (50 kg)",
            categoria: "CEMENTOS",
            cantidad: 20,
            unidadEtiqueta: "Bulto 50kg",
            precioUnitario: 265,
            subtotal: 5300,
          },
          {
            productoId: "prod-arena-m2",
            codigoProducto: "POL-001",
            nombreProducto: "Arena de Mina Cernida",
            categoria: "POLVOS",
            cantidad: 0.5,
            unidadEtiqueta: "m²",
            precioUnitario: 480,
            subtotal: 240,
          },
        ],
      },
    },
  });

  console.log("Seed finalizado exitosamente.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
