import {
  ClienteItem,
  MarcaPersonalizadaItem,
  MovimientoCajaItem,
  MovimientoInventarioItem,
  NotaRemisionItem,
  ProductoItem,
} from "@/types/pos";

export const PRODUCTOS_INICIALES: ProductoItem[] = [
  // POLVOS (m², Camión, Carretilla y Bote)
  {
    id: "prod-arena-m2",
    codigo: "POL-001",
    nombre: "Arena de Mina Cernida",
    descripcion: "Arena limpia para mezcla y repello (m², Camión, Carretilla o Bote)",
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
    activo: true,
    unidadesVenta: [
      {
        unidadMedida: "M2",
        unidadEtiqueta: "m²",
        precioUnitario: 480,
        permiteDecimales: true,
        pasoIncremento: 0.5,
        aplicaDescuentoUnidadCompleta: true,
        tipoDescuento: "MONTO",
        valorDescuento: 20,
      },
      {
        unidadMedida: "CAMION",
        unidadEtiqueta: "Camión 7m³",
        precioUnitario: 2950,
        permiteDecimales: false,
        pasoIncremento: 1,
        aplicaDescuentoUnidadCompleta: true,
        tipoDescuento: "MONTO",
        valorDescuento: 150,
      },
      {
        unidadMedida: "CARRETILLA",
        unidadEtiqueta: "Carretilla",
        precioUnitario: 75,
        permiteDecimales: false,
        pasoIncremento: 1,
        aplicaDescuentoUnidadCompleta: false,
      },
      {
        unidadMedida: "BOTE",
        unidadEtiqueta: "Bote",
        precioUnitario: 30,
        permiteDecimales: false,
        pasoIncremento: 1,
        aplicaDescuentoUnidadCompleta: false,
      },
    ],
  },
  {
    id: "prod-grava-m2",
    codigo: "POL-002",
    nombre: "Grava Triturada 3/4\"",
    descripcion: "Grava basáltica para concreto (m², Camión, Carretilla o Bote)",
    categoria: "POLVOS",
    unidadMedida: "M2",
    unidadEtiqueta: "m²",
    permiteDecimales: true,
    pasoIncremento: 0.5,
    precioUnitario: 520,
    costoUnitario: 380,
    stockActual: 8.5, // Alerta de stock mínimo (< 10 m²)
    stockMinimo: 10,
    ubicacionPatio: "Patio Norte - Bahía 2",
    activo: true,
    unidadesVenta: [
      {
        unidadMedida: "M2",
        unidadEtiqueta: "m²",
        precioUnitario: 520,
        permiteDecimales: true,
        pasoIncremento: 0.5,
        aplicaDescuentoUnidadCompleta: true,
        tipoDescuento: "MONTO",
        valorDescuento: 25,
      },
      {
        unidadMedida: "CAMION",
        unidadEtiqueta: "Camión 7m³",
        precioUnitario: 3250,
        permiteDecimales: false,
        pasoIncremento: 1,
        aplicaDescuentoUnidadCompleta: true,
        tipoDescuento: "MONTO",
        valorDescuento: 150,
      },
      {
        unidadMedida: "CARRETILLA",
        unidadEtiqueta: "Carretilla",
        precioUnitario: 85,
        permiteDecimales: false,
        pasoIncremento: 1,
        aplicaDescuentoUnidadCompleta: false,
      },
      {
        unidadMedida: "BOTE",
        unidadEtiqueta: "Bote",
        precioUnitario: 35,
        permiteDecimales: false,
        pasoIncremento: 1,
        aplicaDescuentoUnidadCompleta: false,
      },
    ],
  },
  {
    id: "prod-tezontle-m2",
    codigo: "POL-003",
    nombre: "Tezontle Rojo Ligero 3/4\"",
    descripcion: "Relleno ligero para azoteas (m², Camión, Carretilla o Bote)",
    categoria: "POLVOS",
    unidadMedida: "M2",
    unidadEtiqueta: "m²",
    permiteDecimales: true,
    pasoIncremento: 0.5,
    precioUnitario: 460,
    costoUnitario: 310,
    stockActual: 21.0,
    stockMinimo: 8,
    ubicacionPatio: "Patio Norte - Bahía 3",
    activo: true,
    unidadesVenta: [
      {
        unidadMedida: "M2",
        unidadEtiqueta: "m²",
        precioUnitario: 460,
        permiteDecimales: true,
        pasoIncremento: 0.5,
        aplicaDescuentoUnidadCompleta: true,
        tipoDescuento: "MONTO",
        valorDescuento: 20,
      },
      {
        unidadMedida: "CAMION",
        unidadEtiqueta: "Camión 7m³",
        precioUnitario: 2850,
        permiteDecimales: false,
        pasoIncremento: 1,
        aplicaDescuentoUnidadCompleta: true,
        tipoDescuento: "MONTO",
        valorDescuento: 150,
      },
      {
        unidadMedida: "CARRETILLA",
        unidadEtiqueta: "Carretilla",
        precioUnitario: 70,
        permiteDecimales: false,
        pasoIncremento: 1,
        aplicaDescuentoUnidadCompleta: false,
      },
      {
        unidadMedida: "BOTE",
        unidadEtiqueta: "Bote",
        precioUnitario: 28,
        permiteDecimales: false,
        pasoIncremento: 1,
        aplicaDescuentoUnidadCompleta: false,
      },
    ],
  },

  // ACEROS (Toneladas fraccionadas, kg, piezas)
  {
    id: "prod-varilla-38-ton",
    codigo: "ACE-001",
    nombre: "Varilla Corrugada 3/8\" (Grado 42)",
    descripcion: "Acero estructural por tonelada o fracción (ej. 0.5 Ton, 1.5 Ton)",
    categoria: "ACEROS",
    unidadMedida: "TONELADA",
    unidadEtiqueta: "Ton",
    permiteDecimales: true,
    pasoIncremento: 0.25,
    precioUnitario: 18900,
    costoUnitario: 16200,
    stockActual: 12.75,
    stockMinimo: 3.0,
    ubicacionPatio: "Nave Acero - Rack A1",
    activo: true,
    unidadesVenta: [
      {
        unidadMedida: "TONELADA",
        unidadEtiqueta: "Ton",
        precioUnitario: 18900,
        permiteDecimales: true,
        pasoIncremento: 0.25,
        aplicaDescuentoUnidadCompleta: true,
        tipoDescuento: "MONTO",
        valorDescuento: 400,
      },
      {
        unidadMedida: "PIEZA",
        unidadEtiqueta: "Pza (12m)",
        precioUnitario: 145,
        permiteDecimales: false,
        pasoIncremento: 1,
        aplicaDescuentoUnidadCompleta: true,
        tipoDescuento: "PRECIO_TONELADA_MAYOREO",
        cantidadMinimaDescuento: 75,
        piezasPorToneladaReferencia: 150,
        precioMayoreoPorUnidad: 126,
      },
    ],
  },
  {
    id: "prod-varilla-12-ton",
    codigo: "ACE-002",
    nombre: "Varilla Corrugada 1/2\" (Grado 42)",
    descripcion: "Varilla de 1/2 pulgada para columnas y trabes por tonelada",
    categoria: "ACEROS",
    unidadMedida: "TONELADA",
    unidadEtiqueta: "Ton",
    permiteDecimales: true,
    pasoIncremento: 0.25,
    precioUnitario: 18750,
    costoUnitario: 16100,
    stockActual: 6.5,
    stockMinimo: 2.5,
    ubicacionPatio: "Nave Acero - Rack A2",
    activo: true,
    unidadesVenta: [
      {
        unidadMedida: "TONELADA",
        unidadEtiqueta: "Ton",
        precioUnitario: 18750,
        permiteDecimales: true,
        pasoIncremento: 0.25,
        aplicaDescuentoUnidadCompleta: true,
        tipoDescuento: "MONTO",
        valorDescuento: 350,
      },
      {
        unidadMedida: "PIEZA",
        unidadEtiqueta: "Pza (12m)",
        precioUnitario: 248,
        permiteDecimales: false,
        pasoIncremento: 1,
        aplicaDescuentoUnidadCompleta: true,
        tipoDescuento: "PRECIO_TONELADA_MAYOREO",
        cantidadMinimaDescuento: 75,
        piezasPorToneladaReferencia: 84,
        precioMayoreoPorUnidad: 223,
      },
    ],
  },
  {
    id: "prod-alambre-kg",
    codigo: "ACE-003",
    nombre: "Alambre Recocido Calibre 16",
    descripcion: "Alambre recocido para armado de castillos y parrillas",
    categoria: "ACEROS",
    unidadMedida: "KG",
    unidadEtiqueta: "kg",
    permiteDecimales: true,
    pasoIncremento: 0.5,
    precioUnitario: 38,
    costoUnitario: 27,
    stockActual: 18.5, // Alerta de stock mínimo (< 25 kg)
    stockMinimo: 25,
    ubicacionPatio: "Nave Acero - Mostrador",
    activo: true,
  },
  {
    id: "prod-armex-pza",
    codigo: "ACE-004",
    nombre: "Castillo Electrosoldado Armex 15x15-4 (6m)",
    descripcion: "Tramo de 6 metros lineales listo para colar",
    categoria: "ACEROS",
    unidadMedida: "PIEZA",
    unidadEtiqueta: "Pza",
    permiteDecimales: false,
    pasoIncremento: 1,
    precioUnitario: 235,
    costoUnitario: 182,
    stockActual: 64,
    stockMinimo: 20,
    ubicacionPatio: "Nave Acero - Patio Lateral",
    activo: true,
  },

  // CEMENTOS (Bultos y Toneladas)
  {
    id: "prod-cemento-tolteca",
    codigo: "CEM-001",
    nombre: "Cemento Gris Tolteca Extra CPC 30R (50 kg)",
    descripcion: "Saco de 50 kg de alta resistencia para losas y cimentación",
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
    activo: true,
    unidadesVenta: [
      {
        unidadMedida: "BULTO",
        unidadEtiqueta: "Bulto 50kg",
        precioUnitario: 265,
        permiteDecimales: false,
        pasoIncremento: 1,
        aplicaDescuentoUnidadCompleta: false,
      },
      {
        unidadMedida: "TONELADA",
        unidadEtiqueta: "Ton (20 Bultos)",
        precioUnitario: 5200,
        permiteDecimales: true,
        pasoIncremento: 0.5,
        aplicaDescuentoUnidadCompleta: true,
        tipoDescuento: "MONTO",
        valorDescuento: 150,
      },
    ],
  },
  {
    id: "prod-mortero-moctezuma",
    codigo: "CEM-002",
    nombre: "Mortero Albañilería Moctezuma (50 kg)",
    descripcion: "Bulto de 50 kg ideal para pegado de block, tabique y aplanado",
    categoria: "CEMENTOS",
    unidadMedida: "BULTO",
    unidadEtiqueta: "Bulto 50kg",
    permiteDecimales: false,
    pasoIncremento: 1,
    precioUnitario: 198,
    costoUnitario: 162,
    stockActual: 22, // Alerta de stock mínimo (< 30 bultos)
    stockMinimo: 30,
    ubicacionPatio: "Bodega Seca - Tarima 3",
    activo: true,
  },
  {
    id: "prod-calidra",
    codigo: "CEM-003",
    nombre: "Cal Hidratada Calidra (25 kg)",
    descripcion: "Saco de 25 kg para mezclas de albañilería y estabilización",
    categoria: "CEMENTOS",
    unidadMedida: "BULTO",
    unidadEtiqueta: "Bulto 25kg",
    permiteDecimales: false,
    pasoIncremento: 1,
    precioUnitario: 92,
    costoUnitario: 68,
    stockActual: 85,
    stockMinimo: 25,
    ubicacionPatio: "Bodega Seca - Tarima 5",
    activo: true,
  },

  // PLOMERIA
  {
    id: "prod-tubo-pvc-4",
    codigo: "PLO-001",
    nombre: "Tubo PVC Sanitario 4\" x 6m Norma",
    descripcion: "Tubería sanitaria reforzada de 110 mm x 6 metros",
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
    activo: true,
  },
  {
    id: "prod-tinaco-1100",
    codigo: "PLO-002",
    nombre: "Tinaco Tricapa 1,100 Litros Equipado",
    descripcion: "Incluye válvula, flotador, multiconector y jarro de aire",
    categoria: "PLOMERIA",
    unidadMedida: "PIEZA",
    unidadEtiqueta: "Pza",
    permiteDecimales: false,
    pasoIncremento: 1,
    precioUnitario: 2490,
    costoUnitario: 1980,
    stockActual: 9,
    stockMinimo: 4,
    ubicacionPatio: "Patio Techado Sur",
    activo: true,
  },

  // FERRETERIA
  {
    id: "prod-carretilla-6",
    codigo: "FER-001",
    nombre: "Carretilla Uso Pesado 6 ft³ Llanta Neumática",
    descripcion: "Concha de acero calibre 18 con tacón estabilizador",
    categoria: "FERRETERIA",
    unidadMedida: "PIEZA",
    unidadEtiqueta: "Pza",
    permiteDecimales: false,
    pasoIncremento: 1,
    precioUnitario: 1850,
    costoUnitario: 1420,
    stockActual: 4, // Alerta de stock mínimo (< 5 pzas)
    stockMinimo: 5,
    ubicacionPatio: "Exhibición Mostrador",
    activo: true,
  },
  {
    id: "prod-clavo-25-kg",
    codigo: "FER-002",
    nombre: "Clavo Estándar con Cabeza 2 1/2\" para Cimbra",
    descripcion: "Venta a granel por kilogramo o fracción (ej. 0.5 kg, 2.5 kg)",
    categoria: "FERRETERIA",
    unidadMedida: "KG",
    unidadEtiqueta: "kg",
    permiteDecimales: true,
    pasoIncremento: 0.5,
    precioUnitario: 46,
    costoUnitario: 32,
    stockActual: 62.5,
    stockMinimo: 15,
    ubicacionPatio: "Góndola Ferretería #2",
    activo: true,
  },
];

