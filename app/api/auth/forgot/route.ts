import { NextRequest, NextResponse } from "next/server";
import { mailConfigured } from "@/lib/mailer";
import { requestPasswordReset } from "@/lib/password-reset";
import { takeLoginAttempt } from "@/lib/login-limiter";
import { operationalLog } from "@/lib/operational-log";

const SENT = "Se essa conta tiver um e-mail cadastrado, o link chega em alguns minutos. Confira também o spam.";

export async function GET() {
  return NextResponse.json({ enabled: mailConfigured() });
}

export async function POST(req: NextRequest) {
  if (!mailConfigured()) return NextResponse.json({ error: "A recuperação por e-mail não está ligada. Fale com a direção." }, { status: 503 });
  const body = await req.json().catch(() => ({}));
  const login = typeof body.login === "string" ? body.login.trim().toLowerCase() : "";
  if (!login || login.length > 254) return NextResponse.json({ error: "Escreva seu login ou e-mail." }, { status: 400 });
  const ip = req.headers.get("x-real-ip") ?? "local";
  if (!takeLoginAttempt(`forgot-ip:${ip}`) || !takeLoginAttempt(`forgot:${login}`))
    return NextResponse.json({ error: "Muitos pedidos. Espere uns minutos e tente de novo." }, { status: 429, headers: { "Retry-After": "600" } });
  // sem esperar: a resposta é igual, e leva o mesmo tempo, para conta que existe e que não existe
  void requestPasswordReset(login, req.nextUrl.origin).catch((e) => operationalLog("auth.reset.send.failed", e));
  return NextResponse.json({ message: SENT });
}
