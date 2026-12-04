import { stagingIndexHeaders } from "./lib/staging-index";
import { NextRequest, NextResponse } from "next/server";
import { permittedMutation } from "./lib/request-security";
import { productionConfiguration } from "./lib/production-config";
import { operationalLog } from "./lib/operational-log";
import { verifySessionToken } from "./lib/session-token";
import { DEMO_SILENT_POSTS, isDemoEmail } from "./lib/demo";
export async function middleware(request: NextRequest) {
  if (!request.nextUrl.pathname.startsWith("/api/")) {
    const response = NextResponse.next();
    for (const [name, value] of Object.entries(stagingIndexHeaders()))
      response.headers.set(name, value);
    return response;
  }
  const requestId = crypto.randomUUID();
  const headers = {
    "Cache-Control": "no-store",
    "X-Request-Id": requestId,
    ...stagingIndexHeaders(),
  };
  // Health live/ready remain available to distinguish a live process from invalid configuration.
  if (
    process.env.NODE_ENV === "production" &&
    !["/api/health/live", "/api/health/ready"].includes(
      request.nextUrl.pathname,
    )
  ) {
    try {
      productionConfiguration();
    } catch {
      operationalLog("api.configuration.invalid", undefined, {
        requestId,
        status: 503,
      });
      return NextResponse.json(
        { error: "Serviço temporariamente indisponível." },
        { status: 503, headers },
      );
    }
  }
  if (!permittedMutation(request))
    return NextResponse.json(
      { error: "Origem da solicitação recusada." },
      { status: 403, headers },
    );
  // Conta de demonstração (convidados): só leitura. Gravação é recusada aqui, antes de qualquer rota.
  if (
    !["GET", "HEAD", "OPTIONS"].includes(request.method) &&
    !["/api/auth/login", "/api/auth/logout"].includes(request.nextUrl.pathname)
  ) {
    const token = request.cookies.get("biblia3d_session")?.value;
    const who = token ? await verifySessionToken(token) : null;
    if (who && isDemoEmail(who.email)) {
      if (DEMO_SILENT_POSTS.includes(request.nextUrl.pathname))
        return NextResponse.json({ ok: true, demo: true, awarded: false }, { headers });
      return NextResponse.json(
        { error: "Na demonstração dá só para ver. Fale com a equipe do Fuctura Kids para ter o seu acesso!" },
        { status: 403, headers },
      );
    }
  }
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  for (const [name, value] of Object.entries(headers))
    response.headers.set(name, value);
  return response;
}
export const config = {
  matcher: ["/api/:path*", "/((?!_next/static|_next/image).*)"],
};