export const CLIENTES_INICIALES: ClienteItem[] = [
  {
    id: "cli-mostrador",
    codigoCliente: "CLI-000",
    nombre: "Público en General / Venta en Patio",
    rfc: "XAXX010101000",
    telefono: "",
    direccionObraDefault: "Entrega directa en Patio / Mostrador",
    contactoObra: "Cliente en mostrador",
    limiteCredito: 0,
    saldoPendiente: 0,
  },
  {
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
  {
    id: "cli-maestro-jorge",
    codigoCliente: "CLI-002",
    nombre: "Mtro. Jorge Luis Hernández (Obra San Pedro)",
    rfc: "HEJL790821HDF",
    telefono: "55 8891 2034",
    email: "jorgeluis.obra@gmail.com",
    direccionObraDefault: "Calle Reforma #88 esq. Juárez, Col. San Pedro",
    contactoObra: "Mtro. Jorge Luis",
    limiteCredito: 40000,
    saldoPendiente: 6990,
  },
  {
    id: "cli-arq-elena",
    codigoCliente: "CLI-003",
    nombre: "Arq. Elena Villaseñor - Remodelaciones Verticales",
    rfc: "VIRE850311PL8",
    telefono: "55 3012 7741",
    email: "elena@verticales.mx",
    direccionObraDefault: "Cerrada Monte Líbano #215, Lomas de Chapultepec",
    contactoObra: "Residente Carlos Vega",
    limiteCredito: 80000,
    saldoPendiente: 0,
  },
];

export const NOTAS_INICIALES: NotaRemisionItem[] = [
  {
    id: "nota-1042",
    folio: "NR-1042",
    codigoQrToken: "qr-nr-1042-verif",
    clienteId: "cli-maestro-jorge",
    nombreCliente: "Mtro. Jorge Luis Hernández (Obra San Pedro)",
    telefonoCliente: "55 8891 2034",
    direccionEntregaObra: "Calle Reforma #88 esq. Juárez, Col. San Pedro",
    referenciaObra: "Casa de dos pisos en obra gris, portón negro",
    choferAsignado: "Volteo #01 - Pedro Sánchez",
    estatusEntrega: "EN_PATIO",
    estatusPago: "PENDIENTE",
    metodoPago: "TRANSFERENCIA",
    subtotal: 6990,
    impuestos: 0,
    descuento: 0,
    total: 6990,
    montoPagado: 2000,
    observaciones: "Cliente dejó anticipo de $2,000 y solicitó enviar QR para el resto.",
    operadorCajero: "Operador Caja 01",
    inventarioDescontado: true,
    alertaRevisionVista: true,
    fechaEmision: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
    abonos: [
      {
        id: "abo-1042-1",
        folioAbono: "AB-001",
        notaRemisionId: "nota-1042",
        folioNota: "NR-1042",
        nombreCliente: "Mtro. Jorge Luis Hernández (Obra San Pedro)",
        monto: 2000,
        metodoPago: "EFECTIVO",
        referencia: "ANTICIPO-MOSTRADOR",
        observaciones: "Anticipo en efectivo dejado en caja antes de cargar",
        operadorCajero: "Operador Caja 01",
        fechaAbono: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
      },
    ],
    detalles: [
      {
        id: "det-1042-1",
        productoId: "prod-cemento-tolteca",
        codigoProducto: "CEM-001",
        nombreProducto: "Cemento Gris Tolteca Extra CPC 30R (50 kg)",
        categoria: "CEMENTOS",
        cantidad: 20,
        unidadEtiqueta: "Bulto 50kg",
        precioUnitario: 265,
        subtotal: 5300,
      },
      {
        id: "det-1042-2",
        productoId: "prod-arena-m2",
        codigoProducto: "POL-001",
        nombreProducto: "Arena de Mina Cernida",
        categoria: "POLVOS",
        cantidad: 2.5,
        unidadEtiqueta: "m²",
        precioUnitario: 480,
        subtotal: 1200,
      },
      {
        id: "det-1042-3",
        productoId: "prod-clavo-25-kg",
        codigoProducto: "FER-002",
        nombreProducto: "Clavo Estándar con Cabeza 2 1/2\" para Cimbra",
        categoria: "FERRETERIA",
        cantidad: 10.65,
        unidadEtiqueta: "kg",
        precioUnitario: 46,
        subtotal: 490,
      },
    ],
    archivosAdjuntos: [],
  },
  {
    id: "nota-1041",
    folio: "NR-1041",
    codigoQrToken: "qr-nr-1041-verif",
    clienteId: "cli-constructora-del-valle",
    nombreCliente: "Constructora Residencial del Valle S.A.",
    telefonoCliente: "55 4123 8900",
    direccionEntregaObra: "Av. Insurgentes Sur #1420, Lote 4 (Fracc. Los Olivos)",
    referenciaObra: "Frente a caseta de vigilancia, recibe Ing. Roberto Méndez",
    choferAsignado: "Torton Plataforma #03 - Rogelio Díaz",
    estatusEntrega: "EN_RUTA",
    estatusPago: "EN_REVISION",
    metodoPago: "TRANSFERENCIA",
    subtotal: 29830,
    impuestos: 0,
    descuento: 0,
    total: 29830,
    montoPagado: 29830,
    observaciones: "Comprobante SPEI subido desde portal público /comprobantes.",
    operadorCajero: "Operador Caja 01",
    inventarioDescontado: true,
    alertaRevisionVista: false,
    fechaEmision: new Date(Date.now() - 1000 * 60 * 110).toISOString(),
    detalles: [
      {
        id: "det-1041-1",
        productoId: "prod-varilla-38-ton",
        codigoProducto: "ACE-001",
        nombreProducto: "Varilla Corrugada 3/8\" (Grado 42)",
        categoria: "ACEROS",
        cantidad: 1.5,
        unidadEtiqueta: "Ton",
        precioUnitario: 18900,
        subtotal: 28350,
      },
      {
        id: "det-1041-2",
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
        id: "det-1041-3",
        productoId: "prod-alambre-kg",
        codigoProducto: "ACE-003",
        nombreProducto: "Alambre Recocido Calibre 16",
        categoria: "ACEROS",
        cantidad: 20,
        unidadEtiqueta: "kg",
        precioUnitario: 38,
        subtotal: 760,
      },
    ],
    archivosAdjuntos: [
      {
        id: "adj-1041-spei",
        notaRemisionId: "nota-1041",
        tipoArchivo: "COMPROBANTE_TRANSFERENCIA",
        nombreOriginal: "Comprobante_SPEI_BBVA_NR1041.jpg",
        mimeType: "image/jpeg",
        tamanoBytes: 138400,
        tamanoOriginalBytes: 842000,
        urlArchivo:
          "data:image/svg+xml;utf8," +
          encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420"><rect width="640" height="420" fill="#F8FAFC" rx="12"/><rect x="24" y="24" width="592" height="60" fill="#1E3A8A" rx="8"/><text x="44" y="61" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="20" font-weight="bold">COMPROBANTE SPEI - TRANSFERENCIA BANCARIA</text><text x="44" y="122" fill="#334155" font-family="Arial, sans-serif" font-size="16">Folio de Nota Asociado: NR-1041</text><text x="44" y="160" fill="#0F172A" font-family="Arial, sans-serif" font-size="26" font-weight="bold">Importe Transferido: $29,830.00 MXN</text><text x="44" y="200" fill="#475569" font-family="Arial, sans-serif" font-size="15">Ordenante: Constructora Residencial del Valle S.A.</text><text x="44" y="232" fill="#475569" font-family="Arial, sans-serif" font-size="15">Clave de Rastreo: SPEI-994810234881</text><text x="44" y="264" fill="#475569" font-family="Arial, sans-serif" font-size="15">Materiales: 1.5 Ton Varilla 3/8" + 1.5 m² Arena + 20 kg Alambre</text><rect x="44" y="300" width="280" height="42" fill="#FEF3C7" rx="8"/><text x="62" y="326" fill="#B45309" font-family="Arial, sans-serif" font-size="14" font-weight="bold">SUBIDO DESDE /comprobantes</text></svg>`
          ),
        descripcion: "Transferencia SPEI BBVA por $29,830.00",
        referenciaBancaria: "SPEI-994810234881",
        montoReportado: 29830,
        subidoPor: "CLIENTE_PORTAL",
        validadoPorOperador: false,
        fechaSubida: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
      },
    ],
  },
  {
    id: "nota-1040",
    folio: "NR-1040",
    codigoQrToken: "qr-nr-1040-verif",
    clienteId: "cli-arq-elena",
    nombreCliente: "Arq. Elena Villaseñor - Remodelaciones Verticales",
    telefonoCliente: "55 3012 7741",
    direccionEntregaObra: "Cerrada Monte Líbano #215, Lomas de Chapultepec",
    referenciaObra: "Entregar por acceso de servicio",
    choferAsignado: "Rabón #02 - Mario Gómez",
    estatusEntrega: "ENTREGADO",
    estatusPago: "PAGADO",
    metodoPago: "EFECTIVO",
    subtotal: 5540,
    impuestos: 0,
    descuento: 0,
    total: 5540,
    montoPagado: 5540,
    observaciones: "Entregado sin contratiempos en obra.",
    operadorCajero: "Operador Caja 01",
    inventarioDescontado: true,
    alertaRevisionVista: true,
    fechaEmision: new Date(Date.now() - 1000 * 60 * 240).toISOString(),
    fechaEntrega: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
    fechaValidacionPago: new Date(Date.now() - 1000 * 60 * 240).toISOString(),
    detalles: [
      {
        id: "det-1040-1",
        productoId: "prod-cemento-tolteca",
        codigoProducto: "CEM-001",
        nombreProducto: "Cemento Gris Tolteca Extra CPC 30R (50 kg)",
        categoria: "CEMENTOS",
        cantidad: 20,
        unidadEtiqueta: "Bulto 50kg",
        precioUnitario: 265,
        subtotal: 5300,
      },
      {
        id: "det-1040-2",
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
    archivosAdjuntos: [
      {
        id: "adj-1040-evid",
        notaRemisionId: "nota-1040",
        tipoArchivo: "EVIDENCIA_CARGA",
        nombreOriginal: "Camion_Cargado_NR1040.jpg",
        mimeType: "image/jpeg",
        tamanoBytes: 112400,
        tamanoOriginalBytes: 1420000,
        urlArchivo:
          "data:image/svg+xml;utf8," +
          encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420"><rect width="640" height="420" fill="#EFF6FF" rx="12"/><rect x="24" y="24" width="592" height="54" fill="#1D4ED8" rx="8"/><text x="42" y="57" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="18" font-weight="bold">EVIDENCIA FOTOGRÁFICA - CAMIÓN CARGADO EN PATIO</text><text x="42" y="118" fill="#1E293B" font-family="Arial, sans-serif" font-size="17" font-weight="bold">Nota de Remisión: NR-1040 | Unidad: Rabón #02</text><text x="42" y="150" fill="#334155" font-family="Arial, sans-serif" font-size="15">Carga verificada: 20 Bultos Cemento Tolteca + 0.5 m² Arena</text><rect x="42" y="178" width="556" height="190" fill="#DBEAFE" rx="10" stroke="#93C5FD" stroke-width="2"/><text x="110" y="280" fill="#1E40AF" font-family="Arial, sans-serif" font-size="16" font-weight="bold">[Fotografía Comprimida: 1.35 MB → 109.7 KB (-92%)]</text></svg>`
          ),
        descripcion: "Camión cargado con 20 bultos de cemento y 0.5 m² de arena",
        subidoPor: "OPERADOR_POS",
        validadoPorOperador: true,
        fechaSubida: new Date(Date.now() - 1000 * 60 * 220).toISOString(),
      },
    ],
  },
];

export const MARCAS_INICIALES: MarcaPersonalizadaItem[] = [
  {
    id: "marca-moctezuma",
    nombre: "Moctezuma",
    palabraClave: "moctezuma",
    imagenUrl:
      "data:image/svg+xml;utf8," +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120" viewBox="0 0 240 120"><rect width="240" height="120" rx="14" fill="#14532D"/><rect x="8" y="8" width="224" height="104" rx="10" fill="none" stroke="#FACC15" stroke-width="3"/><text x="120" y="55" text-anchor="middle" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="22" font-weight="900">MOCTEZUMA</text><text x="120" y="82" text-anchor="middle" fill="#FACC15" font-family="Arial, sans-serif" font-size="12" font-weight="bold">CEMENTOS Y MORTEROS</text></svg>`
      ),
  },
  {
    id: "marca-tolteca",
    nombre: "Tolteca",
    palabraClave: "tolteca",
    imagenUrl:
      "data:image/svg+xml;utf8," +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120" viewBox="0 0 240 120"><rect width="240" height="120" rx="14" fill="#1E3A8A"/><rect x="8" y="8" width="224" height="104" rx="10" fill="none" stroke="#EF4444" stroke-width="3"/><text x="120" y="55" text-anchor="middle" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="24" font-weight="900">TOLTECA</text><text x="120" y="82" text-anchor="middle" fill="#93C5FD" font-family="Arial, sans-serif" font-size="12" font-weight="bold">CEMENTO ALTA RESISTENCIA</text></svg>`
      ),
  },
  {
    id: "marca-calidra",
    nombre: "Calidra",
    palabraClave: "calidra",
    imagenUrl:
      "data:image/svg+xml;utf8," +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120" viewBox="0 0 240 120"><rect width="240" height="120" rx="14" fill="#0F172A"/><rect x="8" y="8" width="224" height="104" rx="10" fill="none" stroke="#38BDF8" stroke-width="3"/><text x="120" y="55" text-anchor="middle" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="24" font-weight="900">CALIDRA</text><text x="120" y="82" text-anchor="middle" fill="#38BDF8" font-family="Arial, sans-serif" font-size="12" font-weight="bold">SIEMPRE AHÍ • CAL HIDRATADA</text></svg>`
      ),
  },
  {
    id: "marca-armex",
    nombre: "Armex",
    palabraClave: "armex",
    imagenUrl:
      "data:image/svg+xml;utf8," +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120" viewBox="0 0 240 120"><rect width="240" height="120" rx="14" fill="#9A3412"/><rect x="8" y="8" width="224" height="104" rx="10" fill="none" stroke="#FDBA74" stroke-width="3"/><text x="120" y="55" text-anchor="middle" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="24" font-weight="900">ARMEX</text><text x="120" y="82" text-anchor="middle" fill="#FFEDD5" font-family="Arial, sans-serif" font-size="12" font-weight="bold">CASTILLOS Y ACERO</text></svg>`
      ),
  },
];

