"use client";

import { useState, useSyncExternalStore } from "react";

/**
 * Discreto, só aparece quando a página está aberta dentro do app instalado.
 * Abre a mesma página (com a moldura da Fuctura Kids) no navegador do celular.
 * No Android usa o endereço de "intent" do Chrome; onde isso não existe (iPhone), oferece copiar o link.
 */
function isStandalone() {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}

export function OpenInBrowser() {
  const standalone = useSyncExternalStore(() => () => {}, isStandalone, () => false);
  const [copied, setCopied] = useState(false);

  if (!standalone) return null;

  const open = () => {
    const url = window.location.href.split("#")[0];
    if (/android/i.test(navigator.userAgent)) {
      const u = new URL(url);
      window.location.href = `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.replace(":", "")};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* sem permissão: o botão acima já cobre */ }
  };

  return (
    <p className="text-center text-xs text-white/60" data-testid="open-in-browser">
      <button type="button" onClick={open} className="underline underline-offset-2 hover:text-white">Abrir no navegador ↗</button>
      <span aria-hidden="true"> · </span>
      <button type="button" onClick={copy} className="underline underline-offset-2 hover:text-white">{copied ? "Link copiado!" : "Copiar link"}</button>
    </p>
  );
}
