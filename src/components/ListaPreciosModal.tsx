"use client";

import React, { useMemo, useState } from "react";
import {
  FileSpreadsheet,
  FileDown,
  Image as ImageIcon,
  Printer,
  Search,
  X,
  CheckCircle2,
  Eye,
} from "lucide-react";
import { CategoriaMaterial, ProductoItem } from "@/types/pos";
import { formatearMoneda } from "@/lib/storage";
import { APP_CONFIG, EmpresaClienteConfig } from "@/config/app.config";

interface ListaPreciosModalProps {
  abierto: boolean;
  productos: ProductoItem[];
  configEmpresa: EmpresaClienteConfig;
  onClose: () => void;
}

const CATEGORIAS_OPCIONES: {
  id: "TODOS" | CategoriaMaterial;
  etiqueta: string;
}[] = [
  { id: "TODOS", etiqueta: "Todas las Categorías" },
  { id: "POLVOS", etiqueta: "Polvos y Agregados (m²)" },
  { id: "ACEROS", etiqueta: "Aceros (Ton / kg)" },
  { id: "CEMENTOS", etiqueta: "Cementos y Morteros" },
  { id: "PLOMERIA", etiqueta: "Plomería y Tubería" },
  { id: "FERRETERIA", etiqueta: "Ferretería General" },
];

/**
 * Construye un archivo PDF 1.4 válido a partir de una lista de páginas JPEG (DataURLs)
 * para descargarlo directamente a la PC sin depender de librerías externas.
 */
function construirPdfDesdePaginasJpeg(
  paginas: { dataUrl: string; widthPx: number; heightPx: number }[]
): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // índice 0 reservado
  let byteLength = 0;

  const pushStr = (str: string) => {
    const arr = encoder.encode(str);
    chunks.push(arr);
    byteLength += arr.byteLength;
  };

  const pushBytes = (arr: Uint8Array) => {
    chunks.push(arr);
    byteLength += arr.byteLength;
  };

  const startObj = (id: number) => {
    offsets[id] = byteLength;
    pushStr(`${id} 0 obj\n`);
  };

  const endObj = () => {
    pushStr("\nendobj\n");
  };

  const base64ToBytes = (b64: string): Uint8Array => {
    const bin = window.atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  };

  pushStr("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");

  // Objeto 1: Catalog
  startObj(1);
  pushStr("<< /Type /Catalog /Pages 2 0 R >>");
  endObj();

  // Cada página usa 3 objetos: Page (3 + i*3), ContentStream (4 + i*3), ImageXObject (5 + i*3)
  const pageIds: number[] = [];
  for (let i = 0; i < paginas.length; i++) {
    pageIds.push(3 + i * 3);
  }

  // Objeto 2: Pages
  startObj(2);
  pushStr(
    `<< /Type /Pages /Kids [${pageIds
      .map((id) => `${id} 0 R`)
      .join(" ")}] /Count ${paginas.length} >>`
  );
  endObj();

  const pageWidthPt = 612; // Tamaño Carta (8.5 x 11 in)
  const pageHeightPt = 792;

  for (let i = 0; i < paginas.length; i++) {
    const pag = paginas[i];
    const pageObjId = 3 + i * 3;
    const contentObjId = 4 + i * 3;
    const imgObjId = 5 + i * 3;

    const b64 = pag.dataUrl.split(",")[1] || "";
    const imgBytes = base64ToBytes(b64);

    // Calcular alto proporcional dentro de la hoja Carta
    const ratio = pag.heightPx / pag.widthPx;
    const drawWidth = pageWidthPt;
    const drawHeight = Math.min(pageHeightPt, Number((drawWidth * ratio).toFixed(2)));
    const yOffset = Number((pageHeightPt - drawHeight).toFixed(2));

    // Page object
    startObj(pageObjId);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidthPt} ${pageHeightPt}] /Resources << /XObject << /Im${i} ${imgObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>`
    );
    endObj();

    // Content stream
    const streamCmd = `q\n${drawWidth} 0 0 ${drawHeight} 0 ${yOffset} cm\n/Im${i} Do\nQ\n`;
    const streamBytes = encoder.encode(streamCmd);
    startObj(contentObjId);
    pushStr(`<< /Length ${streamBytes.byteLength} >>\nstream\n`);
    pushBytes(streamBytes);
    pushStr("\nendstream");
    endObj();

    // Image XObject
    startObj(imgObjId);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${pag.widthPx} /Height ${pag.heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.byteLength} >>\nstream\n`
    );
    pushBytes(imgBytes);
    pushStr("\nendstream");
    endObj();
  }

  const totalObjs = 2 + paginas.length * 3;
  const xrefOffset = byteLength;
  pushStr(`xref\n0 ${totalObjs + 1}\n`);
  pushStr("0000000000 65535 f \n");
  for (let id = 1; id <= totalObjs; id++) {
    const off = String(offsets[id] || 0).padStart(10, "0");
    pushStr(`${off} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${
      totalObjs + 1
    } /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`
  );

  return new Blob(chunks as BlobPart[], { type: "application/pdf" });
}

