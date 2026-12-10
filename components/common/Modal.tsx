"use client";

import { useEffect, useRef, type FormEvent, type ReactNode } from "react";

/**
 * Janela de edição por cima da tela: título e botão de fechar sempre visíveis, conteúdo que rola e botões de ação fixos no rodapé,
 * para a pessoa nunca ter de procurar o "Salvar" no fim de uma página longa. Fecha com o X, o Esc ou o botão Cancelar
 * (clicar fora NÃO fecha, para não perder o que foi digitado). Com onSubmit, o corpo e o rodapé formam um formulário.
 */
export function Modal({ title, subtitle, onClose, onSubmit, footer, children }: {
  title: string; subtitle?: string; onClose: () => void; onSubmit?: (e: FormEvent<HTMLFormElement>) => void; footer?: ReactNode; children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeRef.current(); };
    window.addEventListener("keydown", onKey);
    panel.current?.querySelector<HTMLElement>("input:not([type=hidden]), select, textarea")?.focus();
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, []);

  const body = <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>;
  const foot = footer ? <footer className="flex flex-wrap items-center gap-2 border-t border-slate-700 bg-slate-900 px-5 py-3">{footer}</footer> : null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/85 sm:items-center sm:p-4">
      <div ref={panel} role="dialog" aria-modal="true" aria-label={title}
        className="flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-700 bg-slate-900 text-white shadow-2xl sm:rounded-3xl">
        <header className="flex items-start justify-between gap-3 border-b border-slate-700 px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-xl font-bold leading-tight">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-slate-300">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="grid size-9 shrink-0 place-items-center rounded-full border border-slate-600 text-lg text-slate-200 hover:bg-slate-800">✕</button>
        </header>
        {onSubmit
          ? <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">{body}{foot}</form>
          : <>{body}{foot}</>}
      </div>
    </div>
  );
}
