import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_PUBLIC_PORTAL_URL } from "@/config/app.config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

declare global {
  // eslint-disable-next-line no-var
  var __cimentaNgrokState:
    | {
        listener: any | null;
        activo: boolean;
        url: string | null;
        error: string | null;
      }
    | undefined;
}

function obtenerEstadoGlobal() {
  if (!global.__cimentaNgrokState) {
    global.__cimentaNgrokState = {
      listener: null,
      activo: false,
      url: null,
      error: null,
    };
  }
  return global.__cimentaNgrokState;
}

function extraerDominio(rawUrl: string): string {
  const limpio = String(rawUrl || "").trim();
  if (!limpio) return "flavourful-interminable-weston.ngrok-free.dev";
  try {
    const conEsquema =
      limpio.startsWith("http://") || limpio.startsWith("https://")
        ? limpio
        : `https://${limpio}`;
    return new URL(conEsquema).hostname;
  } catch {
    return limpio.replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
  }
}

function cargarNgrokNativo(): any {
  // Evitar que Webpack intente empaquetar el binario nativo .node de @ngrok/ngrok
  // eslint-disable-next-line no-eval
  const nodeRequire = eval("require");
  return nodeRequire("@ngrok/ngrok");
}

export async function GET() {
  const estado = obtenerEstadoGlobal();
  return NextResponse.json({
    ok: true,
    activo: estado.activo,
    url: estado.url,
    error: estado.error,
  });
}

export async function POST(request: NextRequest) {
  const estado = obtenerEstadoGlobal();
  try {
    const body = await request.json().catch(() => ({}));
    const encender = Boolean(body?.encender);

    if (!encender) {
      try {
        if (estado.listener) {
          await Promise.race([
            estado.listener.close().catch(() => {}),
            new Promise((r) => setTimeout(r, 1200)),
          ]);
          estado.listener = null;
        }
        const ngrok = cargarNgrokNativo();
        if (typeof ngrok.kill === "function") {
          await Promise.race([
            ngrok.kill().catch(() => {}),
            new Promise((r) => setTimeout(r, 800)),
          ]);
        }
      } catch {
        // Ignorar errores al apagar túnel
      }

      estado.activo = false;
      estado.url = null;
      estado.error = null;

      return NextResponse.json({
        ok: true,
        activo: false,
        url: null,
        error: null,
        mensaje: "Túnel ngrok apagado. Ahorrando datos del límite gratuito (1 GB/mes).",
      });
    }

    if (estado.activo && estado.listener) {
      return NextResponse.json({
        ok: true,
        activo: true,
        url: estado.url,
        error: null,
      });
    }

    const authtoken = (process.env.NGROK_AUTHTOKEN || "").trim();
    const publicPortalUrl = (
      process.env.PUBLIC_PORTAL_URL ||
      process.env.NEXT_PUBLIC_PORTAL_URL ||
      DEFAULT_PUBLIC_PORTAL_URL
    ).trim();
    const domain = extraerDominio(publicPortalUrl);
    const localPort = Number(process.env.PORT || 3000);

    if (!authtoken) {
      estado.activo = false;
      estado.url = null;
      estado.error = "NGROK_AUTHTOKEN no configurado en .env";
      return NextResponse.json({
        ok: false,
        activo: false,
        url: null,
        error: estado.error,
      });
    }

    const ngrok = cargarNgrokNativo();
    const listener = await ngrok.forward({
      addr: `http://127.0.0.1:${localPort}`,
      authtoken,
      domain,
    });

    estado.listener = listener;
    estado.activo = true;
    estado.url = listener?.url?.() || `https://${domain}`;
    estado.error = null;

    return NextResponse.json({
      ok: true,
      activo: true,
      url: estado.url,
      error: null,
      mensaje: `Túnel ngrok encendido en ${estado.url}`,
    });
  } catch (err: any) {
    estado.activo = false;
    estado.url = null;
    estado.error = err?.message || "No se pudo iniciar el túnel ngrok";
    return NextResponse.json({
      ok: false,
      activo: false,
      url: null,
      error: estado.error,
    });
  }
}
