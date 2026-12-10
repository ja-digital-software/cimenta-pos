"use client";

import React, { useMemo } from "react";
import QRCode from "qrcode";

interface QrCodeSvgProps {
  value: string;
  size?: number;
}

/**
 * Generador SVG de códigos QR reales (ISO/IEC 18004) escaneables desde cualquier
 * cámara de teléfono celular, optimizado para impresión térmica 80mm y pantalla.
 */
export function QrCodeSvg({ value, size = 116 }: QrCodeSvgProps) {
  const { modCount, rects } = useMemo(() => {
    const contenido = (value || "").trim() || "https://cimenta.pos";
    const qr = QRCode.create(contenido, { errorCorrectionLevel: "M" });
    const count = qr.modules.size;
    const cells: { r: number; c: number }[] = [];

    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.modules.get(r, c)) {
          cells.push({ r, c });
        }
      }
    }

    return { modCount: count, rects: cells };
  }, [value]);

  const viewSize = modCount + 4;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${viewSize} ${viewSize}`}
      shapeRendering="crispEdges"
      className="border border-slate-300 rounded bg-white shrink-0"
      aria-label={`Código QR para ${value}`}
    >
      <rect width={viewSize} height={viewSize} fill="#FFFFFF" />
      {rects.map(({ r, c }) => (
        <rect
          key={`${r}-${c}`}
          x={c + 2}
          y={r + 2}
          width={1}
          height={1}
          fill="#0F172A"
        />
      ))}
    </svg>
  );
}