export function ListaPreciosModal({
  abierto,
  productos,
  configEmpresa,
  onClose,
}: ListaPreciosModalProps) {
  const [categoriaFiltro, setCategoriaFiltro] = useState<
    "TODOS" | CategoriaMaterial
  >("TODOS");
  const [busqueda, setBusqueda] = useState("");
  const [mostrarStock, setMostrarStock] = useState(true);
  const [mensajeDescarga, setMensajeDescarga] = useState<string | null>(null);

  const productosLista = useMemo(() => {
    const q = busqueda.toLowerCase().trim();
    return productos.filter((p) => {
      const okCat =
        categoriaFiltro === "TODOS" || p.categoria === categoriaFiltro;
      const okTexto =
        !q ||
        p.nombre.toLowerCase().includes(q) ||
        p.codigo.toLowerCase().includes(q) ||
        p.categoria.toLowerCase().includes(q);
      return okCat && okTexto;
    });
  }, [productos, categoriaFiltro, busqueda]);

  if (!abierto) return null;

  const fechaEmisionTexto = new Date().toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const fechaArchivo = new Date().toISOString().slice(0, 10);
  const nombreEmpresaLimpio = (configEmpresa.nombreEmpresa || "Materialista")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/_+/g, "_");

  const notificarExito = (msg: string) => {
    setMensajeDescarga(msg);
    setTimeout(() => {
      setMensajeDescarga((prev) => (prev === msg ? null : prev));
    }, 5000);
  };

  /**
   * Renderiza un bloque de productos en un HTMLCanvasElement de alta nitidez
   */
  const renderizarPaginaCanvas = (
    itemsPagina: ProductoItem[],
    numPagina: number,
    totalPaginas: number
  ): HTMLCanvasElement => {
    const scale = 2;
    const width = 1000;
    const rowHeight = 42;
    const headerHeight = 195;
    const tableHeaderHeight = 44;
    const footerHeight = 95;
    const bodyHeight = Math.max(1, itemsPagina.length) * rowHeight;
    const height = headerHeight + tableHeaderHeight + bodyHeight + footerHeight;

    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;

    const ctx = canvas.getContext("2d")!;
    ctx.scale(scale, scale);

    // Fondo blanco
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);

    // Franja superior oscura de encabezado
    ctx.fillStyle = "#0F172A";
    ctx.fillRect(36, 28, width - 72, 128);

    // Giro empresa
    ctx.fillStyle = "#F59E0B";
    ctx.font = "bold 11px Arial, sans-serif";
    ctx.fillText(
      (
        configEmpresa.giroEmpresa || "CASA DE MATERIALES PARA CONSTRUCCIÓN"
      ).toUpperCase(),
      58,
      54
    );

    // Nombre de la Materialista
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 24px Arial, sans-serif";
    ctx.fillText(configEmpresa.nombreEmpresa, 58, 84);

    // Dirección, RFC y Teléfono
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "13px Arial, sans-serif";
    ctx.fillText(
      `${configEmpresa.direccion}  •  RFC: ${configEmpresa.rfc}`,
      58,
      110
    );
    ctx.fillText(`Tel / Pedidos: ${configEmpresa.telefono}`, 58, 132);

    // Cuadro derecho: LISTA DE PRECIOS
    ctx.textAlign = "right";
    ctx.fillStyle = "#10B981";
    ctx.font = "bold 12px Arial, sans-serif";
    ctx.fillText("CATÁLOGO Y COTIZACIÓN OFICIAL", width - 58, 56);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 22px Arial, sans-serif";
    ctx.fillText("LISTA DE PRECIOS", width - 58, 84);

    ctx.fillStyle = "#E2E8F0";
    ctx.font = "12px Arial, sans-serif";
    ctx.fillText(`Emisión: ${fechaEmisionTexto}`, width - 58, 110);
    ctx.fillText(
      `Categoría: ${
        categoriaFiltro === "TODOS" ? "Todas" : categoriaFiltro
      } (${productosLista.length} prod.)`,
      width - 58,
      132
    );

    ctx.textAlign = "left";

    // Cabecera de tabla
    const tableTop = headerHeight;
    ctx.fillStyle = "#1E293B";
    ctx.fillRect(36, tableTop, width - 72, tableHeaderHeight);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 12px Arial, sans-serif";
    ctx.fillText("CÓDIGO", 52, tableTop + 27);
    ctx.fillText("DESCRIPCIÓN DEL MATERIAL", 160, tableTop + 27);
    ctx.fillText("CATEGORÍA", 545, tableTop + 27);
    ctx.fillText("UNIDAD", 675, tableTop + 27);
    if (mostrarStock) {
      ctx.fillText("STOCK", 785, tableTop + 27);
    }
    ctx.textAlign = "right";
    ctx.fillText("PRECIO UNIT.", width - 52, tableTop + 27);
    ctx.textAlign = "left";

    // Filas de productos
    itemsPagina.forEach((prod, idx) => {
      const y = tableTop + tableHeaderHeight + idx * rowHeight;

      // Fondo alternado
      ctx.fillStyle = idx % 2 === 0 ? "#FFFFFF" : "#F8FAFC";
      ctx.fillRect(36, y, width - 72, rowHeight);

      // Línea divisoria inferior
      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(36, y + rowHeight);
      ctx.lineTo(width - 36, y + rowHeight);
      ctx.stroke();

      // Código
      ctx.fillStyle = "#334155";
      ctx.font = "bold 12px Consolas, monospace";
      ctx.fillText(prod.codigo, 52, y + 26);

      // Nombre del material (truncado limpio si es muy largo)
      ctx.fillStyle = "#0F172A";
      ctx.font = "bold 13px Arial, sans-serif";
      const nombreCorto =
        prod.nombre.length > 44
          ? prod.nombre.slice(0, 41) + "..."
          : prod.nombre;
      ctx.fillText(nombreCorto, 160, y + 26);

      // Categoría
      ctx.fillStyle = "#475569";
      ctx.font = "bold 11px Arial, sans-serif";
      ctx.fillText(prod.categoria, 545, y + 26);

      // Unidad
      ctx.fillStyle = "#1E293B";
      ctx.font = "12px Arial, sans-serif";
      ctx.fillText(prod.unidadEtiqueta, 675, y + 26);

      // Stock opcional
      if (mostrarStock) {
        ctx.fillStyle =
          prod.stockActual <= prod.stockMinimo ? "#B45309" : "#15803D";
        ctx.font = "bold 12px Arial, sans-serif";
        ctx.fillText(`${prod.stockActual} ${prod.unidadEtiqueta}`, 785, y + 26);
      }

      // Precio Unitario
      ctx.textAlign = "right";
      ctx.fillStyle = "#0F172A";
      ctx.font = "bold 14px Arial, sans-serif";
      ctx.fillText(formatearMoneda(prod.precioUnitario), width - 52, y + 26);
      ctx.textAlign = "left";
    });

    // Borde exterior de la tabla
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      36,
      tableTop,
      width - 72,
      tableHeaderHeight + bodyHeight
    );

    // Pie de página
    const footerTop = tableTop + tableHeaderHeight + bodyHeight + 24;
    ctx.fillStyle = "#475569";
    ctx.font = "12px Arial, sans-serif";
    const leyenda =
      configEmpresa.leyendaListaPrecios ||
      "Precios en MXN sujetos a cambio sin previo aviso. Consulte disponibilidad de entrega en obra.";
    ctx.fillText(leyenda, 36, footerTop);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "bold 11px Arial, sans-serif";
    ctx.fillText(APP_CONFIG.software.leyendaPieTicket, 36, footerTop + 24);

    ctx.textAlign = "right";
    ctx.fillText(
      `Página ${numPagina} de ${totalPaginas}`,
      width - 36,
      footerTop + 24
    );
    ctx.textAlign = "left";

    return canvas;
  };

  /**
   * Exportar y guardar directamente como Imagen PNG en la PC
   */
  const handleExportarImagenPng = () => {
    if (productosLista.length === 0) return;
    const canvas = renderizarPaginaCanvas(productosLista, 1, 1);
    const dataUrl = canvas.toDataURL("image/png");

    const link = document.createElement("a");
    const fileName = `Lista_Precios_${nombreEmpresaLimpio}_${fechaArchivo}.png`;
    link.download = fileName;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    notificarExito(`Imagen guardada en tu PC como "${fileName}".`);
  };

  /**
   * Exportar y guardar directamente como archivo PDF en la PC
   */
  const handleExportarPdfDirecto = () => {
    if (productosLista.length === 0) return;

    const filasPorPagina = 20;
    const totalPaginas = Math.max(
      1,
      Math.ceil(productosLista.length / filasPorPagina)
    );
    const paginasJpeg: {
      dataUrl: string;
      widthPx: number;
      heightPx: number;
    }[] = [];

    for (let i = 0; i < totalPaginas; i++) {
      const slice = productosLista.slice(
        i * filasPorPagina,
        (i + 1) * filasPorPagina
      );
      const canvas = renderizarPaginaCanvas(slice, i + 1, totalPaginas);
      paginasJpeg.push({
        dataUrl: canvas.toDataURL("image/jpeg", 0.94),
        widthPx: canvas.width,
        heightPx: canvas.height,
      });
    }

    const pdfBlob = construirPdfDesdePaginasJpeg(paginasJpeg);
    const url = URL.createObjectURL(pdfBlob);
    const fileName = `Lista_Precios_${nombreEmpresaLimpio}_${fechaArchivo}.pdf`;

    const link = document.createElement("a");
    link.download = fileName;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 5000);

    notificarExito(`Archivo PDF guardado en tu PC como "${fileName}".`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 print:static print:bg-white print:p-0">
      <div className="bg-white border border-slate-300 rounded-xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden print:max-h-none print:border-0 print:shadow-none print:block">
        {/* Barra Superior de Acciones */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-start justify-between gap-3 shrink-0 print:hidden">
          <div className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 rounded-xl bg-blue-600 text-white shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-blue-300 block">
                  CATÁLOGO EXPORTABLE PARA CLIENTES Y MOSTRADOR
                </span>
                <h2 className="text-base sm:text-lg font-black truncate">
                  Lista Oficial de Precios ({productosLista.length} productos)
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 ml-auto">
              {/* Botón 1: Guardar PDF en la PC */}
              <button
                type="button"
                onClick={handleExportarPdfDirecto}
                disabled={productosLista.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-green-700 hover:bg-green-800 disabled:bg-slate-600 text-white text-xs font-black transition shadow-xs"
                title="Generar y guardar archivo PDF directamente en tu computadora"
              >
                <FileDown className="w-4 h-4" />
                Exportar PDF (Guardar en PC)
              </button>

              {/* Botón 2: Guardar Imagen PNG en la PC */}
              <button
                type="button"
                onClick={handleExportarImagenPng}
                disabled={productosLista.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-slate-600 text-white text-xs font-black transition shadow-xs"
                title="Generar y guardar Lista de Precios como imagen PNG en tu computadora (ideal para enviar por WhatsApp)"
              >
                <ImageIcon className="w-4 h-4" />
                Exportar Imagen PNG (Guardar en PC)
              </button>

              {/* Botón 3: Imprimir directo */}
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold transition"
              >
                <Printer className="w-4 h-4" />
                Imprimir
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white shrink-0 transition"
            title="Cerrar (Esc)"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Barra de Filtros de la Lista de Precios */}
        <div className="bg-[#F8F9FA] border-b border-slate-200 px-5 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 print:hidden">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[230px] flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Filtrar productos en la lista..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-700"
              />
            </div>

            <select
              value={categoriaFiltro}
              onChange={(e) =>
                setCategoriaFiltro(
                  e.target.value as "TODOS" | CategoriaMaterial
                )
              }
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
            >
              {CATEGORIAS_OPCIONES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.etiqueta}
                </option>
              ))}
            </select>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={mostrarStock}
              onChange={(e) => setMostrarStock(e.target.checked)}
              className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <Eye className="w-3.5 h-3.5 text-slate-500" />
            Incluir columna de Stock Disponible
          </label>
        </div>

        {/* Banner de confirmación de archivo descargado */}
        {mensajeDescarga && (
          <div className="bg-green-700 text-white px-5 py-2 text-xs font-bold flex items-center justify-between shrink-0 print:hidden">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              {mensajeDescarga}
            </span>
            <button
              type="button"
              onClick={() => setMensajeDescarga(null)}
              className="underline text-[11px]"
            >
              Ocultar
            </button>
          </div>
        )}

        {/* Vista Previa del Documento de Lista de Precios */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#F8F9FA] print:overflow-visible print:bg-white print:p-0">
          <div className="bg-white border border-slate-300 rounded-xl shadow-xs p-6 max-w-4xl mx-auto print:border-0 print:shadow-none">
            {/* Encabezado de la Empresa Cliente */}
            <div className="bg-slate-900 text-white rounded-xl p-5 mb-5 flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-400 block">
                  {configEmpresa.giroEmpresa}
                </span>
                <h3 className="text-xl font-black text-white mt-0.5">
                  {configEmpresa.nombreEmpresa}
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  {configEmpresa.direccion} • RFC: {configEmpresa.rfc}
                </p>
                <p className="text-xs text-slate-300">
                  Tel / WhatsApp: {configEmpresa.telefono}
                </p>
              </div>

              <div className="text-left sm:text-right">
                <span className="inline-block px-2.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-black uppercase">
                  Catálogo Oficial
                </span>
                <p className="text-lg font-black text-white mt-1">
                  LISTA DE PRECIOS
                </p>
                <p className="text-xs text-slate-300">
                  Fecha: {fechaEmisionTexto}
                </p>
              </div>
            </div>

            {/* Tabla de Precios */}
            <div className="overflow-x-auto border border-slate-300 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-800 text-white uppercase font-extrabold text-[11px]">
                    <th className="py-3 px-4">Código</th>
                    <th className="py-3 px-4">Descripción del Material</th>
                    <th className="py-3 px-4">Categoría</th>
                    <th className="py-3 px-4">Unidad de Venta</th>
                    {mostrarStock && (
                      <th className="py-3 px-4 text-right">Existencia</th>
                    )}
                    <th className="py-3 px-4 text-right">Precio Unitario</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {productosLista.map((prod, idx) => (
                    <tr
                      key={prod.id}
                      className={idx % 2 === 0 ? "bg-white" : "bg-slate-50/80"}
                    >
                      <td className="py-2.5 px-4 font-mono font-bold text-slate-700">
                        {prod.codigo}
                      </td>
                      <td className="py-2.5 px-4 font-bold text-slate-900">
                        {prod.nombre}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-600">
                        {prod.categoria}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 font-bold text-slate-800">
                          {prod.unidadEtiqueta}
                        </span>
                      </td>
                      {mostrarStock && (
                        <td className="py-2.5 px-4 text-right font-bold text-slate-700">
                          {prod.stockActual} {prod.unidadEtiqueta}
                        </td>
                      )}
                      <td className="py-2.5 px-4 text-right font-black text-sm text-slate-900">
                        {formatearMoneda(prod.precioUnitario)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pie de Lista de Precios */}
            <div className="mt-4 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>
                {configEmpresa.leyendaListaPrecios ||
                  "Precios en MXN sujetos a cambio sin previo aviso."}
              </span>
              <span className="font-bold text-slate-400">
                {APP_CONFIG.software.leyendaPieTicket}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