export const STORAGE_KEYS = {
  PRODUCTOS: "pos_materialista_productos_v2",
  CLIENTES: "pos_materialista_clientes_v2",
  NOTAS: "pos_materialista_notas_v2",
  MARCAS: "pos_materialista_marcas_v1",
  MOVIMIENTOS_INVENTARIO: "pos_materialista_movimientos_inv_v1",
  MOVIMIENTOS_CAJA: "pos_materialista_movimientos_caja_v1",
  CHANNEL: "pos_materialista_sync_channel",
};

function normalizarUnidadM2Producto(p: ProductoItem): ProductoItem {
  const unidadEtiqueta =
    p.unidadEtiqueta === "m³" ? "m²" : p.unidadEtiqueta;
  const unidadMedida =
    (p.unidadMedida as string) === "M3" ? "M2" : p.unidadMedida;
  const descripcion = p.descripcion
    ? p.descripcion.replace(/m³/g, "m²")
    : p.descripcion;

  let unidadesVenta = p.unidadesVenta;
  const semilla = PRODUCTOS_INICIALES.find(
    (s) => s.id === p.id || s.codigo === p.codigo
  );
  if (!Array.isArray(unidadesVenta) || unidadesVenta.length === 0) {
    if (semilla?.unidadesVenta && semilla.unidadesVenta.length > 0) {
      unidadesVenta = semilla.unidadesVenta.map((u, idx) =>
        idx === 0 ? { ...u, precioUnitario: p.precioUnitario } : u
      );
    } else {
      unidadesVenta = [
        {
          unidadMedida,
          unidadEtiqueta,
          precioUnitario: p.precioUnitario,
          permiteDecimales: p.permiteDecimales,
          pasoIncremento: p.pasoIncremento,
          aplicaDescuentoUnidadCompleta: false,
        },
      ];
    }
  } else if (semilla?.unidadesVenta) {
    // Enriquecer unidades PIEZA de semillas (ej. Varilla >= 75 pzas precio Tonelada) si aún no tenían la nueva regla
    unidadesVenta = unidadesVenta.map((u) => {
      if (
        u.unidadMedida === "PIEZA" &&
        !u.aplicaDescuentoUnidadCompleta &&
        u.cantidadMinimaDescuento === undefined
      ) {
        const semillaPieza = semilla.unidadesVenta?.find(
          (su) => su.unidadMedida === "PIEZA"
        );
        if (semillaPieza?.aplicaDescuentoUnidadCompleta) {
          return {
            ...semillaPieza,
            precioUnitario: u.precioUnitario || semillaPieza.precioUnitario,
          };
        }
      }
      return u;
    });
  }

  return {
    ...p,
    unidadEtiqueta,
    unidadMedida,
    descripcion,
    unidadesVenta,
  };
}

