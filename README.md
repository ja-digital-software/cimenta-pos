# MaterialesPOS — Sistema de Punto de Venta (POS) Web (PWA) para Casa de Materiales

Sistema de Punto de Venta (POS) minimalista y de alto contraste (`#F8F9FA`) diseñado específicamente para una **Casa de Materiales de Construcción (Materialista)**.

## Stack Tecnológico
- **Frontend**: Next.js (App Router), React 18, TypeScript, Tailwind CSS y Lucide Icons.
- **Backend y Base de Datos**: Prisma ORM (`prisma/schema.prisma`) compatible con PostgreSQL y SQLite + almacenamiento local/S3 con compresión automática de fotografías en cliente.

## Estructura del Proyecto
```text
Punto de Venta/
├── prisma/
│   ├── schema.prisma                  # Esquema completo: Productos, Clientes, NotasRemision, DetalleNota, ArchivosAdjuntos
│   └── seed.ts                        # Datos semilla de materiales (Polvos, Aceros, Cementos, Plomería, Ferretería)
├── public/
│   ├── manifest.json                  # Manifiesto PWA
│   └── uploads/                       # Almacenamiento local para respaldos fotográficos y comprobantes
└── src/
    ├── types/pos.ts                   # Tipos e interfaces TypeScript alineados con Prisma
    ├── lib/
    │   ├── prisma.ts                  # Instancia singleton de PrismaClient
    │   ├── storage.ts                 # Compresión automática de fotografías (Canvas JPEG/WebP) y formato de moneda
    │   └── mock-data.ts               # Estado reactivo y sincronización en vivo entre pestañas (BroadcastChannel)
    ├── components/
    │   ├── QrCodeSvg.tsx              # Generador SVG de código QR único por nota de remisión
    │   ├── TicketNotaModal.tsx        # Desglose de nota, impresión Ticket 80mm / Media Carta y exportación PDF
    │   ├── EvidenciaFotograficaModal.tsx # Carga de fotos de camión cargado / firma en obra con compresión automática
    │   └── CorteCajaPanel.tsx         # Estados de cuenta y cortes filtrables (Día, Semana, Mes, Rango personalizado)
    └── app/
        ├── page.tsx                   # Interfaz Principal del Punto de Venta (Vista Dividida)
        ├── comprobantes/page.tsx      # Portal Público para Clientes (/comprobantes)
        └── api/
            ├── productos/route.ts     # Catálogo e inventario decimal con alertas de stock mínimo
            ├── notas/route.ts         # Emisión de notas con descuento automático de stock en transacción Prisma
            └── comprobantes/route.ts  # Recepción de comprobantes (JPG, PNG, PDF) y cambio automático a "En Revisión"
```

## Atajos de Teclado para Operador en Escritorio
- **`F2`**: Enfocar inmediatamente el buscador rápido de materiales.
- **`F5`**: Cobrar y emitir la Nota de Remisión actual (descontando inventario automáticamente).
- **`Esc`**: Limpiar búsqueda, cerrar ventanas modales o cancelar la nota en curso.

## Ejecución Rápida
```bash
npm install
npx prisma db push
npm run db:seed
npm run dev
```
- **Punto de Venta Operador**: `http://localhost:3000/`
- **Portal Público de Comprobantes**: `http://localhost:3000/comprobantes`

