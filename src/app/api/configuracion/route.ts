import { NextRequest, NextResponse } from "next/server";
import { EmpresaClienteConfig } from "@/config/app.config";
import {
  guardarConfigEmpresaDisco,
  leerConfigEmpresaDisco,
} from "@/lib/server-storage";

export const dynamic = "force-dynamic";

export async function GET() {
  const config = leerConfigEmpresaDisco();
  return NextResponse.json({ ok: true, config });
}

export async function PUT(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<EmpresaClienteConfig>;
    const nuevaConfig = guardarConfigEmpresaDisco(body);
    return NextResponse.json({ ok: true, config: nuevaConfig });
  } catch (error: unknown) {
    const mensaje =
      error instanceof Error
        ? error.message
        : "No se pudo guardar la configuración de la empresa";
    return NextResponse.json({ ok: false, mensaje }, { status: 200 });
  }
}
