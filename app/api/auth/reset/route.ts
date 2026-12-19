import { NextRequest, NextResponse } from "next/server";
import { resetPassword } from "@/lib/password-reset";
import { takeLoginAttempt, clearLoginAttempts } from "@/lib/login-limiter";
import { publicError } from "@/lib/operational-log";

export async function POST(req: NextRequest) {
  const limit = `reset-ip:${req.headers.get("x-real-ip") ?? "local"}`;
  if (!takeLoginAttempt(limit)) return NextResponse.json({ error: "Muitas tentativas. Espere uns minutos." }, { status: 429, headers: { "Retry-After": "600" } });
  try {
    const body = await req.json();
    const { login } = await resetPassword(body.token, body.password);
    clearLoginAttempts(login);
    return NextResponse.json({ message: `Senha nova criada. Entre com o login ${login}.` });
  } catch (error) {
    const expected = (error as { expose?: boolean }).expose === true;
    return NextResponse.json({ error: publicError(error, "Não foi possível trocar a senha.", "auth.reset.failed") }, { status: expected ? 400 : 500 });
  }
}
