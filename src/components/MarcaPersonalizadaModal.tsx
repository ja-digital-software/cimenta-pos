"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { MarcaPersonalizadaItem, ProductoItem } from "@/types/pos";
import { comprimirImagenAutomatica } from "@/lib/storage";

interface MarcaPersonalizadaModalProps {
  abierto: boolean;
  marcaEditar?: MarcaPersonalizadaItem | null;
  productos: ProductoItem[];
  onClose: () => void;
  onGuardarMarca: (marca: MarcaPersonalizadaItem) => void;
  onEliminarMarca?: (marcaId: string) => void;
}

function normalizarTextoBusqueda(txt: string): string {
  return String(txt || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function generarLogoSvgMarca(nombre: string, colorHex: string = "#1E293B"): string {
  const limpio = (nombre || "MARCA").trim().toUpperCase().slice(0, 18);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120" viewBox="0 0 240 120"><rect width="240" height="120" rx="14" fill="${colorHex}"/><rect x="8" y="8" width="224" height="104" rx="10" fill="none" stroke="#FACC15" stroke-width="3"/><text x="120" y="64" text-anchor="middle" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="22" font-weight="900">${limpio.replace(
    /[<>&"']/g,
    ""
  )}</text><text x="120" y="88" text-anchor="middle" fill="#FACC15" font-family="Arial, sans-serif" font-size="11" font-weight="bold">FILTRO POR MARCA</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function MarcaPersonalizadaModal({
  abierto,
  marcaEditar = null,
  productos,
  onClose,
  onGuardarMarca,
  onEliminarMarca,
}: MarcaPersonalizadaModalProps) {
  const esEdicion = Boolean(marcaEditar);
  const [nombre, setNombre] = useState("");
  const [palabraClave, setPalabraClave] = useState("");
  const [imagenUrl, setImagenUrl] = useState("");
  const [procesandoFoto, setProcesandoFoto] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    if (marcaEditar) {
      setNombre(marcaEditar.nombre);
      setPalabraClave(marcaEditar.palabraClave || marcaEditar.nombre);
      setImagenUrl(marcaEditar.imagenUrl);
    } else {
      setNombre("");
      setPalabraClave("");
      setImagenUrl("");
    }
  }, [marcaEditar, abierto]);

  if (!abierto) return null;

  const palabraBusquedaActual = normalizarTextoBusqueda(
    palabraClave.trim() || nombre.trim()
  );

  const productosCoincidentes = palabraBusquedaActual
    ? productos.filter((p) =>
        normalizarTextoBusqueda(p.nombre).includes(palabraBusquedaActual)
      )
    : [];

  const handleSeleccionarImagen = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Selecciona un archivo de imagen válido (JPG, PNG, WEBP o SVG).");
      return;
    }

    setError("");
    setProcesandoFoto(true);
    try {
      const comprimida = await comprimirImagenAutomatica(file, 480, 0.84);
      setImagenUrl(comprimida.dataUrl);
    } catch {
      setError("No se pudo procesar la foto seleccionada.");
    } finally {
      setProcesandoFoto(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nombreLimpio = nombre.trim();
    if (!nombreLimpio) {
      setError("Ingresa el nombre de la marca (ej. Moctezuma, Tolteca, Rotoplas).");
      return;
    }

    const palabraLimpia = (palabraClave.trim() || nombreLimpio).toLowerCase();
    const logoFinal =
      imagenUrl.trim() || generarLogoSvgMarca(nombreLimpio, "#0F172A");

    onGuardarMarca({
      id: marcaEditar ? marcaEditar.id : `marca-${Date.now()}`,
      nombre: nombreLimpio,
      palabraClave: palabraLimpia,
      imagenUrl: logoFinal,
    });
    onClose();
  };

  const vistaPreviaLogo =
    imagenUrl.trim() ||
    (nombre.trim() ? generarLogoSvgMarca(nombre.trim(), "#0F172A") : "");

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border-2 border-slate-300 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div
          className={`${
            esEdicion ? "bg-blue-800" : "bg-slate-900"
          } text-white px-5 py-4 flex items-start justify-between gap-3`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 shrink-0">
              {esEdicion ? (
                <Pencil className="w-5 h-5" />
              ) : (
                <Plus className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-black">
                {esEdicion
                  ? `Personalizar Marca • ${marcaEditar?.nombre}`
                  : "Nuevo Recuadro de Marca Personalizada"}
              </h2>
              <p className="text-xs text-slate-300">
                Sube el logo o foto de la marca y el programa filtrará
                automáticamente por su nombre
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white shrink-0 transition"
            title="Cerrar"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                Nombre de la Marca *
              </label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => {
                  const val = e.target.value;
                  setNombre(val);
                  if (!esEdicion || palabraClave === nombre.toLowerCase()) {
                    setPalabraClave(val.toLowerCase());
                  }
                }}
                placeholder="Ej. Moctezuma, Tolteca, Rotoplas..."
                className="w-full px-3 py-2 rounded-lg border-2 border-slate-300 text-xs font-black text-slate-900 focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label className="block text-[11px] font-extrabold uppercase text-slate-700 mb-1">
                Palabra a buscar en Nombre de Producto
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={palabraClave}
                  onChange={(e) => setPalabraClave(e.target.value)}
                  placeholder="Ej. moctezuma"
                  className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-700"
                />
              </div>
            </div>
          </div>

          {/* Subida o personalización de foto / logo de la marca */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-[11px] font-extrabold uppercase text-slate-700">
                Foto o Logo de la Marca (Personalizable desde tu PC)
              </label>
              {imagenUrl && (
                <button
                  type="button"
                  onClick={() => setImagenUrl("")}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:underline"
                >
                  <Sparkles className="w-3 h-3" />
                  Usar logo automático con texto
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-blue-600 bg-[#F8F9FA] rounded-xl p-4 cursor-pointer transition text-center h-28">
                <Upload className="w-6 h-6 text-blue-700 mb-1" />
                <span className="text-xs font-extrabold text-slate-900">
                  {procesandoFoto
                    ? "Procesando imagen..."
                    : "Subir foto o logo desde tu PC"}
                </span>
                <span className="text-[10px] text-slate-500 mt-0.5">
                  JPG, PNG, WEBP o SVG
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleSeleccionarImagen}
                  className="hidden"
                />
              </label>

              <div className="border-2 border-slate-200 rounded-xl bg-slate-50 p-2.5 flex flex-col items-center justify-center h-28">
                {vistaPreviaLogo ? (
                  <img
                    src={vistaPreviaLogo}
                    alt={nombre || "Vista previa de marca"}
                    className="max-h-16 max-w-full object-contain rounded-lg"
                  />
                ) : (
                  <div className="text-center text-slate-400">
                    <ImageIcon className="w-7 h-7 mx-auto mb-1" />
                    <span className="text-[10px] font-bold">
                      Vista previa del recuadro
                    </span>
                  </div>
                )}
                <span className="text-[11px] font-black text-slate-800 mt-1 truncate max-w-full">
                  {nombre.trim() || "Nombre de Marca"}
                </span>
              </div>
            </div>
          </div>

          {/* Vista previa en tiempo real de productos que coinciden con esta palabra */}
          <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-black text-emerald-950">
                Productos relacionados con &ldquo;
                {palabraClave.trim() || nombre.trim() || "..."}&rdquo;:
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[10px] font-black">
                {productosCoincidentes.length}{" "}
                {productosCoincidentes.length === 1
                  ? "coincidencia"
                  : "coincidencias"}
              </span>
            </div>
            {productosCoincidentes.length > 0 ? (
              <ul className="text-[11px] text-emerald-900 space-y-0.5 max-h-24 overflow-y-auto">
                {productosCoincidentes.map((p) => (
                  <li key={p.id} className="truncate font-semibold">
                    • <span className="font-mono font-bold">{p.codigo}</span> —{" "}
                    {p.nombre}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[11px] text-emerald-800">
                Cuando agregues o edites un producto que incluya &ldquo;
                <strong>{palabraClave.trim() || nombre.trim() || "marca"}</strong>
                &rdquo; en su nombre (ej.{" "}
                <em>Mortero {nombre.trim() || "Moctezuma"}</em>), aparecerá
                automáticamente al hacer clic en este recuadro.
              </p>
            )}
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-300 text-xs font-bold text-red-800">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
            {esEdicion && marcaEditar && onEliminarMarca ? (
              <button
                type="button"
                onClick={() => {
                  onEliminarMarca(marcaEditar.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-red-50 hover:bg-red-100 border border-red-300 text-red-700 text-xs font-bold transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Eliminar Marca
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-green-700 hover:bg-green-800 text-white text-xs font-black transition shadow-xs"
              >
                <CheckCircle2 className="w-4 h-4" />
                {esEdicion ? "Guardar Cambios" : "Crear Recuadro de Marca"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
