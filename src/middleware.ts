import { NextRequest, NextResponse } from "next/server";

const HOSTS_LOCALES = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

function obtenerHostEfectivo(request: NextRequest): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const rawHost = forwardedHost || request.headers.get("host") || "";
  return rawHost.split(",")[0].trim().toLowerCase();
}

function esRutaPermitidaDesdeInternet(pathname: string): boolean {
  if (pathname === "/comprobantes" || pathname.startsWith("/comprobantes/")) {
    return true;
  }
  if (
    pathname === "/api/comprobantes" ||
    pathname.startsWith("/api/comprobantes/")
  ) {
    return true;
  }
  if (pathname === "/api/uploads" || pathname.startsWith("/api/uploads/")) {
    return true;
  }
  if (
    pathname === "/_next" ||
    pathname.startsWith("/_next/") ||
    pathname === "/favicon.ico" ||
    pathname === "/icon-192.svg" ||
    pathname === "/manifest.json"
  ) {
    return true;
  }
  return false;
}

export function middleware(request: NextRequest) {
  const hostConPuerto = obtenerHostEfectivo(request);
  const hostname = hostConPuerto.replace(/:\d+$/, "");
  const esHostLocal = HOSTS_LOCALES.has(hostname);

  // En la PC local del operador (localhost / 127.0.0.1) permitir todo el POS
  if (esHostLocal) {
    return NextResponse.next();
  }

  // Desde ngrok o cualquier host externo, blindar rutas internas del POS
  const { pathname } = request.nextUrl;
  if (esRutaPermitidaDesdeInternet(pathname)) {
    return NextResponse.next();
  }

  // Si es una llamada fetch/API interna fuera de las rutas permitidas, responder 403
  const accept = request.headers.get("accept") || "";
  if (pathname.startsWith("/api/") && !accept.includes("text/html")) {
    return NextResponse.json(
      {
        ok: false,
        mensaje: "Acceso restringido desde enlace público.",
      },
      { status: 403 }
    );
  }

  // Redirigir cualquier intento de entrar a "/", inventarios o cortes hacia /comprobantes
  const proto = (request.headers.get("x-forwarded-proto") || "https")
    .split(",")[0]
    .trim();
  const destinoPublico = hostConPuerto
    ? new URL("/comprobantes", `${proto}://${hostConPuerto}`)
    : new URL("/comprobantes", request.url);

  return NextResponse.redirect(destinoPublico);
}

export const config = {
  matcher: ["/:path*"],
};
