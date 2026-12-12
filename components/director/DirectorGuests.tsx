"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, buttonClass, dangerClass, fieldClass, primaryClass } from "./director-ui";

type Guest = { id: string; login: string; name: string; status: "shared" | "not-started" | "active" | "expired" | "inactive"; startedAt: string | null; expiresAt: string | null; shared: boolean };
type Shown = { login: string; password: string; name: string; title: string };

const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Recife" });

function statusText(g: Guest): { label: string; tone: string } {
  if (g.status === "shared") return { label: "Compartilhada: 24 h para cada navegador", tone: "bg-sky-500/20 text-sky-200" };
  if (g.status === "active" && g.expiresAt) return { label: `Ativa até ${when(g.expiresAt)}`, tone: "bg-emerald-500/20 text-emerald-200" };
  if (g.status === "expired" && g.expiresAt) return { label: `Expirou em ${when(g.expiresAt)}`, tone: "bg-rose-500/20 text-rose-200" };
  if (g.status === "inactive") return { label: "Desativada", tone: "bg-rose-500/20 text-rose-200" };
  return { label: "Ainda não usada (as 24 h contam do 1º acesso)", tone: "bg-slate-500/20 text-slate-200" };
}

/** Contas de teste de 24 h para convidados: a direção cria, recomeça as 24 h e troca a senha. */
export function DirectorGuests() {
  const [accounts, setAccounts] = useState<Guest[] | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [shown, setShown] = useState<Shown | null>(null);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try { setAccounts((await api("/api/director/guests")).accounts); setError(""); }
    catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => {
    let live = true;
    api("/api/director/guests").then((r) => { if (live) setAccounts(r.accounts); }).catch((e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    setBusy("create"); setError(""); setNotice("");
    try {
      const { account } = await api("/api/director/guests", "POST", { name });
      setShown({ login: account.login, password: account.password, name: account.name, title: "Conta criada" });
      setName(""); await load();
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(""); }
  }
  async function restart(g: Guest) {
    if (!window.confirm(`Recomeçar as 24 horas de ${g.name}? Quem estiver logado sai, e as 24 horas voltam a contar do próximo acesso.`)) return;
    setBusy(g.id); setError(""); setNotice("");
    try { await api("/api/director/guests", "PATCH", { id: g.id, action: "restart" }); setNotice(`${g.name}: 24 horas recomeçadas.`); await load(); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(""); }
  }
  async function resetPassword(g: Guest) {
    const extra = g.shared ? " Atenção: é a conta dividida no evento; a senha antiga (a que já foi passada aos convidados) deixa de valer." : "";
    if (!window.confirm(`Gerar uma senha nova para ${g.name}? A atual deixa de valer e quem estiver logado sai.${extra}`)) return;
    setBusy(g.id); setError(""); setNotice("");
    try {
      const { account } = await api("/api/director/guests", "PATCH", { id: g.id, action: "password" });
      setShown({ login: account.login, password: account.password, name: account.name, title: "Senha nova" }); await load();
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(""); }
  }
  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); setNotice("Copiado."); } catch { setNotice("Não deu para copiar; selecione o texto e copie."); }
  }

  return (
    <section className="space-y-4" data-testid="director-guests">
      <div>
        <h2 className="text-lg font-bold">Contas de teste (24 horas)</h2>
        <p className="text-sm text-slate-300">Para convidados verem o painel do aluno: só leitura, com um pedaço do conteúdo, e valem 24 horas a partir do 1º acesso. Os alunos de verdade não são afetados.</p>
      </div>

      <form onSubmit={create} className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-700 bg-slate-900/60 p-4">
        <label className="min-w-0 flex-1 text-sm">Nome da conta (ex.: Visita da igreja)
          <input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required minLength={2} data-testid="guest-name" />
        </label>
        <button className={primaryClass} disabled={busy === "create" || name.trim().length < 2} data-testid="guest-create">{busy === "create" ? "Criando…" : "Criar conta de teste"}</button>
      </form>

      {shown && (
        <div role="status" className="space-y-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm" data-testid="guest-credentials">
          <p className="font-bold text-emerald-200">{shown.title}: {shown.name}</p>
          <p>Login: <b className="font-mono text-base" data-testid="guest-login">{shown.login}</b></p>
          <p>Senha: <b className="font-mono text-base" data-testid="guest-password">{shown.password}</b></p>
          <p className="text-slate-300">Anote agora: a senha não aparece de novo. Se perder, gere outra.</p>
          <div className="flex flex-wrap gap-2">
            <button className={buttonClass} onClick={() => copy(`Login: ${shown.login}\nSenha: ${shown.password}`)}>Copiar login e senha</button>
            <button className={buttonClass} onClick={() => setShown(null)}>Fechar</button>
          </div>
        </div>
      )}
      {notice && <p role="status" className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-200">{notice}</p>}
      {error && <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">{error}</p>}

      {accounts === null && !error && <p className="text-sm text-slate-400">Carregando…</p>}
      {accounts?.length === 0 && <p className="rounded-2xl border border-slate-700 p-4 text-sm text-slate-300">Nenhuma conta de teste ainda. Crie a primeira acima.</p>}
      <div className="space-y-3">
        {accounts?.map((g) => {
          const st = statusText(g);
          return (
            <article key={g.id} className="rounded-2xl border border-slate-700 bg-slate-900/60 p-4" data-testid="guest-row">
              <div className="flex flex-wrap items-center gap-2">
                <b className="text-amber-200">{g.name}</b>
                <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${st.tone}`} data-testid="guest-status">{st.label}</span>
              </div>
              <p className="text-sm text-slate-300">Login: <span className="font-mono">{g.login}</span></p>
              <div className="mt-2 flex flex-wrap gap-2">
                {!g.shared && <button className={buttonClass} disabled={busy === g.id} onClick={() => restart(g)} data-testid="guest-restart">Recomeçar 24 h</button>}
                <button className={g.shared ? dangerClass : buttonClass} disabled={busy === g.id} onClick={() => resetPassword(g)} data-testid="guest-password-reset">Redefinir senha</button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