export function obtenerProductosLocal(): ProductoItem[] {
  if (typeof window === "undefined") return PRODUCTOS_INICIALES;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PRODUCTOS);
    if (!raw) {
      localStorage.setItem(
        STORAGE_KEYS.PRODUCTOS,
        JSON.stringify(PRODUCTOS_INICIALES)
      );
      return PRODUCTOS_INICIALES;
    }
    const parsed: ProductoItem[] = JSON.parse(raw);
    return parsed.map(normalizarUnidadM2Producto);
  } catch {
    return PRODUCTOS_INICIALES;
  }
}

export function guardarProductosLocal(productos: ProductoItem[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEYS.PRODUCTOS, JSON.stringify(productos));
  notificarCambioPos("PRODUCTOS_ACTUALIZADOS");
}

export function obtenerMarcasLocal(): MarcaPersonalizadaItem[] {
  if (typeof window === "undefined") return MARCAS_INICIALES;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MARCAS);
    if (!raw) {
      localStorage.setItem(
        STORAGE_KEYS.MARCAS,
        JSON.stringify(MARCAS_INICIALES)
      );
      return MARCAS_INICIALES;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : MARCAS_INICIALES;
  } catch {
    return MARCAS_INICIALES;
  }
}

export function guardarMarcasLocal(marcas: MarcaPersonalizadaItem[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEYS.MARCAS, JSON.stringify(marcas));
  notificarCambioPos("MARCAS_ACTUALIZADAS");
}

