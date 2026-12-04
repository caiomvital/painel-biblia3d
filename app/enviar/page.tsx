'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LoginForm } from '@/components/auth/LoginForm';
import { QuickUpload } from '@/components/teacher/QuickUpload';

type Me = { id: string; name: string; role: string } | null;
type Student = { id: string; name: string; phoneEnd: string | null; className: string | null };
type Mode = 'SITE' | 'APP' | 'JOGO_LINK' | 'JOGO_HTML';
type Mine = { projects: { id: string; slug: string; title: string; kind: string; authorName: string }[]; games: { id: string; slug: string; title: string; authorName: string }[] };

const field = 'min-h-12 w-full rounded-xl border-2 border-white/20 bg-black/30 px-3 text-lg text-white placeholder:text-white/40 focus:border-[#ffd54a] focus:outline-none';
const modeLabel: Record<Mode, string> = { SITE: 'Site', APP: 'App', JOGO_LINK: 'Jogo (link)', JOGO_HTML: 'Jogo (arquivo)' };

/** Página à parte para o professor enviar o trabalho de um aluno: acha o aluno pelo nome ou telefone e cadastra o link ou o jogo. */
export default function EnviarPage() {
  const [me, setMe] = useState<Me | undefined>(undefined);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Student[]>([]);
  const [student, setStudent] = useState<Student | null>(null);
  const [mode, setMode] = useState<Mode>('SITE');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [url, setUrl] = useState('');
  const [html, setHtml] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ slug: string } | null>(null);
  const [mine, setMine] = useState<Mine | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadMe = useCallback(async () => {
    try {
      const r = await fetch('/api/auth/me', { cache: 'no-store' });
      const d = await r.json();
      setMe(r.ok && d.user ? d.user : null);
    } catch { setMe(null); }
  }, []);
  useEffect(() => { const t = setTimeout(loadMe, 0); return () => clearTimeout(t); }, [loadMe]);

  const loadMine = useCallback(async () => {
    try { const r = await fetch('/api/teacher/projects', { cache: 'no-store' }); if (r.ok) setMine(await r.json()); } catch { /* sem lista */ }
  }, []);
  const staff = !!me && (me.role === 'PROFESSOR' || me.role === 'DIRETOR');
  useEffect(() => { if (staff) { const t = setTimeout(loadMine, 0); return () => clearTimeout(t); } }, [staff, loadMine]);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!staff || q.trim().length < 2) { timer.current = setTimeout(() => setResults([]), 0); return; }
    timer.current = setTimeout(async () => {
      try { const r = await fetch(`/api/teacher/projects?q=${encodeURIComponent(q.trim())}`); const d = await r.json(); setResults(r.ok ? d.students : []); } catch { setResults([]); }
    }, 300);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [q, staff]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student) { setError('Escolha o aluno primeiro.'); return; }
    setBusy(true); setError(''); setDone(null);
    try {
      let res: Response;
      if (mode === 'JOGO_HTML') {
        res = me?.role === 'DIRETOR'
          ? await fetch('/api/director/kids/games', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, description, html, authorName: student.name }) })
          : await fetch('/api/teacher/games', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, description, html, studentId: student.id }) });
      } else {
        res = await fetch('/api/teacher/projects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ studentId: student.id, title, description, kind: mode === 'JOGO_LINK' ? 'JOGO' : mode, url }) });
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Não foi possível enviar.');
      if (!data.slug) throw new Error('Enviado, mas o endereço não foi gerado.');
      setDone({ slug: data.slug }); setTitle(''); setDescription(''); setUrl(''); setHtml(''); void loadMine();
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível enviar.'); }
    finally { setBusy(false); }
  };

  const link = (slug: string) => `${typeof window !== 'undefined' ? window.location.origin : ''}/${slug}`;
  const shell = 'mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-4 px-4 py-6 text-white';

  if (me === undefined) return <main className={shell}><p role="status" className="py-10 text-center text-white/70">Carregando…</p></main>;
  if (!me) {
    return <main className={shell}><p className="text-center text-white/80">Entre com o seu login de professor para enviar trabalhos.</p><LoginForm onSuccess={() => void loadMe()} /></main>;
  }
  if (!staff) {
    // logado como aluno neste navegador: oferece sair e entrar com o login de professor/direção
    const trocar = async () => { try { await fetch('/api/auth/logout', { method: 'POST' }); } catch { /* sai mesmo assim */ } setMe(null); };
    return (
      <main className={shell}>
        <p className="pt-10 text-center text-lg">Esta página é só para professores e direção. Você está conectado como <strong>{me.name}</strong>.</p>
        <button type="button" onClick={() => void trocar()} data-testid="enviar-trocar-conta"
          className="mx-auto min-h-14 rounded-full border-2 border-[#fff2b8] bg-gradient-to-b from-[#ffd54a] to-[#ffa400] px-8 text-xl font-extrabold text-[#3b2200] shadow-[0_3px_0_#b36b00]">Sair e entrar como professor</button>
      </main>
    );
  }

  return (
    <main className={shell} data-testid="enviar">
      <h1 className="font-[family-name:var(--font-game-title)] text-3xl">Enviar trabalho do aluno</h1>
      <p className="text-white/70">Olá, {me.name}. Ache o aluno, escolha o tipo e cole o link (ou envie o arquivo do jogo). O endereço público é criado na hora.</p>

      <QuickUpload role={me.role} onDone={() => void loadMine()} />

      <p className="pt-2 text-center text-sm font-semibold uppercase tracking-wide text-white/50">ou envie um de cada vez</p>

      <section className="space-y-2 rounded-2xl border-2 border-white/15 bg-white/5 p-4">
        <label className="block font-semibold">1. Aluno (nome ou telefone do responsável)
          <input className={`${field} mt-1`} value={q} onChange={(e) => { setQ(e.target.value); setStudent(null); }} placeholder="Ex.: Bernardo ou 995474295" data-testid="enviar-busca" />
        </label>
        {student ? (
          <p className="rounded-xl border-2 border-[#5fdc72] bg-[#5fdc72]/10 p-3 font-semibold" data-testid="enviar-aluno">✔ {student.name}{student.className ? ` · ${student.className}` : ''}</p>
        ) : results.length > 0 && (
          <ul className="space-y-2" data-testid="enviar-resultados">
            {results.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => { setStudent(s); setResults([]); }} data-testid={`enviar-aluno-${s.id}`}
                  className="w-full rounded-xl border-2 border-white/20 bg-black/20 p-3 text-left hover:border-[#ffd54a]">
                  <span className="block font-semibold">{s.name}</span>
                  <span className="text-sm text-white/60">{s.className ?? 'sem turma'}{s.phoneEnd ? ` · telefone final ${s.phoneEnd}` : ''}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!student && q.trim().length >= 2 && results.length === 0 && <p className="text-sm text-white/60">Nenhum aluno encontrado{me.role === 'PROFESSOR' ? ' nas suas turmas' : ''}.</p>}
      </section>

      <form onSubmit={submit} className="space-y-3 rounded-2xl border-2 border-white/15 bg-white/5 p-4">
        <p className="font-semibold">2. O trabalho</p>
        <div role="radiogroup" aria-label="Tipo" className="grid grid-cols-2 gap-2">
          {(Object.keys(modeLabel) as Mode[]).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
              className={`min-h-11 rounded-xl border-2 px-2 font-semibold ${mode === m ? 'border-[#ffd54a] bg-[#ffd54a]/15' : 'border-white/20'}`}>{modeLabel[m]}</button>
          ))}
        </div>
        <label className="block font-semibold">Título (até 60 letras)
          <input className={`${field} mt-1`} required minLength={3} maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} data-testid="enviar-titulo" />
        </label>
        <label className="block font-semibold">Descrição (até 200)
          <textarea className={`${field} mt-1 min-h-24 py-2`} maxLength={200} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        {mode === 'JOGO_HTML' ? (
          <label className="block font-semibold">Arquivo do jogo (.html)
            <input type="file" accept=".html,text/html" className="mt-1 block w-full text-white/80"
              onChange={async (e) => { const f = e.target.files?.[0]; if (f && !/\.html?$/i.test(f.name)) { setError('Só aceitamos arquivo .html.'); e.target.value = ''; setHtml(''); return; } if (f && f.size > 3_000_000) { setError('O jogo é grande demais (máximo de 3 MB).'); e.target.value = ''; setHtml(''); return; } setError(''); setHtml(f ? await f.text() : ''); }} data-testid="enviar-arquivo" />
          </label>
        ) : (
          <label className="block font-semibold">Link (https://…)
            <input className={`${field} mt-1`} required type="url" inputMode="url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} data-testid="enviar-link" />
          </label>
        )}
        {error && <p role="alert" className="rounded-xl border-2 border-[#ff5d73] p-3 font-semibold">{error}</p>}
        <button type="submit" disabled={busy || !student} data-testid="enviar-enviar"
          className="min-h-14 w-full rounded-full border-2 border-[#fff2b8] bg-gradient-to-b from-[#ffd54a] to-[#ffa400] text-xl font-extrabold text-[#3b2200] shadow-[0_3px_0_#b36b00] disabled:opacity-50">
          {busy ? 'Enviando…' : 'Enviar e gerar o link'}
        </button>
      </form>

      {done && (
        <section role="status" className="space-y-2 rounded-2xl border-2 border-[#5fdc72] bg-[#5fdc72]/10 p-4" data-testid="enviar-pronto">
          <p className="font-semibold">Pronto! O link público é:</p>
          <p className="break-all rounded-xl bg-black/30 p-3 font-mono text-sm" data-testid="enviar-link-pronto">{link(done.slug)}</p>
          <div className="flex gap-2">
            <button type="button" className="min-h-11 flex-1 rounded-xl border-2 border-white/30 font-semibold" onClick={() => void navigator.clipboard?.writeText(link(done.slug))}>Copiar</button>
            <a href={`/${done.slug}`} target="_blank" rel="noopener noreferrer" className="grid min-h-11 flex-1 place-items-center rounded-xl border-2 border-white/30 font-semibold">Abrir</a>
          </div>
        </section>
      )}

      {mine && (mine.projects.length > 0 || mine.games.length > 0) && (
        <section className="space-y-2 rounded-2xl border-2 border-white/15 bg-white/5 p-4">
          <p className="font-semibold">Seus últimos envios</p>
          <ul className="space-y-1 text-sm">
            {[...mine.projects.map((p) => ({ slug: p.slug, title: p.title, who: p.authorName })), ...mine.games.map((g) => ({ slug: g.slug as string, title: g.title, who: g.authorName }))].map((i) => (
              <li key={i.slug}><a className="underline" href={`/${i.slug}`} target="_blank" rel="noopener noreferrer">/{i.slug}</a> <span className="text-white/60">· {i.title} · {i.who}</span></li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