export function obtenerClientesLocal(): ClienteItem[] {
  if (typeof window === "undefined") return CLIENTES_INICIALES;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CLIENTES);
    if (!raw) {
      localStorage.setItem(
        STORAGE_KEYS.CLIENTES,
        JSON.stringify(CLIENTES_INICIALES)
      );
      return CLIENTES_INICIALES;
    }
    return JSON.parse(raw);
  } catch {
    return CLIENTES_INICIALES;
  }
}

export function guardarClientesLocal(clientes: ClienteItem[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEYS.CLIENTES, JSON.stringify(clientes));
  notificarCambioPos("CLIENTES_ACTUALIZADOS");
}

export function obtenerNotasLocal(): NotaRemisionItem[] {
  if (typeof window === "undefined") return NOTAS_INICIALES;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.NOTAS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.NOTAS, JSON.stringify(NOTAS_INICIALES));
      return NOTAS_INICIALES;
    }
    const parsed: NotaRemisionItem[] = JSON.parse(raw);
    return parsed.map((n) => ({
      ...n,
      montoPagado:
        n.estatusPago === "PAGADO"
          ? n.total
          : typeof n.montoPagado === "number"
          ? n.montoPagado
          : 0,
      abonos: Array.isArray(n.abonos) ? n.abonos : [],
      detalles: n.detalles.map((d) => ({
        ...d,
        unidadEtiqueta: d.unidadEtiqueta === "m³" ? "m²" : d.unidadEtiqueta,
      })),
    }));
  } catch {
    return NOTAS_INICIALES;
  }
}

export function guardarNotasLocal(notas: NotaRemisionItem[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEYS.NOTAS, JSON.stringify(notas));
  notificarCambioPos("NOTAS_ACTUALIZADAS");
}

export function obtenerMovimientosInventarioLocal(): MovimientoInventarioItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MOVIMIENTOS_INVENTARIO);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function guardarMovimientosInventarioLocal(
  movimientos: MovimientoInventarioItem[]
): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(
    STORAGE_KEYS.MOVIMIENTOS_INVENTARIO,
    JSON.stringify(movimientos)
  );
  notificarCambioPos("MOVIMIENTOS_INVENTARIO_ACTUALIZADOS");
}

export function obtenerMovimientosCajaLocal(): MovimientoCajaItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MOVIMIENTOS_CAJA);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function guardarMovimientosCajaLocal(
  movimientos: MovimientoCajaItem[]
): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(
    STORAGE_KEYS.MOVIMIENTOS_CAJA,
    JSON.stringify(movimientos)
  );
  notificarCambioPos("MOVIMIENTOS_CAJA_ACTUALIZADOS");
}

export function notificarCambioPos(tipo: string, payload?: unknown): void {
  if (typeof window === "undefined") return;
  try {
    if ("BroadcastChannel" in window) {
      const bc = new BroadcastChannel(STORAGE_KEYS.CHANNEL);
      bc.postMessage({ tipo, payload, timestamp: Date.now() });
      bc.close();
    }
  } catch {
    // Fallback silencioso
  }
}
